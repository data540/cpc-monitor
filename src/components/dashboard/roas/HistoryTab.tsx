'use client'

// Historial semanal de ROAS: fotos guardadas cada lunes (o a mano), por canal
import { Fragment, useCallback, useEffect, useState } from 'react'
import { CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { fmtPct } from '@/lib/cpa/metrics'
import type { SnapChannel, SnapGroup, SnapshotData } from '@/lib/roas/snapshot'
import { TYPE_LABEL } from '@/lib/roas/types'
import { LIGHT_CFG, LightBadge } from './AnalysisViews'
import { Btn, Card, Empty, Seg, api, fmtEur, fmtRoas } from './ui'

interface Row { weekStart: string; createdAt: string; data: SnapshotData }
type Channel = 'google' | SnapChannel
const CHANNEL_LABEL: Record<Channel, string> = { google: 'Google Ads', bing: 'Bing', meta: 'Meta' }

const fmtWeek = (iso: string) => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: '2-digit' })

function Cell({ g }: { g: SnapGroup | undefined }) {
  if (!g) return <td className="py-1.5 px-2 text-right text-text-soft">—</td>
  return (
    <td className="py-1.5 px-2 text-right whitespace-nowrap" title={`Objetivo ${fmtRoas(g.target)} · ${fmtPct(g.pct, 0)}`}>
      <span className={`inline-block w-2 h-2 rounded-full mr-1.5 ${LIGHT_CFG[g.light].dot}`} />
      {fmtRoas(g.roas)}
    </td>
  )
}

export function HistoryTab({ clientId }: { clientId: string }) {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [chSel, setCh] = useState<Channel>('google')

  const load = useCallback(async () => {
    try { setRows((await api<{ snapshots: Row[] }>(`/api/roas/clients/${clientId}/snapshots`)).snapshots) }
    catch (e) { setError((e as Error).message) }
  }, [clientId])
  useEffect(() => { setRows(null); load() }, [load])

  async function saveNow() {
    setBusy(true); setError('')
    try { await api(`/api/roas/clients/${clientId}/snapshots`, { method: 'POST' }); await load() }
    catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }

  // Canales con alguna semana guardada
  const channels: Channel[] = ['google', ...(['bing', 'meta'] as SnapChannel[]).filter(c => rows?.some(r => r.data.channels?.[c]))]
  const ch: Channel = channels.includes(chSel) ? chSel : 'google'
  const pick = (r: Row): SnapshotData | undefined => (ch === 'google' ? r.data : r.data.channels?.[ch])
  const showTypes = ch !== 'meta'
  const cols = showTypes ? 14 : 11

  const chart = [...(rows ?? [])].reverse().flatMap(r => {
    const d = pick(r)
    return d ? [{ label: fmtWeek(r.weekStart), roas: d.total.roas, target: d.total.target }] : []
  })

  return (
    <div className="space-y-4">
      <Card title="Historial semanal" right={<Btn onClick={saveNow} disabled={busy}>{busy ? 'Guardando…' : 'Guardar ahora la semana pasada'}</Btn>}>
        <p className="num text-[12px] text-text-soft">
          Cada lunes a las 7:00 (hora de Madrid en invierno) se guarda automáticamente la foto de la semana anterior, de lunes a domingo: ROAS frente a objetivo por tipo y mercado, acumulado del año, campañas en rojo y alertas.
          Incluye Bing y Meta si el cliente los tiene configurados. Con el botón se guarda (o se rehace) la de la semana pasada al momento.
        </p>
        {error && <p className="num text-[12px] text-red-DEFAULT mt-2">{error}</p>}
      </Card>

      {rows === null ? <Card><Empty text="Cargando historial…" /></Card>
        : !rows.length ? <Card><Empty text="Aún no hay semanas guardadas. Pulsa «Guardar ahora la semana pasada» para crear la primera." /></Card>
        : (
          <>
            {channels.length > 1 && <Seg value={ch} onChange={setCh} options={channels.map(c => ({ v: c, l: CHANNEL_LABEL[c] }))} />}

            {chart.length > 1 && (
              <Card title={`ROAS total semanal frente al objetivo · ${CHANNEL_LABEL[ch]}`}>
                <ResponsiveContainer width="100%" height={240}>
                  <ComposedChart data={chart} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke="#333333" strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fill: '#a3a3a3', fontSize: 11 }} />
                    <YAxis tick={{ fill: '#a3a3a3', fontSize: 11 }} width={40} />
                    <Tooltip contentStyle={{ background: '#111111', border: '1px solid #333333', fontSize: 12 }} formatter={(v: number, n: string) => [fmtRoas(v), n]} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Line type="monotone" dataKey="roas" name="ROAS real" stroke="#22d3ee" strokeWidth={2} dot={{ r: 3 }} connectNulls />
                    <Line type="monotone" dataKey="target" name="Objetivo" stroke="#f59e0b" strokeDasharray="5 4" dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </Card>
            )}

            <Card title={`Semanas guardadas · ${CHANNEL_LABEL[ch]} (${rows.length})`}>
              <div className="overflow-x-auto">
                <table className="w-full num text-[12px]">
                  <thead><tr className="text-text-soft text-[10px] tracking-widest uppercase border-b border-bg-border">
                    <th className="py-2 px-2 text-left">Semana</th>
                    <th className="py-2 px-2 text-right">Total</th><th className="py-2 px-2 text-right">Obj.</th><th className="py-2 px-2 text-left">Estado</th>
                    {showTypes && <><th className="py-2 px-2 text-right">Marca</th><th className="py-2 px-2 text-right">Genéricas</th><th className="py-2 px-2 text-right">Demand Gen</th></>}
                    <th className="py-2 px-2 text-right">España</th><th className="py-2 px-2 text-right">Europa</th><th className="py-2 px-2 text-right">América</th>
                    <th className="py-2 px-2 text-right">Acum. año</th><th className="py-2 px-2 text-right">En rojo</th><th className="py-2 px-2 text-right">Alertas</th><th />
                  </tr></thead>
                  <tbody>{rows.map(r => {
                    const d = pick(r)
                    if (!d) {
                      const err = ch !== 'google' ? r.data.channelErrors?.[ch] : undefined
                      return (
                        <tr key={r.weekStart} className="border-b border-bg-border/50">
                          <td className="py-1.5 px-2 text-text-primary whitespace-nowrap">{fmtWeek(r.data.week.start)} → {fmtWeek(r.data.week.end)}</td>
                          <td colSpan={cols - 1} className={`py-1.5 px-2 ${err ? 'text-red-DEFAULT' : 'text-text-soft'}`}>
                            {err ? `No se pudo leer ${CHANNEL_LABEL[ch]}: ${err}` : `Sin datos de ${CHANNEL_LABEL[ch]} (semana guardada antes de añadir el canal; pulsa el botón para rehacer la semana pasada).`}
                          </td>
                        </tr>
                      )
                    }
                    const t = (k: string) => d.byType.find(g => g.key === k), m = (k: string) => d.byMarket.find(g => g.key === k)
                    const ytd = d.ytd.find(y => y.type === 'TOTAL')
                    const isOpen = open === r.weekStart
                    return (
                      <Fragment key={r.weekStart}>
                        <tr className="border-b border-bg-border/50 cursor-pointer hover:bg-bg-hover" onClick={() => setOpen(isOpen ? null : r.weekStart)}>
                          <td className="py-1.5 px-2 text-text-primary whitespace-nowrap">{fmtWeek(d.week.start)} → {fmtWeek(d.week.end)}</td>
                          <td className="py-1.5 px-2 text-right font-bold text-text-primary">{fmtRoas(d.total.roas)}</td>
                          <td className="py-1.5 px-2 text-right text-text-soft">{fmtRoas(d.total.target)}</td>
                          <td className="py-1.5 px-2"><LightBadge light={d.total.light} /></td>
                          {showTypes && <><Cell g={t('MARCA')} /><Cell g={t('GENERICAS')} /><Cell g={t('DEMAND_GEN')} /></>}
                          <Cell g={m('ES')} /><Cell g={m('EU')} /><Cell g={m('AM')} />
                          <td className="py-1.5 px-2 text-right" title={`Objetivo a fecha ${fmtRoas(ytd?.targetToDate)}`}>{fmtRoas(ytd?.roas)}</td>
                          <td className="py-1.5 px-2 text-right text-red-DEFAULT">{d.campaigns.red}</td>
                          <td className="py-1.5 px-2 text-right">{ch === 'google' ? d.alerts.length : '—'}</td>
                          <td className="py-1.5 px-2 text-text-soft">{isOpen ? '▲' : '▼'}</td>
                        </tr>
                        {isOpen && (
                          <tr className="border-b border-bg-border/50 bg-bg-surface">
                            <td colSpan={cols} className="p-3">
                              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                                <div>
                                  <p className="num text-[11px] text-text-soft uppercase tracking-widest mb-1">Campañas en rojo con más inversión</p>
                                  {d.worst.length ? d.worst.map(w => (
                                    <p key={w.account + w.name} className="num text-[12px] text-text-primary">
                                      {w.name} <span className="text-text-soft">· {w.account}{showTypes ? ` · ${TYPE_LABEL[w.type]}` : ''} · {fmtEur(w.cost)} · ROAS {fmtRoas(w.roas)} / {fmtRoas(w.target)}</span>
                                    </p>
                                  )) : <p className="num text-[12px] text-text-soft">{ch === 'bing' ? 'Las campañas de Bing no tienen objetivo propio.' : 'Ninguna.'}</p>}
                                </div>
                                {ch === 'google' && (
                                  <div>
                                    <p className="num text-[11px] text-text-soft uppercase tracking-widest mb-1">Alertas</p>
                                    {d.alerts.length ? d.alerts.map((x, i) => (
                                      <p key={i} className={`num text-[12px] ${x.level === 'critical' ? 'text-red-DEFAULT' : x.level === 'warning' ? 'text-amber-DEFAULT' : 'text-cyan-DEFAULT'}`}>{x.title}</p>
                                    )) : <p className="num text-[12px] text-text-soft">Sin alertas.</p>}
                                  </div>
                                )}
                              </div>
                              <p className="num text-[10px] text-text-soft mt-2">Guardada el {new Date(r.createdAt).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' })}{d.partial ? ' · alcance parcial' : ''}</p>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    )
                  })}</tbody>
                </table>
              </div>
              <p className="num text-[11px] text-text-soft mt-2">Pulsa una semana para ver sus campañas en rojo{ch === 'google' ? ' y sus alertas' : ''}. El punto de color indica el estado frente al objetivo de esa semana.</p>
            </Card>
          </>
        )}
    </div>
  )
}
