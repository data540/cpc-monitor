// ── Utilidades de servidor de ROAS Analysis: acceso a clientes y objetivos ──
// Solo servidor.
import { createHash } from 'node:crypto'
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getUserAdsAccounts, type AccessibleAccount } from '@/lib/account-access'
import { requireAdsSession } from '@/lib/audit/route-helpers'
import { DEFAULT_SETTINGS, annualByType, type ClientSettings, type TargetType } from './types'

export interface RoasAuth { userId: string; accessToken: string; accessible: AccessibleAccount[] }

// Sesión + cuentas de Google Ads que puede ver el usuario
export async function requireRoasAuth(): Promise<RoasAuth | NextResponse> {
  const auth = await requireAdsSession()
  if (auth instanceof NextResponse) return auth
  try {
    return { ...auth, accessible: await getUserAdsAccounts(auth.userId, auth.accessToken) }
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? 'No se pudieron obtener las cuentas' }, { status: 502 })
  }
}

export const settingsOf = (raw: unknown): ClientSettings => ({ ...DEFAULT_SETTINGS, ...(raw && typeof raw === 'object' ? raw as Partial<ClientSettings> : {}) })

// Huella corta de las reglas: forma parte de las claves de caché para que un cambio de reglas se note al momento
export const settingsKey = (raw: unknown) => createHash('sha1').update(JSON.stringify(settingsOf(raw))).digest('hex').slice(0, 10)

// Un cliente es visible si el usuario accede a alguna de sus cuentas, o si lo creó y aún no tiene cuentas
export async function loadVisibleClient(id: string, auth: RoasAuth) {
  const client = await prisma.client.findUnique({ where: { id }, include: { accounts: true } })
  if (!client) return null
  const ids = new Set(auth.accessible.map(a => a.id))
  const visible = client.accounts.some(a => ids.has(a.customerId)) || (!client.accounts.length && client.createdBy === auth.userId)
  return visible ? client : null
}

export async function listVisibleClients(auth: RoasAuth) {
  const ids = auth.accessible.map(a => a.id)
  return prisma.client.findMany({
    where: { OR: [{ accounts: { some: { customerId: { in: ids } } } }, { createdBy: auth.userId, accounts: { none: {} } }] },
    include: { accounts: true, versions: { where: { active: true }, select: { id: true, fileName: true, uploadedAt: true } } },
    orderBy: { name: 'asc' },
  })
}

// Objetivos de la versión activa, listos para la vista
export async function loadActiveTargets(clientId: string) {
  const version = await prisma.targetVersion.findFirst({
    where: { clientId, active: true },
    include: { monthly: true, markets: true, channels: true },
  })
  if (!version) return null
  return {
    version: { id: version.id, fileName: version.fileName, uploadedAt: version.uploadedAt, uploadedBy: version.uploadedBy, warnings: version.warnings as string[] },
    annual: annualByType(version.monthly.map(m => ({ ...m, type: m.type as TargetType }))),
    monthly: version.monthly,
    markets: version.markets,
    channels: version.channels,
  }
}

// Solo las cuentas del cliente que el usuario puede ver (los totales serán parciales si faltan)
export function visibleAccounts<T extends { customerId: string }>(accounts: T[], auth: RoasAuth) {
  const ids = new Set(auth.accessible.map(a => a.id))
  return accounts.filter(a => ids.has(a.customerId))
}

// Acceso completo: el usuario ve todas las cuentas del cliente (o lo creó y aún no tiene cuentas).
// Necesario para borrar el cliente y para el historial, que guarda datos de todas las cuentas.
export function hasFullAccess(client: { createdBy: string | null; accounts: { customerId: string }[] }, auth: RoasAuth) {
  if (!client.accounts.length) return client.createdBy === auth.userId
  return visibleAccounts(client.accounts, auth).length === client.accounts.length
}

export const jsonError = (error: string, status = 400) => NextResponse.json({ error }, { status })
