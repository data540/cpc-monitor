'use client'

// Pestañas de análisis de ROAS Analysis: Resumen, Tipos y mercados, Campañas
import { useMemo, useState } from 'react'
import { CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { fmtDelta, fmtMoney, fmtNum, fmtPct } from '@/lib/cpa/metrics'
import {
  CAMPAIGN_TYPES, FACTOR_LABEL, MARKETS, MARKET_LABEL, TYPE_LABEL,
  type CampaignPerf, type Factor, type GroupPerf, type Light, type RoasAnalysis,
} from '@/lib/roas/types'
import { MultiSelect } from '../cpa/MultiSelect'
import { SortTh, useSort } from '../cpa/useSort'
import { Card, Empty, fmtEur, fmtRoas, inputCls } from './ui'

// ── Semáforo ──
export const LIGHT_CFG: Record<Light, { label: string; dot: string; text: string; bg: string }> = {
  green:        { label: 'Cumple',             dot: 'bg-green-DEFAULT', text: 'text-green-DEFAULT', bg: 'border-green-DEFAULT/30 bg-green-DEFAULT/5' },
  amber:        { label: 'En riesgo',          dot: 'bg-amber-DEFAULT', text: 'text-amber-DEFAULT', bg: 'border-amber-DEFAULT/30 bg-amber-DEFAULT/5' },
  red:          { label: 'No cumple',          dot: 'bg-red-DEFAULT',   text: 'text-red-DEFAULT',   bg: 'border-red-DEFAULT/30 bg-red-DEFAULT/5' },
  insufficient: { label: 'Datos insuficientes', dot: 'bg-text-soft',    text: 'text-text-soft',     bg: 'border-bg-border' },
  none:         { label: 'Sin objetivo',       dot: 'bg-text-soft',     text: 'text-text-soft',     bg: 'border-bg-border' },
}
export function LightBadge({ light }: { light: Light }) {
  const c = LIGHT_CFG[light]
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${c.text}`}><span className={`w-2 h-2 rounded-full ${c.dot}`} />{c.label}</span>
}

function Delta({ cur, base, label }: { cur: number | null; base: number | null; label: string }) {
  const d = fmtDelta(cur, base)
  if (d === null) return <span className="text-text-soft">{label}: —</span>
  return <span className={d >= 0 ? 'text-green-DEFAULT' : 'text-red-DEFAULT'}>{d >= 0 ? '▲' : '▼'} {fmtPct(Math.abs(d), 0)} <span className="text-text-soft">{label}</span></span>
}

const pctTxt = (p: number | null) => (p === null ? '—' : fmtPct(p, 0))

// Tarjeta de grupo (tipo o mercado)
function GroupCard({ g, big = false }: { g: GroupPerf; big?: boolean }) {
  const c = LIGHT_CFG[g.light]
  const bar = g.pct === null ? 0 : Math.min(1.5, g.pct) / 1.5
  return (
    <div className={`border rounded-lg p-4 bg-bg-card ${c.bg}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="num text-[11px] text-text-soft tracking-widest uppercase">{g.label}</p>
        <LightBadge light={g.light} />
      </div>
      <div className="flex items-baseline gap-2 mt-2">
        <span className={`num font-bold text-text-primary ${big ? 'text-3xl' : 'text-2xl'}`}>{fmtRoas(g.roas)}</span>
        <span className="num text-[12px] text-text-soft">obj. {fmtRoas(g.target)}</span>
        <span className={`num text-[13px] font-bold ml-auto ${c.text}`}>{pctTxt(g.pct)}</span>
      </div>
      <div className="h-1.5 rounded bg-bg-line mt-2 relative overflow-hidden">
        <div className={`h-full ${c.dot}`} style={{ width: `${bar * 100}%` }} />
        <div className="absolute top-0 h-full w-px bg-text-primary/70" style={{ left: `${(1 / 1.5) * 100}%` }} title="Objetivo" />
      </div>
      <div className="num text-[11px] mt-2 flex flex-wrap gap-x-3 gap-y-1">
        <Delta cur={g.roas} base={g.roasPrev} label="vs anterior" />
        <Delta cur={g.roas} base={g.roasLy} label="vs año ant." />
      </div>
      <p className="num text-[11px] text-text-soft mt-1">Inversión {fmtEur(g.cur.cost)} · Valor {fmtEur(g.cur.value)}</p>
    </div>
  )
}

// ── Resumen ──
export function SummaryTab({ a }: { a: RoasAnalysis }) {
  const weekly = a.weekly.map(w => ({ ...w, label: new Date(w.week).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }) }))
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-4">
        <GroupCard g={a.total} big />
        {a.channel !== 'meta' && a.byType.map(g => <GroupCard key={g.key} g={g} />)}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {a.byMarket.map(g => <GroupCard key={g.key} g={g} />)}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card title={`Acumulado ${a.year} (1 ene → ${a.windows.ytd.end})`}>
          <table className="w-full num text-[12px]">
            <thead><tr className="text-text-soft text-[10px] tracking-widest uppercase border-b border-bg-border">
              <th className="py-2 px-2 text-left">Tipo</th><th className="py-2 px-2 text-right">ROAS acumulado</th>
              <th className="py-2 px-2 text-right">Objetivo a fecha</th><th className="py-2 px-2 text-right">Objetivo año</th>
              <th className="py-2 px-2 text-right" title="ROAS que hace falta el resto del año, con la inversión del plan, para cerrar en el objetivo anual">Necesario resto del año</th>
              <th className="py-2 px-2 text-left">Estado</th>
            </tr></thead>
            <tbody>{a.ytd.filter(y => a.channel !== 'meta' || y.type === 'TOTAL').map(y => (
              <tr key={y.type} className={`border-b border-bg-border/50 ${y.type === 'TOTAL' ? 'font-bold' : ''}`}>
                <td className="py-1.5 px-2 text-text-primary">{TYPE_LABEL[y.type]}</td>
                <td className="py-1.5 px-2 text-right text-text-primary">{fmtRoas(y.roas)}</td>
                <td className="py-1.5 px-2 text-right">{fmtRoas(y.targetToDate)}</td>
                <td className="py-1.5 px-2 text-right text-text-soft">{fmtRoas(y.annualTarget)}</td>
                <td className="py-1.5 px-2 text-right">
                  {y.requiredRest === null ? '—' : y.requiredRest <= 0 ? <span className="text-green-DEFAULT">ya alcanzado</span>
                    : <span className={y.annualTarget && y.requiredRest > y.annualTarget * 1.2 ? 'text-red-DEFAULT' : 'text-text-primary'}>{fmtRoas(y.requiredRest)}</span>}
                </td>
                <td className="py-1.5 px-2"><LightBadge light={y.light} /></td>
              </tr>
            ))}</tbody>
          </table>
          <p className="num text-[11px] text-text-soft mt-2">
            «Necesario resto del año» = ROAS que hace falta con la inversión pendiente del plan para cerrar el año en el ROAS objetivo anual. En rojo si exige más de un 20 % sobre el objetivo anual.
            {a.partial && ' No se calcula porque no están todas las cuentas del cliente.'}
          </p>
        </Card>

        <Card title="ROAS semanal total vs objetivo (12 semanas)">
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={weekly} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="#333333" strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fill: '#a3a3a3', fontSize: 11 }} />
              <YAxis tick={{ fill: '#a3a3a3', fontSize: 11 }} width={40} />
              <Tooltip contentStyle={{ background: '#111111', border: '1px solid #333333', fontSize: 12 }}
                formatter={(v: number, n: string) => [fmtRoas(v), n]} labelFormatter={(l: string) => `Semana del ${l}`} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="roas" name="ROAS real" stroke="#22d3ee" strokeWidth={2} dot={{ r: 3 }} connectNulls />
              <Line type="monotone" dataKey="target" name="Objetivo prorrateado" stroke="#f59e0b" strokeDasharray="5 4" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  )
}

// ── Tipos y mercados ──
const factorFmt = (f: Factor, v: number | null) => (f === 'cr' ? fmtPct(v, 2) : f === 'vpc' ? fmtEur(v) : fmtMoney(v, 'EUR'))

function diagnosis(g: GroupPerf): string {
  const f = g.factors
  if (g.roas === null) return 'Sin datos en el periodo.'
  const refRoas = f.vs === 'plan' ? g.target : g.roasPrev
  const refTxt = f.vs === 'plan' ? 'el plan' : 'el periodo anterior'
  if (!f.main) return refRoas !== null && g.roas >= refRoas ? `ROAS por encima de ${refTxt}.` : 'Sin un factor claro de caída.'
  const ref = (f.vs === 'plan' ? f.plan : f.prev)!
  const d = fmtDelta(f.actual[f.main], ref[f.main])
  const dir = d === null ? '' : `${d > 0 ? '+' : '−'}${fmtPct(Math.abs(d), 0)}`
  return `Causa principal: ${FACTOR_LABEL[f.main].toLowerCase()} ${dir} frente a ${refTxt}.`
}

function DecompRow({ g }: { g: GroupPerf }) {
  const f = g.factors
  const ref = f.vs === 'plan' ? f.plan : f.prev
  return (
    <tr className="border-b border-bg-border/50 align-top">
      <td className="py-2 px-2 text-text-primary font-bold whitespace-nowrap">{g.label}</td>
      <td className="py-2 px-2 text-right">{fmtRoas(g.roas)}</td>
      <td className="py-2 px-2 text-right text-text-soft">{fmtRoas(f.vs === 'plan' ? g.target : g.roasPrev)}<div className="text-[10px]">{f.vs === 'plan' ? 'plan' : 'anterior'}</div></td>
      {(['cr', 'vpc', 'cpc'] as Factor[]).map(k => {
        const c = f.contrib?.[k] ?? null
        const bad = c !== null && c < -0.03, good = c !== null && c > 0.03
        return (
          <td key={k} className={`py-2 px-2 text-right whitespace-nowrap ${f.main === k ? 'bg-red-DEFAULT/10' : ''}`}>
            <span className={bad ? 'text-red-DEFAULT' : good ? 'text-green-DEFAULT' : 'text-text-primary'}>{factorFmt(k, f.actual[k])}</span>
            <div className="text-[10px] text-text-soft">ref. {factorFmt(k, ref?.[k] ?? null)}</div>
          </td>
        )
      })}
      <td className="py-2 px-2 text-text-primary text-[12px] min-w-[220px]">{diagnosis(g)}</td>
    </tr>
  )
}

export function TypesMarketsTab({ a }: { a: RoasAnalysis }) {
  const cell = (t: string, m: string) => a.matrix.find(x => x.type === t && x.market === m)
  return (
    <div className="space-y-4">
      <Card title="ROAS por tipo × mercado">
        <div className="overflow-x-auto">
          <table className="w-full num text-[12px]">
            <thead><tr className="text-text-soft text-[10px] tracking-widest uppercase border-b border-bg-border">
              <th className="py-2 px-2 text-left">Tipo</th>
              {MARKETS.map(m => <th key={m} className="py-2 px-2 text-right">{MARKET_LABEL[m]}</th>)}
              <th className="py-2 px-2 text-right">Total</th><th className="py-2 px-2 text-right">Objetivo tipo</th>
            </tr></thead>
            <tbody>
              {(a.channel === 'meta' ? [] : CAMPAIGN_TYPES).map(t => {
                const g = a.byType.find(x => x.key === t)!
                return (
                  <tr key={t} className="border-b border-bg-border/50">
                    <td className="py-2 px-2 text-text-primary font-bold">{TYPE_LABEL[t]}</td>
                    {MARKETS.map(m => { const x = cell(t, m); return (
                      <td key={m} className="py-2 px-2 text-right">{fmtRoas(x?.roas)}<div className="text-[10px] text-text-soft">{x && x.cost > 0 ? fmtEur(x.cost) : ''}</div></td>
                    ) })}
                    <td className="py-2 px-2 text-right font-bold">{fmtRoas(g.roas)}<div className="text-[10px] text-text-soft font-normal">{fmtEur(g.cur.cost)}</div></td>
                    <td className="py-2 px-2 text-right text-amber-DEFAULT">{fmtRoas(g.target)}</td>
                  </tr>
                )
              })}
              <tr className="border-t border-bg-border">
                <td className="py-2 px-2 text-text-primary font-bold">Total</td>
                {MARKETS.map(m => { const g = a.byMarket.find(x => x.key === m)!; return (
                  <td key={m} className="py-2 px-2 text-right font-bold">{fmtRoas(g.roas)}<div className="text-[10px] text-amber-DEFAULT font-normal">obj. {fmtRoas(g.target)}</div></td>
                ) })}
                <td className="py-2 px-2 text-right font-bold">{fmtRoas(a.total.roas)}</td>
                <td className="py-2 px-2 text-right text-amber-DEFAULT">{fmtRoas(a.total.target)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="num text-[11px] text-text-soft mt-2">Importes en EUR (cuentas en otra moneda convertidas con el tipo medio del BCE del periodo). Objetivo de tipo prorrateado; objetivo de mercado anual.</p>
      </Card>

      <Card title="Qué explica el ROAS: tasa de conversión × valor por conversión ÷ CPC">
        <div className="overflow-x-auto">
          <table className="w-full num text-[12px]">
            <thead><tr className="text-text-soft text-[10px] tracking-widest uppercase border-b border-bg-border">
              <th className="py-2 px-2 text-left">Grupo</th><th className="py-2 px-2 text-right">ROAS</th><th className="py-2 px-2 text-right">Referencia</th>
              <th className="py-2 px-2 text-right">Tasa de conv.</th><th className="py-2 px-2 text-right">Valor / conv.</th><th className="py-2 px-2 text-right">CPC</th>
              <th className="py-2 px-2 text-left">Diagnóstico</th>
            </tr></thead>
            <tbody>{[a.total, ...(a.channel === 'meta' ? [] : a.byType), ...a.byMarket].map(g => <DecompRow key={g.key} g={g} />)}</tbody>
          </table>
        </div>
        <p className="num text-[11px] text-text-soft mt-2">Tipos y total se comparan con el plan del Excel (CR, valor por conversión y CPC del plan del periodo); los mercados, con el periodo anterior. En rojo, el factor que más resta.</p>
      </Card>
    </div>
  )
}

// ── Campañas ──
type CampRow = CampaignPerf & { lightRank: number }
const LIGHT_RANK: Record<Light, number> = { red: 0, amber: 1, green: 2, insufficient: 3, none: 4 }

export function CampaignsTab({ a }: { a: RoasAnalysis }) {
  const [q, setQ] = useState('')
  const [types, setTypes] = useState<string[]>([])
  const [markets, setMarkets] = useState<string[]>([])
  const [lights, setLights] = useState<string[]>([])
  const [accounts, setAccounts] = useState<string[]>([])

  const all = useMemo<CampRow[]>(() => a.campaigns.map(c => ({ ...c, lightRank: LIGHT_RANK[c.light] })), [a])
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase()
    return all.filter(c => (!s || c.name.toLowerCase().includes(s))
      && (!types.length || types.includes(c.type)) && (!markets.length || markets.includes(c.market))
      && (!lights.length || lights.includes(c.light)) && (!accounts.length || accounts.includes(c.accountId)))
  }, [all, q, types, markets, lights, accounts])
  const sort = useSort<CampRow>(rows, 'costEur')
  const counts = useMemo(() => {
    const m = new Map<Light, number>()
    for (const c of all) m.set(c.light, (m.get(c.light) ?? 0) + 1)
    return m
  }, [all])
  const showType = a.channel !== 'meta'
  const accOptions = useMemo(() => [...new Map(all.map(c => [c.accountId, c.accountName])).entries()].map(([v, l]) => ({ v, l })), [all])

  return (
    <Card title={`Campañas (${rows.length}${rows.length !== all.length ? ` de ${all.length}` : ''})`}>
      <div className="flex items-center gap-2 flex-wrap mb-3">
        {(['red', 'amber', 'green', 'insufficient'] as Light[]).map(l => (
          <button key={l} onClick={() => setLights(lights.length === 1 && lights[0] === l ? [] : [l])}
            className={`num text-[12px] px-3 py-1.5 rounded-md border ${lights.length === 1 && lights[0] === l ? LIGHT_CFG[l].bg : 'border-bg-line'} hover:bg-bg-hover`}>
            <LightBadge light={l} /> <span className="text-text-primary ml-1">{counts.get(l) ?? 0}</span>
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2 flex-wrap mb-3">
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Filtrar por nombre…" className={`${inputCls} w-56`} />
        {showType && <MultiSelect value={types} onChange={setTypes} allLabel="Todos los tipos" noun="tipos" width="w-44"
          options={CAMPAIGN_TYPES.map(t => ({ v: t, l: TYPE_LABEL[t], count: all.filter(c => c.type === t).length }))} />}
        <MultiSelect value={markets} onChange={setMarkets} allLabel="Todos los mercados" noun="mercados" width="w-44"
          options={MARKETS.map(m => ({ v: m, l: MARKET_LABEL[m], count: all.filter(c => c.market === m).length }))} />
        <MultiSelect value={lights} onChange={setLights} allLabel="Todos los estados" noun="estados" width="w-44"
          options={(['red', 'amber', 'green', 'insufficient', 'none'] as Light[]).map(l => ({ v: l, l: LIGHT_CFG[l].label, count: counts.get(l) ?? 0 }))} />
        {accOptions.length > 1 && (
          <MultiSelect value={accounts} onChange={setAccounts} allLabel="Todas las cuentas" noun="cuentas" width="w-48" options={accOptions} />
        )}
      </div>
      {rows.length === 0 ? <Empty text="Ninguna campaña coincide con los filtros" /> : (
        <div className="overflow-x-auto max-h-[640px] overflow-y-auto">
          <table className="w-full num text-[12px]">
            <thead className="sticky top-0 bg-bg-card"><tr className="text-text-soft text-[10px] tracking-widest uppercase border-b border-bg-border">
              <SortTh s={sort} k="name" label="Campaña" align="left" />
              <SortTh s={sort} k="lightRank" label="Estado" align="left" />
              {showType && <SortTh s={sort} k="type" label="Tipo" align="left" />}
              <SortTh s={sort} k="costEur" label="Inversión" />
              <SortTh s={sort} k="valueEur" label="Valor" />
              <SortTh s={sort} k="roas" label="ROAS" />
              <SortTh s={sort} k="target" label="Objetivo" />
              <SortTh s={sort} k="pct" label="% obj." />
              <SortTh s={sort} k="roasPrev" label="Anterior" />
              <SortTh s={sort} k="roasLy" label="Año ant." />
              <SortTh s={sort} k="share" label="Peso tipo" title="Peso en la inversión de su tipo" />
              <SortTh s={sort} k="cr" label="Tasa conv." />
              <SortTh s={sort} k="vpc" label="Valor/conv." />
              <SortTh s={sort} k="cpc" label="CPC" />
              <SortTh s={sort} k="isShare" label="Cuota impr." />
              <SortTh s={sort} k="isLostBudget" label="Perd. presup." />
              <SortTh s={sort} k="isLostRank" label="Perd. ranking" />
              <SortTh s={sort} k="troas" label="tROAS Google" />
            </tr></thead>
            <tbody>{sort.sorted.slice(0, 500).map(c => (
              <tr key={`${c.accountId}:${c.id}`} className="border-b border-bg-border/50">
                <td className="py-1.5 px-2 max-w-[340px]">
                  <div className="text-text-primary truncate" title={c.name}>{c.name}</div>
                  <div className="text-[10px] text-text-soft">{c.accountName} · {MARKET_LABEL[c.market]}{c.status && c.status !== 'ENABLED' ? ` · ${c.status === 'PAUSED' ? 'pausada' : c.status.toLowerCase()}` : ''}</div>
                </td>
                <td className="py-1.5 px-2"><LightBadge light={c.light} /></td>
                {showType && <td className="py-1.5 px-2 text-text-soft whitespace-nowrap">{TYPE_LABEL[c.type]}</td>}
                <td className="py-1.5 px-2 text-right whitespace-nowrap">{fmtMoney(c.cost, c.currency, 0)}</td>
                <td className="py-1.5 px-2 text-right whitespace-nowrap text-text-soft">{fmtMoney(c.value, c.currency, 0)}</td>
                <td className={`py-1.5 px-2 text-right font-bold ${LIGHT_CFG[c.light].text}`}>{fmtRoas(c.roas)}</td>
                <td className="py-1.5 px-2 text-right text-text-soft">{fmtRoas(c.target)}</td>
                <td className="py-1.5 px-2 text-right">{pctTxt(c.pct)}</td>
                <td className="py-1.5 px-2 text-right text-text-soft">{fmtRoas(c.roasPrev)}</td>
                <td className="py-1.5 px-2 text-right text-text-soft">{fmtRoas(c.roasLy)}</td>
                <td className="py-1.5 px-2 text-right">{fmtPct(c.share, 1)}</td>
                <td className="py-1.5 px-2 text-right">{fmtPct(c.cr, 2)}</td>
                <td className="py-1.5 px-2 text-right whitespace-nowrap">{fmtMoney(c.vpc, c.currency, 0)}</td>
                <td className="py-1.5 px-2 text-right whitespace-nowrap">{fmtMoney(c.cpc, c.currency)}</td>
                <td className="py-1.5 px-2 text-right">{fmtPct(c.isShare, 0)}</td>
                <td className="py-1.5 px-2 text-right">{fmtPct(c.isLostBudget, 0)}</td>
                <td className="py-1.5 px-2 text-right">{fmtPct(c.isLostRank, 0)}</td>
                <td className="py-1.5 px-2 text-right text-text-soft">{c.troas ? fmtNum(c.troas, 2) : '—'}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <p className="num text-[11px] text-text-soft mt-2">
        Importes en la moneda de cada cuenta. Cada campaña se compara con el objetivo prorrateado de su tipo. «Datos insuficientes»: menos del {fmtPct(0.01, 0)} de la inversión de su tipo.
        tROAS de Google en formato de Google Ads (5 = 500 %).
      </p>
    </Card>
  )
}
