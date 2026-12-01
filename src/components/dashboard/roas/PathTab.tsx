'use client'

// Camino al objetivo: cierre del año, simulador de reparto de inversión e impacto de cada campaña.
// Alertas de ROAS.
import { useEffect, useMemo, useState } from 'react'
import { fmtPct } from '@/lib/cpa/metrics'
import { runRoasRules, type RoasAlert } from '@/lib/roas/rules'
import { TYPE_LABEL, type GroupPerf, type RoasAnalysis } from '@/lib/roas/types'
import { LightBadge } from './AnalysisViews'
import { Card, Empty, Seg, fmtEur, fmtRoas, inputCls } from './ui'

const ratio = (v: number, c: number) => (c > 0 ? v / c : null)
const pts = (a: number | null, b: number | null) => {
  if (a === null || b === null) return '—'
  const d = a - b
  return `${d >= 0 ? '+' : '−'}${fmtRoas(Math.abs(d))}`
}

// ── Cierre del año ──
function YearClose({ a }: { a: RoasAnalysis }) {
  return (
    <Card title={`Cerrar ${a.year} en objetivo`}>
      <div className="overflow-x-auto">
        <table className="w-full num text-[12px]">
          <thead><tr className="text-text-soft text-[10px] tracking-widest uppercase border-b border-bg-border">
            <th className="py-2 px-2 text-left">Tipo</th>
            <th className="py-2 px-2 text-right">Inversión acumulada</th><th className="py-2 px-2 text-right">Plan a fecha</th><th className="py-2 px-2 text-right">Ritmo</th>
            <th className="py-2 px-2 text-right">ROAS acumulado</th><th className="py-2 px-2 text-right">Objetivo a fecha</th>
            <th className="py-2 px-2 text-right">Objetivo año</th><th className="py-2 px-2 text-right">Necesario resto</th><th className="py-2 px-2 text-left">Estado</th>
          </tr></thead>
          <tbody>{a.ytd.map(y => {
            const pace = !a.partial && y.planCostToDate ? y.cost / y.planCostToDate - 1 : null
            return (
              <tr key={y.type} className={`border-b border-bg-border/50 ${y.type === 'TOTAL' ? 'font-bold' : ''}`}>
                <td className="py-1.5 px-2 text-text-primary">{TYPE_LABEL[y.type]}</td>
                <td className="py-1.5 px-2 text-right">{fmtEur(y.cost)}</td>
                <td className="py-1.5 px-2 text-right text-text-soft">{a.partial ? '—' : fmtEur(y.planCostToDate)}</td>
                <td className={`py-1.5 px-2 text-right ${pace !== null && Math.abs(pace) >= 0.15 ? 'text-amber-DEFAULT' : ''}`}>{pace === null ? '—' : `${pace >= 0 ? '+' : ''}${fmtPct(pace, 0)}`}</td>
                <td className="py-1.5 px-2 text-right text-text-primary">{fmtRoas(y.roas)}</td>
                <td className="py-1.5 px-2 text-right">{fmtRoas(y.targetToDate)}</td>
                <td className="py-1.5 px-2 text-right text-text-soft">{fmtRoas(y.annualTarget)}</td>
                <td className="py-1.5 px-2 text-right">
                  {y.requiredRest === null ? '—' : y.requiredRest <= 0 ? <span className="text-green-DEFAULT">ya alcanzado</span>
                    : <span className={y.annualTarget && y.requiredRest > y.annualTarget * 1.2 ? 'text-red-DEFAULT' : 'text-text-primary'}>{fmtRoas(y.requiredRest)}</span>}
                </td>
                <td className="py-1.5 px-2"><LightBadge light={y.light} /></td>
              </tr>
            )
          })}</tbody>
        </table>
      </div>
      <p className="num text-[11px] text-text-soft mt-2">
        Ritmo = inversión real frente a la del plan hasta ayer. «Necesario resto» = ROAS que hace falta el resto del año, con la inversión pendiente del plan, para cerrar en el objetivo anual.
        {a.partial && ' Con un filtro de cuentas activo no se comparan importes con el plan, que es del cliente completo.'}
      </p>
    </Card>
  )
}

// ── Simulador de reparto ──
function Reallocation({ a }: { a: RoasAnalysis }) {
  const [dim, setDim] = useState<'type' | 'market'>('type')
  const groups = (dim === 'type' ? a.byType : a.byMarket).filter(g => g.cur.cost > 0 && g.roas !== null)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [amount, setAmount] = useState('')

  // Por defecto: mover del grupo de menor ROAS al de mayor
  useEffect(() => {
    const sorted = [...groups].sort((x, y) => (x.roas ?? 0) - (y.roas ?? 0))
    const f = sorted[0], t = sorted[sorted.length - 1]
    setFrom(f?.key ?? ''); setTo(t && t.key !== f?.key ? t.key : '')
    setAmount(f ? String(Math.round(f.cur.cost * 0.1)) : '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dim, a])

  const gf = groups.find(g => g.key === from), gt = groups.find(g => g.key === to)
  const x = Math.max(0, Math.min(Number(amount) || 0, gf?.cur.cost ?? 0))
  const C = a.total.cur.cost, V = a.total.cur.value
  const newV = gf && gt ? V + x * ((gt.roas ?? 0) - (gf.roas ?? 0)) : V
  const newRoas = ratio(newV, C)
  const sel = (v: string, set: (v: string) => void, exclude?: string) => (
    <select value={v} onChange={e => set(e.target.value)} className={inputCls}>
      <option value="">—</option>
      {groups.filter(g => g.key !== exclude).map(g => <option key={g.key} value={g.key}>{g.label} (ROAS {fmtRoas(g.roas)})</option>)}
    </select>
  )

  return (
    <Card title="Simulador de reparto de inversión" right={<Seg value={dim} onChange={setDim} options={[{ v: 'type', l: 'Tipos' }, { v: 'market', l: 'Mercados' }]} />}>
      {groups.length < 2 ? <Empty text="Hacen falta al menos dos grupos con inversión en el periodo." /> : (
        <div className="space-y-3">
          <div className="flex items-center gap-2 flex-wrap num text-[12px] text-text-soft">
            Mover <input value={amount} onChange={e => setAmount(e.target.value.replace(/[^\d]/g, ''))} className={`${inputCls} w-28 text-right`} /> €
            de {sel(from, setFrom, to)} a {sel(to, setTo, from)}
            {gf && <span>(máx. {fmtEur(gf.cur.cost)} en {a.windows.cur.days} días)</span>}
          </div>
          {gf && gt && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="border border-bg-border rounded-md p-3">
                <p className="num text-[10px] text-text-soft uppercase tracking-widest">ROAS total actual</p>
                <p className="num text-xl font-bold text-text-primary">{fmtRoas(a.total.roas)}</p>
              </div>
              <div className="border border-cyan-DEFAULT/40 rounded-md p-3">
                <p className="num text-[10px] text-text-soft uppercase tracking-widest">ROAS total simulado</p>
                <p className="num text-xl font-bold text-cyan-DEFAULT">{fmtRoas(newRoas)} <span className="text-[13px]">({pts(newRoas, a.total.roas)})</span></p>
              </div>
              <div className="border border-bg-border rounded-md p-3">
                <p className="num text-[10px] text-text-soft uppercase tracking-widest">Frente al objetivo {fmtRoas(a.total.target)}</p>
                <p className="num text-xl font-bold text-text-primary">{a.total.target && newRoas !== null ? fmtPct(newRoas / a.total.target, 0) : '—'}</p>
              </div>
            </div>
          )}
          <p className="num text-[11px] text-text-soft">
            Supone que cada euro movido rinde el ROAS medio actual de su grupo. En la práctica el rendimiento marginal es menor, sobre todo en Marca, limitada por la demanda de búsquedas: úsalo como orden de magnitud y revisa la cuota de impresiones perdida por presupuesto antes de mover inversión.
          </p>
        </div>
      )}
    </Card>
  )
}

// ── Impacto de cada campaña que no cumple ──
function CampaignImpact({ a }: { a: RoasAnalysis }) {
  const typeOf = useMemo(() => new Map<string, GroupPerf>(a.byType.map(g => [g.key, g])), [a])
  const rows = useMemo(() => {
    const C = a.total.cur.cost, V = a.total.cur.value
    return a.campaigns
      .filter(c => (c.light === 'red' || c.light === 'amber') && c.target !== null && c.roas !== null)
      .map(c => {
        const t = typeOf.get(c.type)!
        const gain = c.costEur * (c.target! - c.roas!)               // valor extra si llegara a su objetivo
        const typeIfTarget = ratio(t.cur.value + gain, t.cur.cost)
        const totalIfTarget = ratio(V + gain, C)
        const typeIfPaused = ratio(t.cur.value - c.valueEur, t.cur.cost - c.costEur)
        const totalIfPaused = ratio(V - c.valueEur, C - c.costEur)
        return { c, t, gain, typeIfTarget, totalIfTarget, typeIfPaused, totalIfPaused }
      })
      .sort((x, y) => y.gain - x.gain)
      .slice(0, 25)
  }, [a, typeOf])

  return (
    <Card title="Impacto de las campañas que no cumplen">
      {!rows.length ? <Empty text="No hay campañas en rojo ni en riesgo con datos suficientes." /> : (
        <div className="overflow-x-auto">
          <table className="w-full num text-[12px]">
            <thead><tr className="text-text-soft text-[10px] tracking-widest uppercase border-b border-bg-border">
              <th className="py-2 px-2 text-left">Campaña</th><th className="py-2 px-2 text-left">Estado</th>
              <th className="py-2 px-2 text-right">Inversión</th><th className="py-2 px-2 text-right">ROAS / obj.</th>
              <th className="py-2 px-2 text-right" title="Valor de conversión adicional si alcanzara el objetivo de su tipo">Valor que falta</th>
              <th className="py-2 px-2 text-right">Si cumpliera: tipo</th><th className="py-2 px-2 text-right">Si cumpliera: total</th>
              <th className="py-2 px-2 text-right">Si se pausara: tipo</th><th className="py-2 px-2 text-right">Si se pausara: total</th>
            </tr></thead>
            <tbody>{rows.map(({ c, t, gain, typeIfTarget, totalIfTarget, typeIfPaused, totalIfPaused }) => (
              <tr key={`${c.accountId}:${c.id}`} className="border-b border-bg-border/50">
                <td className="py-1.5 px-2 max-w-[300px]">
                  <div className="text-text-primary truncate" title={c.name}>{c.name}</div>
                  <div className="text-[10px] text-text-soft">{TYPE_LABEL[c.type]} · {c.accountName}</div>
                </td>
                <td className="py-1.5 px-2"><LightBadge light={c.light} /></td>
                <td className="py-1.5 px-2 text-right">{fmtEur(c.costEur)}</td>
                <td className="py-1.5 px-2 text-right">{fmtRoas(c.roas)} <span className="text-text-soft">/ {fmtRoas(c.target)}</span></td>
                <td className="py-1.5 px-2 text-right text-text-primary">{fmtEur(gain)}</td>
                <td className="py-1.5 px-2 text-right">{fmtRoas(typeIfTarget)} <span className="text-green-DEFAULT text-[11px]">{pts(typeIfTarget, t.roas)}</span></td>
                <td className="py-1.5 px-2 text-right">{fmtRoas(totalIfTarget)} <span className="text-green-DEFAULT text-[11px]">{pts(totalIfTarget, a.total.roas)}</span></td>
                <td className="py-1.5 px-2 text-right">{fmtRoas(typeIfPaused)} <span className="text-text-soft text-[11px]">{pts(typeIfPaused, t.roas)}</span></td>
                <td className="py-1.5 px-2 text-right">{fmtRoas(totalIfPaused)} <span className="text-text-soft text-[11px]">{pts(totalIfPaused, a.total.roas)}</span></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <p className="num text-[11px] text-text-soft mt-2">
        Ordenadas por el valor que les falta para llegar al objetivo de su tipo (importes en EUR). «Si se pausara» supone que su inversión no se reasigna; pausar sube el ROAS pero también reduce el valor total generado.
      </p>
    </Card>
  )
}

export function PathTab({ a }: { a: RoasAnalysis }) {
  return (
    <div className="space-y-4">
      <YearClose a={a} />
      <Reallocation a={a} />
      <CampaignImpact a={a} />
    </div>
  )
}

// ── Alertas ──
const LEVEL = {
  critical: { cls: 'bg-red-DEFAULT/10 border-red-DEFAULT/30', text: 'text-red-DEFAULT', badge: 'CRÍTICO' },
  warning:  { cls: 'bg-amber-DEFAULT/10 border-amber-DEFAULT/30', text: 'text-amber-DEFAULT', badge: 'AVISO' },
  info:     { cls: 'bg-cyan-DEFAULT/10 border-cyan-DEFAULT/30', text: 'text-cyan-DEFAULT', badge: 'INFO' },
}

export function AlertsTab({ alerts }: { alerts: RoasAlert[] }) {
  if (!alerts.length) return <Card><Empty text="Sin alertas: todo en línea con los objetivos." /></Card>
  return (
    <div className="space-y-2">
      {alerts.map(al => {
        const s = LEVEL[al.level]
        return (
          <div key={al.id} className={`border rounded-lg px-4 py-3 ${s.cls}`}>
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`num text-[10px] font-bold tracking-widest ${s.text}`}>{s.badge}</span>
              <span className="num text-[13px] text-text-primary font-bold">{al.title}</span>
              {al.value && <span className={`num text-[12px] ml-auto ${s.text}`}>{al.value}</span>}
            </div>
            {al.campaign && <p className="num text-[11px] text-text-soft mt-0.5">{al.campaign}</p>}
            <p className="num text-[12px] text-text-secondary mt-1">{al.description}</p>
          </div>
        )
      })}
    </div>
  )
}

export const alertsOf = (a: RoasAnalysis) => runRoasRules(a)
