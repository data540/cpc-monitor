// ── Informe HTML de ROAS Analysis (autocontenido, diseño neutro; puro) ──
import { formatUsage, type AiUsage } from '@/lib/ai/usage'
import type { RoasAiAnalysis } from './ai'
import type { RoasAlert } from './rules'
import { MARKET_LABEL, TYPE_LABEL, type GroupPerf, type Light, type RoasAnalysis } from './types'

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
const roas = (n: number | null | undefined) => (n === null || n === undefined || !isFinite(n) ? '—' : n.toLocaleString('es-ES', { maximumFractionDigits: n >= 100 ? 1 : 2 }))
const pct = (n: number | null | undefined) => (n === null || n === undefined || !isFinite(n) ? '—' : `${Math.round(n * 100).toLocaleString('es-ES')} %`)
const eur = (n: number | null | undefined) => (n === null || n === undefined || !isFinite(n) ? '—' : `${Math.round(n).toLocaleString('es-ES')} €`)
const delta = (cur: number | null, base: number | null) => {
  if (cur === null || base === null || base === 0) return ''
  const d = (cur - base) / base
  return `<span style="color:${d >= 0 ? '#15803d' : '#b91c1c'}">${d >= 0 ? '▲' : '▼'} ${pct(Math.abs(d))}</span>`
}

const LIGHT: Record<Light, { label: string; color: string; bg: string }> = {
  green: { label: 'Cumple', color: '#15803d', bg: '#f0fdf4' },
  amber: { label: 'En riesgo', color: '#b45309', bg: '#fffbeb' },
  red: { label: 'No cumple', color: '#b91c1c', bg: '#fef2f2' },
  insufficient: { label: 'Datos insuficientes', color: '#64748b', bg: '#f8fafc' },
  none: { label: 'Sin objetivo', color: '#64748b', bg: '#f8fafc' },
}
const pill = (l: Light) => `<span class="pill" style="color:${LIGHT[l].color};border-color:${LIGHT[l].color}">${LIGHT[l].label}</span>`
const LEVEL = { critical: { label: 'Crítico', color: '#b91c1c', bg: '#fef2f2' }, warning: { label: 'Aviso', color: '#b45309', bg: '#fffbeb' }, info: { label: 'Info', color: '#0369a1', bg: '#f0f9ff' } }
const PRIO = { alta: 0, media: 1, baja: 2 }

function card(g: GroupPerf) {
  const l = LIGHT[g.light]
  return `<div class="kpi" style="background:${l.bg};border-color:${l.color}55">
    <div class="kl">${esc(g.label)} ${pill(g.light)}</div>
    <div class="kv">${roas(g.roas)} <span class="sub">obj. ${roas(g.target)} · ${pct(g.pct)}</span></div>
    <div class="sub">${delta(g.roas, g.roasPrev)} vs anterior · ${delta(g.roas, g.roasLy)} vs año anterior</div>
    <div class="sub">Inversión ${eur(g.cur.cost)} · Valor ${eur(g.cur.value)}</div>
  </div>`
}

export interface RoasReport {
  clientName: string
  analysis: RoasAnalysis
  alerts: RoasAlert[]
  ai?: RoasAiAnalysis | null
  model?: string | null
  usage?: AiUsage | null
}

export function renderRoasReportHtml(r: RoasReport): string {
  const a = r.analysis, ai = r.ai
  const generated = new Date().toLocaleString('es-ES', { dateStyle: 'long', timeStyle: 'short' })
  const scoreColor = ai ? (ai.score >= 80 ? '#15803d' : ai.score >= 60 ? '#b45309' : '#b91c1c') : ''

  const ytdRows = a.ytd.map(y => `<tr><td><strong>${TYPE_LABEL[y.type]}</strong></td><td class="n">${roas(y.roas)}</td><td class="n">${roas(y.targetToDate)}</td>
    <td class="n">${roas(y.annualTarget)}</td><td class="n">${y.requiredRest === null ? '—' : y.requiredRest <= 0 ? 'ya alcanzado' : roas(y.requiredRest)}</td><td>${pill(y.light)}</td></tr>`).join('')

  const reds = a.campaigns.filter(c => c.light === 'red' || c.light === 'amber').sort((x, y) => y.costEur - x.costEur).slice(0, 25)
  const campRows = reds.map(c => `<tr><td><strong>${esc(c.name)}</strong><div class="sub">${esc(c.accountName)} · ${TYPE_LABEL[c.type]} · ${MARKET_LABEL[c.market]}</div></td>
    <td>${pill(c.light)}</td><td class="n">${eur(c.costEur)}</td><td class="n">${roas(c.roas)}</td><td class="n">${roas(c.target)}</td><td class="n">${pct(c.pct)}</td><td class="n">${pct(c.share)}</td></tr>`).join('')

  const alertsHtml = r.alerts.length ? r.alerts.map(x => `<div class="alert" style="background:${LEVEL[x.level].bg};border-color:${LEVEL[x.level].color}55">
    <span class="pill" style="color:${LEVEL[x.level].color};border-color:${LEVEL[x.level].color}">${LEVEL[x.level].label}</span> <strong>${esc(x.title)}</strong>
    ${x.campaign ? `<div class="sub">${esc(x.campaign)}</div>` : ''}<div>${esc(x.description)}</div></div>`).join('') : '<p class="muted">Sin alertas automáticas.</p>'

  const aiHtml = ai ? `
  <section><h2>Diagnóstico del experto</h2>
    <div class="score"><div class="sv" style="color:${scoreColor}">${ai.score}</div><div class="muted">Salud del ROAS frente a objetivo (0-100)</div></div>
    <p class="summary">${esc(ai.summary)}</p>
    <h3>Perspectiva de cierre del año</h3><p>${esc(ai.yearOutlook)}</p>
  </section>
  ${ai.offTrack.length ? `<section><h2>Campañas que no cumplen</h2><table><thead><tr><th>Campaña</th><th>Desviación</th><th>Causa</th><th>Acción</th></tr></thead><tbody>
    ${ai.offTrack.map(x => `<tr><td><strong>${esc(x.campaign)}</strong><div class="sub">${esc(x.account)}</div></td><td>${esc(x.gap)}</td><td>${esc(x.cause)}</td><td>${esc(x.action)}</td></tr>`).join('')}
  </tbody></table></section>` : ''}
  ${ai.onTrack.length ? `<section><h2>Campañas que cumplen</h2><ul>${ai.onTrack.map(x => `<li><strong>${esc(x.campaign)}</strong> (${esc(x.account)}): ${esc(x.note)}</li>`).join('')}</ul></section>` : ''}
  ${ai.kpis.length ? `<section><h2>KPIs que explican el ROAS</h2><table><thead><tr><th>KPI</th><th>Hallazgo</th><th>Impacto</th></tr></thead><tbody>
    ${ai.kpis.map(k => `<tr><td><strong>${esc(k.kpi)}</strong></td><td>${esc(k.finding)}</td><td><span class="pill prio-${k.impact}">${k.impact}</span></td></tr>`).join('')}
  </tbody></table></section>` : ''}
  ${ai.actions.length ? `<section><h2>Qué hacer para llegar al objetivo</h2><table><thead><tr><th>Prioridad</th><th>Acción</th><th>Ámbito</th><th>Impacto esperado</th><th>Confianza</th></tr></thead><tbody>
    ${[...ai.actions].sort((x, y) => PRIO[x.priority] - PRIO[y.priority]).map(x => `<tr><td><span class="pill prio-${x.priority}">${x.priority}</span></td>
      <td><strong>${esc(x.title)}</strong><div>${esc(x.action)}</div></td><td>${esc(x.scope)}</td><td>${esc(x.expectedImpact)}</td><td>${x.confidence}</td></tr>`).join('')}
  </tbody></table></section>` : ''}
  ${ai.doNotTouch.length ? `<section><h2>Qué no tocar por ahora</h2><ul>${ai.doNotTouch.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>` : ''}
  ` : '<section><p class="muted">Este informe no incluye análisis de IA.</p></section>'

  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>ROAS Analysis · ${esc(r.clientName)}</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 14px/1.55 -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1e293b; background: #f8fafc; }
  .wrap { max-width: 1080px; margin: 0 auto; padding: 32px 20px 64px; }
  header { border-bottom: 2px solid #e2e8f0; padding-bottom: 16px; margin-bottom: 24px; }
  h1 { font-size: 24px; margin: 0 0 4px; } h2 { font-size: 18px; margin: 0 0 12px; } h3 { font-size: 15px; margin: 16px 0 8px; }
  section { background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 20px; margin-bottom: 20px; }
  .muted, .sub { color: #64748b; } .sub { font-size: 12px; }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; } .kpis.k3 { grid-template-columns: repeat(3, 1fr); margin-top: 12px; }
  .kpi { border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; }
  .kl { font-size: 12px; color: #64748b; display: flex; justify-content: space-between; gap: 6px; } .kv { font-size: 22px; font-weight: 700; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { text-align: left; padding: 8px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
  th { font-size: 12px; color: #64748b; font-weight: 600; } .n { text-align: right; white-space: nowrap; }
  .pill { display: inline-block; font-size: 11px; font-weight: 600; border: 1px solid; border-radius: 999px; padding: 1px 8px; text-transform: capitalize; white-space: nowrap; }
  .prio-alta { color: #b91c1c; } .prio-media { color: #b45309; } .prio-baja { color: #0369a1; }
  .alert { border: 1px solid; border-radius: 8px; padding: 10px 12px; margin-bottom: 8px; }
  .score { display: flex; gap: 16px; align-items: center; margin-bottom: 12px; } .sv { font-size: 44px; font-weight: 800; line-height: 1; }
  .summary { font-size: 15px; }
  footer { color: #94a3b8; font-size: 12px; text-align: center; margin-top: 24px; }
  @media (max-width: 720px) { .kpis, .kpis.k3 { grid-template-columns: 1fr; } table { font-size: 12px; } }
  @media print { body { background: #fff; } section { break-inside: avoid; border-color: #cbd5e1; } }
</style></head>
<body><div class="wrap">
  <header>
    <h1>Análisis de ROAS · ${esc(r.clientName)}</h1>
    <div class="muted">${esc(a.windows.cur.start)} a ${esc(a.windows.cur.end)} (${a.windows.cur.days} días) · comparado con ${esc(a.windows.prev.start)} a ${esc(a.windows.prev.end)} y el mismo periodo de ${a.year - 1} · generado el ${esc(generated)}</div>
    ${a.partial ? '<div class="sub">Alcance parcial: no incluye todas las cuentas del cliente.</div>' : ''}
  </header>
  <section><h2>ROAS frente a objetivo</h2>
    <div class="kpis">${[a.total, ...a.byType].map(card).join('')}</div>
    <div class="kpis k3">${a.byMarket.map(card).join('')}</div>
    <p class="sub">ROAS = valor de conversión / inversión (en veces). Objetivo por tipo prorrateado con el plan mensual; objetivo por mercado anual. Importes en EUR (tipos del BCE).</p>
  </section>
  <section><h2>Acumulado ${a.year}</h2>
    <table><thead><tr><th>Tipo</th><th class="n">ROAS acumulado</th><th class="n">Objetivo a fecha</th><th class="n">Objetivo año</th><th class="n">Necesario resto del año</th><th>Estado</th></tr></thead><tbody>${ytdRows}</tbody></table>
  </section>
  ${aiHtml}
  ${reds.length ? `<section><h2>Campañas en rojo y en riesgo</h2>
    <table><thead><tr><th>Campaña</th><th>Estado</th><th class="n">Inversión</th><th class="n">ROAS</th><th class="n">Objetivo</th><th class="n">% obj.</th><th class="n">Peso tipo</th></tr></thead><tbody>${campRows}</tbody></table></section>` : ''}
  <section><h2>Alertas automáticas</h2>${alertsHtml}</section>
  <footer>Informe generado automáticamente${r.model ? ` · análisis con ${esc(r.model)}` : ''}. Revisa las recomendaciones antes de aplicarlas.${r.usage ? `<br>Coste estimado del análisis con IA: ${esc(formatUsage(r.usage))}` : ''}</footer>
</div></body></html>`
}
