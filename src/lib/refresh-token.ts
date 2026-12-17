// ── Refresco automático del access token de Google ───────────
// NextAuth con database strategy no refresca tokens automáticamente.
// Esta función lo hace cuando el token está caducado.

import { prisma } from './prisma'

async function refreshAccount(account: { id: string; access_token: string | null; refresh_token: string | null; expires_at: number | null }): Promise<string | null> {
  const nowSecs = Math.floor(Date.now() / 1000)

  // Token aún válido
  if (account.access_token && account.expires_at && account.expires_at > nowSecs + 60) {
    return account.access_token
  }

  if (!account.refresh_token) return null

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id:     process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: account.refresh_token,
      grant_type:    'refresh_token',
    }),
  })

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ error: 'unknown' }))

    // Si el refresh_token fue revocado o expiró, eliminarlo de la BD para
    // forzar que el usuario vuelva a autorizarse desde cero.
    if (errBody.error === 'invalid_grant') {
      await prisma.account.update({
        where: { id: account.id },
        data: { refresh_token: null, access_token: null, expires_at: null },
      })
      const reauthError = new Error('REAUTH_REQUIRED')
      reauthError.name = 'REAUTH_REQUIRED'
      throw reauthError
    }

    throw new Error(`Error al refrescar token: ${JSON.stringify(errBody)}. Vuelve a hacer login.`)
  }

  const tokens = await res.json()
  const newExpiresAt = Math.floor(Date.now() / 1000) + (tokens.expires_in ?? 3600)

  await prisma.account.update({
    where: { id: account.id },
    data: {
      access_token: tokens.access_token,
      expires_at:   newExpiresAt,
      ...(tokens.refresh_token ? { refresh_token: tokens.refresh_token } : {}),
    },
  })

  return tokens.access_token
}

// ── Acceso compartido a Google Ads ───────────────────────────
// Los correos de SHARED_ADS_USERS (separados por comas) usan el permiso de Google Ads
// de SHARED_ADS_OWNER en lugar del suyo. Devuelve el id del propietario, o null si no aplica.
async function sharedAdsOwnerId(userId: string): Promise<string | null> {
  const owner = process.env.SHARED_ADS_OWNER?.trim().toLowerCase()
  const allowed = (process.env.SHARED_ADS_USERS ?? '').split(',').map(e => e.trim().toLowerCase()).filter(Boolean)
  if (!owner || allowed.length === 0) return null

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } })
  if (!user || !allowed.includes(user.email.toLowerCase())) return null

  const ownerUser = await prisma.user.findUnique({ where: { email: owner }, select: { id: true } })
  if (!ownerUser) throw new Error('El acceso compartido a Google Ads no está bien configurado. Avisa al administrador de la app.')
  return ownerUser.id
}

export async function getValidAccessToken(userId: string): Promise<string> {
  const ownerId = await sharedAdsOwnerId(userId)
  if (!ownerId) return getOwnAccessToken(userId)
  try {
    return await getOwnAccessToken(ownerId)
  } catch (e: any) {
    // Volver a entrar no le serviría a este usuario: quien debe hacerlo es el propietario
    console.error('[refresh-token] acceso compartido', e?.message)
    throw new Error('El acceso compartido a Google Ads ha caducado. Avisa al administrador de la app para que vuelva a entrar.')
  }
}

async function getOwnAccessToken(userId: string): Promise<string> {
  // Intentar primero con el token específico de Google Ads
  const adsAccount = await prisma.account.findFirst({ where: { userId, provider: 'google-ads' } })
  if (adsAccount) {
    const token = await refreshAccount(adsAccount)
    if (token) return token
    // Si falló (token revocado), caer al login general
    console.warn('[refresh-token] google-ads token inválido, intentando con google')
  }

  // Fallback: token del login general con Google
  const googleAccount = await prisma.account.findFirst({
    where: { userId, provider: 'google' },
    orderBy: { expires_at: 'desc' },
  })

  const nowSecs = Math.floor(Date.now() / 1000)
  console.log('[refresh-token] google account:', {
    found: !!googleAccount,
    hasAccessToken: !!googleAccount?.access_token,
    hasRefreshToken: !!googleAccount?.refresh_token,
    expiresAt: googleAccount?.expires_at,
    expiresIn: googleAccount?.expires_at ? googleAccount.expires_at - nowSecs : null,
  })

  if (!googleAccount?.access_token) {
    throw new Error('Token de Google no encontrado. Vuelve a hacer login.')
  }

  const token = await refreshAccount(googleAccount)
  if (!token) {
    throw new Error('Sesión caducada. Vuelve a hacer login.')
  }

  return token
}
