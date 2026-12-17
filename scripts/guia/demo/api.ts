// API de demostración para grabar los vídeos de la guía: datos ficticios de «Viajes Aurora».
// El grabador intercepta en el navegador las llamadas a /api/* (salvo /api/auth) y responde con esto,
// así que la app no toca Google Ads, la IA ni la base de datos. Las cifras derivadas (análisis de ROAS,
// reglas de CPA y de auditoría, recomendación de techo) salen de las funciones reales de la app.
import { buildRecommendation } from '@/lib/recommendations'
import { computeOptimalCeiling } from '@/lib/expert-cpc'
import { analyze, computeWindows, type AccountDataInput, type CampInput, type PlanRow, type MarketTarget } from '@/lib/roas/analysis'
import { runRoasRules } from '@/lib/roas/rules'
import { channelMarketTargets, channelPlan } from '@/lib/roas/bing'
import { annualByType, DEFAULT_SETTINGS, type ClientSettings, type Market, type RMetrics, type TargetType } from '@/lib/roas/types'
import { runOverviewRules, runSegmentRules, runWasteRules, sortAlerts } from '@/lib/cpa/rules'
import { referenceCpa } from '@/lib/cpa/metrics'
import { computeKpis as auditKpis, runRules as auditRules } from '@/lib/audit/rules'
import { MODEL_FAMILIES } from '@/lib/ai/models'
import type { CampaignMetrics, CpcDistributionData, GoogleAdsAccount, TrendData } from '@/types'
import type { AccountAuditData, AccountAnalysis, GlobalAnalysis } from '@/lib/audit/types'
import type { CpaAiAnalysis, CpaOverview, CpaSegments, CpaSimulations, CpaWaste } from '@/lib/cpa/types'

// ── Utilidades ──
let seed = 7
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
const jitter = (x: number, pct: number) => x * (1 + (rnd() * 2 - 1) * pct)
const r2 = (x: number) => Math.round(x * 100) / 100
const DAY = 864e5
const isoDay = (offset: number) => new Date(Date.now() - offset * DAY).toISOString().slice(0, 10)
const USAGE = { inputTokens: 18400, outputTokens: 2900, costUsd: 0.098 }

// ── Cuentas ──
const ACC = (id: string, name: string, region: string, country: string): GoogleAdsAccount => ({ id, name, currency: 'EUR', region, country })
export const ACCOUNTS: GoogleAdsAccount[] = [
  ACC('4810020001', '01. Viajes Aurora ES', 'ES', 'ES'),
  ACC('4810020002', '02. Viajes Aurora FR', 'EU', 'FR'),
  ACC('4810020003', '03. Viajes Aurora IT', 'EU', 'IT'),
  ACC('4810020005', '05. Viajes Aurora DE', 'EU', 'DE'),
  ACC('4810020006', '06. Viajes Aurora US', 'USA', 'US'),
  ACC('4810020007', '07. Viajes Aurora MX', 'LATAM', 'MX'),
  ACC('4810020004', '04. Viajes Aurora Leads', 'ES', 'ES'),
  ACC('5930040001', 'Hoteles Brisa ES', 'ES', 'ES'),
  ACC('5930040002', 'Hoteles Brisa PT', 'EU', 'PT'),
  ACC('6120050001', 'Rent a Car Sol ES', 'ES', 'ES'),
]
// Código de 2 cifras único por cuenta (prefijo de los ids de campaña del Overview)
const accCode = (id: string) => String(10 + Math.max(0, ACCOUNTS.findIndex(a => a.id === id)))
const accountName = (id: string) => ACCOUNTS.find(a => a.id === id)?.name ?? id

// ── Overview (techos de CPC) ──
type OvSeed = [name: string, ceiling: number | null, avgCpc: number, clicks: number, is: number | null, lostBudget: number, troas: number | null, roas: number | null, budget: number]
const OVERVIEW_SEEDS: OvSeed[] = [
  ['ES | MARCA | Exact', 0.45, 0.43, 18400, 0.93, 0.01, 12, 15.8, 320],
  ['ES | MARCA | Phrase', 0.50, 0.31, 6200, 0.88, 0.02, 12, 13.1, 140],
  ['ES | GEN | Vuelos baratos', 0.85, 0.82, 9300, 0.41, 0.08, 6, 5.2, 420],
  ['ES | GEN | Escapadas fin de semana', 0.70, 0.66, 7100, 0.38, 0.21, 6, 6.4, 260],
  ['ES | GEN | RUTA Madrid-París', 0.90, 0.58, 4100, 0.55, 0.03, 6, 7.9, 180],
  ['ES | GEN | RUTA Madrid-Roma', 0.90, 0.88, 3600, 0.47, 0.05, 6, 4.1, 170],
  ['ES | GEN | Viajes a medida', 1.20, 0.74, 2900, 0.33, 0.12, 5, 5.6, 150],
  ['ES | GEN | Cruceros', 1.10, 1.07, 1800, 0.29, 0.31, 5, 3.2, 120],
  ['ES | GEN | Circuitos Europa', 0.95, 0.52, 2500, 0.44, 0.04, 5, 6.8, 110],
  ['ES | PMax | Ofertas', null, 0.61, 8800, null, 0, 5, 5.9, 380],
  ['ES | DemandGen | Inspiración', null, 0.22, 15200, null, 0, null, 1.9, 200],
]
const ovMetrics = (customerId: string, days: number): CampaignMetrics[] => OVERVIEW_SEEDS.map(([seedName, ceiling, cpc, clicks30, is, lostB, troas, roas, budget], i) => {
  // Cada cuenta, con sus propias campañas: prefijo de país (o LEADS) e ids distintos
  const acc = ACCOUNTS.find(x => x.id === customerId)
  const brand = acc?.name.includes('Brisa') ? 'BRISA ' : acc?.name.includes('Sol') ? 'SOL ' : ''
  const prefix = acc?.name.endsWith('Leads') ? 'LEADS' : brand + (acc?.country ?? 'ES')
  const name = seedName.replace(/^ES /, prefix + ' ')
  const clicks = Math.round(clicks30 * days / 30 * jitter(1, 0.04))
  const avgCpc = r2(jitter(cpc, 0.02))
  const cost = r2(clicks * avgCpc)
  const impressions = Math.round(clicks / (0.06 + (i % 4) * 0.02))
  const cpcUsagePct = ceiling ? Math.round(avgCpc / ceiling * 100) : null
  const m = {
    campaignId: accCode(customerId) + String(100 + i), customerId, campaignName: name, cpcCeiling: ceiling, avgCpc, cpcUsagePct, clicks, impressions,
    ctr: r2(clicks / impressions * 100), costEur: cost, isActual: is, isLostBudget: is === null ? null : lostB,
    isLostRank: is === null ? null : r2(Math.max(0, 1 - is - lostB)), topImpressionPct: is === null ? null : r2(Math.min(0.98, is + 0.25)),
    absoluteTopImpressionPct: is === null ? null : r2(is * 0.7), targetRoas: troas, realRoas: roas, dailyBudgetEur: budget,
  }
  return { ...m, recommendation: buildRecommendation(m) }
})

const history = (name: string, days: number) => {
  const seedRow = OVERVIEW_SEEDS.find(s => s[0].slice(3) === name.replace(/^\S+ /, '')) ?? OVERVIEW_SEEDS[2]
  const [, ceiling, cpc, clicks30, is] = seedRow
  return Array.from({ length: days }, (_, i) => {
    const avgCpc = r2(cpc * (0.86 + 0.14 * i / days) * jitter(1, 0.03))
    return {
      capturedAt: new Date(Date.now() - (days - 1 - i) * DAY).toISOString(), avgCpc, cpcCeiling: ceiling,
      cpcUsagePct: ceiling ? Math.round(avgCpc / ceiling * 100) : null, clicks: Math.round(clicks30 / 30 * jitter(1, 0.15)),
      isActual: is === null ? null : r2(jitter(is, 0.05)),
    }
  })
}

const distribution = (campaignId: string, name: string, cpc: number, clicks: number): CpcDistributionData => {
  const hourlyData = Array.from({ length: 24 }, (_, h) => {
    const w = h < 7 ? 0.25 : h < 10 ? 0.8 : h < 14 ? 1.1 : h < 18 ? 1 : h < 23 ? 1.25 : 0.6
    const c = Math.round(clicks / 24 * w)
    const avg = r2(cpc * (h >= 19 && h <= 22 ? 1.12 : h < 7 ? 0.82 : 1) * jitter(1, 0.03))
    return { hour: h, label: `${h}:00`, avgCpc: avg, clicks: c, cost: r2(c * avg) }
  })
  const bands = [0.5, 0.65, 0.8, 0.9, 1, 1.1, 1.2, 1.35]
  const weights = [3, 7, 14, 21, 24, 17, 9, 5]
  const total = weights.reduce((a, b) => a + b, 0)
  return {
    campaignId, campaignName: name, period: { startDate: isoDay(30), endDate: isoDay(1) }, temporalMode: 'hourly',
    stats: {
      minCpc: r2(cpc * 0.45), maxCpc: r2(cpc * 1.45), avgCpc: cpc, medianCpc: r2(cpc * 0.98), p10: r2(cpc * 0.68), p25: r2(cpc * 0.84),
      p75: r2(cpc * 1.1), p90: r2(cpc * 1.24), stdDev: r2(cpc * 0.19), totalClicks: clicks,
    },
    hourlyData,
    distribution: bands.map((b, i) => ({ priceRangeMin: r2(cpc * b), priceRangeMax: r2(cpc * (bands[i + 1] ?? 1.45)), clickCount: Math.round(clicks * weights[i] / total), percentage: r2(weights[i] / total * 100) })),
  }
}

// ── CPA (cuenta de leads) ──
const M = (cost: number, clicks: number, conv: number, imp = clicks * 14) => ({ cost, clicks, impressions: imp, conversions: conv, allConv: r2(conv * 1.25), convValue: 0 })
const cpaCamp = (id: string, name: string, type: string, target: number | null, cur: any, l7: any, prev: any, o: any = {}) => ({
  id, name, channel: 'SEARCH', status: 'ENABLED', biddingType: type, portfolioName: null, targetCpa: target,
  targetSource: target ? 'campana' : null, systemStatus: 'ENABLED', dailyBudget: 180,
  isShare: 0.52, isLostBudget: 0.04, isLostRank: 0.44, ...cur, last7: l7, prev, ...o,
})
const cpaOverview = (customerId: string, days: number): CpaOverview => {
  const k = days / 30
  const S = (m: ReturnType<typeof M>) => M(r2(m.cost * k), Math.round(m.clicks * k), r2(m.conversions * k))
  return {
    customerId, name: accountName(customerId), currency: 'EUR',
    period: { start: isoDay(days), end: isoDay(1), days }, prevPeriod: { start: isoDay(days * 2), end: isoDay(days + 1) },
    campaigns: [
      cpaCamp('31001', 'Search - Viajes a medida', 'TARGET_CPA', 38, S(M(5400, 4300, 128)), M(1260, 1000, 29), S(M(5100, 4100, 131)), { isLostBudget: 0.02 }),
      cpaCamp('31002', 'Search - Luna de miel', 'MAXIMIZE_CONVERSIONS', 45, S(M(3300, 2500, 94)), M(760, 580, 21), S(M(3000, 2400, 82)), { isLostBudget: 0.26, dailyBudget: 110 }),
      cpaCamp('31003', 'Search - Circuitos Asia', 'TARGET_CPA', 55, S(M(2600, 1600, 31)), M(640, 390, 5), S(M(2200, 1400, 38)), { systemStatus: 'LIMITED_BY_BUDGET' }),
      cpaCamp('31004', 'Search - Genérico viajes', 'MAXIMIZE_CONVERSIONS', null, S(M(1900, 2300, 0)), M(420, 520, 0), S(M(1600, 1900, 5))),
      cpaCamp('31005', 'PMax - Solicitud de presupuesto', 'MAXIMIZE_CONVERSIONS', 50, S(M(2800, 3100, 66)), M(720, 780, 14), S(M(2600, 3000, 61)), { channel: 'PERFORMANCE_MAX', isShare: null, isLostBudget: null, isLostRank: null, systemStatus: 'LEARNING_SETTING_CHANGE' }),
      cpaCamp('31006', 'Search - Marca Aurora', 'TARGET_ROAS', null, S(M(950, 3200, 150)), M(220, 740, 33), S(M(900, 3000, 141))),
    ],
    daily: Array.from({ length: days }, (_, i) => ['31001', '31002', '31003', '31005'].map(cid => ({
      date: isoDay(days - i), campaignId: cid, cost: r2(140 + (i % 5) * 12 + rnd() * 20), clicks: 115, impressions: 1600,
      conversions: i >= days - 2 ? 1 : 3 + (i % 3), allConv: 4, convValue: 0,
    }))).flat(),
    changes: [
      { date: new Date(Date.now() - 5 * DAY).toISOString(), campaignId: '31001', campaign: 'Search - Viajes a medida', kind: 'cpa_objetivo', detail: 'CPA objetivo modificado', oldValue: 32, newValue: 38 },
      { date: new Date(Date.now() - 9 * DAY).toISOString(), campaignId: '31005', campaign: 'PMax - Solicitud de presupuesto', kind: 'estrategia', detail: 'Estrategia de puja cambiada', oldValue: null, newValue: null },
    ],
    conversionActions: [
      { name: 'Solicitud de presupuesto', category: 'SUBMIT_LEAD_FORM', primary: true, countingType: 'ONE_PER_CLICK' },
      { name: 'Llamada a agencia', category: 'PHONE_CALL_LEAD', primary: true, countingType: 'ONE_PER_CLICK' },
      { name: 'Descarga de catálogo', category: 'DOWNLOAD', primary: false, countingType: 'MANY_PER_CLICK' },
    ],
    unavailable: [],
  } as CpaOverview
}
const SEG = (segment: string, label: string, cost: number, conv: number) => ({ segment, label, ...M(cost, Math.round(cost / 1.2), conv) })
const cpaSegments = (customerId: string): CpaSegments => ({
  customerId,
  devices: [SEG('MOBILE', 'Móvil', 9200, 190), SEG('DESKTOP', 'Ordenador', 5100, 121), SEG('TABLET', 'Tablet', 1650, 4)],
  networks: [SEG('SEARCH', 'Búsqueda de Google', 12100, 300), SEG('SEARCH_PARTNERS', 'Partners de búsqueda', 1400, 7), SEG('MIXED', 'Mixta (PMax)', 2800, 66)],
  geo: [SEG('m', 'Madrid', 6100, 160), SEG('c', 'Cataluña', 3300, 52), SEG('a', 'Andalucía', 2600, 61), SEG('v', 'Comunidad Valenciana', 1900, 22)],
  ages: [SEG('25', '25-34', 4200, 98), SEG('35', '35-44', 5100, 131), SEG('45', '45-54', 3600, 70), SEG('55', '55-64', 2100, 22)],
  genders: [SEG('F', 'Mujer', 8600, 190), SEG('M', 'Hombre', 7300, 128)],
  audiences: [SEG('a1', 'Viajeros frecuentes', 3900, 112), SEG('a2', 'Recién casados', 2100, 71), SEG('a3', 'Lujo', 1800, 18)],
  heatmap: Array.from({ length: 168 }, (_, k) => {
    const hour = k % 24
    return { dow: Math.floor(k / 24), hour, cost: hour < 7 ? 25 : 95, conversions: hour < 7 ? 0 : hour >= 20 ? 1 : 3, allConv: 3, clicks: hour < 7 ? 20 : 70 }
  }),
  conversionsByAction: [{ name: 'Solicitud de presupuesto', conversions: 248, allConv: 290 }, { name: 'Llamada a agencia', conversions: 71, allConv: 79 }],
  unavailable: [],
})
const W = (kind: 'keyword' | 'term', text: string, matchType: string, campaign: string, cost: number, conv: number, status: string) =>
  ({ kind, text, matchType, campaign, adGroup: 'General', status, cost, clicks: Math.round(cost / 0.85), impressions: Math.round(cost * 14), conversions: conv, value: conv * 410 })
// Cuentas de venta (CPC y ROAS Analysis): CPC y valor de conversión variados, con campañas de la demo de ROAS
const SW = (kind: 'keyword' | 'term', text: string, matchType: string, campaign: string, cost: number, clicks: number, conversions: number, value: number, status: string) =>
  ({ kind, text, matchType, campaign, adGroup: 'General', status, cost, clicks, impressions: clicks * 13, conversions, value })
const salesWaste = (customerId: string): CpaWaste => {
  const c = COUNTRY_OF(customerId)
  const terms = [
    SW('term', 'vuelos baratos', 'NEAR_EXACT', `${c} | GEN | Vuelos baratos`, 2140, 2610, 52, 11200, 'NONE'),
    SW('term', 'viajes aurora', 'EXACT', `${c} | MARCA | Exact`, 1480, 3440, 121, 23800, 'ADDED'),
    SW('term', 'escapadas fin de semana', 'PHRASE', `${c} | GEN | Escapadas`, 890, 1310, 24, 6900, 'ADDED'),
    SW('term', 'hoteles en parís baratos', 'BROAD', `${c} | GEN | Hoteles + vuelo`, 640, 410, 9, 2100, 'NONE'),
    SW('term', 'vuelos madrid roma', 'EXACT', `${c} | GEN | RUTA Capital`, 520, 870, 15, 4300, 'ADDED'),
    SW('term', 'seguro de viaje', 'BROAD', `${c} | GEN | Hoteles + vuelo`, 430, 230, 0, 0, 'NONE'),
    SW('term', 'estado del vuelo', 'BROAD', `${c} | GEN | Vuelos baratos`, 380, 520, 0, 0, 'NONE'),
    SW('term', 'trabajo de azafata', 'BROAD', `${c} | GEN | Vuelos baratos`, 290, 240, 0, 0, 'NONE'),
    SW('term', 'maletas de cabina', 'BROAD', `${c} | GEN | Escapadas`, 240, 150, 0, 0, 'NONE'),
    SW('term', 'sorteo viaje gratis', 'BROAD', `${c} | GEN | Escapadas`, 180, 260, 0, 0, 'NONE'),
  ]
  const keywords = [
    SW('keyword', 'vuelos baratos', 'PHRASE', `${c} | GEN | Vuelos baratos`, 3100, 3700, 61, 15800, 'ENABLED'),
    SW('keyword', 'viajes aurora', 'EXACT', `${c} | MARCA | Exact`, 1620, 3790, 133, 26100, 'ENABLED'),
    SW('keyword', 'escapadas', 'PHRASE', `${c} | GEN | Escapadas`, 1310, 1720, 24, 6900, 'ENABLED'),
    SW('keyword', 'hotel más vuelo', 'BROAD', `${c} | GEN | Hoteles + vuelo`, 1070, 640, 9, 2100, 'ENABLED'),
    SW('keyword', 'equipaje de mano', 'BROAD', `${c} | GEN | Escapadas`, 260, 170, 0, 0, 'ENABLED'),
    SW('keyword', 'empleo en aerolíneas', 'BROAD', `${c} | GEN | Vuelos baratos`, 210, 180, 0, 0, 'PAUSED'),
  ]
  const sum = (rows: { cost: number; conversions: number }[], noConv = false) => rows.reduce((s, r) => s + (noConv && r.conversions ? 0 : r.cost), 0)
  return {
    customerId, keywords, terms, unavailable: [],
    totals: { keywordCost: sum(keywords), keywordCostNoConv: sum(keywords, true), termCost: sum(terms), termCostNoConv: sum(terms, true) },
  }
}
const cpaWaste = (customerId: string): CpaWaste => customerId !== '4810020004' ? salesWaste(customerId) : ({
  customerId,
  keywords: [W('keyword', 'viajes baratos', 'BROAD', 'Search - Genérico viajes', 640, 0, 'ENABLED'), W('keyword', 'ofertas de viajes', 'PHRASE', 'Search - Genérico viajes', 410, 0, 'ENABLED'),
    W('keyword', 'viaje a medida japón', 'EXACT', 'Search - Viajes a medida', 520, 19, 'ENABLED')],
  terms: [W('term', 'trabajo agencia de viajes', 'BROAD', 'Search - Genérico viajes', 330, 0, 'NONE'), W('term', 'viajes gratis sorteo', 'BROAD', 'Search - Genérico viajes', 280, 0, 'NONE'),
    W('term', 'curso de agente de viajes', 'BROAD', 'Search - Circuitos Asia', 190, 0, 'NONE'), W('term', 'mapa de tailandia', 'BROAD', 'Search - Circuitos Asia', 150, 0, 'NONE'),
    W('term', 'luna de miel maldivas', 'PHRASE', 'Search - Luna de miel', 880, 31, 'ADDED')],
  totals: { keywordCost: 1570, keywordCostNoConv: 1050, termCost: 1830, termCostNoConv: 950 }, unavailable: [],
})
const cpaSims = (customerId: string): CpaSimulations => ({
  customerId,
  simulations: [
    { campaignId: '31001', campaign: 'Search - Viajes a medida', type: 'TARGET_CPA', current: 38, startDate: isoDay(8), endDate: isoDay(1),
      points: [30, 34, 38, 42, 46, 50].map((x, i) => ({ x, cost: 980 + i * 210, conversions: r2(24 + i * 2.6 - i * i * 0.15), clicks: 820 + i * 95, impressions: 11000 + i * 900 })) },
    { campaignId: '31002', campaign: 'Search - Luna de miel', type: 'BUDGET', current: 110, startDate: isoDay(8), endDate: isoDay(1),
      points: [90, 110, 130, 150].map((x, i) => ({ x, cost: x * 7, conversions: r2(17 + i * 3.1), clicks: 520 + i * 80, impressions: 8000 + i * 700 })) },
  ],
  unavailable: [],
})
const CPA_AI: CpaAiAnalysis = {
  score: 71,
  summary: 'La cuenta capta leads a un CPA razonable, pero «Circuitos Asia» se ha encarecido un 40 % y «Genérico viajes» gasta sin convertir. «Luna de miel» está limitada por presupuesto con un CPA por debajo del objetivo: es la mejor candidata para crecer.',
  alerts: [
    { severity: 'critical', title: 'Gasto sin conversiones', detail: '«Search - Genérico viajes» lleva 1.900 € en 30 días sin ninguna conversión principal.' },
    { severity: 'warning', title: 'CPA al alza', detail: '«Search - Circuitos Asia» supera su objetivo en más de un 40 % y lleva 7 días casi sin conversiones.' },
  ],
  campaigns: [
    { campaign: 'Search - Luna de miel', verdict: 'escalar', diagnosis: 'CPA por debajo del objetivo y pierde un 26 % de impresiones por presupuesto.', action: 'Sube el presupuesto diario a 140 € y vigila el CPA marginal.' },
    { campaign: 'Search - Viajes a medida', verdict: 'mantener', diagnosis: 'Estable y en objetivo tras subir el CPA objetivo a 38 €.', action: 'No toques la puja hasta que termine el aprendizaje.' },
    { campaign: 'Search - Circuitos Asia', verdict: 'optimizar', diagnosis: 'CPA un 52 % por encima del objetivo; términos informativos sin intención de compra.', action: 'Añade negativas informativas y baja el CPA objetivo a 50 €.' },
    { campaign: 'Search - Genérico viajes', verdict: 'reducir', diagnosis: 'Concordancia amplia con términos de empleo y sorteos.', action: 'Añade las negativas sugeridas y reduce el presupuesto a la mitad.' },
  ],
  targets: [
    { campaign: 'Search - Viajes a medida', currentTarget: 38, suggestedTarget: 40, rationale: 'El simulador muestra +2,4 conversiones por 210 € más; CPA marginal asumible.' },
    { campaign: 'Search - Circuitos Asia', currentTarget: 55, suggestedTarget: 50, rationale: 'Bajar el objetivo recorta pujas en las horas caras sin perder volumen relevante.' },
  ],
  recommendations: [
    { priority: 'alta', title: 'Negativas en Genérico viajes', action: 'Añade «trabajo», «curso», «gratis» y «sorteo» como negativas de concordancia exacta.', impact: '≈ 950 € al mes recuperados', confidence: 'alta' },
    { priority: 'alta', title: 'Más presupuesto para Luna de miel', action: 'Sube el presupuesto de 110 € a 140 € diarios.', impact: '+9 leads al mes con CPA similar', confidence: 'media' },
    { priority: 'media', title: 'Franja nocturna', action: 'Reduce un 20 % la puja de 0:00 a 7:00, donde el CPA se dispara.', impact: 'CPA −6 %', confidence: 'media' },
  ],
  doNotTouch: ['Search - Marca Aurora', 'Search - Viajes a medida (en aprendizaje)'],
}

// ── ROAS Analysis (cliente Viajes Aurora) ──
const ROAS_ACCOUNTS = ['4810020001', '4810020002', '4810020003', '4810020005', '4810020006', '4810020007']
const MARKET_OF: Record<string, Market> = { '4810020001': 'ES', '4810020002': 'EU', '4810020003': 'EU', '4810020005': 'EU', '4810020006': 'AM', '4810020007': 'AM' }
const COUNTRY_OF = (id: string) => ACCOUNTS.find(a => a.id === id)!.country!
const SIZE: Record<string, number> = { '4810020001': 1, '4810020002': 0.45, '4810020003': 0.38, '4810020005': 0.3, '4810020006': 0.42, '4810020007': 0.22 }
// [nombre, canal, coste diario base (ES), ROAS, cr, cpc, ROAS objetivo de puja]
type CampSeed = [string, string, number, number, number, number, number | null]
const ROAS_CAMPS: CampSeed[] = [
  ['MARCA | Exact', 'SEARCH', 260, 15.5, 0.12, 0.42, 12],
  ['MARCA | Phrase', 'SEARCH', 90, 11.2, 0.09, 0.35, 12],
  ['GEN | Vuelos baratos', 'SEARCH', 340, 5.1, 0.035, 0.81, 6],
  ['GEN | Escapadas', 'SEARCH', 210, 6.6, 0.041, 0.66, 6],
  ['GEN | RUTA Capital', 'SEARCH', 150, 7.4, 0.044, 0.6, 6],
  ['GEN | Hoteles + vuelo', 'SEARCH', 120, 4.2, 0.028, 0.92, 6],
  ['PMax | Ofertas', 'PERFORMANCE_MAX', 300, 5.8, 0.03, 0.58, 5],
  ['DemandGen | Inspiración', 'DEMAND_GEN', 160, 2.1, 0.008, 0.21, null],
  ['DemandGen | Remarketing', 'DEMAND_GEN', 70, 3.4, 0.014, 0.25, null],
]
const MARKET_ROAS: Record<Market, number> = { ES: 1.08, EU: 0.86, AM: 0.97 }
const metricsFor = (dailyCost: number, roas: number, cr: number, cpc: number, days: number, drift = 0.06): RMetrics => {
  const cost = jitter(dailyCost * days, drift)
  const clicks = cost / jitter(cpc, drift / 2)
  const value = cost * jitter(roas, drift)
  const conversions = clicks * jitter(cr, drift)
  return { cost: r2(cost), clicks: Math.round(clicks), impressions: Math.round(clicks / 0.07), conversions: r2(conversions), value: r2(value) }
}
const roasData = (accountId: string, days: number, scale = 1, roasScale = 1): AccountDataInput => {
  const country = COUNTRY_OF(accountId)
  const market = MARKET_OF[accountId]
  const k = SIZE[accountId] * scale
  const mr = MARKET_ROAS[market] * roasScale
  const windows = computeWindows(days)
  const ytdDays = Math.round((Date.parse(windows.ytd.end) - Date.parse(windows.ytd.start)) / DAY) + 1
  const campaigns: CampInput[] = ROAS_CAMPS.map(([name, channel, cost, roas, cr, cpc, troas], i) => ({
    id: `${accountId.slice(-2)}${String(i + 1).padStart(3, '0')}`, name: `${country} | ${name}`, status: 'ENABLED', channel,
    bidding: troas ? 'TARGET_ROAS' : 'MAXIMIZE_CONVERSIONS', troas,
    cur: metricsFor(cost * k, roas * mr, cr, cpc, days),
    prev: metricsFor(cost * k, roas * mr * 1.06, cr, cpc, days),
    ly: metricsFor(cost * k * 0.85, roas * mr * 1.1, cr, cpc, days),
    ytd: metricsFor(cost * k, roas * mr * 1.07, cr, cpc, ytdDays, 0.03),
    isShare: channel === 'SEARCH' ? r2(name.startsWith('MARCA') ? 0.9 : 0.42) : null,
    isLostBudget: channel === 'SEARCH' ? r2(name.includes('Escapadas') ? 0.22 : 0.04) : null,
    isLostRank: channel === 'SEARCH' ? r2(name.startsWith('MARCA') ? 0.06 : 0.5) : null,
  }))
  // Campaña de agencia (excluida por las reglas por defecto)
  campaigns.push({ ...campaigns[2], id: `${accountId.slice(-2)}900`, name: `${country} | AGENCIA | Socios`, cur: metricsFor(20 * k, 3, 0.02, 0.7, days) })
  const weeks = Array.from({ length: 12 }, (_, w) => {
    const week = new Date(Date.parse(windows.weeks.start) + w * 7 * DAY).toISOString().slice(0, 10)
    return campaigns.slice(0, ROAS_CAMPS.length).map(c => ({
      campaignId: c.id, name: c.name, channel: c.channel, week,
      m: metricsFor(c.cur.cost / days, (c.cur.value / c.cur.cost) * (0.92 + w * 0.012), 0.03, 0.6, 7, 0.08),
    }))
  }).flat()
  return { customerId: accountId, campaigns, weeks, unavailable: [] }
}
const YEAR = new Date().getFullYear()
// Plan mensual del Excel ficticio: inversión y valor por tipo
const PLAN_TYPES: [TargetType, number, number][] = [['MARCA', 365000, 14.5], ['GENERICAS', 1160000, 6.2], ['DEMAND_GEN', 240000, 2.6]]
const MONTH_W = [0.07, 0.07, 0.08, 0.09, 0.09, 0.1, 0.1, 0.09, 0.08, 0.08, 0.07, 0.08]
const planRows = (): PlanRow[] => {
  const rows: PlanRow[] = []
  for (let m = 1; m <= 12; m++) {
    let inv = 0, val = 0
    for (const [type, annual, roas] of PLAN_TYPES) {
      const i = annual * MONTH_W[m - 1], v = i * roas
      inv += i; val += v
      rows.push({ year: YEAR, month: m, type, investment: r2(i), convValue: r2(v), conversions: null, clicks: null })
    }
    rows.push({ year: YEAR, month: m, type: 'TOTAL', investment: r2(inv), convValue: r2(val), conversions: null, clicks: null })
  }
  return rows
}
const MARKETS: MarketTarget[] = [
  { year: YEAR, market: 'ES', roas: 7.2, isActual: false }, { year: YEAR, market: 'EU', roas: 6.7, isActual: false }, { year: YEAR, market: 'AM', roas: 6.4, isActual: false },
  { year: YEAR - 1, market: 'ES', roas: 6.9, isActual: true }, { year: YEAR - 1, market: 'EU', roas: 6.1, isActual: true }, { year: YEAR - 1, market: 'AM', roas: 5.8, isActual: true },
]
const CHANNELS = [
  { year: YEAR, channel: 'BING' as const, investment: 96000, roas: 7.5, convValue: 720000 },
  { year: YEAR, channel: 'META' as const, investment: 180000, roas: 3.2, convValue: 576000 },
]
const AURORA_SETTINGS: ClientSettings = {
  ...DEFAULT_SETTINGS,
  brandKeywords: ['MARCA', 'BRAND'], demandGenKeywords: ['DEMANDGEN', 'DGEN'],
  bingSheet: 'https://docs.google.com/spreadsheets/d/demo-viajes-aurora-bing', metaTable: 'aurora-demo.marketing.meta_campaigns',
}
const roasAnalysis = (days: number, channel: 'google' | 'bing') => {
  seed = channel === 'google' ? 11 : 23
  const ids = channel === 'google' ? ROAS_ACCOUNTS : ['4810020001', '4810020002', '4810020006']
  const accounts = ids.map(id => ({ customerId: id, name: channel === 'google' ? accountName(id) : `Bing ${COUNTRY_OF(id)}`, currency: 'EUR', market: MARKET_OF[id] }))
  const data = Object.fromEntries(ids.map(id => [id, roasData(id, days, channel === 'google' ? 1 : 0.12, channel === 'google' ? 1 : 1.22)]))
  const warnings = channel === 'bing'
    ? ['Bing solo tiene objetivo anual de canal: los mercados se comparan con él; tipos y campañas, sin objetivo (Marca y Genéricas no son comparables con un único ROAS).']
    : []
  const bing = CHANNELS.filter(c => c.channel === 'BING')
  const plan = channel === 'google' ? planRows() : channelPlan(bing)
  const markets = channel === 'google' ? MARKETS : channelMarketTargets(bing)
  const a = analyze({ days, windows: computeWindows(days), accounts, data, plan, markets, settings: AURORA_SETTINGS, fx: () => 1, partial: false, warnings })
  return channel === 'google' ? a : { channel, ...a }
}
const monthlyRows = () => planRows().map((r, i) => ({ ...r, id: `m${i}`, isActual: false, conversions: null, clicks: null }))
const targetsView = () => ({
  version: { id: 'v1', fileName: 'objetivos-viajes-aurora.xlsx', uploadedAt: new Date(Date.now() - 3 * DAY).toISOString(), uploadedBy: 'Equipo Paid', warnings: [] },
  annual: annualByType(monthlyRows()), monthly: monthlyRows(), markets: MARKETS, channels: CHANNELS,
})
const previewView = (fileName: string) => ({
  fileName, annual: annualByType(monthlyRows()), markets: MARKETS, channels: CHANNELS, months: 12,
  warnings: ['La pestaña «CR» no tiene clics para diciembre: se usa la media del año.'],
})

// ── Auditoría ──
const auditData = (customerId: string, days: number): AccountAuditData => {
  const camps = OVERVIEW_SEEDS.map(([name, , cpc, clicks30, is, lostB, troas, roas, budget], i) => {
    const clicks = Math.round(clicks30 * days / 30), cost = r2(clicks * cpc), conversions = r2(clicks * 0.035)
    return {
      id: String(20100 + i), name, channel: name.includes('PMax') ? 'PERFORMANCE_MAX' : name.includes('DemandGen') ? 'DEMAND_GEN' : 'SEARCH',
      biddingStrategy: troas ? 'TARGET_ROAS' : 'MAXIMIZE_CONVERSIONS', targetRoas: troas, targetCpa: null, dailyBudget: budget,
      cost, clicks, impressions: Math.round(clicks / 0.07), conversions, convValue: r2(cost * (roas ?? 2)), ctr: 0.07, avgCpc: cpc,
      isShare: is, isLostBudget: is === null ? null : lostB, isLostRank: is === null ? null : r2(Math.max(0, 1 - is - lostB)),
    }
  })
  return {
    customerId, name: accountName(customerId), currency: 'EUR', period: { start: isoDay(days), end: isoDay(1), days },
    optimizationScore: 0.78, autoTagging: true, campaigns: camps,
    keywords: [
      { campaign: 'ES | GEN | Vuelos baratos', adGroup: 'Vuelos', text: 'vuelos baratos', matchType: 'BROAD', qualityScore: 4, expectedCtr: 'BELOW_AVERAGE', adRelevance: 'AVERAGE', landingPage: 'BELOW_AVERAGE', cost: 2300, clicks: 2800, impressions: 41000, conversions: 61 },
      { campaign: 'ES | MARCA | Exact', adGroup: 'Marca', text: 'viajes aurora', matchType: 'EXACT', qualityScore: 10, expectedCtr: 'ABOVE_AVERAGE', adRelevance: 'ABOVE_AVERAGE', landingPage: 'ABOVE_AVERAGE', cost: 4100, clicks: 9600, impressions: 21000, conversions: 940 },
      { campaign: 'ES | GEN | Cruceros', adGroup: 'Cruceros', text: 'cruceros mediterráneo', matchType: 'PHRASE', qualityScore: 5, expectedCtr: 'AVERAGE', adRelevance: 'AVERAGE', landingPage: 'BELOW_AVERAGE', cost: 1400, clicks: 1300, impressions: 19000, conversions: 21 },
    ],
    searchTerms: [
      { term: 'vuelos baratos gratis', campaign: 'ES | GEN | Vuelos baratos', cost: 260, clicks: 310, impressions: 5200, conversions: 0, convValue: 0 },
      { term: 'trabajo en agencia de viajes', campaign: 'ES | GEN | Escapadas fin de semana', cost: 190, clicks: 220, impressions: 3900, conversions: 0, convValue: 0 },
      { term: 'escapadas románticas', campaign: 'ES | GEN | Escapadas fin de semana', cost: 640, clicks: 900, impressions: 9100, conversions: 38, convValue: 21500 },
    ],
    ads: [
      { campaign: 'ES | GEN | Vuelos baratos', adGroup: 'Vuelos', type: 'RESPONSIVE_SEARCH_AD', adStrength: 'POOR', approvalStatus: 'APPROVED' },
      { campaign: 'ES | MARCA | Exact', adGroup: 'Marca', type: 'RESPONSIVE_SEARCH_AD', adStrength: 'EXCELLENT', approvalStatus: 'APPROVED' },
      { campaign: 'ES | GEN | Cruceros', adGroup: 'Cruceros', type: 'RESPONSIVE_SEARCH_AD', adStrength: 'AVERAGE', approvalStatus: 'APPROVED_LIMITED' },
    ],
    assetTypes: { account: ['SITELINK', 'CALLOUT'], byCampaign: { 'ES | MARCA | Exact': ['SITELINK', 'CALLOUT', 'STRUCTURED_SNIPPET'] } },
    negatives: { campaignKeywords: 140, campaignsWithSharedLists: 6, campaignsWithoutNegatives: ['ES | GEN | Cruceros', 'ES | GEN | Circuitos Europa'] },
    devices: [{ segment: 'MOBILE', cost: 21000, clicks: 30100, conversions: 980, convValue: 118000 }, { segment: 'DESKTOP', cost: 14800, clicks: 15800, conversions: 760, convValue: 121000 }, { segment: 'TABLET', cost: 1900, clicks: 2300, conversions: 21, convValue: 3100 }],
    hours: Array.from({ length: 24 }, (_, h) => ({ segment: String(h), cost: h < 7 ? 300 : 1900, clicks: h < 7 ? 380 : 2300, conversions: h < 7 ? 4 : 80, convValue: h < 7 ? 500 : 10800 })),
    geo: [{ segment: 'Madrid', cost: 12000, clicks: 15900, conversions: 640, convValue: 88000 }, { segment: 'Cataluña', cost: 7600, clicks: 9900, conversions: 290, convValue: 39000 }],
    conversionActions: [
      { name: 'Compra', category: 'PURCHASE', primary: true, countingType: 'MANY_PER_CLICK', inConversions: true },
      { name: 'Clic en teléfono', category: 'PHONE_CALL_LEAD', primary: true, countingType: 'MANY_PER_CLICK', inConversions: true },
      { name: 'Newsletter', category: 'SIGNUP', primary: false, countingType: 'ONE_PER_CLICK', inConversions: false },
    ],
    googleRecommendations: [{ type: 'KEYWORD', count: 12 }, { type: 'RESPONSIVE_SEARCH_AD_ASSET', count: 4 }],
    unavailable: [],
  }
}
const AUDIT_AI: AccountAnalysis = {
  score: 74,
  summary: 'Cuenta bien estructurada, con Marca muy rentable y conversiones bien medidas. El margen de mejora está en Genéricas: anuncios débiles, términos sin intención de compra y campañas limitadas por presupuesto que sí son rentables.',
  strengths: [
    { area: 'conversiones', title: 'Medición correcta', detail: 'Compra y llamadas como conversiones principales; el etiquetado automático está activo.' },
    { area: 'pujas', title: 'Marca eficiente', detail: 'Marca supera su ROAS objetivo con un 93 % de cuota de impresiones.' },
  ],
  issues: [
    { area: 'terminos', severity: 'critical', title: 'Términos sin intención', detail: '«trabajo en agencia de viajes» y «vuelos baratos gratis» gastan 450 € sin convertir.' },
    { area: 'anuncios', severity: 'warning', title: 'Anuncios con eficacia baja', detail: 'El anuncio de «Vuelos baratos» tiene eficacia «Baja».' },
    { area: 'presupuesto', severity: 'warning', title: 'Presupuesto limitado', detail: '«Cruceros» pierde un 31 % de impresiones por presupuesto.' },
  ],
  recommendations: [
    { priority: 'alta', area: 'terminos', title: 'Añadir negativas', action: 'Añade «trabajo», «gratis» y «curso» a la lista compartida de negativas.', impact: '≈ 450 € al mes', effort: 'bajo' },
    { priority: 'alta', area: 'anuncios', title: 'Mejorar los RSA de Genéricas', action: 'Añade titulares con destinos y precios en «Vuelos baratos».', impact: 'CTR +15 %', effort: 'medio' },
    { priority: 'media', area: 'presupuesto', title: 'Reasignar presupuesto', action: 'Mueve 30 €/día de «Cruceros» a «Escapadas», limitada y por encima de objetivo.', impact: '+6 % de valor', effort: 'bajo' },
  ],
}
const AUDIT_GLOBAL: GlobalAnalysis = {
  summary: 'Las cuentas comparten el mismo patrón: Marca rentable y Genéricas con términos de búsqueda poco cualificados.',
  commonIssues: ['Negativas insuficientes en Genéricas', 'Anuncios con eficacia baja'], priorities: ['Lista compartida de negativas', 'Revisar los RSA de Genéricas'],
}

const MODELS = MODEL_FAMILIES.map(f => ({
  family: f.key, provider: f.provider, label: f.label, hint: f.hint, id: f.fallback,
  name: f.fallback.split('/')[1].replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
  priceIn: f.key.includes('opus') || f.key.includes('astra') ? 10 : f.key.includes('haiku') || f.key.includes('luna') ? 0.8 : 2,
  priceOut: f.key.includes('opus') || f.key.includes('astra') ? 40 : f.key.includes('haiku') || f.key.includes('luna') ? 4 : 10, live: true,
}))

// ── Rutas ──
export type DemoResponse = { status: number; json: unknown; delayMs?: number }
export interface DemoOptions {
  /** ROAS: «empty» = sin el cliente Viajes Aurora (vídeo de configurar); «configured» = con objetivos y Bing. */
  roas?: 'empty' | 'configured'
}

export function createDemoApi(opts: DemoOptions = {}) {
  let auroraState: 'none' | 'created' | 'targets' = opts.roas === 'empty' ? 'none' : 'targets'
  let auroraSettings: ClientSettings = opts.roas === 'empty' ? { ...DEFAULT_SETTINGS } : AURORA_SETTINGS
  const ok = (json: unknown, delayMs = 250): DemoResponse => ({ status: 200, json, delayMs })

  const auroraSummary = () => ({
    id: 'aurora', name: 'Viajes Aurora', accounts: ROAS_ACCOUNTS.length, totalAccounts: ROAS_ACCOUNTS.length, accountIds: ROAS_ACCOUNTS,
    activeVersion: auroraState === 'targets' ? { id: 'v1', fileName: 'objetivos-viajes-aurora.xlsx', uploadedAt: new Date(Date.now() - 3 * DAY).toISOString() } : null,
  })
  const brisaSummary = { id: 'brisa', name: 'Hoteles Brisa', accounts: 2, totalAccounts: 2, accountIds: ['5930040001', '5930040002'], activeVersion: { id: 'vb', fileName: 'objetivos-brisa.xlsx', uploadedAt: new Date(Date.now() - 20 * DAY).toISOString() } }

  return function handle(method: string, url: URL, body: string | null): DemoResponse {
    const p = url.pathname
    const q = url.searchParams
    const days = Number(q.get('days') ?? 30) || 30
    let m: RegExpMatchArray | null

    if (p === '/api/accounts') return ok({ accounts: ACCOUNTS })
    if (p === '/api/ai/models') return ok({ models: MODELS, defaultFamily: 'claude-sonnet' })

    // Overview, CPC, IS, ROAS Tracker, Reports
    if (p === '/api/campaigns') {
      const id = q.get('customerId') ?? ''
      seed = Number(id.slice(-3)) || 5
      const d = q.get('startDate') && q.get('endDate') ? Math.round((Date.parse(q.get('endDate')!) - Date.parse(q.get('startDate')!)) / DAY) : days
      return ok({ metrics: ovMetrics(id, d), numDays: d }, 600)
    }
    if (p === '/api/campaigns/history') return ok({ history: history(q.get('campaignName') ?? '', Number(q.get('days') ?? 30)) })
    if (p === '/api/campaigns/bulk-update') return ok({ ok: true, updated: JSON.parse(body ?? '{}').campaigns?.length ?? 0, modes: {} }, 900)
    if ((m = p.match(/^\/api\/campaigns\/(\d+)\/(cpc-distribution|expert-recommendation)$/))) {
      const owner = ACCOUNTS.find(a => accCode(a.id) === m![1].slice(0, 2))?.id ?? ACCOUNTS[0].id
      const camp = ovMetrics(owner, 30).find(c => c.campaignId === m![1]) ?? ovMetrics(owner, 30)[2]
      const dist = distribution(camp.campaignId, camp.campaignName, camp.avgCpc, camp.clicks)
      if (m[2] === 'cpc-distribution') return ok(dist, 700)
      const trend: TrendData = { direction: 'up', cpcChangePct: 11.4, isDirection: 'down', isChangePct: -6.2, dataPoints: 10, periodDays: 27 }
      const isThreshold = /marca|brand/i.test(camp.campaignName) ? 0.85 : null
      return ok({ recommendation: computeOptimalCeiling({ metrics: camp, distribution: dist, trend, isThreshold }), metrics: camp, distributionAvailable: true, trend }, 900)
    }

    // CPA Analysis
    if (p === '/api/cpa/overview') { seed = 3; return ok(cpaOverview(q.get('customerId') ?? '4810020004', days), 700) }
    if (p === '/api/cpa/segments') return ok(cpaSegments(q.get('customerId') ?? ''), 500)
    if (p === '/api/cpa/waste') return ok(cpaWaste(q.get('customerId') ?? ''), 500)
    if (p === '/api/cpa/simulation' || p === '/api/cpa/simulations') return ok(cpaSims(q.get('customerId') ?? ''), 500)
    if (p === '/api/cpa/analyze') {
      seed = 3
      const ov = cpaOverview('4810020004', 30)
      const ref = referenceCpa(ov, 'primary')
      const alerts = sortAlerts([...runOverviewRules(ov), ...runSegmentRules(cpaSegments(ov.customerId), ref, 'EUR', ov.name), ...runWasteRules(cpaWaste(ov.customerId), ref, 'EUR', ov.name)])
      return ok({ analysis: CPA_AI, model: 'anthropic/claude-sonnet-5.5', usage: USAGE, alerts }, 2500)
    }

    // ROAS Analysis
    if (p === '/api/roas/clients' && method === 'GET') return ok({ clients: auroraState === 'none' ? [] : [auroraSummary(), brisaSummary] })
    if (p === '/api/roas/clients' && method === 'POST') { auroraState = 'created'; return { status: 201, json: { id: 'aurora' }, delayMs: 700 } }
    if ((m = p.match(/^\/api\/roas\/clients\/(\w+)(?:\/(.*))?$/))) {
      const [, id, rest] = m
      if (id !== 'aurora') return { status: 404, json: { error: 'Cliente de ejemplo sin datos' } }
      if (!rest && method === 'PATCH') {
        const patch = JSON.parse(body ?? '{}')
        if (patch.settings) auroraSettings = { ...auroraSettings, ...patch.settings }
        return ok({ ok: true }, 500)
      }
      if (!rest) return ok({
        id: 'aurora', name: 'Viajes Aurora', settings: auroraSettings,
        accounts: ROAS_ACCOUNTS.map(a => ({ customerId: a, name: accountName(a), country: COUNTRY_OF(a), market: MARKET_OF[a], currency: 'EUR' })),
        hiddenAccounts: 0, targets: auroraState === 'targets' ? targetsView() : null,
        versions: auroraState === 'targets' ? [{ id: 'v1', fileName: 'objetivos-viajes-aurora.xlsx', uploadedAt: new Date(Date.now() - 3 * DAY).toISOString(), uploadedBy: 'Equipo Paid', active: true }] : [],
      })
      if (rest === 'targets' && method === 'POST') {
        const commit = /name="commit"\r?\n\r?\n1/.test(body ?? '')
        const fileName = body?.match(/filename="([^"]+)"/)?.[1] ?? 'objetivos-viajes-aurora.xlsx'
        if (commit) { auroraState = 'targets'; return { status: 201, json: { versionId: 'v1', preview: previewView(fileName) }, delayMs: 900 } }
        return ok({ preview: previewView(fileName) }, 1200)
      }
      if (auroraState !== 'targets' && /^(analysis|bing|meta|ai)$/.test(rest)) return { status: 409, json: { error: 'Este cliente no tiene objetivos. Importa el Excel en Configuración.' } }
      if (rest === 'analysis') return ok(roasAnalysis(days, 'google'), 900)
      if (rest === 'bing') return ok(roasAnalysis(days, 'bing'), 700)
      if (rest === 'meta') return { status: 409, json: { error: 'Datos de Meta no disponibles en la demo' } }
      if (rest === 'snapshots') return ok({ snapshots: [] })
      if (rest === 'ai') {
        const a = roasAnalysis(30, 'google')
        return ok({ analysis: null, model: 'anthropic/claude-sonnet-5.5', usage: USAGE, alerts: runRoasRules(a as any) }, 1500)
      }
    }

    // Audit
    if (p === '/api/audit/collect') {
      const { customerId, days: d } = JSON.parse(body ?? '{}')
      const data = auditData(customerId, d ?? 30)
      return ok({ data, kpis: auditKpis(data), findings: auditRules(data) }, 1800)
    }
    if (p === '/api/audit/analyze') return ok({ analysis: AUDIT_AI, model: 'anthropic/claude-sonnet-5.5', usage: USAGE }, 2600)
    if (p === '/api/audit/global') return ok({ global: AUDIT_GLOBAL, usage: USAGE }, 1500)

    // Alerts y Config
    if (p === '/api/config') return ok({ configs: [{ campaignName: 'ES | GEN | Cruceros', cpcCeiling: 1.1 }] })

    return { status: 404, json: { error: `Demo: sin datos para ${method} ${p}` } }
  }
}
