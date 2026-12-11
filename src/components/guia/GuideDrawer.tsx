'use client'
import React from 'react'
import { useRouter } from 'next/navigation'
import { groupOf, guideHref, parseMarkdown, resolveLink } from '@/lib/guia/guide'
import { GUIDES } from '@/lib/guia/files'
import { Blocks, Navigate } from './GuideBlocks'

export type DrawerTarget = { id: string; anchor?: string }
export type DrawerState = { current: DrawerTarget; history: DrawerTarget[] }

const WIDTH_KEY = 'cpcmon_guide_drawer_width'
const VIDEO_KEY = 'cpcmon_guide_drawer_video'
const DEFAULT_WIDTH = 420
const MIN_WIDTH = 320
const maxWidth = () => Math.max(MIN_WIDTH, Math.min(900, Math.round(window.innerWidth * 0.6)))
const clampWidth = (w: number) => Math.min(maxWidth(), Math.max(MIN_WIDTH, w))

/**
 * Guía de la sección actual en un panel a la derecha que empuja el contenido a la izquierda,
 * para seguir el texto y el vídeo mientras se trabaja.
 */
export default function GuideDrawer({ state, onChange, onClose }: {
  state: DrawerState
  onChange: (state: DrawerState) => void
  onClose: () => void
}) {
  const router = useRouter()
  const guide = GUIDES.find(g => g.id === state.current.id)
  const root = React.useRef<HTMLElement>(null)
  const scroller = React.useRef<HTMLDivElement>(null)
  const video = React.useRef<HTMLVideoElement>(null)
  // Solo se monta en el cliente (tras leer localStorage en GuideProvider), así que puede leer localStorage al iniciar.
  const [width, setWidth] = React.useState(() => clampWidth(Number(localStorage.getItem(WIDTH_KEY)) || DEFAULT_WIDTH))
  const [showVideo, setShowVideo] = React.useState(() => localStorage.getItem(VIDEO_KEY) !== '0')
  const [dragging, setDragging] = React.useState(false)
  const [pipEnabled, setPipEnabled] = React.useState(false)

  React.useEffect(() => { setPipEnabled(!!document.pictureInPictureEnabled) }, [])
  React.useEffect(() => { localStorage.setItem(WIDTH_KEY, String(width)) }, [width])
  React.useEffect(() => { localStorage.setItem(VIDEO_KEY, showVideo ? '1' : '0') }, [showVideo])

  // Baja al título pedido, o arriba del todo al cambiar de página.
  React.useEffect(() => {
    const anchor = state.current.anchor
    const el = anchor ? root.current?.querySelector<HTMLElement>(`[id="${CSS.escape(anchor)}"]`) : null
    if (el) el.scrollIntoView({ block: 'start' })
    else scroller.current?.scrollTo({ top: 0 })
  }, [state.current])

  // Esc cierra el panel, salvo que el usuario esté escribiendo o haya un diálogo de la app abierto.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const active = document.activeElement
      const inDrawer = !!active && !!root.current?.contains(active)
      if (!inDrawer && active && active !== document.body) return
      if (!inDrawer && document.querySelector('[role="dialog"], .fixed.inset-0')) return
      onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Arrastrar el borde izquierdo cambia el ancho.
  React.useEffect(() => {
    if (!dragging) return
    const move = (e: MouseEvent) => setWidth(clampWidth(window.innerWidth - e.clientX))
    const up = () => setDragging(false)
    document.body.style.userSelect = 'none'
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', up)
    return () => {
      document.body.style.userSelect = ''
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', up)
    }
  }, [dragging])

  const go = (target: DrawerTarget) => onChange({ current: target, history: [...state.history, state.current] })
  const back = () => onChange({ current: state.history[state.history.length - 1], history: state.history.slice(0, -1) })

  const onLink: Navigate = (href, from) => {
    const target = resolveLink(from, href)
    const to = target && GUIDES.find(g => g.path === target.path)
    if (to) go({ id: to.id, anchor: target!.anchor })
  }

  const pictureInPicture = async () => {
    const el = video.current
    if (!el) return
    try {
      if (document.pictureInPictureElement === el) await document.exitPictureInPicture()
      else await el.requestPictureInPicture()
    } catch { /* sin soporte o sin datos del vídeo todavía: se ignora */ }
  }

  if (!guide) return null
  const siblings = GUIDES.filter(g => g.section && g.section === guide.section)
  const iconButton = 'flex h-7 w-7 items-center justify-center rounded text-text-secondary hover:bg-bg-hover hover:text-text-primary text-sm'

  return (
    <aside ref={root} style={{ width }} aria-label="Guía de la sección"
      className="guide-drawer relative flex h-full shrink-0 flex-col border-l border-bg-border bg-bg-surface">
      {/* Asa para cambiar el ancho */}
      <div onMouseDown={e => { e.preventDefault(); setDragging(true) }} onDoubleClick={() => setWidth(clampWidth(DEFAULT_WIDTH))}
        title="Arrastra para cambiar el ancho (doble clic: ancho normal)" data-testid="guide-resize"
        className={`absolute -left-1 top-0 z-10 h-full w-2 cursor-col-resize ${dragging ? 'bg-cyan-DEFAULT/40' : 'hover:bg-cyan-DEFAULT/20'}`} />

      <div className="flex items-center gap-1 border-b border-bg-border px-3 py-2">
        {state.history.length > 0 && (
          <button onClick={back} className={iconButton} title="Atrás" aria-label="Atrás">‹</button>
        )}
        <div className="min-w-0 flex-1 px-1">
          <p className="num text-[10px] font-bold uppercase tracking-widest text-cyan-DEFAULT">Guía · {groupOf(guide)}</p>
          {siblings.length > 1 ? (
            <select value={guide.id} onChange={e => go({ id: e.target.value })} aria-label="Elegir guía"
              className="mt-0.5 w-full truncate rounded border border-bg-line bg-bg-card px-2 py-1 text-sm font-semibold text-text-primary">
              {siblings.map(g => <option key={g.id} value={g.id}>{g.title}</option>)}
            </select>
          ) : (
            <p className="truncate text-sm font-semibold text-text-primary">{guide.title}</p>
          )}
        </div>
        <button onClick={() => router.push(guideHref(guide.id, state.current.anchor))} className={iconButton}
          title="Abrir en pantalla completa" aria-label="Abrir en pantalla completa">⤢</button>
        <button onClick={onClose} className={iconButton} title="Cerrar (Esc)" aria-label="Cerrar la guía">✕</button>
      </div>

      {guide.video && (
        <div className="shrink-0 border-b border-bg-border p-3">
          {showVideo && (
            <video ref={video} key={guide.video} src={guide.video} poster={guide.poster} controls preload="none"
              className="w-full rounded border border-bg-border bg-black" />
          )}
          <div className={`flex items-center gap-3 text-xs text-text-secondary ${showVideo ? 'mt-2' : ''}`}>
            <button onClick={() => setShowVideo(v => !v)} className="hover:text-text-primary">
              {showVideo ? '◌ Ocultar vídeo' : '▶ Mostrar vídeo'}
            </button>
            {showVideo && pipEnabled && (
              <button onClick={pictureInPicture} className="hover:text-text-primary"
                title="El vídeo sigue visible aunque cierres el panel">
                ⧉ Ventana flotante
              </button>
            )}
          </div>
        </div>
      )}

      <div ref={scroller} className="flex-1 overflow-y-auto px-5 pb-8 text-sm">
        <Blocks blocks={parseMarkdown(guide.body)} from={guide.path} onLink={onLink} />
      </div>
    </aside>
  )
}
