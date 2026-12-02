// GET    /api/roas/clients/:id → detalle: cuentas, ajustes, objetivos activos y versiones
// PATCH  /api/roas/clients/:id { name?, settings?, accounts? } → edita
// DELETE /api/roas/clients/:id → borra el cliente y sus objetivos
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { hasFullAccess, jsonError, loadActiveTargets, loadVisibleClient, requireRoasAuth, settingsOf, visibleAccounts } from '@/lib/roas/server'
import { HttpError, accountInputSchema, clientNameSchema, settingsSchema } from '@/lib/roas/schemas'

export const dynamic = 'force-dynamic'

const patchSchema = z.object({
  name: clientNameSchema.optional(),
  settings: settingsSchema.optional(),
  accounts: z.array(accountInputSchema).max(200).optional(),
})

type Ctx = { params: { clientId: string } }

export async function GET(_req: Request, { params }: Ctx) {
  const auth = await requireRoasAuth()
  if (auth instanceof NextResponse) return auth
  const client = await loadVisibleClient(params.clientId, auth)
  if (!client) return jsonError('Cliente no encontrado', 404)

  const [targets, versions] = await Promise.all([
    loadActiveTargets(client.id),
    prisma.targetVersion.findMany({
      where: { clientId: client.id }, orderBy: { uploadedAt: 'desc' }, take: 30,
      select: { id: true, fileName: true, uploadedAt: true, uploadedBy: true, active: true },
    }),
  ])
  const mine = visibleAccounts(client.accounts, auth)
  return NextResponse.json({
    id: client.id, name: client.name, settings: settingsOf(client.settings),
    accounts: mine.map(a => ({ customerId: a.customerId, name: a.name, country: a.country, market: a.market, currency: a.currency })),
    hiddenAccounts: client.accounts.length - mine.length,
    targets, versions,
  })
}

export async function PATCH(request: Request, { params }: Ctx) {
  const auth = await requireRoasAuth()
  if (auth instanceof NextResponse) return auth
  const client = await loadVisibleClient(params.clientId, auth)
  if (!client) return jsonError('Cliente no encontrado', 404)
  const parsed = patchSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? 'Datos no válidos')
  const { name, settings, accounts } = parsed.data

  if (name && name !== client.name && await prisma.client.findUnique({ where: { name } })) {
    return jsonError(`Ya existe un cliente llamado "${name}"`, 409)
  }

  try {
  await prisma.$transaction(async tx => {
    if (name || settings) {
      await tx.client.update({
        where: { id: client.id },
        data: { ...(name ? { name } : {}), ...(settings ? { settings: { ...settingsOf(client.settings), ...settings } as object } : {}) },
      })
    }
    if (accounts) {
      // Solo se tocan las cuentas que el usuario ve; las demás se conservan
      const byId = new Map(auth.accessible.map(a => [a.id, a]))
      const denied = accounts.filter(a => !byId.has(a.customerId))
      if (denied.length) throw new HttpError(403, `Sin acceso a las cuentas: ${denied.map(a => a.customerId).join(', ')}`)
      const taken = await tx.clientAccount.findMany({
        where: { customerId: { in: accounts.map(a => a.customerId) }, clientId: { not: client.id } }, include: { client: true },
      })
      if (taken.length) throw new HttpError(409, `Ya asignadas a otro cliente: ${taken.map(t => `${t.name} (${t.client.name})`).join(', ')}`)

      const editable = client.accounts.filter(a => byId.has(a.customerId)).map(a => a.customerId)
      await tx.clientAccount.deleteMany({ where: { clientId: client.id, customerId: { in: editable } } })
      await tx.clientAccount.createMany({
        data: accounts.map(a => {
          const acc = byId.get(a.customerId)!
          return { clientId: client.id, customerId: a.customerId, name: acc.name, currency: acc.currency, country: a.country, market: a.market }
        }),
      })
    }
  })
  } catch (e) {
    if (e instanceof HttpError) return jsonError(e.message, e.status)
    throw e
  }

  return NextResponse.json({ ok: true })
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const auth = await requireRoasAuth()
  if (auth instanceof NextResponse) return auth
  const client = await loadVisibleClient(params.clientId, auth)
  if (!client) return jsonError('Cliente no encontrado', 404)
  if (!hasFullAccess(client, auth)) return jsonError('Solo puede borrar el cliente quien tiene acceso a todas sus cuentas', 403)
  await prisma.client.delete({ where: { id: client.id } })
  return NextResponse.json({ ok: true })
}
