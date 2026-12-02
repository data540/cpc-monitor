'use client'

// Análisis IA de ROAS e informe HTML descargable
import { formatUsage, type AiUsage } from '@/lib/ai/usage'
import type { RoasAiAnalysis } from '@/lib/roas/ai'
import { renderRoasReportHtml } from '@/lib/roas/report'
import type { RoasAlert } from '@/lib/roas/rules'
import type { RoasAnalysis } from '@/lib/roas/types'
import { ModelPicker, type ModelChoice } from '../ModelPicker'
import { Btn, Card } from './ui'

export interface AiResult { analysis: RoasAiAnalysis; model: string; usage: AiUsage | null }

const PRIO_CLS = { alta: 'text-red-DEFAULT border-red-DEFAULT/40', media: 'text-amber-DEFAULT border-amber-DEFAULT/40', baja: 'text-cyan-DEFAULT border-cyan-DEFAULT/40' }
const PRIO_ORDER = { alta: 0, media: 1, baja: 2 }
const Pill = ({ p }: { p: keyof typeof PRIO_CLS }) => <span className={`num text-[10px] uppercase tracking-widest border rounded px-1.5 py-0.5 ${PRIO_CLS[p]}`}>{p}</span>

function reportHtml(clientName: string, a: RoasAnalysis, alerts: RoasAlert[], ai: AiResult | null) {
  return renderRoasReportHtml({ clientName, analysis: a, alerts, ai: ai?.analysis ?? null, model: ai?.model ?? null, usage: ai?.usage ?? null })
}

export function AiTab({ clientName, a, alerts, choice, result, busy, error, onRun }: {
  clientName: string; a: RoasAnalysis; alerts: RoasAlert[]; choice: ModelChoice
  result: AiResult | null; busy: boolean; error: string; onRun: () => void
}) {
  const download = () => {
    const blob = new Blob([reportHtml(clientName, a, alerts, result)], { type: 'text/html;charset=utf-8' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `roas-${clientName.replace(/[^\w-]+/g, '_')}-${a.windows.cur.end}-${a.windows.cur.days}d.html`
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 5000)
  }
  const open = () => {
    const url = URL.createObjectURL(new Blob([reportHtml(clientName, a, alerts, result)], { type: 'text/html;charset=utf-8' }))
    window.open(url, '_blank', 'noopener')
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }
  const ai = result?.analysis
  const scoreCls = !ai ? '' : ai.score >= 80 ? 'text-green-DEFAULT' : ai.score >= 60 ? 'text-amber-DEFAULT' : 'text-red-DEFAULT'

  return (
    <div className="space-y-4">
      <Card title="Análisis experto con IA" right={
        <div className="flex items-center gap-2 flex-wrap">
          <Btn onClick={open}>Ver informe</Btn>
          <Btn onClick={download}>⬇ Descargar informe</Btn>
        </div>
      }>
        <div className="space-y-3">
          <ModelPicker choice={choice} disabled={busy} />
          <div className="flex items-center gap-3 flex-wrap">
            <Btn variant="primary" onClick={onRun} disabled={busy || !choice.model}>{busy ? 'Analizando…' : result ? 'Volver a analizar' : 'Analizar con IA'}</Btn>
            <span className="num text-[11px] text-text-soft">
              Analiza los {a.windows.cur.days} días seleccionados: grupos, acumulado del año, campañas que cumplen y que no, y alertas. Suele tardar entre 20 s y 2 min.
            </span>
          </div>
          {error && <p className="num text-[12px] text-red-DEFAULT">{error}</p>}
          <p className="num text-[11px] text-text-soft">El informe se puede descargar con o sin análisis de IA; si lo has ejecutado, lo incluye.</p>
        </div>
      </Card>

      {ai && (
        <>
          <Card title="Diagnóstico">
            <div className="flex items-start gap-5">
              <div className="text-center">
                <p className={`num text-4xl font-bold ${scoreCls}`}>{ai.score}</p>
                <p className="num text-[10px] text-text-soft">salud 0-100</p>
              </div>
              <div className="space-y-2">
                <p className="text-[14px] text-text-primary leading-relaxed">{ai.summary}</p>
                <p className="text-[13px] text-text-secondary"><strong className="text-text-primary">Cierre del año:</strong> {ai.yearOutlook}</p>
              </div>
            </div>
          </Card>

          <Card title="Qué hacer para llegar al objetivo">
            <div className="space-y-2">
              {[...ai.actions].sort((x, y) => PRIO_ORDER[x.priority] - PRIO_ORDER[y.priority]).map((x, i) => (
                <div key={i} className="border border-bg-border rounded-md p-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Pill p={x.priority} />
                    <span className="text-[13px] font-bold text-text-primary">{x.title}</span>
                    <span className="num text-[11px] text-text-soft ml-auto">{x.scope} · confianza {x.confidence}</span>
                  </div>
                  <p className="text-[13px] text-text-secondary mt-1">{x.action}</p>
                  <p className="num text-[11px] text-cyan-DEFAULT mt-1">Impacto esperado: {x.expectedImpact}</p>
                </div>
              ))}
            </div>
          </Card>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <Card title={`Campañas que no cumplen (${ai.offTrack.length})`}>
              <div className="space-y-2">
                {ai.offTrack.map((x, i) => (
                  <div key={i} className="border-b border-bg-border/50 pb-2">
                    <p className="text-[13px] text-text-primary font-bold">{x.campaign} <span className="num text-[11px] text-text-soft font-normal">· {x.account}</span></p>
                    <p className="num text-[11px] text-red-DEFAULT">{x.gap}</p>
                    <p className="text-[12px] text-text-secondary"><strong>Causa:</strong> {x.cause}</p>
                    <p className="text-[12px] text-text-secondary"><strong>Acción:</strong> {x.action}</p>
                  </div>
                ))}
                {!ai.offTrack.length && <p className="num text-[12px] text-text-soft">Ninguna.</p>}
              </div>
            </Card>
            <div className="space-y-4">
              <Card title="KPIs que explican el ROAS">
                <div className="space-y-2">
                  {ai.kpis.map((k, i) => (
                    <div key={i} className="flex gap-2 items-start">
                      <Pill p={k.impact} />
                      <p className="text-[12px] text-text-secondary"><strong className="text-text-primary">{k.kpi}:</strong> {k.finding}</p>
                    </div>
                  ))}
                </div>
              </Card>
              <Card title={`Campañas que cumplen (${ai.onTrack.length})`}>
                <ul className="space-y-1.5">
                  {ai.onTrack.map((x, i) => <li key={i} className="text-[12px] text-text-secondary"><strong className="text-text-primary">{x.campaign}</strong> <span className="text-text-soft">({x.account})</span>: {x.note}</li>)}
                </ul>
              </Card>
              {ai.doNotTouch.length > 0 && (
                <Card title="Qué no tocar por ahora">
                  <ul className="list-disc ml-5 space-y-1">{ai.doNotTouch.map((x, i) => <li key={i} className="text-[12px] text-text-secondary">{x}</li>)}</ul>
                </Card>
              )}
            </div>
          </div>

          <Card title="Coste del análisis">
            <p className="num text-[12px] text-text-primary">{formatUsage(result!.usage)}</p>
            <p className="num text-[11px] text-text-soft mt-1">Modelo: {result!.model}</p>
          </Card>
        </>
      )}
    </div>
  )
}
