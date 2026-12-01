// GET /api/roas/clients/:id/analysis?days=7|14|30|60&accounts=id,id&refresh=1
// ROAS real (Google Ads) frente a los objetivos activos del cliente
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { loadFx } from '@/lib/fx'
import { cached } from '@/lib/cpa/route-helpers'
import { collectAccount } from '@/lib/roas/collect'
import { analyze, computeWindows, type AccountDataInput } from '@/lib/roas/analysis'
import { jsonError, loadVisibleClient, requireRoasAuth, settingsOf, visibleAccounts } from '@/lib/roas/server'
import { prisma } from '@/lib/prisma'
import type { Market, TargetType } from '@/lib/roas/types'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

const CONCURRENCY = 6

const querySchema = z.object({
  days: z.coerce.number().pipe(z.union([z.literal(7), z.literal(14), z.literal(30), z.literal(60)])).default(30),
  accounts: z.string().optional().transform(s => (s ? s.split(',').filter(x => /^\d{10}$/.test(x)) : undefined)),
  refresh: z.string().optional(),
})

type Ctx = { params: { clientId: string } }

async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let i = 0
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]) }
  }))
  return out
}

export async function GET(request: Request, { params }: Ctx) {
  const auth = await requireRoasAuth()
  if (auth instanceof NextResponse) return auth
  const q = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams.entries()))
  if (!q.success) return jsonError('Parámetros no válidos')
  const client = await loadVisibleClient(params.clientId, auth)
  if (!client) return jsonError('Cliente no encontrado', 404)
  const developerToken = process.env.GOOGLE_ADS_DEVELOPER_TOKEN
  if (!developerToken) return jsonError('Missing GOOGLE_ADS_DEVELOPER_TOKEN', 500)

  const version = await prisma.targetVersion.findFirst({ where: { clientId: client.id, active: true }, include: { monthly: true, markets: true } })
  if (!version) return jsonError('Este cliente no tiene objetivos. Importa el Excel en Configuración.', 409)

  const mine = visibleAccounts(client.accounts, auth)
  const selected = q.data.accounts?.length ? mine.filter(a => q.data.accounts!.includes(a.customerId)) : mine
  if (!selected.length) return jsonError('No tienes acceso a ninguna cuenta de este cliente', 403)
  const partial = selected.length < client.accounts.length

  const key = `${auth.userId}:roas:${client.id}:${version.id}:${q.data.days}:${selected.map(a => a.customerId).sort().join(',')}`
  try {
    const result = await cached(key, q.data.refresh === '1', async () => {
      const windows = computeWindows(q.data.days)
      const loginOf = new Map(auth.accessible.map(a => [a.id, a]))
      const earliest = [windows.ly.start, windows.ytd.start, windows.weeks.start, windows.prev.start].sort()[0]
      const fx = await loadFx(selected.map(a => a.currency), earliest, windows.cur.end)

      const data: Record<string, AccountDataInput | { error: string }> = {}
      await pool(selected, CONCURRENCY, async a => {
        const acc = loginOf.get(a.customerId)
        if (!acc) { data[a.customerId] = { error: 'sin acceso' }; return }
        try {
          data[a.customerId] = await collectAccount({
            accessToken: auth.accessToken, developerToken, customerId: a.customerId,
            loginCustomerId: acc.loginCustomerId, accountName: a.name, currency: a.currency,
          }, windows)
        } catch (e: any) {
          data[a.customerId] = { error: e?.message ?? 'error de Google Ads' }
        }
      })

      return analyze({
        days: q.data.days, windows,
        accounts: selected.map(a => ({ customerId: a.customerId, name: a.name, currency: a.currency, market: a.market as Market })),
        data,
        plan: version.monthly.map(m => ({ ...m, type: m.type as TargetType })),
        markets: version.markets.map(m => ({ ...m, market: m.market as Market })),
        settings: settingsOf(client.settings),
        fx: fx.avg, partial,
        warnings: fx.missing.length ? [`Sin tipo de cambio BCE para ${fx.missing.join(', ')}`] : [],
      })
    })
    return NextResponse.json(result)
  } catch (e: any) {
    console.error('[roas/analysis]', e)
    return jsonError(e?.message ?? 'Error al analizar', 500)
  }
}
