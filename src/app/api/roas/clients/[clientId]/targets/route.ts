// POST /api/roas/clients/:id/targets  (multipart: file, commit=0|1)
//   commit=0 → vista previa del Excel (no guarda)
//   commit=1 → guarda una nueva versión y la deja activa
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { importAirEuropa } from '@/lib/roas/import/airEuropa'
import { annualByType } from '@/lib/roas/types'
import { jsonError, loadVisibleClient, requireRoasAuth } from '@/lib/roas/server'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const MAX_BYTES = 4 * 1024 * 1024

type Ctx = { params: { clientId: string } }

export async function POST(request: Request, { params }: Ctx) {
  const auth = await requireRoasAuth()
  if (auth instanceof NextResponse) return auth
  const client = await loadVisibleClient(params.clientId, auth)
  if (!client) return jsonError('Cliente no encontrado', 404)

  const form = await request.formData().catch(() => null)
  const file = form?.get('file')
  if (!(file instanceof File)) return jsonError('Falta el archivo Excel')
  if (!/\.xlsx$/i.test(file.name)) return jsonError('El archivo debe ser .xlsx')
  if (file.size > MAX_BYTES) return jsonError('El archivo supera 4 MB')
  const commit = form?.get('commit') === '1'

  let result
  try {
    result = await importAirEuropa(await file.arrayBuffer())
  } catch (e: any) {
    return jsonError(`No se pudo leer el Excel: ${e?.message ?? 'formato no reconocido'}`, 422)
  }
  if (!result.monthly.length) return jsonError('El Excel no contiene objetivos mensuales reconocibles', 422)

  const preview = {
    fileName: file.name,
    annual: annualByType(result.monthly),
    markets: result.markets,
    channels: result.channels,
    warnings: result.warnings,
    months: result.monthly.length,
  }
  if (!commit) return NextResponse.json({ preview })

  const user = await prisma.user.findUnique({ where: { id: auth.userId }, select: { email: true, name: true } })
  const version = await prisma.$transaction(async tx => {
    await tx.targetVersion.updateMany({ where: { clientId: client.id, active: true }, data: { active: false } })
    return tx.targetVersion.create({
      data: {
        clientId: client.id, fileName: file.name, importer: result.importer,
        uploadedBy: user?.name ?? user?.email ?? auth.userId, active: true, warnings: result.warnings,
        monthly: { create: result.monthly },
        markets: { create: result.markets },
        channels: { create: result.channels },
      },
    })
  }, { timeout: 30_000 })
  return NextResponse.json({ versionId: version.id, preview }, { status: 201 })
}
