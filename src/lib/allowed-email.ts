// ── Quién puede entrar en la app ─────────────────────────────
// ALLOWED_EMAIL_DOMAINS: dominios completos (separados por comas).
// ALLOWED_EMAILS: correos sueltos de fuera de esos dominios.
// Sin configurar no entra nadie: un olvido no debe abrir la app a cualquiera.
const list = (value?: string) => (value ?? '').split(',').map(v => v.trim().toLowerCase()).filter(Boolean)

export function isEmailAllowed(
  email: string | null | undefined,
  domains = process.env.ALLOWED_EMAIL_DOMAINS,
  emails = process.env.ALLOWED_EMAILS,
): boolean {
  const e = email?.trim().toLowerCase() ?? ''
  const at = e.lastIndexOf('@')
  if (at < 1) return false
  return list(emails).includes(e) || list(domains).includes(e.slice(at + 1))
}
