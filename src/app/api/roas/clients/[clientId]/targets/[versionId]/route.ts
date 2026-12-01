// POST /api/roas/clients/:id/targets/:versionId → restaura (activa) una versión anterior
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { jsonError, loadVisibleClient, requireRoasAuth } from '@/lib/roas/server'

export const dynamic = 'force-dynamic'

type Ctx = { params: { clientId: string; versionId: string } }

export async function POST(_req: Request, { params }: Ctx) {
  const auth = await requireRoasAuth()
  if (auth instanceof NextResponse) return auth
  const client = await loadVisibleClient(params.clientId, auth)
  if (!client) return jsonError('Cliente no encontrado', 404)
  const version = await prisma.targetVersion.findFirst({ where: { id: params.versionId, clientId: client.id } })
  if (!version) return jsonError('Versión no encontrada', 404)

  await prisma.$transaction([
    prisma.targetVersion.updateMany({ where: { clientId: client.id, active: true }, data: { active: false } }),
    prisma.targetVersion.update({ where: { id: version.id }, data: { active: true } }),
  ])
  return NextResponse.json({ ok: true })
}
