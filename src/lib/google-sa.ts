// ── Cuenta de servicio de Google (solo servidor) ──
// Token OAuth de la cuenta de servicio de GOOGLE_SERVICE_ACCOUNT_KEY (JSON completo de la clave).
// Se usa para leer hojas de Google (Bing) y BigQuery (Meta) compartidas con esa cuenta.
import { createSign } from 'node:crypto'

interface SaKey { client_email: string; private_key: string }
type TokenCache = Map<string, { token: string; exp: number }>
const g = globalThis as unknown as { __saTokens?: TokenCache }
const tokens: TokenCache = g.__saTokens ?? (g.__saTokens = new Map())

function saKey(): SaKey {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_KEY
  if (!raw) throw new Error('Falta GOOGLE_SERVICE_ACCOUNT_KEY (clave JSON de la cuenta de servicio)')
  const k = JSON.parse(raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8')) as SaKey
  if (!k.client_email || !k.private_key) throw new Error('GOOGLE_SERVICE_ACCOUNT_KEY no es una clave de cuenta de servicio válida')
  return k
}

export function serviceAccountEmail(): string | null {
  try { return saKey().client_email } catch { return null }
}

export async function getServiceAccountToken(scopes: string[]): Promise<string> {
  const scope = scopes.join(' ')
  const hit = tokens.get(scope)
  if (hit && hit.exp > Date.now() + 60_000) return hit.token

  const k = saKey()
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: k.client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`
  const sig = createSign('RSA-SHA256').update(unsigned).sign(k.private_key).toString('base64url')
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${sig}` }),
  })
  const t = await res.json() as { access_token?: string; expires_in?: number; error_description?: string }
  if (!t.access_token) throw new Error(`Cuenta de servicio: ${t.error_description ?? `error ${res.status}`}`)
  tokens.set(scope, { token: t.access_token, exp: Date.now() + (t.expires_in ?? 3600) * 1000 })
  return t.access_token
}
