'use client'

// ── ROAS Analysis ──
// ROAS real de Google Ads frente a los objetivos del cliente (Excel formato Air Europa),
// a 7, 14, 30 y 60 días, por tipo de campaña, mercado y campaña.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAccountContext } from '@/contexts/AccountContext'
import { AppSidebar } from '@/components/layout/AppSidebar'
import type { ClientDetail, ClientSummary, RoasAnalysis } from '@/lib/roas/types'
import { MultiSelect } from './cpa/MultiSelect'
import { ConfigPanel } from './roas/ConfigPanel'
import { TargetsView } from './roas/TargetsView'
import { CampaignsTab, SummaryTab, TypesMarketsTab } from './roas/AnalysisViews'
import { AlertsTab, PathTab, alertsOf } from './roas/PathTab'
import { AiTab, type AiResult } from './roas/AiTab'
import { HistoryTab } from './roas/HistoryTab'
import { useModelChoice } from './ModelPicker'
import { Card, Empty, Seg, api } from './roas/ui'
import { GuideButton } from '@/components/guia/GuideButton'
import { WasteSection } from './waste/WasteSection'

type Tab = 'resumen' | 'tipos' | 'campanas' | 'desperdicio' | 'camino' | 'alertas' | 'ia' | 'historial' | 'objetivos' | 'config'
const TABS: { id: Tab; label: string }[] = [
  { id: 'resumen', label: 'Resumen' }, { id: 'tipos', label: 'Tipos y mercados' }, { id: 'campanas', label: 'Campañas' },
  { id: 'desperdicio', label: 'Desperdicio' },
  { id: 'camino', label: 'Camino al objetivo' }, { id: 'alertas', label: 'Alertas' },
  { id: 'ia', label: 'Análisis IA' }, { id: 'historial', label: 'Historial' },
  { id: 'objetivos', label: 'Objetivos' }, { id: 'config', label: 'Configuración' },
]
const ANALYSIS_TABS: Tab[] = ['resumen', 'tipos', 'campanas', 'desperdicio', 'camino', 'alertas', 'ia']
// Pestañas que de momento solo funcionan con Google Ads (Bing no tiene objetivos por tipo ni mercado)
const GOOGLE_ONLY_TABS: Tab[] = ['desperdicio', 'camino', 'alertas', 'ia']
type Channel = 'google' | 'bing' | 'meta'
const CHANNEL_LABEL: Record<Channel, string> = { google: 'Google Ads', bing: 'Bing', meta: 'Meta' }
const PERIODS = [7, 14, 30, 60] as const
type Period = typeof PERIODS[number]
const CLIENT_KEY = 'roas_client'

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })

export function RoasAnalysisClient() {
  const { accounts } = useAccountContext()
  const [tab, setTab] = useState<Tab>('resumen')
  const [clients, setClients] = useState<ClientSummary[] | null>(null)
  const [clientId, setClientId] = useState('')
  const [client, setClient] = useState<ClientDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)
  const [pendingImport, setPendingImport] = useState(false)

  const [days, setDays] = useState<Period>(30)
  const [accFilter, setAccFilter] = useState<string[]>([])
  const [channelSel, setChannel] = useState<Channel>('google')
  const [analysis, setAnalysis] = useState<Record<string, RoasAnalysis>>({})
  const [anLoading, setAnLoading] = useState(false)
  // El error se guarda con la clave (canal, periodo, cuentas) que lo produjo: al cambiar a otra vista no se arrastra
  const [anErr, setAnErr] = useState<{ key: string; msg: string } | null>(null)
  const [wasteRefresh, setWasteRefresh] = useState(0)
  const reqSeq = useRef(0)
  const clientSeq = useRef(0)
  const aiModel = useModelChoice()
  const [ai, setAi] = useState<Record<string, AiResult>>({})
  const [aiBusy, setAiBusy] = useState(false)
  const [aiError, setAiError] = useState('')

  const goTab = (id: Tab) => {
    if (id !== tab && pendingImport && !confirm('Tienes una vista previa del Excel sin guardar. Si sales, se perderá. ¿Salir igualmente?')) return
    if (id !== 'config') setPendingImport(false)
    setTab(id)
  }

  const loadClients = useCallback(async () => {
    try {
      const r = await api<{ clients: ClientSummary[] }>('/api/roas/clients')
      setClients(r.clients)
      setClientId(cur => {
        if (cur && r.clients.some(c => c.id === cur)) return cur
        let saved = ''
        try { saved = localStorage.getItem(CLIENT_KEY) ?? '' } catch {}
        return r.clients.find(c => c.id === saved)?.id ?? r.clients[0]?.id ?? ''
      })
      if (!r.clients.length) setTab('config')
    } catch (e) { setError((e as Error).message) }
  }, [])

  const loadClient = useCallback(async (id: string) => {
    const seq = ++clientSeq.current // si entretanto se elige otro cliente, esta respuesta se descarta
    if (!id) { setClient(null); return }
    setLoading(true); setError('')
    try {
      const c = await api<ClientDetail>(`/api/roas/clients/${id}`)
      if (seq !== clientSeq.current) return
      setClient(c)
      setLastUpdate(new Date())
    } catch (e) {
      if (seq === clientSeq.current) { setError((e as Error).message); setClient(null) }
    } finally { if (seq === clientSeq.current) setLoading(false) }
  }, [])

  useEffect(() => { loadClients() }, [loadClients])
  useEffect(() => {
    loadClient(clientId)
    setAccFilter([])
    try { if (clientId) localStorage.setItem(CLIENT_KEY, clientId) } catch {}
  }, [clientId, loadClient])

  // ── Análisis ──
  const versionId = client?.targets?.version.id ?? ''
  const channels: Channel[] = ['google', ...(client?.settings.bingSheet ? ['bing' as const] : []), ...(client?.settings.metaTable ? ['meta' as const] : [])]
  const channel: Channel = channels.includes(channelSel) ? channelSel : 'google'
  const anKey = channel !== 'google'
    ? `${channel}:${clientId}:${versionId}:${days}`
    : `${clientId}:${versionId}:${days}:${[...accFilter].sort().join(',')}`
  const current = analysis[anKey]
  const anError = anErr?.key === anKey ? anErr.msg : ''
  const alerts = useMemo(() => (current && channel === 'google' ? alertsOf(current) : []), [current, channel])
  const aiKey = `${anKey}:${aiModel.family}`

  async function runAi() {
    setAiBusy(true); setAiError('')
    try {
      const r = await api<AiResult>(`/api/roas/clients/${clientId}/ai`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ days, accounts: accFilter.length ? accFilter : undefined, model: aiModel.model }),
      })
      setAi(s => ({ ...s, [aiKey]: r }))
    } catch (e) { setAiError((e as Error).message) } finally { setAiBusy(false) }
  }

  const loadAnalysis = useCallback(async (force = false) => {
    if (!clientId || !versionId) return
    const seq = ++reqSeq.current, key = anKey
    setAnLoading(true); setAnErr(null)
    try {
      const qs = new URLSearchParams({ days: String(days) })
      if (accFilter.length && channel === 'google') qs.set('accounts', accFilter.join(','))
      if (force) qs.set('refresh', '1')
      const r = await api<RoasAnalysis>(`/api/roas/clients/${clientId}/${channel === 'google' ? 'analysis' : channel}?${qs}`)
      if (seq !== reqSeq.current) return
      setAnalysis(s => ({ ...s, [key]: r }))
      setLastUpdate(new Date())
    } catch (e) {
      if (seq === reqSeq.current) setAnErr({ key, msg: (e as Error).message })
    } finally {
      if (seq === reqSeq.current) setAnLoading(false)
    }
  }, [clientId, versionId, days, accFilter, anKey, channel])

  useEffect(() => {
    if (ANALYSIS_TABS.includes(tab) && versionId && !analysis[anKey]) loadAnalysis()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, anKey, versionId])

  const refresh = () => {
    loadClients(); loadClient(clientId)
    if (ANALYSIS_TABS.includes(tab)) loadAnalysis(true)
    if (tab === 'desperdicio') setWasteRefresh(n => n + 1)
  }

  const isAnalysisTab = ANALYSIS_TABS.includes(tab)
  // Solo las campañas del análisis (sin las excluidas por las reglas), de más a menos inversión
  const wasteCampaigns = useMemo(() => (current && channel === 'google' ? [...current.campaigns].sort((a, b) => b.costEur - a.costEur) : []), [current, channel])

  return (
    <div className="flex h-screen bg-bg-base overflow-hidden">
      <AppSidebar activeSection="roas-analysis" lastUpdate={lastUpdate} loading={loading || anLoading} onRefresh={refresh} />

      <main className="ml-[240px] flex-1 overflow-y-auto px-8 py-8 space-y-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <p className="num text-[11px] text-text-soft tracking-[0.2em] uppercase mb-1">Análisis › ROAS</p>
            <div className="flex items-center gap-2">
              <h1 className="num text-xl font-bold text-text-primary tracking-wide">ROAS Analysis</h1>
              <GuideButton />
            </div>
            {isAnalysisTab && current ? (
              <p className="num text-[11px] text-text-soft mt-1">
                {fmtDate(current.windows.cur.start)} → {fmtDate(current.windows.cur.end)} · vs {fmtDate(current.windows.prev.start)} → {fmtDate(current.windows.prev.end)} y mismo periodo de {current.year - 1}
              </p>
            ) : client?.targets && (
              <p className="num text-[11px] text-text-soft mt-1">
                Objetivos: {client.targets.version.fileName} · {new Date(client.targets.version.uploadedAt).toLocaleDateString('es-ES')}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {isAnalysisTab && client?.targets && (
              <>
                {channels.length > 1 && <Seg value={channel} onChange={setChannel} options={channels.map(c => ({ v: c, l: CHANNEL_LABEL[c] }))} />}
                <Seg value={days} onChange={setDays} options={PERIODS.map(p => ({ v: p, l: `${p} d` }))} />
                {channel === 'google' && client.accounts.length > 1 && (
                  <MultiSelect value={accFilter} onChange={setAccFilter} allLabel="Todas las cuentas" noun="cuentas" width="w-52"
                    options={client.accounts.map(a => ({ v: a.customerId, l: a.name }))} />
                )}
              </>
            )}
            {clients && clients.length > 0 && (
              <MultiSelect multiple={false} value={clientId} onChange={setClientId} width="w-56"
                options={clients.map(c => ({ v: c.id, l: c.name, count: c.accounts }))} />
            )}
          </div>
        </div>

        <div className="flex gap-1 border-b border-bg-border overflow-x-auto">
          {TABS.map(t => (
            <button key={t.id} onClick={() => goTab(t.id)}
              className={`num text-[13px] px-4 py-2.5 tracking-wide border-b-2 -mb-px whitespace-nowrap transition-colors ${tab === t.id ? 'border-cyan-DEFAULT text-cyan-DEFAULT font-bold' : 'border-transparent text-text-soft hover:text-text-primary'}`}>
              {t.label}{t.id === 'alertas' && alerts.length ? ` (${alerts.length})` : ''}
            </button>
          ))}
        </div>

        {error && <p className="num text-[12px] text-red-DEFAULT">{error}</p>}
        {clients === null && !error && <Card><Empty text="Cargando clientes…" /></Card>}

        {/* Pestañas de análisis */}
        {isAnalysisTab && clients && (
          !clients.length ? <Card><Empty text="Aún no hay clientes. Créalo en Configuración e importa su Excel de objetivos." /></Card>
          : loading && !client ? <Card><Empty text="Cargando cliente…" /></Card>
          : client && !client.targets ? <Card><Empty text="Este cliente aún no tiene objetivos guardados. En Configuración, sube el Excel, pulsa «Vista previa» y después «Guardar como objetivos activos»." /></Card>
          : anError ? <Card><p className="num text-[12px] text-red-DEFAULT">{anError}</p></Card>
          : channel !== 'google' && GOOGLE_ONLY_TABS.includes(tab) ? <Card><Empty text={`Esta pestaña de momento solo está disponible para Google Ads. Para ${CHANNEL_LABEL[channel]}, usa Resumen, Tipos y mercados o Campañas.`} /></Card>
          : !current ? <Card><Empty text={channel === 'bing' ? `Leyendo la hoja de Bing (${days} días)…` : channel === 'meta' ? `Consultando Meta en BigQuery (${days} días)…` : `Consultando Google Ads (${client?.accounts.length ?? 0} cuentas, ${days} días)… puede tardar hasta un minuto.`} /></Card>
          : (
            <>
              {current.warnings.length > 0 && (
                <details className="num text-[11px] text-amber-DEFAULT">
                  <summary className="cursor-pointer">{current.warnings.length} aviso(s) del análisis</summary>
                  <ul className="list-disc ml-5 mt-1 space-y-0.5">{current.warnings.map(w => <li key={w}>{w}</li>)}</ul>
                </details>
              )}
              {anLoading && <p className="num text-[11px] text-text-soft">Actualizando…</p>}
              {tab === 'resumen' && <SummaryTab a={current} />}
              {tab === 'tipos' && <TypesMarketsTab a={current} />}
              {tab === 'campanas' && <CampaignsTab a={current} />}
              {tab === 'desperdicio' && (
                <WasteSection key={clientId} metric="roas" days={days} refreshKey={wasteRefresh} campaigns={wasteCampaigns}
                  accounts={current.accounts.map(a => ({ id: a.customerId, name: a.name }))} />
              )}
              {tab === 'camino' && <PathTab a={current} />}
              {tab === 'alertas' && <AlertsTab alerts={alerts} />}
              {tab === 'ia' && client && (
                <AiTab clientName={client.name} a={current} alerts={alerts} choice={aiModel}
                  result={ai[aiKey] ?? null} busy={aiBusy} error={aiError} onRun={runAi} />
              )}
            </>
          )
        )}

        {tab === 'historial' && clients && (
          !clients.length ? <Card><Empty text="Aún no hay clientes." /></Card>
          : client && !client.targets ? <Card><Empty text="Este cliente aún no tiene objetivos guardados." /></Card>
          : client?.targets && <HistoryTab clientId={client.id} />
        )}

        {tab === 'objetivos' && clients && (
          !clients.length ? <Card><Empty text="Aún no hay clientes. Créalo en Configuración e importa su Excel de objetivos." /></Card>
          : loading && !client ? <Card><Empty text="Cargando objetivos…" /></Card>
          : client && !client.targets ? <Card><Empty text="Este cliente aún no tiene objetivos guardados. En Configuración, sube el Excel, pulsa «Vista previa» y después «Guardar como objetivos activos»." /></Card>
          : client?.targets && (
            <>
              {client.targets.version.warnings.length > 0 && (
                <p className="num text-[11px] text-amber-DEFAULT">Avisos del import: {client.targets.version.warnings.join(' · ')}</p>
              )}
              <TargetsView annual={client.targets.annual} markets={client.targets.markets} channels={client.targets.channels} monthly={client.targets.monthly} />
            </>
          )
        )}

        {tab === 'config' && clients && (
          <ConfigPanel accounts={accounts} clients={clients} client={client}
            onChanged={() => { setAnalysis({}); refresh() }} onSelect={id => { setClientId(id); setTab('objetivos') }}
            onImported={() => { setPendingImport(false); setTab('objetivos') }} onPendingImport={setPendingImport} />
        )}
      </main>
    </div>
  )
}
