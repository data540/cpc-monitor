// ── Cálculos de ROAS Analysis (puros, sin red: testeables) ──
import { campaignType } from './classify'
import {
  CAMPAIGN_TYPES, MARKETS, MARKET_LABEL, TYPE_LABEL,
  type CampaignPerf, type CampaignType, type ClientSettings, type Factor, type FactorSet, type Factors,
  type GroupPerf, type Light, type Market, type RMetrics, type RoasAnalysis, type TargetType,
  type WeekPoint, type Window, type YtdPerf,
} from './types'

// ── Métricas ──
export const emptyM = (): RMetrics => ({ cost: 0, clicks: 0, impressions: 0, conversions: 0, value: 0 })
export const addM = (a: RMetrics, b: RMetrics): RMetrics => ({
  cost: a.cost + b.cost, clicks: a.clicks + b.clicks, impressions: a.impressions + b.impressions,
  conversions: a.conversions + b.conversions, value: a.value + b.value,
})
const toEur = (m: RMetrics, rate: number): RMetrics => ({ ...m, cost: m.cost / rate, value: m.value / rate })
export const roasOf = (m: RMetrics) => (m.cost > 0 ? m.value / m.cost : null)
const div = (a: number, b: number) => (b > 0 ? a / b : null)
export const factorsOf = (m: RMetrics): FactorSet => ({ cr: div(m.conversions, m.clicks), vpc: div(m.value, m.conversions), cpc: div(m.cost, m.clicks) })

// ── Fechas (ISO yyyy-mm-dd, UTC) ──
const DAY = 864e5
export const addDays = (iso: string, n: number) => new Date(Date.parse(iso) + n * DAY).toISOString().slice(0, 10)
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()
const win = (start: string, end: string): Window => ({ start, end, days: Math.round((Date.parse(end) - Date.parse(start)) / DAY) + 1 })

// Ventanas completas hasta ayer: actual, anterior, año anterior (−364 d, mismo día de la semana),
// acumulado del año y últimas 12 semanas completas (lunes-domingo)
export function computeWindows(days: number, today = new Date()) {
  const yesterday = addDays(today.toISOString().slice(0, 10), -1)
  const cur = win(addDays(yesterday, -(days - 1)), yesterday)
  const prev = win(addDays(cur.start, -days), addDays(cur.start, -1))
  const ly = win(addDays(cur.start, -364), addDays(cur.end, -364))
  const ytd = win(`${yesterday.slice(0, 4)}-01-01`, yesterday)
  const lastSunday = addDays(yesterday, -new Date(Date.parse(yesterday)).getUTCDay())
  const weeks = win(addDays(lastSunday, -83), lastSunday)
  return { cur, prev, ly, ytd, weeks }
}

// ── Plan prorrateado ──
export interface PlanRow { year: number; month: number; type: TargetType; investment: number; convValue: number; conversions: number | null; clicks: number | null }
export interface MarketTarget { year: number; market: Market; roas: number; isActual: boolean }
interface PlanSum { inv: number; value: number; conv: number | null; clicks: number | null }

export function makePlan(rows: PlanRow[]) {
  const idx = new Map(rows.map(r => [`${r.year}-${r.month}-${r.type}`, r]))
  // Suma del plan día a día (cada mes repartido a partes iguales entre sus días); null si falta algún mes
  return function sum(type: TargetType, start: string, end: string): PlanSum | null {
    let inv = 0, value = 0, conv: number | null = 0, clicks: number | null = 0
    for (let d = start; d <= end; d = addDays(d, 1)) {
      const y = Number(d.slice(0, 4)), m = Number(d.slice(5, 7))
      const r = idx.get(`${y}-${m}-${type}`)
      if (!r) return null
      const k = 1 / daysIn(y, m)
      inv += r.investment * k
      value += r.convValue * k
      conv = conv === null || r.conversions === null ? null : conv + r.conversions * k
      clicks = clicks === null || r.clicks === null ? null : clicks + r.clicks * k
    }
    return { inv, value, conv, clicks }
  }
}
const planRoas = (p: PlanSum | null) => (p && p.inv > 0 ? p.value / p.inv : null)
const planFactors = (p: PlanSum | null): FactorSet | null =>
  p && p.clicks && p.conv ? { cr: p.conv / p.clicks, vpc: p.value / p.conv, cpc: p.inv / p.clicks } : null

export function marketTarget(markets: MarketTarget[], market: Market, year: number): number | null {
  const rows = markets.filter(m => m.market === market && m.year === year)
  return (rows.find(r => !r.isActual) ?? rows[0])?.roas ?? null
}

// ── Semáforo ──
export function lightOf(pct: number | null, s: Pick<ClientSettings, 'greenAt' | 'amberAt'>): Light {
  if (pct === null) return 'none'
  if (pct >= s.greenAt) return 'green'
  if (pct >= s.amberAt) return 'amber'
  return 'red'
}
// En 7 días, el rojo solo se mantiene si también falla a 14 días (actual + anterior)
function confirm7(light: Light, days: number, roas14: number | null, target14: number | null, s: ClientSettings): Light {
  if (light !== 'red' || days !== 7 || roas14 === null || !target14) return light
  return roas14 / target14 >= s.amberAt ? 'amber' : 'red'
}

// ── Descomposición ROAS = CR × valor/conv ÷ CPC ──
export function decompose(actual: FactorSet, ref: FactorSet, below: boolean): { contrib: Record<Factor, number | null>; main: Factor | null } {
  const ln = (a: number | null, b: number | null) => (a && b ? Math.log(a / b) : null)
  const contrib = { cr: ln(actual.cr, ref.cr), vpc: ln(actual.vpc, ref.vpc), cpc: actual.cpc && ref.cpc ? -Math.log(actual.cpc / ref.cpc) : null }
  let main: Factor | null = null
  if (below) {
    for (const f of ['cr', 'vpc', 'cpc'] as Factor[]) {
      const v = contrib[f]
      if (v !== null && v < 0 && (main === null || v < contrib[main]!)) main = f
    }
  }
  return { contrib, main }
}

function factorsFor(cur: RMetrics, prev: RMetrics, plan: FactorSet | null, target: number | null): Factors {
  const actual = factorsOf(cur), prevF = factorsOf(prev)
  const roas = roasOf(cur)
  const vs: Factors['vs'] = plan ? 'plan' : 'prev'
  const ref = plan ?? prevF
  const refRoas = plan ? target : roasOf(prev)
  const below = roas !== null && refRoas !== null && roas < refRoas
  const { contrib, main } = decompose(actual, ref, below)
  return { actual, plan, prev: prevF, contrib, vs, main }
}

// ── Entrada ──
export interface AccountInput { customerId: string; name: string; currency: string; market: Market }
export interface CampInput {
  id: string; name: string; status: string; channel: string; bidding: string | null; troas: number | null
  cur: RMetrics; prev: RMetrics; ly: RMetrics; ytd: RMetrics
  isShare: number | null; isLostBudget: number | null; isLostRank: number | null
}
export interface AccountDataInput {
  customerId: string
  campaigns: CampInput[]
  weeks: { campaignId: string; name: string; channel: string; week: string; m: RMetrics }[]
  unavailable: string[]
}
export interface AnalysisInput {
  days: number
  windows: ReturnType<typeof computeWindows>
  accounts: AccountInput[]
  data: Record<string, AccountDataInput | { error: string }>
  plan: PlanRow[]
  markets: MarketTarget[]
  settings: ClientSettings
  fx: (currency: string, start: string, end: string) => number | null
  partial: boolean
  warnings?: string[]
  campaignsVsTotal?: boolean // campañas contra el objetivo total (canales sin objetivo por tipo, como Meta)
}

export function analyze(input: AnalysisInput): RoasAnalysis {
  const { days, windows: w, settings: s, fx } = input
  const plan = makePlan(input.plan)
  const year = Number(w.cur.end.slice(0, 4))
  const warnings = [...(input.warnings ?? [])]
  const excluded = { n: 0, cost: 0 }

  // Agregados EUR por grupo
  type Agg = { cur: RMetrics; prev: RMetrics; ly: RMetrics; ytd: RMetrics; n: number }
  const newAgg = (): Agg => ({ cur: emptyM(), prev: emptyM(), ly: emptyM(), ytd: emptyM(), n: 0 })
  const total = newAgg()
  const byType = new Map<CampaignType, Agg>(CAMPAIGN_TYPES.map(t => [t, newAgg()]))
  const byMarket = new Map<Market, Agg>(MARKETS.map(m => [m, newAgg()]))
  const matrix = new Map<string, RMetrics>()
  const weekAgg = new Map<string, { total: RMetrics } & Record<CampaignType, RMetrics>>()
  type Pending = Omit<CampaignPerf, 'share' | 'light' | 'pct' | 'target'> & { cur: RMetrics; prev: RMetrics }
  const pending: Pending[] = []
  const accountsOut: RoasAnalysis['accounts'] = []

  for (const acc of input.accounts) {
    const d = input.data[acc.customerId]
    if (!d || 'error' in d) {
      accountsOut.push({ ...acc, ok: false, unavailable: [] })
      warnings.push(`${acc.name}: ${d && 'error' in d ? d.error : 'sin datos'}`)
      continue
    }
    accountsOut.push({ ...acc, ok: true, unavailable: d.unavailable })
    if (d.unavailable.length) warnings.push(`${acc.name}: no disponible ${d.unavailable.join(', ')}`)

    const rate = {
      cur: fx(acc.currency, w.cur.start, w.cur.end), prev: fx(acc.currency, w.prev.start, w.prev.end),
      ly: fx(acc.currency, w.ly.start, w.ly.end), ytd: fx(acc.currency, w.ytd.start, w.ytd.end),
      weeks: fx(acc.currency, w.weeks.start, w.weeks.end),
    }
    if (Object.values(rate).some(r => r === null)) {
      warnings.push(`${acc.name}: sin tipo de cambio ${acc.currency}→EUR; se excluye de los totales`)
      continue
    }

    for (const c of d.campaigns) {
      const type = campaignType(c.name, c.channel, s)
      if (!type) {
        if (c.cur.cost > 0 || c.cur.value > 0) { excluded.n++; excluded.cost += toEur(c.cur, rate.cur!).cost }
        continue
      }
      const eur = { cur: toEur(c.cur, rate.cur!), prev: toEur(c.prev, rate.prev!), ly: toEur(c.ly, rate.ly!), ytd: toEur(c.ytd, rate.ytd!) }
      for (const a of [total, byType.get(type)!, byMarket.get(acc.market)!]) {
        a.cur = addM(a.cur, eur.cur); a.prev = addM(a.prev, eur.prev); a.ly = addM(a.ly, eur.ly); a.ytd = addM(a.ytd, eur.ytd)
        if (c.cur.impressions > 0) a.n++
      }
      const mk = `${type}:${acc.market}`
      matrix.set(mk, addM(matrix.get(mk) ?? emptyM(), eur.cur))

      if (c.cur.cost > 0 || c.cur.value > 0) {
        const f = factorsOf(c.cur)
        pending.push({
          id: c.id, accountId: acc.customerId, accountName: acc.name, currency: acc.currency,
          name: c.name, type, market: acc.market, status: c.status, channel: c.channel, bidding: c.bidding, troas: c.troas,
          cost: c.cur.cost, value: c.cur.value, clicks: c.cur.clicks, conversions: c.cur.conversions,
          costEur: eur.cur.cost, valueEur: eur.cur.value,
          roas: roasOf(c.cur), roasPrev: roasOf(c.prev), roasLy: roasOf(c.ly),
          cr: f.cr, vpc: f.vpc, cpc: f.cpc,
          isShare: c.isShare, isLostBudget: c.isLostBudget, isLostRank: c.isLostRank,
          cur: c.cur, prev: c.prev,
        })
      }
    }

    const names = new Map(d.campaigns.map(c => [c.id, c]))
    for (const wr of d.weeks) {
      const meta = names.get(wr.campaignId)
      const type = campaignType(meta?.name ?? wr.name, meta?.channel ?? wr.channel, s)
      if (!type) continue
      const e = toEur(wr.m, rate.weeks!)
      const a = weekAgg.get(wr.week) ?? { total: emptyM(), MARCA: emptyM(), GENERICAS: emptyM(), DEMAND_GEN: emptyM() }
      a.total = addM(a.total, e)
      a[type] = addM(a[type], e)
      weekAgg.set(wr.week, a)
    }
  }

  if (excluded.n) warnings.push(`${excluded.n} campañas excluidas por las reglas del cliente (${(s.excludeKeywords ?? []).join(', ')}): ${Math.round(excluded.cost).toLocaleString('es-ES')} € en el periodo, fuera de tipos y del total.`)

  // Objetivos prorrateados
  const wide = { start: w.prev.start, end: w.cur.end } // 14 días para confirmar el rojo a 7 días
  const typeTarget = (t: TargetType) => planRoas(plan(t, w.cur.start, w.cur.end))
  const typeTarget14 = (t: TargetType) => planRoas(plan(t, wide.start, wide.end))
  if (typeTarget('TOTAL') === null) warnings.push(`No hay plan mensual para ${w.cur.start} → ${w.cur.end}: importa los objetivos de ${year}.`)

  const group = (key: string, label: string, a: Agg, target: number | null, target14: number | null, planF: FactorSet | null, planCost: number | null = null): GroupPerf => {
    const roas = roasOf(a.cur)
    const pct = roas !== null && target ? roas / target : null
    const light = confirm7(lightOf(pct, s), days, roasOf(addM(a.cur, a.prev)), target14, s)
    return {
      key, label, campaigns: a.n, cur: a.cur, prev: a.prev, ly: a.ly,
      roas, roasPrev: roasOf(a.prev), roasLy: roasOf(a.ly), target, pct, light, planCost,
      factors: factorsFor(a.cur, a.prev, planF, target),
    }
  }

  const totalPerf = group('TOTAL', 'Total', total, typeTarget('TOTAL'), typeTarget14('TOTAL'), planFactors(plan('TOTAL', w.cur.start, w.cur.end)), plan('TOTAL', w.cur.start, w.cur.end)?.inv ?? null)
  const typePerf = CAMPAIGN_TYPES.map(t => group(t, TYPE_LABEL[t], byType.get(t)!, typeTarget(t), typeTarget14(t), planFactors(plan(t, w.cur.start, w.cur.end)), plan(t, w.cur.start, w.cur.end)?.inv ?? null))
  const marketPerf = MARKETS.map(m => {
    const t = marketTarget(input.markets, m, year)
    return group(m, MARKET_LABEL[m], byMarket.get(m)!, t, t, null)
  })

  // Campañas: objetivo de su tipo, peso en la inversión del tipo y semáforo
  const campaigns: CampaignPerf[] = pending.map(({ cur, prev, ...c }) => {
    // Con campaignsVsTotal (Meta), cada campaña se compara con el objetivo del canal y su peso es sobre el total
    const ref: TargetType = input.campaignsVsTotal ? 'TOTAL' : c.type
    const target = typeTarget(ref)
    const typeCost = input.campaignsVsTotal ? total.cur.cost : byType.get(c.type)!.cur.cost
    const share = typeCost > 0 ? c.costEur / typeCost : null
    const pct = c.roas !== null && target ? c.roas / target : null
    let light = confirm7(lightOf(pct, s), days, roasOf(addM(cur, prev)), typeTarget14(ref), s)
    // Insuficiente solo si tiene pocas conversiones Y poco peso en su tipo
    const fewConv = c.conversions < (s.minConversions ?? 0)
    if (c.costEur <= 0 || (fewConv && share !== null && share < s.minSpendShare)) light = 'insufficient'
    return { ...c, target, pct, share, light }
  }).sort((a, b) => b.costEur - a.costEur)

  // Acumulado del año y ROAS necesario para cerrar en objetivo
  const ytdAgg: Record<TargetType, RMetrics> = { TOTAL: total.ytd, MARCA: byType.get('MARCA')!.ytd, GENERICAS: byType.get('GENERICAS')!.ytd, DEMAND_GEN: byType.get('DEMAND_GEN')!.ytd }
  const ytd: YtdPerf[] = (['TOTAL', ...CAMPAIGN_TYPES] as TargetType[]).map(t => {
    const a = ytdAgg[t]
    const toDate = plan(t, w.ytd.start, w.ytd.end)
    const full = plan(t, `${year}-01-01`, `${year}-12-31`)
    const roas = roasOf(a)
    const targetToDate = planRoas(toDate)
    const restInv = full && toDate ? full.inv - toDate.inv : 0
    // ROAS que hace falta con la inversión pendiente del plan para cerrar el año en el ROAS objetivo anual:
    // (ROAS objetivo × (inversión real acumulada + inversión pendiente) − valor acumulado) / inversión pendiente
    const annualRoas = planRoas(full)
    const requiredRest = !input.partial && annualRoas !== null && restInv > 0 ? (annualRoas * (a.cost + restInv) - a.value) / restInv : null
    const pct = roas !== null && targetToDate ? roas / targetToDate : null
    return { type: t, cost: a.cost, value: a.value, roas, targetToDate, planCostToDate: toDate?.inv ?? null, annualTarget: planRoas(full), requiredRest, pct, light: lightOf(pct, s) }
  })
  if (input.partial) warnings.push('Alcance parcial (no todas las cuentas del cliente): no se calcula el ROAS necesario para el resto del año.')

  // Serie semanal (últimas 12 semanas completas)
  const weekly: WeekPoint[] = []
  for (let wk = w.weeks.start; wk <= w.weeks.end; wk = addDays(wk, 7)) {
    const a = weekAgg.get(wk)
    weekly.push({
      week: wk,
      roas: a ? roasOf(a.total) : null,
      target: planRoas(plan('TOTAL', wk, addDays(wk, 6))),
      byType: { MARCA: a ? roasOf(a.MARCA) : null, GENERICAS: a ? roasOf(a.GENERICAS) : null, DEMAND_GEN: a ? roasOf(a.DEMAND_GEN) : null },
    })
  }

  return {
    generatedAt: new Date().toISOString(),
    year,
    windows: { cur: w.cur, prev: w.prev, ly: w.ly, ytd: w.ytd },
    total: totalPerf, byType: typePerf, byMarket: marketPerf,
    matrix: CAMPAIGN_TYPES.flatMap(t => MARKETS.map(m => {
      const x = matrix.get(`${t}:${m}`) ?? emptyM()
      return { type: t, market: m, cost: x.cost, value: x.value, roas: roasOf(x) }
    })),
    campaigns, ytd, weekly,
    accounts: accountsOut,
    partial: input.partial,
    warnings,
  }
}
