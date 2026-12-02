// ── Bing (Microsoft Ads) desde la hoja de Google que exporta el script del cliente ──
// Hoja: una fila por cuenta, día y campaña (Cuenta, Fecha, Campaña, Impresiones, Clics, Gasto, Conversiones, Revenue), en EUR.
// Se analiza con el mismo motor que Google Ads; el objetivo es el ROAS anual del canal (hoja «META y BING» del Excel).
import { addDays, addM, emptyM, type AccountDataInput, type AccountInput, type CampInput, type MarketTarget, type PlanRow } from './analysis'
import { countryFromAccountName, marketFromCountry } from './classify'
import { MARKETS, type ClientSettings, type RMetrics } from './types'

export interface BingRow {
  account: string; date: string; campaign: string
  impressions: number; clicks: number; cost: number; conversions: number; value: number
}

const norm = (s: unknown) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()

// "1.234,56 €" → 1234.56; los números ya vienen como number con UNFORMATTED_VALUE
function num(v: unknown): number {
  if (typeof v === 'number') return isFinite(v) ? v : 0
  const s = String(v ?? '').replace(/[€$\s]/g, '')
  if (!s) return 0
  const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s)
  return isFinite(n) ? n : 0
}

// dd/mm/yyyy, yyyy-mm-dd o número de serie de Sheets → yyyy-mm-dd
function isoDate(v: unknown): string | null {
  if (typeof v === 'number') return new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5).toISOString().slice(0, 10)
  const s = String(v ?? '').trim()
  let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null
}

const COLS = { account: 'cuenta', date: 'fecha', campaign: 'campana', impressions: 'impresiones', clicks: 'clics', cost: 'gasto', conversions: 'conversiones', value: 'revenue' } as const

export function parseBingSheet(values: unknown[][]): { rows: BingRow[]; skipped: number } {
  const header = (values[0] ?? []).map(norm)
  const idx = Object.fromEntries(Object.entries(COLS).map(([k, h]) => [k, header.indexOf(h)])) as Record<keyof typeof COLS, number>
  const missing = Object.entries(idx).filter(([, i]) => i < 0).map(([k]) => COLS[k as keyof typeof COLS])
  if (missing.length) throw new Error(`La hoja de Bing no tiene las columnas: ${missing.join(', ')}`)
  const rows: BingRow[] = []
  let skipped = 0
  for (const r of values.slice(1)) {
    const date = isoDate(r[idx.date])
    const account = String(r[idx.account] ?? '').trim(), campaign = String(r[idx.campaign] ?? '').trim()
    if (!date || !account || !campaign) { skipped++; continue }
    rows.push({
      account, date, campaign,
      impressions: num(r[idx.impressions]), clicks: num(r[idx.clicks]), cost: num(r[idx.cost]),
      conversions: num(r[idx.conversions]), value: num(r[idx.value]),
    })
  }
  return { rows, skipped }
}

// "AirEuropa AR (F1233PBJ)" → id F1233PBJ, país AR (USA → US)
export function bingAccount(name: string, s: Pick<ClientSettings, 'americasCountries'>): AccountInput {
  const id = name.match(/\(([^)]+)\)\s*$/)?.[1] ?? name
  const raw = countryFromAccountName(name.replace(/\s*\([^)]*\)\s*$/, ''))
  const country = raw === 'USA' ? 'US' : raw
  return { customerId: id, name, currency: 'EUR', market: marketFromCountry(country, s) }
}

type Win = { start: string; end: string }
const inW = (d: string, w: Win) => d >= w.start && d <= w.end
const toM = (r: BingRow): RMetrics => ({ cost: r.cost, clicks: r.clicks, impressions: r.impressions, conversions: r.conversions, value: r.value })
const mondayOf = (d: string) => addDays(d, -((new Date(Date.parse(d)).getUTCDay() + 6) % 7))

// Filas → entrada del motor de análisis (cuentas y campañas con sus ventanas)
// accountOf: cómo se convierte la columna «cuenta» de la fila en cuenta del análisis (Bing por defecto; Meta usa el país)
export function buildBingInput(rows: BingRow[], w: { cur: Win; prev: Win; ly: Win; ytd: Win; weeks: Win }, s: ClientSettings,
  accountOf: (account: string) => AccountInput = name => bingAccount(name, s)) {
  const accounts = new Map<string, AccountInput>()
  const camps = new Map<string, Map<string, CampInput>>()
  const weeks = new Map<string, Map<string, AccountDataInput['weeks'][number]>>()

  for (const r of rows) {
    const acc = accounts.get(r.account) ?? accountOf(r.account)
    accounts.set(r.account, acc)
    const m = toM(r)
    const byCamp = camps.get(acc.customerId) ?? new Map<string, CampInput>()
    camps.set(acc.customerId, byCamp)
    let c = byCamp.get(r.campaign)
    if (!c) {
      c = { id: `${acc.customerId}:${r.campaign}`, name: r.campaign, status: '', channel: '', bidding: null, troas: null,
        cur: emptyM(), prev: emptyM(), ly: emptyM(), ytd: emptyM(), isShare: null, isLostBudget: null, isLostRank: null }
      byCamp.set(r.campaign, c)
    }
    if (inW(r.date, w.cur)) c.cur = addM(c.cur, m)
    if (inW(r.date, w.prev)) c.prev = addM(c.prev, m)
    if (inW(r.date, w.ly)) c.ly = addM(c.ly, m)
    if (inW(r.date, w.ytd)) c.ytd = addM(c.ytd, m)
    if (inW(r.date, w.weeks)) {
      const wk = mondayOf(r.date)
      const byWeek = weeks.get(acc.customerId) ?? new Map()
      weeks.set(acc.customerId, byWeek)
      const k = `${r.campaign}|${wk}`
      const e = byWeek.get(k) ?? { campaignId: c.id, name: r.campaign, channel: '', week: wk, m: emptyM() }
      e.m = addM(e.m, m)
      byWeek.set(k, e)
    }
  }

  const data: Record<string, AccountDataInput> = {}
  for (const a of Array.from(accounts.values())) {
    data[a.customerId] = {
      customerId: a.customerId,
      campaigns: Array.from(camps.get(a.customerId)?.values() ?? []).filter(c => c.cur.cost + c.prev.cost + c.ly.cost + c.ytd.cost + c.cur.value > 0),
      weeks: Array.from(weeks.get(a.customerId)?.values() ?? []),
      unavailable: [],
    }
  }
  return { accounts: Array.from(accounts.values()).sort((a, b) => a.name.localeCompare(b.name)), data }
}

// Objetivo anual del canal → plan mensual TOTAL (repartido por días del año) para el motor de análisis
export function channelPlan(targets: { year: number; investment: number; convValue: number }[]): PlanRow[] {
  return targets.flatMap(t => {
    const daysYear = (Date.UTC(t.year + 1, 0, 1) - Date.UTC(t.year, 0, 1)) / 864e5
    return Array.from({ length: 12 }, (_, i) => {
      const k = new Date(Date.UTC(t.year, i + 1, 0)).getUTCDate() / daysYear
      return { year: t.year, month: i + 1, type: 'TOTAL' as const, investment: t.investment * k, convValue: t.convValue * k, conversions: null, clicks: null }
    })
  })
}

// El objetivo anual del canal también sirve de referencia para cada mercado (el Excel no tiene desglose)
// ROAS = valor / inversión del Excel (igual que el total; la columna ROAS del Excel viene redondeada)
export function channelMarketTargets(targets: { year: number; roas: number; investment: number; convValue: number }[]): MarketTarget[] {
  return targets.flatMap(t => MARKETS.map(market => ({ year: t.year, market, roas: t.investment > 0 ? t.convValue / t.investment : t.roas, isActual: false })))
}
