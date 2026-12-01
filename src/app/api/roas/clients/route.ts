// GET  /api/roas/clients → clientes visibles para el usuario
// POST /api/roas/clients { name, accounts: [{ customerId, country, market }] } → crea cliente
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { DEFAULT_SETTINGS } from '@/lib/roas/types'
import { accountInputSchema, clientNameSchema } from '@/lib/roas/schemas'
import { jsonError, listVisibleClients, requireRoasAuth, visibleAccounts } from '@/lib/roas/server'

export const dynamic = 'force-dynamic'

const createSchema = z.object({
  name: clientNameSchema,
  accounts: z.array(accountInputSchema).max(200),
})

export async function GET() {
  const auth = await requireRoasAuth()
  if (auth instanceof NextResponse) return auth
  const clients = await listVisibleClients(auth)
  return NextResponse.json({
    clients: clients.map(c => ({
      id: c.id, name: c.name,
      accounts: visibleAccounts(c.accounts, auth).length, totalAccounts: c.accounts.length,
      accountIds: visibleAccounts(c.accounts, auth).map(a => a.customerId),
      activeVersion: c.versions[0] ?? null,
    })),
  })
}

export async function POST(request: Request) {
  const auth = await requireRoasAuth()
  if (auth instanceof NextResponse) return auth
  const parsed = createSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? 'Datos no válidos')
  const { name, accounts } = parsed.data

  // Solo se pueden asignar cuentas a las que el usuario tiene acceso
  const byId = new Map(auth.accessible.map(a => [a.id, a]))
  const denied = accounts.filter(a => !byId.has(a.customerId))
  if (denied.length) return jsonError(`Sin acceso a las cuentas: ${denied.map(a => a.customerId).join(', ')}`, 403)

  const taken = await prisma.clientAccount.findMany({ where: { customerId: { in: accounts.map(a => a.customerId) } }, include: { client: true } })
  if (taken.length) return jsonError(`Ya asignadas a otro cliente: ${taken.map(t => `${t.name} (${t.client.name})`).join(', ')}`, 409)
  if (await prisma.client.findUnique({ where: { name } })) return jsonError(`Ya existe un cliente llamado "${name}"`, 409)

  const client = await prisma.client.create({
    data: {
      name, settings: DEFAULT_SETTINGS as object, createdBy: auth.userId,
      accounts: {
        create: accounts.map(a => {
          const acc = byId.get(a.customerId)!
          return { customerId: a.customerId, name: acc.name, currency: acc.currency, country: a.country, market: a.market }
        }),
      },
    },
  })
  return NextResponse.json({ id: client.id }, { status: 201 })
}
