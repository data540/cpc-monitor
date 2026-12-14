'use client'

// Tablas de objetivos: ROAS anual por tipo, por mercado, Meta/Bing y plan mensual de un año
import { useMemo, useState } from 'react'
import {
  MARKETS, MARKET_LABEL, TARGET_TYPES, TYPE_LABEL,
  type AnnualTypeSummary, type ImportedChannel, type ImportedMarket, type ImportedMonthly,
} from '@/lib/roas/types'
import { Card, Seg, fmtEur, fmtRoas } from './ui'

const MONTH_LABEL = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
const th = 'py-2 px-2 text-right whitespace-nowrap'
const td = 'py-1.5 px-2 text-right whitespace-nowrap'

function Kind({ actual }: { actual: boolean }) {
  return <span className={`text-[10px] ml-1.5 px-1.5 py-0.5 rounded border ${actual ? 'border-bg-line text-text-soft' : 'border-cyan-DEFAULT/40 text-cyan-DEFAULT'}`}>{actual ? 'real' : 'objetivo'}</span>
}

export function TargetsView({ annual, markets, channels, monthly }: {
  annual: AnnualTypeSummary[]; markets: ImportedMarket[]; channels: ImportedChannel[]
  monthly?: Pick<ImportedMonthly, 'year' | 'month' | 'type' | 'investment' | 'convValue' | 'conversions' | 'clicks'>[]
}) {
  const years = useMemo(() => [...new Set(annual.map(a => a.year))].sort(), [annual])
  const thisYear = new Date().getFullYear()
  const [year, setYear] = useState(years.includes(thisYear) ? thisYear : years[years.length - 1])
  const cell = (y: number, t: string) => annual.find(a => a.year === y && a.type === t)
  const mkt = (y: number, m: string) => markets.find(x => x.year === y && x.market === m)
  const mYears = [...new Set(markets.map(m => m.year))].sort()
  const cYears = [...new Set(channels.map(c => c.year))].sort()

  return (
    <div className="space-y-4">
      <Card title="ROAS anual por tipo de campaña (Google Ads)">
        <div className="overflow-x-auto">
          <table className="w-full num text-[12px]">
            <thead><tr className="text-text-soft text-[10px] tracking-widest uppercase border-b border-bg-border">
              <th className="py-2 px-2 text-left">Año</th>
              {TARGET_TYPES.map(t => <th key={t} className={th}>{TYPE_LABEL[t]}</th>)}
              <th className={th}>Inversión total</th><th className={th}>Valor total</th>
            </tr></thead>
            <tbody>{years.map(y => {
              const tot = cell(y, 'TOTAL')
              return (
                <tr key={y} className={`border-b border-bg-border/50 ${y === thisYear ? 'bg-cyan-DEFAULT/5' : ''}`}>
                  <td className="py-1.5 px-2 text-text-primary font-bold">{y}<Kind actual={!!tot?.isActual} /></td>
                  {TARGET_TYPES.map(t => <td key={t} className={`${td} ${t === 'TOTAL' ? 'text-text-primary font-bold' : ''}`}>{fmtRoas(cell(y, t)?.roas)}</td>)}
                  <td className={`${td} text-text-soft`}>{fmtEur(tot?.investment)}</td>
                  <td className={`${td} text-text-soft`}>{fmtEur(tot?.convValue)}</td>
                </tr>
              )
            })}</tbody>
          </table>
        </div>
        <p className="num text-[11px] text-text-soft mt-2">ROAS = valor de conversión / inversión, en veces. El objetivo de cada periodo se prorratea con el plan mensual.</p>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card title="ROAS por mercado">
          {mYears.length ? (
            <table className="w-full num text-[12px]">
              <thead><tr className="text-text-soft text-[10px] tracking-widest uppercase border-b border-bg-border">
                <th className="py-2 px-2 text-left">Año</th>{MARKETS.map(m => <th key={m} className={th}>{MARKET_LABEL[m]}</th>)}
              </tr></thead>
              <tbody>{mYears.map(y => (
                <tr key={y} className={`border-b border-bg-border/50 ${y === thisYear ? 'bg-cyan-DEFAULT/5' : ''}`}>
                  <td className="py-1.5 px-2 text-text-primary font-bold">{y}<Kind actual={!!mkt(y, 'ES')?.isActual} /></td>
                  {MARKETS.map(m => <td key={m} className={td}>{fmtRoas(mkt(y, m)?.roas)}</td>)}
                </tr>
              ))}</tbody>
            </table>
          ) : <p className="num text-[12px] text-text-soft">Sin objetivos por mercado.</p>}
        </Card>

        <Card title="Meta y Bing">
          {cYears.length ? (
            <table className="w-full num text-[12px]">
              <thead><tr className="text-text-soft text-[10px] tracking-widest uppercase border-b border-bg-border">
                <th className="py-2 px-2 text-left">Año</th><th className={th}>ROAS Meta</th><th className={th}>Inversión Meta</th><th className={th}>ROAS Bing</th><th className={th}>Inversión Bing</th>
              </tr></thead>
              <tbody>{cYears.map(y => {
                const me = channels.find(c => c.year === y && c.channel === 'META'), bi = channels.find(c => c.year === y && c.channel === 'BING')
                return (
                  <tr key={y} className="border-b border-bg-border/50">
                    <td className="py-1.5 px-2 text-text-primary font-bold">{y}</td>
                    <td className={td}>{fmtRoas(me?.roas)}</td><td className={`${td} text-text-soft`}>{fmtEur(me?.investment)}</td>
                    <td className={td}>{fmtRoas(bi?.roas)}</td><td className={`${td} text-text-soft`}>{fmtEur(bi?.investment)}</td>
                  </tr>
                )
              })}</tbody>
            </table>
          ) : <p className="num text-[12px] text-text-soft">Sin objetivos de Meta ni Bing.</p>}
          <p className="num text-[11px] text-text-soft mt-2">Se comparan con el ROAS real en el análisis: Bing desde su hoja de Google Sheets y Meta desde su tabla de BigQuery (se configuran en Reglas y umbrales).</p>
        </Card>
      </div>

      {monthly && monthly.length > 0 && year && (
        <Card title={`Plan mensual ${year}`} right={<Seg value={year} onChange={setYear} options={years.map(y => ({ v: y, l: String(y) }))} />}>
          <div className="overflow-x-auto">
            <table className="w-full num text-[12px]">
              <thead><tr className="text-text-soft text-[10px] tracking-widest uppercase border-b border-bg-border">
                <th className="py-2 px-2 text-left">Mes</th>
                {TARGET_TYPES.map(t => <th key={t} className={th}>ROAS {TYPE_LABEL[t]}</th>)}
                <th className={th}>Inversión total</th><th className={th}>Valor total</th><th className={th}>Clics total</th>
              </tr></thead>
              <tbody>{MONTH_LABEL.map((ml, i) => {
                const row = (t: string) => monthly.find(m => m.year === year && m.month === i + 1 && m.type === t)
                const r = (t: string) => { const x = row(t); return x && x.investment > 0 ? x.convValue / x.investment : null }
                const tot = row('TOTAL')
                return (
                  <tr key={ml} className="border-b border-bg-border/50">
                    <td className="py-1.5 px-2 text-text-primary">{ml}</td>
                    {TARGET_TYPES.map(t => <td key={t} className={`${td} ${t === 'TOTAL' ? 'text-text-primary font-bold' : ''}`}>{fmtRoas(r(t))}</td>)}
                    <td className={`${td} text-text-soft`}>{fmtEur(tot?.investment)}</td>
                    <td className={`${td} text-text-soft`}>{fmtEur(tot?.convValue)}</td>
                    <td className={`${td} text-text-soft`}>{tot?.clicks != null ? Math.round(tot.clicks).toLocaleString('es-ES') : '—'}</td>
                  </tr>
                )
              })}</tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}
