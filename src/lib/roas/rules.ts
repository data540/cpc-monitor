// ── Alertas automáticas de ROAS Analysis (puras) ──
import { fmtPct } from '@/lib/cpa/metrics'
import { TYPE_LABEL, type GroupPerf, type RoasAnalysis } from './types'

export type RoasAlertLevel = 'critical' | 'warning' | 'info'
export interface RoasAlert {
  id: string; level: RoasAlertLevel; title: string; description: string
  group?: string; campaign?: string; value?: string
}

export const ROAS_RULES = {
  weeklyDrop: 0.15,          // caída semana a semana del ROAS total
  paceTolerance: 0.15,       // ritmo de inversión fuera de plan ±15 %
  yearAtRisk: 1.2,           // ROAS necesario resto del año > 120 % del objetivo anual
  redCampaignShare: 0.05,    // campaña en rojo con ≥ 5 % de la inversión de su tipo
  maxCampaignAlerts: 10,
}

const r1 = (n: number | null) => (n === null ? '—' : n.toLocaleString('es-ES', { maximumFractionDigits: n >= 100 ? 0 : 1 }))

function groupAlert(g: GroupPerf, scope: string, days: number): RoasAlert | null {
  if (g.light !== 'red' && g.light !== 'amber') return null
  const red = g.light === 'red'
  return {
    id: `group-${g.key}`, level: red ? 'critical' : 'warning', group: g.label,
    title: `${scope} ${g.label}: ROAS ${r1(g.roas)} ${red ? 'por debajo del' : 'cerca del'} objetivo (${r1(g.target)})`,
    description: `En los últimos ${days} días alcanza el ${fmtPct(g.pct, 0)} del objetivo${g.factors.main ? `; el factor que más resta es ${g.factors.main === 'cr' ? 'la tasa de conversión' : g.factors.main === 'vpc' ? 'el valor por conversión' : 'el CPC'}` : ''}.`,
    value: fmtPct(g.pct, 0),
  }
}

export function runRoasRules(a: RoasAnalysis): RoasAlert[] {
  const out: RoasAlert[] = []
  const days = a.windows.cur.days

  for (const g of [a.total, ...a.byType]) { const x = groupAlert(g, g.key === 'TOTAL' ? 'ROAS' : 'Tipo', days); if (x) out.push(x) }
  for (const g of a.byMarket) { const x = groupAlert(g, 'Mercado', days); if (x) out.push(x) }

  // Caída semanal del total (última semana completa frente a la anterior)
  const wk = a.weekly.filter(w => w.roas !== null)
  if (wk.length >= 2) {
    const last = wk[wk.length - 1], prev = wk[wk.length - 2]
    const d = (last.roas! - prev.roas!) / prev.roas!
    if (d <= -ROAS_RULES.weeklyDrop) out.push({
      id: 'weekly-drop', level: 'warning', value: fmtPct(d, 0),
      title: `El ROAS total cae un ${fmtPct(-d, 0)} en la última semana`,
      description: `Semana del ${last.week}: ${r1(last.roas)} frente a ${r1(prev.roas)} la semana anterior (objetivo de la semana ${r1(last.target)}).`,
    })
  }

  // Ritmo de inversión frente al plan (solo con todas las cuentas: el plan es del cliente completo)
  if (!a.partial) {
    for (const g of [a.total, ...a.byType]) {
      if (!g.planCost || g.planCost <= 0) continue
      const pace = g.cur.cost / g.planCost - 1
      if (Math.abs(pace) >= ROAS_RULES.paceTolerance) out.push({
        id: `pace-${g.key}`, level: 'info', group: g.label, value: fmtPct(pace, 0),
        title: `${g.label}: inversión ${pace > 0 ? 'por encima' : 'por debajo'} del plan (${pace > 0 ? '+' : ''}${fmtPct(pace, 0)})`,
        description: `Se han invertido ${Math.round(g.cur.cost).toLocaleString('es-ES')} € frente a ${Math.round(g.planCost).toLocaleString('es-ES')} € del plan en ${days} días.`,
      })
    }
    // Año en riesgo
    for (const y of a.ytd) {
      if (y.requiredRest === null || !y.annualTarget) continue
      if (y.requiredRest > y.annualTarget * ROAS_RULES.yearAtRisk) out.push({
        id: `year-${y.type}`, level: 'critical', group: TYPE_LABEL[y.type], value: r1(y.requiredRest),
        title: `${TYPE_LABEL[y.type]}: el objetivo anual está en riesgo`,
        description: `Para cerrar ${a.year} en ${r1(y.annualTarget)} hace falta un ROAS de ${r1(y.requiredRest)} el resto del año (acumulado actual ${r1(y.roas)}).`,
      })
    }
  }

  // Campañas en rojo con peso relevante en su tipo
  const reds = a.campaigns
    .filter(c => c.light === 'red' && (c.share ?? 0) >= ROAS_RULES.redCampaignShare)
    .sort((x, y) => (y.share ?? 0) - (x.share ?? 0))
    .slice(0, ROAS_RULES.maxCampaignAlerts)
  for (const c of reds) out.push({
    id: `camp-${c.accountId}-${c.id}`, level: 'warning', campaign: c.name, group: TYPE_LABEL[c.type], value: fmtPct(c.pct, 0),
    title: `Campaña por debajo del objetivo de ${TYPE_LABEL[c.type]}: ROAS ${r1(c.roas)} (obj. ${r1(c.target)})`,
    description: `${c.accountName} · ${fmtPct(c.share, 0)} de la inversión de ${TYPE_LABEL[c.type]}. ${c.isLostRank && c.isLostRank > 0.3 ? `Pierde un ${fmtPct(c.isLostRank, 0)} de impresiones por ranking.` : ''}`.trim(),
  })

  const order = { critical: 0, warning: 1, info: 2 }
  return out.sort((x, y) => order[x.level] - order[y.level])
}
