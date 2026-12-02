// ── Carga del análisis de ROAS (Google Ads + objetivos), con caché de 10 min ──
// Compartida por /analysis, /ai y /report. Solo servidor.
import { loadFx } from '@/lib/fx'
import { cached } from '@/lib/cpa/route-helpers'
import { prisma } from '@/lib/prisma'
import { collectAccount } from './collect'
import { analyze, computeWindows, type AccountDataInput } from './analysis'
import { HttpError } from './schemas'
import { settingsKey, settingsOf, visibleAccounts, type RoasAuth } from './server'
import type { Market, RoasAnalysis, TargetType } from './types'
import type { SnapChannel } from './snapshot'

const CONCURRENCY = 6
export const PERIODS = [7, 14, 30, 60] as const
export type RoasPeriod = typeof PERIODS[number]

async function pool<T>(items: T[], n: number, fn: (x: T) => Promise<void>) {
  let i = 0
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) await fn(items[i++])
  }))
}

type ClientWithAccounts = { id: string; name: string; settings: unknown; accounts: { customerId: string; name: string; currency: string; market: string }[] }

export async function loadRoasAnalysis(
  auth: RoasAuth, client: ClientWithAccounts, days: RoasPeriod, accountFilter: string[] | undefined, force: boolean,
  end?: string, // último día incluido (yyyy-mm-dd); por defecto, ayer
): Promise<RoasAnalysis> {
  const developerToken = process.env.GOOGLE_ADS_DEVELOPER_TOKEN
  if (!developerToken) throw new HttpError(500, 'Missing GOOGLE_ADS_DEVELOPER_TOKEN')

  const version = await prisma.targetVersion.findFirst({ where: { clientId: client.id, active: true }, include: { monthly: true, markets: true } })
  if (!version) throw new HttpError(409, 'Este cliente no tiene objetivos. Importa el Excel en Configuración.')

  const mine = visibleAccounts(client.accounts, auth)
  const selected = accountFilter?.length ? mine.filter(a => accountFilter.includes(a.customerId)) : mine
  if (!selected.length) throw new HttpError(403, 'No tienes acceso a ninguna cuenta de este cliente')
  const partial = selected.length < client.accounts.length

  const key = `${auth.userId}:roas:${client.id}:${version.id}:${settingsKey(client.settings)}:${days}:${end ?? ''}:${selected.map(a => a.customerId).sort().join(',')}`
  return cached(key, force, async () => {
    const windows = computeWindows(days, end ? new Date(Date.parse(end) + 864e5) : undefined)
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
      days, windows,
      accounts: selected.map(a => ({ customerId: a.customerId, name: a.name, currency: a.currency, market: a.market as Market })),
      data,
      plan: version.monthly.map(m => ({ ...m, type: m.type as TargetType })),
      markets: version.markets.map(m => ({ ...m, market: m.market as Market })),
      settings: settingsOf(client.settings),
      fx: fx.avg, partial,
      warnings: fx.missing.length ? [`Sin tipo de cambio BCE para ${fx.missing.join(', ')}`] : [],
    })
  })
}

// ── Foto semanal: semana completa anterior (lunes-domingo) de un cliente ──
export async function saveWeeklySnapshot(auth: RoasAuth, client: ClientWithAccounts, today = new Date()) {
  const { buildSnapshot, lastCompleteWeek } = await import('./snapshot')
  const { runRoasRules } = await import('./rules')
  const week = lastCompleteWeek(today)
  const a = await loadRoasAnalysis(auth, client, 7, undefined, true, week.end)
  const data = buildSnapshot(a, runRoasRules(a))

  // Bing y Meta de la misma semana, si el cliente los tiene configurados; un fallo no impide guardar Google
  const s = settingsOf(client.settings)
  const extra: { ch: SnapChannel; load: () => Promise<RoasAnalysis> }[] = []
  if (s.bingSheet) extra.push({ ch: 'bing', load: async () => (await import('./bing-load')).loadBingAnalysis(client, 7, true, week.end) })
  if (s.metaTable) extra.push({ ch: 'meta', load: async () => (await import('./meta-load')).loadMetaAnalysis(client, 7, true, week.end) })
  for (const { ch, load } of extra) {
    try {
      (data.channels ??= {})[ch] = buildSnapshot(await load(), [])
    } catch (e: any) {
      (data.channelErrors ??= {})[ch] = e?.message ?? 'error'
      console.error(`[roas/snapshot] ${ch}`, e)
    }
  }

  const weekStart = new Date(`${week.start}T00:00:00Z`)
  await prisma.roasSnapshot.upsert({
    where: { clientId_weekStart: { clientId: client.id, weekStart } },
    create: { clientId: client.id, weekStart, data: data as object },
    update: { data: data as object, createdAt: new Date() },
  })
  return data
}
