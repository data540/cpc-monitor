// GET /api/cron/roas-snapshot — Vercel Cron, los lunes.
// Guarda la foto de la semana anterior (lunes-domingo) de cada cliente con objetivos,
// con el acceso a Google Ads del usuario técnico ROAS_SNAPSHOT_USER_EMAIL.
// Protegido con CRON_SECRET (Vercel envía "Authorization: Bearer <CRON_SECRET>").
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getValidAccessToken } from '@/lib/refresh-token'
import { getUserAdsAccounts } from '@/lib/account-access'
import { saveWeeklySnapshot } from '@/lib/roas/load'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }
  const email = process.env.ROAS_SNAPSHOT_USER_EMAIL
  if (!email) return NextResponse.json({ error: 'Falta ROAS_SNAPSHOT_USER_EMAIL' }, { status: 500 })
  const user = await prisma.user.findUnique({ where: { email } })
  if (!user) return NextResponse.json({ error: `El usuario ${email} no ha iniciado sesión nunca en la app` }, { status: 500 })

  let accessToken: string
  try {
    accessToken = await getValidAccessToken(user.id)
  } catch (e: any) {
    console.error('[cron/roas-snapshot] token', e?.message)
    return NextResponse.json({ error: `No se pudo renovar el acceso de ${email}: debe volver a iniciar sesión` }, { status: 500 })
  }
  const accessible = await getUserAdsAccounts(user.id, accessToken, { force: true })
  const ids = new Set(accessible.map(a => a.id))
  const auth = { userId: user.id, accessToken, accessible }

  const clients = await prisma.client.findMany({ where: { versions: { some: { active: true } } }, include: { accounts: true } })
  const results: { client: string; ok: boolean; week?: string; error?: string }[] = []
  for (const c of clients) {
    if (!c.accounts.some(a => ids.has(a.customerId))) { results.push({ client: c.name, ok: false, error: 'sin acceso a sus cuentas' }); continue }
    try {
      const snap = await saveWeeklySnapshot(auth, c)
      results.push({ client: c.name, ok: true, week: snap.week.start })
    } catch (e: any) {
      console.error('[cron/roas-snapshot]', c.name, e)
      results.push({ client: c.name, ok: false, error: e?.message ?? 'error' })
    }
  }
  return NextResponse.json({ results })
}
