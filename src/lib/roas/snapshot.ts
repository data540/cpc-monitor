// ── Foto semanal del ROAS (historial) ──
// buildSnapshot es pura; saveWeeklySnapshot (servidor) calcula la semana anterior (lunes-domingo) y la guarda.
import type { RoasAlert } from './rules'
import type { CampaignType, GroupPerf, Light, Market, RoasAnalysis, TargetType } from './types'

export interface SnapGroup {
  key: string; label: string
  roas: number | null; target: number | null; pct: number | null; light: Light
  roasPrev: number | null; roasLy: number | null; cost: number; value: number
}
export interface SnapshotData {
  week: { start: string; end: string }
  generatedAt: string
  partial: boolean
  total: SnapGroup
  byType: SnapGroup[]
  byMarket: SnapGroup[]
  ytd: { type: TargetType; roas: number | null; targetToDate: number | null; annualTarget: number | null; requiredRest: number | null; light: Light }[]
  campaigns: { red: number; amber: number; green: number; insufficient: number }
  worst: { name: string; account: string; type: CampaignType; market: Market; cost: number; roas: number | null; target: number | null; pct: number | null }[]
  alerts: { level: RoasAlert['level']; title: string }[]
  // Otros canales de la misma semana (sin alertas); error si no se pudo leer el canal
  channels?: Partial<Record<SnapChannel, SnapshotData>>
  channelErrors?: Partial<Record<SnapChannel, string>>
}
export type SnapChannel = 'bing' | 'meta'

const g = (x: GroupPerf): SnapGroup => ({
  key: x.key, label: x.label, roas: x.roas, target: x.target, pct: x.pct, light: x.light,
  roasPrev: x.roasPrev, roasLy: x.roasLy, cost: x.cur.cost, value: x.cur.value,
})

export function buildSnapshot(a: RoasAnalysis, alerts: RoasAlert[]): SnapshotData {
  const count = (l: Light) => a.campaigns.filter(c => c.light === l).length
  return {
    week: { start: a.windows.cur.start, end: a.windows.cur.end },
    generatedAt: new Date().toISOString(),
    partial: a.partial,
    total: g(a.total),
    byType: a.byType.map(g),
    byMarket: a.byMarket.map(g),
    ytd: a.ytd.map(y => ({ type: y.type, roas: y.roas, targetToDate: y.targetToDate, annualTarget: y.annualTarget, requiredRest: y.requiredRest, light: y.light })),
    campaigns: { red: count('red'), amber: count('amber'), green: count('green'), insufficient: count('insufficient') },
    worst: a.campaigns.filter(c => c.light === 'red').sort((x, y) => y.costEur - x.costEur).slice(0, 10)
      .map(c => ({ name: c.name, account: c.accountName, type: c.type, market: c.market, cost: c.costEur, roas: c.roas, target: c.target, pct: c.pct })),
    alerts: alerts.map(x => ({ level: x.level, title: x.title })),
  }
}

// Lunes de la semana completa anterior a "hoy" (UTC) y su domingo
export function lastCompleteWeek(today = new Date()): { start: string; end: string } {
  const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()))
  const dow = (d.getUTCDay() + 6) % 7 // 0 = lunes
  const thisMonday = new Date(d.getTime() - dow * 864e5)
  const start = new Date(thisMonday.getTime() - 7 * 864e5)
  const end = new Date(thisMonday.getTime() - 864e5)
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) }
}
