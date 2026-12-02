'use client'

// Configuración de ROAS Analysis: clientes, cuentas, reglas, importación del Excel y versiones
import { useEffect, useMemo, useState } from 'react'
import type { GoogleAdsAccount } from '@/types'
import { clientPrefixFromAccountName, countryFromAccountName, marketFromCountry } from '@/lib/roas/classify'
import {
  DEFAULT_SETTINGS, MARKETS, MARKET_LABEL,
  type ClientDetail, type ClientSettings, type ImportPreview, type Market,
} from '@/lib/roas/types'
import { MultiSelect } from '../cpa/MultiSelect'
import { TargetsView } from './TargetsView'
import { Btn, Card, api, inputCls } from './ui'

interface AccRow { customerId: string; name: string; currency: string; country: string; market: Market }

const toRow = (a: GoogleAdsAccount, s: ClientSettings): AccRow => {
  const country = countryFromAccountName(a.name) ?? a.country ?? ''
  return { customerId: a.id, name: a.name, currency: a.currency, country, market: marketFromCountry(country, s) }
}

// Tabla editable de cuentas (país y mercado)
function AccountsTable({ rows, onChange }: { rows: AccRow[]; onChange: (rows: AccRow[]) => void }) {
  const set = (i: number, patch: Partial<AccRow>) => onChange(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)))
  if (!rows.length) return <p className="num text-[12px] text-text-soft">Sin cuentas.</p>
  return (
    <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
      <table className="w-full num text-[12px]">
        <thead className="sticky top-0 bg-bg-card"><tr className="text-text-soft text-[10px] tracking-widest uppercase border-b border-bg-border">
          <th className="py-2 px-2 text-left">Cuenta</th><th className="py-2 px-2 text-left">Moneda</th>
          <th className="py-2 px-2 text-left">País</th><th className="py-2 px-2 text-left">Mercado</th><th />
        </tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={r.customerId} className="border-b border-bg-border/50">
            <td className="py-1.5 px-2 text-text-primary">{r.name}<span className="text-text-soft text-[11px] ml-2">{r.customerId}</span></td>
            <td className="py-1.5 px-2 text-text-soft">{r.currency}</td>
            <td className="py-1.5 px-2">
              <input value={r.country} maxLength={3} onChange={e => set(i, { country: e.target.value.toUpperCase() })} className={`${inputCls} w-16 py-1`} />
            </td>
            <td className="py-1.5 px-2">
              <select value={r.market} onChange={e => set(i, { market: e.target.value as Market })} className={`${inputCls} py-1`}>
                {MARKETS.map(m => <option key={m} value={m}>{MARKET_LABEL[m]}</option>)}
              </select>
            </td>
            <td className="py-1.5 px-2 text-right">
              <button onClick={() => onChange(rows.filter((_, k) => k !== i))} className="text-text-soft hover:text-red-DEFAULT" title="Quitar">✕</button>
            </td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}

// ── Alta de cliente ──
function NewClient({ accounts, assigned, onCreated, onCancel }: {
  accounts: GoogleAdsAccount[]; assigned: Set<string>; onCreated: (id: string) => void; onCancel?: () => void
}) {
  const free = useMemo(() => accounts.filter(a => !assigned.has(a.id)), [accounts, assigned])
  // Prefijos sugeridos ("Air Europa") con su número de cuentas
  const prefixes = useMemo(() => {
    const m = new Map<string, number>()
    for (const a of free) { const p = clientPrefixFromAccountName(a.name); if (p) m.set(p, (m.get(p) ?? 0) + 1) }
    return [...m.entries()].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1])
  }, [free])
  const [name, setName] = useState('')
  const [rows, setRows] = useState<AccRow[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const usePrefix = (p: string) => {
    setName(p)
    setRows(free.filter(a => clientPrefixFromAccountName(a.name) === p).map(a => toRow(a, DEFAULT_SETTINGS)))
  }
  const addIds = (ids: string[]) => {
    const have = new Set(rows.map(r => r.customerId))
    setRows([...rows, ...free.filter(a => ids.includes(a.id) && !have.has(a.id)).map(a => toRow(a, DEFAULT_SETTINGS))])
  }

  async function create() {
    setBusy(true); setError('')
    try {
      const r = await api<{ id: string }>('/api/roas/clients', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, accounts: rows.map(({ customerId, country, market }) => ({ customerId, country, market })) }),
      })
      onCreated(r.id)
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }

  return (
    <Card title="Nuevo cliente" right={onCancel && <Btn onClick={onCancel}>Cancelar</Btn>}>
      <div className="space-y-4">
        {prefixes.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="num text-[11px] text-text-soft">Sugerencias por nombre de cuenta:</span>
            {prefixes.map(([p, n]) => <Btn key={p} onClick={() => usePrefix(p)}>{p} ({n})</Btn>)}
          </div>
        )}
        <div className="flex items-center gap-2 flex-wrap">
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Nombre del cliente" className={`${inputCls} w-64`} />
          <MultiSelect value={[] as string[]} onChange={addIds} allLabel="Añadir cuentas…" noun="cuentas" width="w-72"
            options={free.filter(a => !rows.some(r => r.customerId === a.id)).map(a => ({ v: a.id, l: a.name }))} />
        </div>
        <AccountsTable rows={rows} onChange={setRows} />
        <p className="num text-[11px] text-text-soft">El país sale del final del nombre de la cuenta; ES = España, países americanos = América y el resto = Europa. Revísalo antes de crear.</p>
        {error && <p className="num text-[12px] text-red-DEFAULT">{error}</p>}
        <Btn variant="primary" onClick={create} disabled={busy || name.trim().length < 2}>{busy ? 'Creando…' : `Crear cliente con ${rows.length} cuentas`}</Btn>
      </div>
    </Card>
  )
}

// ── Importación del Excel ──
function ImportTargets({ clientId, onSaved, onPending }: { clientId: string; onSaved: () => void; onPending?: (pending: boolean) => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { onPending?.(!!preview) }, [preview, onPending])

  async function send(commit: boolean) {
    if (!file) return
    setBusy(true); setError('')
    const fd = new FormData()
    fd.set('file', file); fd.set('commit', commit ? '1' : '0')
    try {
      const r = await api<{ preview: ImportPreview }>(`/api/roas/clients/${clientId}/targets`, { method: 'POST', body: fd })
      if (commit) { setFile(null); setPreview(null); onSaved() } else setPreview(r.preview)
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }

  return (
    <Card title="Importar Excel de objetivos">
      <div className="space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          <input type="file" accept=".xlsx" onChange={e => { setFile(e.target.files?.[0] ?? null); setPreview(null) }}
            className="num text-[12px] text-text-soft file:mr-3 file:px-3 file:py-2 file:rounded-md file:border file:border-bg-line file:bg-bg-surface file:text-text-primary" />
          <Btn onClick={() => send(false)} disabled={!file || busy}>{busy && !preview ? 'Leyendo…' : 'Vista previa'}</Btn>
        </div>
        <p className="num text-[11px] text-text-soft">Formato Air Europa: pestañas "ROAS" (plan mensual por tipo), "CR" (clics), "Objetivos ROAS" (mercados) y "META y BING". Guardar crea una versión nueva; las anteriores se pueden restaurar.</p>
        {error && <p className="num text-[12px] text-red-DEFAULT">{error}</p>}
        {preview && (
          <div className="space-y-3 pt-2">
            <div className="sticky top-0 z-10 border border-cyan-DEFAULT/40 bg-bg-card rounded-md p-3 shadow-lg shadow-black/40 flex items-center justify-between gap-3 flex-wrap">
              <p className="num text-[12px] text-text-primary"><strong className="text-cyan-DEFAULT">Vista previa, aún no guardada.</strong> Revisa las cifras y pulsa «Guardar como objetivos activos» para usarlas en el análisis.</p>
              <Btn variant="primary" onClick={() => send(true)} disabled={busy}>{busy ? 'Guardando…' : 'Guardar como objetivos activos'}</Btn>
            </div>
            {preview.warnings.length > 0 && (
              <div className="border border-amber-DEFAULT/30 bg-amber-DEFAULT/10 rounded-md p-3">
                <p className="num text-[11px] text-amber-DEFAULT font-bold mb-1">Avisos de validación</p>
                <ul className="num text-[12px] text-text-primary list-disc ml-5">{preview.warnings.map(w => <li key={w}>{w}</li>)}</ul>
              </div>
            )}
            <TargetsView annual={preview.annual} markets={preview.markets} channels={preview.channels} />
          </div>
        )}
      </div>
    </Card>
  )
}

// ── Reglas del cliente ──
function RulesEditor({ client, onSaved }: { client: ClientDetail; onSaved: () => void }) {
  const s = client.settings
  const list = (a: string[]) => a.join(', ')
  const [brand, setBrand] = useState(list(s.brandKeywords))
  const [dgen, setDgen] = useState(list(s.demandGenKeywords))
  const [gen, setGen] = useState(list(s.genericKeywords ?? []))
  const [excl, setExcl] = useState(list(s.excludeKeywords ?? []))
  const [am, setAm] = useState(list(s.americasCountries))
  const [green, setGreen] = useState(String(Math.round(s.greenAt * 100)))
  const [amber, setAmber] = useState(String(Math.round(s.amberAt * 100)))
  const [minShare, setMinShare] = useState(String(s.minSpendShare * 100))
  const [minConv, setMinConv] = useState(String(s.minConversions ?? 10))
  const [bing, setBing] = useState(s.bingSheet ?? '')
  const [meta, setMeta] = useState(s.metaTable ?? '')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const split = (v: string) => v.split(',').map(x => x.trim()).filter(Boolean)

  async function save() {
    setBusy(true); setMsg('')
    try {
      await api(`/api/roas/clients/${client.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: {
          brandKeywords: split(brand), demandGenKeywords: split(dgen), genericKeywords: split(gen), excludeKeywords: split(excl), americasCountries: split(am),
          greenAt: Number(green) / 100, amberAt: Number(amber) / 100, minSpendShare: Number(minShare) / 100, minConversions: Math.round(Number(minConv)), bingSheet: bing.trim(), metaTable: meta.trim(),
        } }),
      })
      setMsg('Guardado'); onSaved()
    } catch (e) { setMsg((e as Error).message) } finally { setBusy(false) }
  }

  const field = (label: string, v: string, set: (v: string) => void, hint: string, w = 'w-full') => (
    <label className="block">
      <span className="num text-[11px] text-text-soft">{label}</span>
      <input value={v} onChange={e => set(e.target.value)} className={`${inputCls} ${w} mt-1`} />
      <span className="num text-[10px] text-text-soft">{hint}</span>
    </label>
  )

  return (
    <Card title="Reglas y umbrales">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {field('Marca: el nombre de la campaña contiene', brand, setBrand, 'Separadas por comas, sin distinguir mayúsculas. El resto de búsqueda cuenta como Genéricas.')}
        {field('Demand Gen: el nombre contiene', dgen, setDgen, 'Además, toda campaña del canal Demand Gen de Google Ads.')}
        {field('Genéricas siempre: el nombre contiene', gen, setGen, 'Ganan a Marca: toda campaña de rutas es Genéricas aunque lleve MARCA.')}
        {field('Excluir del análisis: el nombre contiene', excl, setExcl, 'No cuentan en ningún tipo ni en el total (p. ej. AGENCIAS).')}
        {field('Hoja de Bing (enlace de Google Sheets)', bing, setBing, 'Compártela como Lector con la cuenta de servicio de la app. Vacío = sin Bing.')}
        {field('Tabla de Meta en BigQuery (proyecto.dataset.tabla)', meta, setMeta, 'Compártela como BigQuery Data Viewer con la cuenta de servicio. Vacío = sin Meta.')}
        {field('Países de América', am, setAm, 'Códigos del nombre de cuenta. ES = España; cualquier otro país = Europa.')}
        <div className="flex gap-3 items-end flex-wrap">
          {field('Verde desde (% objetivo)', green, setGreen, '', 'w-24')}
          {field('Ámbar desde (%)', amber, setAmber, '', 'w-24')}
          {field('Insuficiente: menos de (conversiones)', minConv, setMinConv, '', 'w-24')}
          {field('y menos de (% inv. del tipo)', minShare, setMinShare, '', 'w-24')}
        </div>
      </div>
      <div className="flex items-center gap-3 mt-4">
        <Btn variant="primary" onClick={save} disabled={busy}>{busy ? 'Guardando…' : 'Guardar reglas'}</Btn>
        {msg && <span className="num text-[12px] text-text-soft">{msg}</span>}
      </div>
    </Card>
  )
}

// ── Panel principal ──
export function ConfigPanel({ accounts, clients, client, onChanged, onSelect, onImported, onPendingImport }: {
  accounts: GoogleAdsAccount[]
  clients: { id: string; name: string; accountIds: string[] }[]
  client: ClientDetail | null
  onChanged: () => void
  onSelect: (id: string) => void
  onImported: () => void
  onPendingImport: (pending: boolean) => void
}) {
  const [creating, setCreating] = useState(false)
  const [rows, setRows] = useState<AccRow[]>([])
  const [name, setName] = useState('')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    setRows(client?.accounts.map(a => ({ ...a })) ?? [])
    setName(client?.name ?? '')
    setError('')
  }, [client])

  // Cuentas ya asignadas a cualquier cliente visible (para no ofrecerlas al crear)
  const assigned = useMemo(() => new Set(clients.flatMap(c => c.accountIds)), [clients])
  const settings = client?.settings ?? DEFAULT_SETTINGS

  async function run(label: string, fn: () => Promise<unknown>) {
    setBusy(label); setError('')
    try { await fn(); onChanged() } catch (e) { setError((e as Error).message) } finally { setBusy('') }
  }

  if (creating || !clients.length) {
    return <NewClient accounts={accounts} assigned={assigned}
      onCreated={id => { setCreating(false); onChanged(); onSelect(id) }}
      onCancel={clients.length ? () => setCreating(false) : undefined} />
  }
  if (!client) return null

  const dirtyAccounts = JSON.stringify(rows) !== JSON.stringify(client.accounts)
  const addIds = (ids: string[]) => {
    const have = new Set(rows.map(r => r.customerId))
    setRows([...rows, ...accounts.filter(a => ids.includes(a.id) && !have.has(a.id)).map(a => toRow(a, settings))])
  }

  return (
    <div className="space-y-4">
      <Card title="Cliente" right={<Btn onClick={() => setCreating(true)}>+ Nuevo cliente</Btn>}>
        <div className="flex items-center gap-2 flex-wrap">
          <input value={name} onChange={e => setName(e.target.value)} className={`${inputCls} w-64`} />
          <Btn onClick={() => run('name', () => api(`/api/roas/clients/${client.id}`, {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }),
          }))} disabled={!!busy || name.trim() === client.name || name.trim().length < 2}>Renombrar</Btn>
          <Btn variant="danger" disabled={!!busy} onClick={() => {
            if (confirm(`¿Borrar el cliente "${client.name}" con todos sus objetivos y versiones? No se puede deshacer.`)) {
              run('delete', () => api(`/api/roas/clients/${client.id}`, { method: 'DELETE' }))
            }
          }}>Borrar cliente</Btn>
        </div>
        {error && <p className="num text-[12px] text-red-DEFAULT mt-2">{error}</p>}
      </Card>

      <Card title={`Cuentas (${rows.length})`} right={
        <div className="flex items-center gap-2">
          <MultiSelect value={[] as string[]} onChange={addIds} allLabel="Añadir cuentas…" noun="cuentas" width="w-64"
            options={accounts.filter(a => !rows.some(r => r.customerId === a.id)).map(a => ({ v: a.id, l: a.name }))} />
          <Btn variant="primary" disabled={!dirtyAccounts || !!busy} onClick={() => run('accounts', () => api(`/api/roas/clients/${client.id}`, {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ accounts: rows.map(({ customerId, country, market }) => ({ customerId, country, market })) }),
          }))}>{busy === 'accounts' ? 'Guardando…' : 'Guardar cuentas'}</Btn>
        </div>
      }>
        <AccountsTable rows={rows} onChange={setRows} />
        {client.hiddenAccounts > 0 && (
          <p className="num text-[11px] text-amber-DEFAULT mt-2">Hay {client.hiddenAccounts} cuenta(s) más de este cliente a las que tu usuario no tiene acceso; se conservan y no se muestran.</p>
        )}
      </Card>

      <ImportTargets key={client.id} clientId={client.id} onSaved={() => { onChanged(); onImported() }} onPending={onPendingImport} />
      <RulesEditor key={client.id + JSON.stringify(client.settings)} client={client} onSaved={onChanged} />

      <Card title="Versiones de objetivos">
        {client.versions.length ? (
          <table className="w-full num text-[12px]">
            <thead><tr className="text-text-soft text-[10px] tracking-widest uppercase border-b border-bg-border">
              <th className="py-2 px-2 text-left">Archivo</th><th className="py-2 px-2 text-left">Subido</th><th className="py-2 px-2 text-left">Por</th><th />
            </tr></thead>
            <tbody>{client.versions.map(v => (
              <tr key={v.id} className="border-b border-bg-border/50">
                <td className="py-1.5 px-2 text-text-primary">{v.fileName}</td>
                <td className="py-1.5 px-2 text-text-soft">{new Date(v.uploadedAt).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                <td className="py-1.5 px-2 text-text-soft">{v.uploadedBy ?? '—'}</td>
                <td className="py-1.5 px-2 text-right">
                  {v.active ? <span className="text-green-DEFAULT">● activa</span>
                    : <Btn disabled={!!busy} onClick={() => run('restore', () => api(`/api/roas/clients/${client.id}/targets/${v.id}`, { method: 'POST' }))}>Restaurar</Btn>}
                </td>
              </tr>
            ))}</tbody>
          </table>
        ) : <p className="num text-[12px] text-text-soft">Aún no se ha importado ningún Excel.</p>}
      </Card>
    </div>
  )
}
