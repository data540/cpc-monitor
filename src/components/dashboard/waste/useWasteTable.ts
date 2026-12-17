'use client'

// Estado, filtros y columnas calculadas de la tabla de Desperdicio (términos y palabras clave).
// Compartido por CPA, CPC y ROAS Analysis: solo cambia la métrica de la última columna.
import { useEffect, useMemo, useState } from 'react'
import type { CpaWaste, WasteRow } from '@/lib/cpa/types'
import { useSort } from '../cpa/useSort'

export type WasteMetric = 'cpa' | 'cpc' | 'roas'
export type WasteKind = 'term' | 'keyword'
export type WasteTableRow = WasteRow & {
  cpc: number | null; cpa: number | null; roas: number | null
  target: number | null   // ROAS objetivo de su campaña (solo en ROAS Analysis)
  flagged: boolean        // gasto ≥ 2 × CPA de referencia sin conversiones
}

export function useWasteTable(waste: CpaWaste | undefined, ref: number, targetOf?: (campaign: string) => number | null) {
  const [kind, setKind] = useState<WasteKind>('term')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<string[]>([])
  const [onlyNoConv, setOnlyNoConv] = useState(false)

  const all = useMemo<WasteTableRow[]>(() => (waste ? (kind === 'term' ? waste.terms : waste.keywords) : []).map(r => ({
    ...r,
    cpc:  r.clicks > 0 ? r.cost / r.clicks : null,
    cpa:  r.conversions > 0 ? r.cost / r.conversions : null,
    roas: r.cost > 0 ? r.value / r.cost : null,
    target: targetOf?.(r.campaign) ?? null,
    flagged: r.conversions === 0 && ref > 0 && r.cost >= 2 * ref,
  })), [waste, kind, ref, targetOf])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return all.filter(r => (!q || r.text.toLowerCase().includes(q))
      && (!status.length || (r.status !== null && status.includes(r.status)))
      && (!onlyNoConv || r.conversions === 0))
  }, [all, query, status, onlyNoConv])
  const statuses = useMemo(() => [...new Set(all.map(r => r.status).filter((s): s is string => !!s))], [all])
  const sort = useSort(rows, 'cost')
  useEffect(() => { setStatus([]) }, [kind])

  return {
    kind, setKind, query, setQuery, status, setStatus, onlyNoConv, setOnlyNoConv, all, rows, statuses, sort, ref,
    filtered: !!query || status.length > 0 || onlyNoConv,
    clear: () => { setQuery(''); setStatus([]); setOnlyNoConv(false) },
  }
}
export type WasteTable = ReturnType<typeof useWasteTable>
