'use client'

// Desperdicio: KPIs, Pareto del gasto sin conversiones y tabla de términos / palabras clave.
// La última columna es la métrica de la sección: CPA, CPC o ROAS.
import { useState } from 'react'
import type { CpaWaste } from '@/lib/cpa/types'
import { fmtMoney, fmtNum, fmtPct, safeDiv } from '@/lib/cpa/metrics'
import { ParetoChart } from '../cpa/CpaCharts'
import { MultiSelect } from '../cpa/MultiSelect'
import { SortTh } from '../cpa/useSort'
import { Card, Seg, fmtRoas } from '../roas/ui'
import type { WasteKind, WasteMetric, WasteTable, WasteTableRow } from './useWasteTable'

const KW_STATUS: Record<string, string> = {
  ENABLED: 'Activa', PAUSED: 'Pausada', AD_GROUP_PAUSED: 'Grupo pausado', CAMPAIGN_PAUSED: 'Campaña pausada', REMOVED: 'Eliminada',
}
const TERM_STATUS: Record<string, string> = {
  ADDED: 'Añadido como palabra clave', EXCLUDED: 'Excluido (negativa)', ADDED_EXCLUDED: 'Añadido y excluido', NONE: 'Sin añadir',
}
const statusLabel = (kind: WasteKind, s: string | null) => (s ? (kind === 'term' ? TERM_STATUS : KW_STATUS)[s] ?? s : '—')
const statusClass = (s: string | null) =>
  s === 'ENABLED' ? 'text-green-DEFAULT' : s === 'EXCLUDED' ? 'text-cyan-DEFAULT' : s === 'REMOVED' ? 'text-red-DEFAULT'
    : s === 'ADDED' || s === 'ADDED_EXCLUDED' ? 'text-text-primary' : 'text-amber-DEFAULT'

// ── Exportación (CSV para Excel en español y TXT) ──
function downloadFile(filename: string, content: string, mime: string) {
  // BOM para que Excel abra bien los acentos
  const blob = new Blob(['﻿' + content], { type: `${mime};charset=utf-8` })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
const csvCell = (v: string) => (/[;"\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
// Números con coma decimal y sin separador de miles (formato que Excel en español interpreta)
const csvNum = (n: number | null, digits = 2) => (n === null || !isFinite(n) ? '' : n.toFixed(digits).replace('.', ','))

type CsvCol = [string, (r: WasteTableRow) => string]
function toCsv(rows: WasteTableRow[], kind: WasteKind, metric: WasteMetric, currency: string): string {
  const roasCols: CsvCol[] = [
    [`Valor de conversión (${currency})`, r => csvNum(r.value)], ['ROAS', r => csvNum(r.roas)], ['ROAS objetivo', r => csvNum(r.target)],
  ]
  const cols: CsvCol[] = [
    [kind === 'term' ? 'Término de búsqueda' : 'Palabra clave', r => r.text],
    ['Concordancia', r => r.matchType ?? ''], ['Estado', r => statusLabel(kind, r.status)],
    ['Campaña', r => r.campaign], ['Grupo de anuncios', r => r.adGroup ?? ''],
    [`Coste (${currency})`, r => csvNum(r.cost)], ['Clics', r => String(r.clicks)],
    [`CPC medio (${currency})`, r => csvNum(r.cpc)], ['Impresiones', r => String(r.impressions)],
    ['Conversiones', r => csvNum(r.conversions)], [`CPA (${currency})`, r => csvNum(r.cpa)],
    ...(metric === 'roas' ? roasCols : []),
    ['Gasto ≥ 2× ref. sin conversiones', r => (r.flagged ? 'Sí' : 'No')],
  ]
  return [cols.map(c => csvCell(c[0])).join(';'), ...rows.map(r => cols.map(c => csvCell(c[1](r))).join(';'))].join('\r\n')
}
// TXT: un término por línea (sin duplicados), listo para pegar como negativas o palabras clave
const toTxt = (rows: WasteTableRow[]) => [...new Set(rows.map(r => r.text))].join('\r\n')

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-bg-card border border-bg-border rounded-lg p-4">
      <p className="num text-[10px] text-text-soft tracking-widest uppercase mb-2">{label}</p>
      <p className="num text-xl font-bold text-text-primary">{value}</p>
    </div>
  )
}

export function WasteKindSeg({ t }: { t: WasteTable }) {
  return <Seg value={t.kind} onChange={t.setKind} options={[{ v: 'term', l: 'Términos de búsqueda' }, { v: 'keyword', l: 'Palabras clave' }]} />
}

export function WastePanel({ waste, t, metric, currency, accountName, periodEnd }: {
  waste: CpaWaste; t: WasteTable; metric: WasteMetric; currency: string; accountName: string; periodEnd: string
}) {
  const [copied, setCopied] = useState(false)
  const isTerm = t.kind === 'term'
  const total = isTerm ? waste.totals.termCost : waste.totals.keywordCost
  const noConv = isTerm ? waste.totals.termCostNoConv : waste.totals.keywordCostNoConv
  const flagged = t.rows.filter(r => r.flagged)
  const avgCpc = safeDiv(total, t.all.reduce((s, r) => s + r.clicks, 0))
  const avgRoas = safeDiv(t.all.reduce((s, r) => s + r.value, 0), total)

  const metricCell = (r: WasteTableRow) => {
    if (metric === 'cpc') {
      return <td className={`py-1.5 px-2 text-right ${r.cpc && avgCpc && r.cpc > avgCpc * 1.5 ? 'text-amber font-bold' : ''}`}>{fmtMoney(r.cpc, currency)}</td>
    }
    if (metric === 'roas') {
      return (
        <td title={`Valor de conversión: ${fmtMoney(r.value, currency)}${r.target ? ` · ROAS objetivo: ${fmtRoas(r.target)}` : ''}`}
          className={`py-1.5 px-2 text-right ${r.roas !== null && r.target && r.roas < r.target ? 'text-amber font-bold' : ''}`}>{fmtRoas(r.roas)}</td>
      )
    }
    return <td className={`py-1.5 px-2 text-right ${r.cpa && t.ref && r.cpa > t.ref * 1.5 ? 'text-amber font-bold' : ''}`}>{fmtMoney(r.cpa, currency)}</td>
  }
  const metricNote = {
    cpa:  '',
    cpc:  ` En ámbar: CPC más de un 50 % por encima de la media (${fmtMoney(avgCpc, currency)}).`,
    roas: ' En ámbar: ROAS por debajo del objetivo de su campaña.',
  }[metric]

  return (
    <>
      <div className={`grid grid-cols-2 gap-3 ${metric === 'cpa' ? 'lg:grid-cols-4' : 'lg:grid-cols-5'}`}>
        <Kpi label="Gasto analizado" value={fmtMoney(total, currency, 0)} />
        <Kpi label="Gasto sin conversiones" value={fmtMoney(noConv, currency, 0)} />
        <Kpi label="% sin conversiones" value={fmtPct(total ? noConv / total : null, 0)} />
        <Kpi label="Con gasto ≥ 2 × ref. sin conv." value={String(t.all.filter(r => r.flagged).length)} />
        {metric === 'cpc' && <Kpi label="CPC medio analizado" value={fmtMoney(avgCpc, currency)} />}
        {metric === 'roas' && <Kpi label="ROAS analizado" value={fmtRoas(avgRoas)} />}
      </div>
      <Card title="Dónde se concentra el gasto sin conversiones">
        <ParetoChart rows={t.all} currency={currency} />
      </Card>
      <Card title={`${isTerm ? 'Términos de búsqueda' : 'Palabras clave'} (${t.rows.length}${t.rows.length !== t.all.length ? ` de ${t.all.length}` : ''})`} right={flagged.length > 0 && isTerm ? (
        <button onClick={() => {
          navigator.clipboard.writeText(flagged.map(r => `[${r.text}]`).join('\n')).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })
        }} className="num text-[12px] px-3 py-2 rounded-md border border-cyan-DEFAULT/40 text-cyan-DEFAULT hover:bg-cyan-DEFAULT/10">
          {copied ? '✓ Copiadas' : `Copiar ${flagged.length} negativas [exacta]`}
        </button>
      ) : undefined}>
        <div className="flex items-center gap-2 flex-wrap mb-3">
          <input value={t.query} onChange={e => t.setQuery(e.target.value)}
            placeholder={isTerm ? 'Filtrar términos por texto…' : 'Filtrar palabras clave por texto…'}
            className="num text-[12px] bg-bg-surface border border-bg-line rounded-md px-2.5 py-2 text-text-primary placeholder:text-text-soft w-64" />
          <MultiSelect value={t.status} onChange={t.setStatus} allLabel="Todos los estados" noun="estados" width="w-56"
            options={t.statuses.map(s => ({ v: s, l: statusLabel(t.kind, s), count: t.all.filter(r => r.status === s).length }))} />
          <label className="num text-[12px] text-text-soft flex items-center gap-2 cursor-pointer select-none">
            <input type="checkbox" checked={t.onlyNoConv} onChange={e => t.setOnlyNoConv(e.target.checked)} />
            Solo sin conversiones
          </label>
          {t.filtered && (
            <button onClick={t.clear}
              className="num text-[12px] px-3 py-2 rounded-md border border-bg-line text-text-primary hover:bg-bg-hover">Limpiar filtros</button>
          )}
          <div className="flex items-center gap-2 ml-auto">
            <span className="num text-[11px] text-text-soft">Exportar {t.rows.length} {isTerm ? 'términos' : 'palabras clave'}:</span>
            {(['csv', 'txt'] as const).map(fmt => (
              <button key={fmt} disabled={!t.rows.length}
                title={fmt === 'csv' ? 'Todas las columnas, para Excel (separador ;)' : 'Un término por línea, sin duplicados'}
                onClick={() => {
                  const name = `${isTerm ? 'terminos-busqueda' : 'palabras-clave'}-${accountName.replace(/[^\w-]+/g, '_')}-${periodEnd}.${fmt}`
                  if (fmt === 'csv') downloadFile(name, toCsv(t.sort.sorted, t.kind, metric, currency), 'text/csv')
                  else downloadFile(name, toTxt(t.sort.sorted), 'text/plain')
                }}
                className="num text-[12px] font-bold px-3 py-2 rounded-md border border-cyan-DEFAULT/40 text-cyan-DEFAULT hover:bg-cyan-DEFAULT/10 disabled:opacity-40 uppercase">
                ⬇ {fmt}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
          <table className="w-full num text-[12px]">
            <thead className="sticky top-0 bg-bg-card"><tr className="text-text-soft text-[10px] tracking-widest uppercase border-b border-bg-border">
              <SortTh s={t.sort} k="text" label={isTerm ? 'Término' : 'Palabra clave'} align="left" />
              <SortTh s={t.sort} k="status" label="Estado" align="left" />
              <SortTh s={t.sort} k="campaign" label="Campaña / grupo" align="left" />
              <SortTh s={t.sort} k="cost" label="Coste" />
              <SortTh s={t.sort} k="clicks" label="Clics" />
              {metric !== 'cpc' && <SortTh s={t.sort} k="cpc" label="CPC medio" />}
              <SortTh s={t.sort} k="conversions" label="Conv." />
              <SortTh s={t.sort} k={metric} label={metric.toUpperCase()} />
            </tr></thead>
            <tbody>
              {t.rows.length === 0 && <tr><td colSpan={metric === 'cpc' ? 7 : 8} className="py-6 text-center text-text-soft">{t.all.length ? 'Nada coincide con los filtros' : 'Sin gasto en este periodo'}</td></tr>}
              {t.sort.sorted.slice(0, 300).map((r, i) => (
                <tr key={i} className={`border-b border-bg-border/50 ${r.flagged ? 'bg-red/10' : ''}`}>
                  <td className="py-1.5 px-2 text-text-primary">{r.text}{r.matchType && <span className="text-[10px] text-text-soft ml-1">{r.matchType.toLowerCase()}</span>}</td>
                  <td className={`py-1.5 px-2 whitespace-nowrap ${statusClass(r.status)}`}>{statusLabel(t.kind, r.status)}</td>
                  <td className="py-1.5 px-2 text-text-soft max-w-[240px] truncate" title={`${r.campaign} / ${r.adGroup ?? ''}`}>{r.campaign}{r.adGroup ? ` / ${r.adGroup}` : ''}</td>
                  <td className={`py-1.5 px-2 text-right ${r.flagged ? 'text-red font-bold' : ''}`}>{fmtMoney(r.cost, currency)}</td>
                  <td className="py-1.5 px-2 text-right">{fmtNum(r.clicks)}</td>
                  {metric !== 'cpc' && <td className="py-1.5 px-2 text-right">{fmtMoney(r.cpc, currency)}</td>}
                  <td className="py-1.5 px-2 text-right">{fmtNum(r.conversions, 1)}</td>
                  {metricCell(r)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="num text-[11px] text-text-soft mt-2">Se analizan los 500 elementos con más gasto del periodo (se muestran hasta 300 tras filtrar). En rojo: gasto de al menos 2 veces el CPA de referencia ({fmtMoney(t.ref || null, currency)}) sin conversiones.{metricNote}</p>
      </Card>
    </>
  )
}
