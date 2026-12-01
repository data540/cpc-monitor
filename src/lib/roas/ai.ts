// ── Análisis experto (IA) de ROAS Analysis ──
// Solo servidor.
import { z } from 'zod'
import { type AiUsage, callStructured } from '@/lib/audit/analyze'
import type { RoasAlert } from './rules'
import { TYPE_LABEL, MARKET_LABEL, type CampaignPerf, type GroupPerf, type RoasAnalysis } from './types'

const SYSTEM_PROMPT = `Eres un consultor senior de Google Ads especializado en e-commerce y viajes, con más de 10 años gestionando cuentas multipaís de alto presupuesto con pujas por valor (ROAS objetivo y Maximizar el valor de conversión).

El KPI principal del cliente es el ROAS (valor de conversión / inversión, en "veces"). Analizas el rendimiento frente a sus objetivos y escribes para el responsable de la cuenta, que debe decidir qué hacer esta semana.

Cómo leer los datos:
- Objetivos por tipo de campaña (Marca, Genéricas, Demand Gen, Total) prorrateados por días con el plan mensual; objetivos por mercado (España, Europa, América) anuales.
- Cada campaña se compara con el objetivo de su tipo. "light": green = cumple, amber = en riesgo, red = no cumple, insufficient = datos insuficientes.
- Importes de grupos en EUR (convertidos con el BCE); importes de campañas en EUR ("inversionEur").
- "factores": ROAS = tasa de conversión × valor por conversión ÷ CPC; "principal" es el factor que más resta frente a la referencia (plan o periodo anterior).
- "acumulado": ROAS del año hasta ayer, objetivo a fecha y ROAS necesario el resto del año para cerrar en objetivo.

Reglas:
- Español de España, claro y directo, sin relleno.
- Usa SOLO los datos proporcionados. No inventes cifras, campañas ni causas. Si falta un dato, dilo.
- Cita cifras concretas y los nombres exactos de las campañas.
- No contradigas las alertas automáticas; puedes priorizarlas y matizarlas.
- Marca tiene ROAS muy alto pero demanda limitada: escalarla depende de la cuota de impresiones perdida, no solo del ROAS.
- Ajustes de tROAS graduales (10-20 % por paso) y sin tocar campañas en aprendizaje; ten en cuenta el retraso de las conversiones en los últimos días.
- Distingue problemas de puja, presupuesto, tráfico/consultas, valor por conversión (mix de rutas, tarifas) y medición.
- Límites: 12 campañas que no cumplen, 6 que cumplen, 6 KPIs, 10 acciones, 5 elementos en "no tocar".`

const LEVEL3 = ['alta', 'media', 'baja'] as const

const SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['score', 'summary', 'offTrack', 'onTrack', 'kpis', 'actions', 'yearOutlook', 'doNotTouch'],
  properties: {
    score: { type: 'integer', description: 'Salud del ROAS frente a objetivo, 0-100' },
    summary: { type: 'string', description: 'Diagnóstico general en 3-5 frases' },
    offTrack: { type: 'array', description: 'Campañas que no cumplen, de mayor a menor impacto', items: {
      type: 'object', additionalProperties: false, required: ['campaign', 'account', 'gap', 'cause', 'action'],
      properties: { campaign: { type: 'string' }, account: { type: 'string' }, gap: { type: 'string', description: 'ROAS real vs objetivo' }, cause: { type: 'string' }, action: { type: 'string' } },
    } },
    onTrack: { type: 'array', description: 'Campañas que cumplen y pueden escalar o servir de referencia', items: {
      type: 'object', additionalProperties: false, required: ['campaign', 'account', 'note'],
      properties: { campaign: { type: 'string' }, account: { type: 'string' }, note: { type: 'string' } },
    } },
    kpis: { type: 'array', description: 'KPIs que explican el ROAS y dónde mejorar', items: {
      type: 'object', additionalProperties: false, required: ['kpi', 'finding', 'impact'],
      properties: { kpi: { type: 'string' }, finding: { type: 'string' }, impact: { type: 'string', enum: LEVEL3 } },
    } },
    actions: { type: 'array', items: {
      type: 'object', additionalProperties: false, required: ['priority', 'title', 'action', 'scope', 'expectedImpact', 'confidence'],
      properties: {
        priority: { type: 'string', enum: LEVEL3 }, title: { type: 'string' }, action: { type: 'string' },
        scope: { type: 'string', description: 'Tipo, mercado o campaña afectados' },
        expectedImpact: { type: 'string' }, confidence: { type: 'string', enum: LEVEL3 },
      },
    } },
    yearOutlook: { type: 'string', description: 'Perspectiva de cierre del año frente al objetivo anual' },
    doNotTouch: { type: 'array', items: { type: 'string' } },
  },
}

export const roasAiZ = z.object({
  score: z.number().int().min(0).max(100),
  summary: z.string(),
  offTrack: z.array(z.object({ campaign: z.string(), account: z.string(), gap: z.string(), cause: z.string(), action: z.string() })),
  onTrack: z.array(z.object({ campaign: z.string(), account: z.string(), note: z.string() })),
  kpis: z.array(z.object({ kpi: z.string(), finding: z.string(), impact: z.enum(LEVEL3) })),
  actions: z.array(z.object({
    priority: z.enum(LEVEL3), title: z.string(), action: z.string(), scope: z.string(), expectedImpact: z.string(), confidence: z.enum(LEVEL3),
  })),
  yearOutlook: z.string(),
  doNotTouch: z.array(z.string()),
})
export type RoasAiAnalysis = z.infer<typeof roasAiZ>

const r2 = (n: number | null | undefined) => (n === null || n === undefined || !isFinite(n) ? null : Math.round(n * 100) / 100)
const r4 = (n: number | null | undefined) => (n === null || n === undefined || !isFinite(n) ? null : Math.round(n * 10000) / 10000)

const group = (g: GroupPerf) => ({
  grupo: g.label, roas: r2(g.roas), objetivo: r2(g.target), cumplimiento: r2(g.pct), light: g.light,
  roasAnterior: r2(g.roasPrev), roasAnoAnterior: r2(g.roasLy),
  inversionEur: Math.round(g.cur.cost), valorEur: Math.round(g.cur.value), inversionPlanEur: g.planCost === null ? null : Math.round(g.planCost),
  factores: {
    real: { cr: r4(g.factors.actual.cr), valorConv: r2(g.factors.actual.vpc), cpc: r2(g.factors.actual.cpc) },
    referencia: g.factors.vs,
    ref: g.factors.vs === 'plan' && g.factors.plan
      ? { cr: r4(g.factors.plan.cr), valorConv: r2(g.factors.plan.vpc), cpc: r2(g.factors.plan.cpc) }
      : { cr: r4(g.factors.prev.cr), valorConv: r2(g.factors.prev.vpc), cpc: r2(g.factors.prev.cpc) },
    principal: g.factors.main,
  },
})

const camp = (c: CampaignPerf) => ({
  campana: c.name, cuenta: c.accountName, tipo: TYPE_LABEL[c.type], mercado: MARKET_LABEL[c.market], estado: c.status,
  puja: c.bidding, troasGoogle: r2(c.troas), light: c.light,
  roas: r2(c.roas), objetivo: r2(c.target), cumplimiento: r2(c.pct), roasAnterior: r2(c.roasPrev), roasAnoAnterior: r2(c.roasLy),
  inversionEur: Math.round(c.costEur), valorEur: Math.round(c.valueEur), pesoEnTipo: r4(c.share),
  cr: r4(c.cr), valorConv: r2(c.vpc), cpc: r2(c.cpc),
  cuotaImpr: r2(c.isShare), perdidaPresupuesto: r2(c.isLostBudget), perdidaRanking: r2(c.isLostRank),
})

export function buildRoasPayload(clientName: string, a: RoasAnalysis, alerts: RoasAlert[]) {
  const bad = a.campaigns.filter(c => c.light === 'red' || c.light === 'amber').sort((x, y) => y.costEur - x.costEur).slice(0, 30)
  const good = a.campaigns.filter(c => c.light === 'green').sort((x, y) => y.costEur - x.costEur).slice(0, 15)
  return {
    cliente: clientName,
    periodo: a.windows.cur, periodoAnterior: a.windows.prev, mismoPeriodoAnoAnterior: a.windows.ly,
    alcanceParcial: a.partial,
    total: group(a.total),
    porTipo: a.byType.map(group),
    porMercado: a.byMarket.map(group),
    matrizTipoMercado: a.matrix.filter(m => m.cost > 0).map(m => ({ tipo: TYPE_LABEL[m.type], mercado: MARKET_LABEL[m.market], roas: r2(m.roas), inversionEur: Math.round(m.cost) })),
    acumulado: a.ytd.map(y => ({
      tipo: TYPE_LABEL[y.type], roas: r2(y.roas), objetivoAFecha: r2(y.targetToDate), objetivoAnual: r2(y.annualTarget),
      necesarioRestoAno: r2(y.requiredRest), inversionEur: Math.round(y.cost), inversionPlanAFechaEur: y.planCostToDate === null ? null : Math.round(y.planCostToDate),
    })),
    semanas: a.weekly.map(w => ({ semana: w.week, roas: r2(w.roas), objetivo: r2(w.target) })),
    campanasQueNoCumplen: bad.map(camp),
    campanasQueCumplen: good.map(camp),
    resumenCampanas: {
      total: a.campaigns.length,
      rojo: a.campaigns.filter(c => c.light === 'red').length, ambar: a.campaigns.filter(c => c.light === 'amber').length,
      verde: a.campaigns.filter(c => c.light === 'green').length, insuficientes: a.campaigns.filter(c => c.light === 'insufficient').length,
    },
    alertasAutomaticas: alerts.map(x => ({ nivel: x.level, titulo: x.title, detalle: x.description })),
  }
}

export async function analyzeRoas(payload: unknown, model?: string | null): Promise<{ analysis: RoasAiAnalysis; model: string; usage: AiUsage }> {
  const input = `Datos del cliente (JSON):\n${JSON.stringify(payload)}`
  const { value, model: used, usage } = await callStructured('roas_analysis', SCHEMA, input, v => roasAiZ.parse(v), SYSTEM_PROMPT, model)
  return { analysis: value, model: used, usage }
}
