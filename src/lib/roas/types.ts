// ── Tipos de ROAS Analysis (puros: servidor y cliente) ──

export type CampaignType = 'MARCA' | 'GENERICAS' | 'DEMAND_GEN'
export type TargetType = CampaignType | 'TOTAL'
export type Market = 'ES' | 'EU' | 'AM'

export const CAMPAIGN_TYPES: CampaignType[] = ['MARCA', 'GENERICAS', 'DEMAND_GEN']
export const TARGET_TYPES: TargetType[] = ['MARCA', 'GENERICAS', 'DEMAND_GEN', 'TOTAL']
export const MARKETS: Market[] = ['ES', 'EU', 'AM']

export const TYPE_LABEL: Record<TargetType, string> = {
  MARCA: 'Marca', GENERICAS: 'Genéricas', DEMAND_GEN: 'Demand Gen', TOTAL: 'Total',
}
export const MARKET_LABEL: Record<Market, string> = { ES: 'España', EU: 'Europa', AM: 'América' }

// Configuración editable de cada cliente
export interface ClientSettings {
  // Palabras del nombre de campaña (sin distinguir mayúsculas) que la marcan como Marca
  brandKeywords: string[]
  // Palabras que la marcan como Demand Gen (además del canal DEMAND_GEN de la API)
  demandGenKeywords: string[]
  // Palabras que fuerzan Genéricas aunque el nombre contenga Marca (p. ej. RUTA: toda ruta es genérica)
  genericKeywords: string[]
  // Palabras que excluyen la campaña del análisis (no cuenta en ningún tipo ni en el total)
  excludeKeywords: string[]
  // Códigos de país (del nombre de la cuenta) que cuentan como América; ES = España; resto = Europa
  americasCountries: string[]
  // Semáforo: % del objetivo
  greenAt: number   // ≥ → cumple (1.0)
  amberAt: number   // ≥ → en riesgo (0.9); por debajo → no cumple
  // Datos insuficientes: menos de minConversions conversiones Y menos de minSpendShare de la inversión de su tipo
  minSpendShare: number // 0.01
  minConversions: number // 10
  // Hoja de Google con los datos de Bing (enlace o ID), compartida con la cuenta de servicio
  bingSheet?: string
  // Tabla de BigQuery con los datos de Meta (proyecto.dataset.tabla), compartida con la cuenta de servicio
  metaTable?: string
}

export const DEFAULT_SETTINGS: ClientSettings = {
  brandKeywords: ['MARCA', 'BRAND'],
  demandGenKeywords: ['DEMAND', 'DGEN'],
  genericKeywords: ['RUTA'],
  excludeKeywords: ['AGENCIA'],
  // Incluye códigos no ISO usados en los nombres de cuenta (RD = República Dominicana)
  americasCountries: [
    'US', 'CA', 'MX', 'GT', 'HN', 'SV', 'NI', 'CR', 'PA', 'CU', 'DO', 'RD', 'PR', 'HT', 'JM',
    'CO', 'VE', 'EC', 'PE', 'BO', 'CL', 'AR', 'UY', 'PY', 'BR',
  ],
  greenAt: 1,
  amberAt: 0.9,
  minSpendShare: 0.01,
  minConversions: 10,
}

// ── Resultado del importador de Excel ──
export interface ImportedMonthly {
  year: number; month: number; type: TargetType
  investment: number; conversions: number | null; convValue: number; clicks: number | null
  isActual: boolean
}
export interface ImportedMarket { year: number; market: Market; roas: number; isActual: boolean }
export interface ImportedChannel { year: number; channel: 'META' | 'BING'; investment: number; roas: number; convValue: number }

export interface ImportResult {
  importer: string
  monthly: ImportedMonthly[]
  markets: ImportedMarket[]
  channels: ImportedChannel[]
  warnings: string[]
}

// Resumen anual por tipo, derivado del plan mensual
export interface AnnualTypeSummary {
  year: number; type: TargetType; isActual: boolean
  investment: number; convValue: number; roas: number | null
}

export function annualByType(monthly: Pick<ImportedMonthly, 'year' | 'type' | 'investment' | 'convValue' | 'isActual'>[]): AnnualTypeSummary[] {
  const m = new Map<string, AnnualTypeSummary>()
  for (const r of monthly) {
    const k = `${r.year}:${r.type}`
    const s = m.get(k) ?? { year: r.year, type: r.type, isActual: r.isActual, investment: 0, convValue: 0, roas: null }
    s.investment += r.investment
    s.convValue += r.convValue
    m.set(k, s)
  }
  return [...m.values()]
    .map(s => ({ ...s, roas: s.investment > 0 ? s.convValue / s.investment : null }))
    .sort((a, b) => a.year - b.year || TARGET_TYPES.indexOf(a.type) - TARGET_TYPES.indexOf(b.type))
}

// ── Respuestas de la API (/api/roas/*) ──
export interface ClientSummary {
  id: string; name: string; accounts: number; totalAccounts: number; accountIds: string[]
  activeVersion: { id: string; fileName: string; uploadedAt: string } | null
}
export interface ClientAccountView { customerId: string; name: string; country: string; market: Market; currency: string }
export interface TargetVersionView { id: string; fileName: string; uploadedAt: string; uploadedBy: string | null; active: boolean }
export interface ActiveTargets {
  version: { id: string; fileName: string; uploadedAt: string; uploadedBy: string | null; warnings: string[] }
  annual: AnnualTypeSummary[]
  monthly: (ImportedMonthly & { id: string })[]
  markets: ImportedMarket[]
  channels: ImportedChannel[]
}
export interface ClientDetail {
  id: string; name: string; settings: ClientSettings
  accounts: ClientAccountView[]; hiddenAccounts: number
  targets: ActiveTargets | null
  versions: TargetVersionView[]
}
export interface ImportPreview {
  fileName: string; annual: AnnualTypeSummary[]; markets: ImportedMarket[]; channels: ImportedChannel[]
  warnings: string[]; months: number
}

// ── Análisis (respuesta de /api/roas/clients/:id/analysis) ──
export interface RMetrics { cost: number; clicks: number; impressions: number; conversions: number; value: number }
export type Light = 'green' | 'amber' | 'red' | 'insufficient' | 'none'
export type Factor = 'cr' | 'vpc' | 'cpc'
export const FACTOR_LABEL: Record<Factor, string> = { cr: 'Tasa de conversión', vpc: 'Valor por conversión', cpc: 'CPC' }
export interface Window { start: string; end: string; days: number }

export interface FactorSet { cr: number | null; vpc: number | null; cpc: number | null }
export interface Factors {
  actual: FactorSet
  plan: FactorSet | null      // del plan del Excel (solo tipos y total)
  prev: FactorSet
  // Contribución de cada factor a ln(ROAS real / ROAS de referencia); negativo = resta
  contrib: Record<Factor, number | null> | null
  vs: 'plan' | 'prev'
  main: Factor | null         // factor que más resta (si el ROAS está por debajo de la referencia)
}

// Rendimiento de un grupo (total, tipo o mercado) en EUR
export interface GroupPerf {
  key: string; label: string; campaigns: number
  cur: RMetrics; prev: RMetrics; ly: RMetrics
  roas: number | null; roasPrev: number | null; roasLy: number | null
  target: number | null; pct: number | null; light: Light
  planCost: number | null       // inversión del plan en la ventana (solo tipos y total)
  factors: Factors
}

export interface CampaignPerf {
  id: string; accountId: string; accountName: string; currency: string
  name: string; type: CampaignType; market: Market; status: string; channel: string; bidding: string | null; troas: number | null
  cost: number; value: number; clicks: number; conversions: number   // moneda de la cuenta, ventana actual
  costEur: number; valueEur: number
  roas: number | null; roasPrev: number | null; roasLy: number | null
  target: number | null; pct: number | null; light: Light
  share: number | null          // peso en la inversión de su tipo (EUR)
  cr: number | null; vpc: number | null; cpc: number | null
  isShare: number | null; isLostBudget: number | null; isLostRank: number | null
}

export interface YtdPerf {
  type: TargetType
  cost: number; value: number; roas: number | null          // real, EUR
  targetToDate: number | null                               // objetivo prorrateado 1 ene → ayer
  planCostToDate: number | null                             // inversión del plan 1 ene → ayer
  annualTarget: number | null                               // objetivo del año completo
  requiredRest: number | null                               // ROAS necesario el resto del año (null si el alcance es parcial)
  pct: number | null; light: Light
}

export interface WeekPoint { week: string; roas: number | null; target: number | null; byType: Record<CampaignType, number | null> }

export interface RoasAnalysis {
  generatedAt: string
  channel?: 'google' | 'bing' | 'meta'
  year: number
  windows: { cur: Window; prev: Window; ly: Window; ytd: Window }
  total: GroupPerf
  byType: GroupPerf[]
  byMarket: GroupPerf[]
  matrix: { type: CampaignType; market: Market; cost: number; value: number; roas: number | null }[]
  campaigns: CampaignPerf[]
  ytd: YtdPerf[]
  weekly: WeekPoint[]
  accounts: { customerId: string; name: string; currency: string; market: Market; ok: boolean; unavailable: string[] }[]
  partial: boolean
  warnings: string[]
}
