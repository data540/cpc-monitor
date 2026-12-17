'use client'

// Pestaña Desperdicio de CPC y ROAS Analysis: selector de cuenta y campañas, carga de datos y panel.
// (CPA Analysis usa WastePanel directamente porque comparte la carga con sus otras pestañas.)
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CpaOverview, CpaPeriod, CpaWaste } from '@/lib/cpa/types'
import { buildCampaignViews, referenceCpa } from '@/lib/cpa/metrics'
import { MultiSelect } from '../cpa/MultiSelect'
import { Card, Empty, api } from '../roas/ui'
import { WasteKindSeg, WastePanel } from './WastePanel'
import { type WasteMetric, useWasteTable } from './useWasteTable'

export interface WasteCampaign { id: string; accountId: string; name: string; target: number | null }

export function WasteSection({ metric, accounts, days, refreshKey, campaigns, controls }: {
  metric: WasteMetric
  accounts: { id: string; name: string }[]
  days: CpaPeriod
  refreshKey: number            // al cambiar, vuelve a leer Google Ads sin caché
  campaigns?: WasteCampaign[]   // si se indica, solo se analizan estas campañas (con su ROAS objetivo)
  controls?: ReactNode
}) {
  const [accountSel, setAccountSel] = useState('')
  const accountId = accounts.some(a => a.id === accountSel) ? accountSel : accounts[0]?.id ?? ''
  // La selección de campañas va ligada a su cuenta: al cambiar de cuenta no se arrastra
  const [camp, setCamp] = useState<{ accountId: string; ids: string[] }>({ accountId: '', ids: [] })
  const [data, setData] = useState<Record<string, { overview: CpaOverview; waste: CpaWaste }>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState<Record<string, boolean>>({})

  const own = useMemo(() => campaigns?.filter(c => c.accountId === accountId), [campaigns, accountId])
  const campSel = useMemo(
    () => (camp.accountId === accountId ? camp.ids.filter(id => !own || own.some(c => c.id === id)) : []),
    [camp, accountId, own])
  const noCampaigns = own?.length === 0
  const scope = (campSel.length ? [...campSel] : own?.map(c => c.id) ?? []).sort().join(',')
  const key = `${accountId}:${days}:${scope}`

  const load = useCallback(async (force: boolean) => {
    if (!accountId || noCampaigns) return
    setLoading(s => ({ ...s, [key]: true }))
    setErrors(s => { const n = { ...s }; delete n[key]; return n })
    try {
      const qs = new URLSearchParams({ customerId: accountId, days: String(days) })
      if (force) qs.set('refresh', '1')
      const wqs = new URLSearchParams(qs)
      if (scope) wqs.set('campaignIds', scope)
      const [overview, waste] = await Promise.all([
        api<CpaOverview>(`/api/cpa/overview?${qs}`), api<CpaWaste>(`/api/cpa/waste?${wqs}`),
      ])
      setData(s => ({ ...s, [key]: { overview, waste } }))
    } catch (e) {
      setErrors(s => ({ ...s, [key]: (e as Error).message }))
    } finally {
      setLoading(s => ({ ...s, [key]: false }))
    }
  }, [accountId, days, scope, key, noCampaigns])

  const lastRefresh = useRef(refreshKey)
  useEffect(() => {
    const force = lastRefresh.current !== refreshKey
    lastRefresh.current = refreshKey
    if (force) setData({})
    if (force || !data[key]) load(force)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, refreshKey, noCampaigns])

  const current = data[key]
  // Mientras cargan otras campañas, la lista sale del último resumen de la cuenta
  const overview = current?.overview ?? Object.values(data).find(d => d.overview.customerId === accountId)?.overview

  // Misma referencia que en CPA Analysis: la de la campaña si hay una sola elegida; si no, la de la cuenta
  const ref = useMemo(() => {
    if (!overview) return 0
    const one = campSel.length === 1 ? buildCampaignViews(overview, 'primary').find(v => v.id === campSel[0])?.refCpa : null
    return one ?? referenceCpa(overview, 'primary') ?? 0
  }, [overview, campSel])
  const targets = useMemo(() => new Map(own?.map(c => [c.name, c.target] as const)), [own])
  const targetOf = useCallback((name: string) => targets.get(name) ?? null, [targets])
  const table = useWasteTable(current?.waste, ref, targetOf)

  const options: { id: string; name: string }[] = own ?? overview?.campaigns ?? []

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          {accounts.length > 1 && (
            <MultiSelect multiple={false} value={accountId} onChange={setAccountSel} width="w-60"
              options={accounts.map(a => ({ v: a.id, l: a.name }))} />
          )}
          <MultiSelect value={campSel} onChange={ids => setCamp({ accountId, ids })} noun="campañas" width="w-80" allLabel="Todas las campañas"
            options={options.map(c => ({ v: c.id, l: c.name }))} />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {controls}
          <WasteKindSeg t={table} />
        </div>
      </div>
      {noCampaigns ? <Card><Empty text="Esta cuenta no tiene campañas en el análisis de este periodo" /></Card>
        : errors[key] ? <Card><p className="num text-[12px] text-red-DEFAULT">{errors[key]}</p></Card>
        : !current || loading[key] ? <Card><Empty text="Cargando datos de Google Ads…" /></Card>
        : (
          <>
            {current.waste.unavailable.length > 0 && (
              <p className="num text-[11px] text-amber-DEFAULT">Google Ads no ha devuelto: {current.waste.unavailable.join(', ')}. Pulsa Actualizar para reintentarlo.</p>
            )}
            <WastePanel waste={current.waste} t={table} metric={metric} currency={current.overview.currency}
              accountName={current.overview.name} periodEnd={current.overview.period.end} />
          </>
        )}
    </div>
  )
}
