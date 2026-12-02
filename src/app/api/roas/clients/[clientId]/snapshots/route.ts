// GET  /api/roas/clients/:id/snapshots → historial semanal (últimas 52 semanas)
// POST /api/roas/clients/:id/snapshots → guarda ahora la foto de la semana anterior (con la sesión del usuario)
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { saveWeeklySnapshot } from '@/lib/roas/load'
import { HttpError } from '@/lib/roas/schemas'
import { jsonError, loadVisibleClient, requireRoasAuth } from '@/lib/roas/server'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

type Ctx = { params: { clientId: string } }

export async function GET(_req: Request, { params }: Ctx) {
  const auth = await requireRoasAuth()
  if (auth instanceof NextResponse) return auth
  const client = await loadVisibleClient(params.clientId, auth)
  if (!client) return jsonError('Cliente no encontrado', 404)
  const rows = await prisma.roasSnapshot.findMany({ where: { clientId: client.id }, orderBy: { weekStart: 'desc' }, take: 52 })
  return NextResponse.json({ snapshots: rows.map(r => ({ weekStart: r.weekStart.toISOString().slice(0, 10), createdAt: r.createdAt, data: r.data })) })
}

export async function POST(_req: Request, { params }: Ctx) {
  const auth = await requireRoasAuth()
  if (auth instanceof NextResponse) return auth
  const client = await loadVisibleClient(params.clientId, auth)
  if (!client) return jsonError('Cliente no encontrado', 404)
  try {
    const data = await saveWeeklySnapshot(auth, client)
    return NextResponse.json({ ok: true, week: data.week })
  } catch (e: any) {
    if (e instanceof HttpError) return jsonError(e.message, e.status)
    console.error('[roas/snapshots]', e)
    return jsonError(e?.message ?? 'Error al guardar la foto', 500)
  }
}
