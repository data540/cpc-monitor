// ── Clasificación de cuentas (país, mercado) y campañas (tipo) ──
import type { CampaignType, ClientSettings, Market } from './types'

// "01e. Air Europa ES" → "ES". Último bloque de 2-3 letras en mayúsculas del nombre.
export function countryFromAccountName(name: string): string | null {
  const m = name.trim().match(/(?:^|[\s_\-.])([A-Z]{2,3})\s*$/)
  return m ? m[1] : null
}

// "01e. Air Europa ES" → "Air Europa" (sin prefijo numérico ni país)
export function clientPrefixFromAccountName(name: string): string {
  return name
    .replace(/^\s*\d+[a-z]?\.\s*/i, '')
    .replace(/[\s_\-.]+[A-Z]{2,3}\s*$/, '')
    .trim()
}

export function marketFromCountry(country: string | null, s: Pick<ClientSettings, 'americasCountries'>): Market {
  const c = (country ?? '').toUpperCase()
  if (c === 'ES') return 'ES'
  if (s.americasCountries.map(x => x.toUpperCase()).includes(c)) return 'AM'
  return 'EU' // cualquier otro (incluye Marruecos, Israel, Sudáfrica…)
}

const hasWord = (name: string, words: string[]) => {
  const n = name.toUpperCase()
  return words.some(w => w && n.includes(w.toUpperCase()))
}

// Demand Gen por canal de la API o por nombre; Marca por nombre; resto Genéricas
export function campaignType(
  name: string, channelType: string | null | undefined,
  s: Pick<ClientSettings, 'brandKeywords' | 'demandGenKeywords'>,
): CampaignType {
  if (channelType === 'DEMAND_GEN' || hasWord(name, s.demandGenKeywords)) return 'DEMAND_GEN'
  if (hasWord(name, s.brandKeywords)) return 'MARCA'
  return 'GENERICAS'
}
