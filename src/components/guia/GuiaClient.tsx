'use client'
// Sección «Guía»: índice agrupado como el menú, atajos «¿Qué quiero hacer?», lector con vídeo y descarga en PDF.
import React from 'react'
import { useRouter } from 'next/navigation'
import { AppSidebar } from '@/components/layout/AppSidebar'
import { Guide, groupOf, guideHref, parseMarkdown, resolveLink, SECTION_ROUTE } from '@/lib/guia/guide'
import { GUIDES, SHORTCUTS } from '@/lib/guia/files'
import { Blocks, formatDate, Navigate, printGuide } from './GuideBlocks'

export function GuiaClient({ doc, anchor }: { doc?: string; anchor?: string }) {
  const router = useRouter()
  const guide = doc ? GUIDES.find(g => g.id === doc) : undefined
  const scroller = React.useRef<HTMLDivElement>(null)
  const [popupBlocked, setPopupBlocked] = React.useState(false)

  const openGuide = (id?: string, a?: string) => router.push(guideHref(id, a))
  const download = () => setPopupBlocked(!printGuide())

  // Baja al título pedido, o arriba del todo al cambiar de página.
  React.useEffect(() => {
    const el = anchor ? document.getElementById(anchor) : null
    if (el) el.scrollIntoView({ block: 'start' })
    else scroller.current?.scrollTo({ top: 0 })
  }, [doc, anchor])

  const onLink: Navigate = (href, from) => {
    const target = resolveLink(from, href)
    const to = target && GUIDES.find(g => g.path === target.path)
    if (to) openGuide(to.id, target!.anchor)
  }

  const groups = GUIDES.reduce<{ label: string; guides: Guide[] }[]>((acc, g) => {
    const label = groupOf(g)
    const group = acc.find(x => x.label === label)
    if (group) group.guides.push(g); else acc.push({ label, guides: [g] })
    return acc
  }, [])

  const navButton = (active: boolean) =>
    `flex w-full items-center gap-2 rounded px-3 py-1.5 text-left ${active ? 'bg-cyan-DEFAULT/10 text-cyan-DEFAULT' : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary'}`

  return (
    <div className="flex h-screen bg-bg-base overflow-hidden">
      <AppSidebar activeSection="guia" lastUpdate={null} loading={false} onRefresh={() => router.refresh()} />
      <main className="ml-[240px] flex flex-1 min-w-0 overflow-hidden">
        {/* Índice de la guía, en el mismo orden que el menú */}
        <nav aria-label="Índice de la guía" className="w-64 shrink-0 overflow-y-auto border-r border-bg-border bg-bg-surface p-4 text-sm">
          <button onClick={() => openGuide()} className={`${navButton(!guide)} font-semibold`}>📖 Índice de la guía</button>
          <button onClick={download} title="Abre la guía entera para guardarla como PDF" className={`${navButton(false)} mt-1 font-semibold`}>
            ⤓ Descargar PDF
          </button>
          {popupBlocked && (
            <p className="mt-1 px-3 text-xs text-amber-DEFAULT">El navegador ha bloqueado la ventana. Permite las ventanas emergentes y vuelve a pulsar.</p>
          )}
          {groups.map(group => (
            <div key={group.label} className="mt-4">
              <p className="num px-3 text-[10px] font-bold uppercase tracking-widest text-text-tertiary">{group.label}</p>
              {group.guides.map(g => (
                <button key={g.id} onClick={() => openGuide(g.id)} className={`${navButton(guide?.id === g.id)} mt-0.5 items-start`}>
                  <span className="flex-1">{g.title}</span>
                  {g.video && <span className="mt-0.5 shrink-0 text-[10px] text-text-tertiary" title="Con vídeo">▶</span>}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div ref={scroller} className="flex-1 overflow-y-auto">
          {guide ? (
            <article className="mx-auto max-w-4xl p-8">
              <button onClick={() => openGuide()} className="text-xs text-text-secondary hover:text-text-primary">‹ Índice de la guía</button>
              <div className="mt-3 flex flex-wrap items-start gap-4">
                <div className="flex-1">
                  <p className="num text-[10px] font-bold uppercase tracking-widest text-cyan-DEFAULT">{groupOf(guide)}</p>
                  <h1 className="mt-1 text-2xl font-bold text-text-primary">{guide.title}</h1>
                  <p className="mt-1 text-xs text-text-secondary">
                    {guide.updated && <>Actualizado el {formatDate(guide.updated)}</>}
                    {guide.duration && <> · {guide.duration}</>}
                  </p>
                </div>
                {guide.section && guide.section !== 'guia' && (
                  <button onClick={() => router.push(SECTION_ROUTE[guide.section!])}
                    className="rounded border border-cyan-DEFAULT/40 bg-cyan-DEFAULT/10 px-4 py-2 text-sm font-semibold text-cyan-DEFAULT hover:bg-cyan-DEFAULT/20">
                    Ir a la sección →
                  </button>
                )}
              </div>
              {guide.video && (
                <video key={guide.video} src={guide.video} poster={guide.poster} controls preload="none"
                  className="mt-6 w-full rounded-lg border border-bg-border bg-black" />
              )}
              <div className="mt-2 text-[15px]">
                <Blocks blocks={parseMarkdown(guide.body)} from={guide.path} onLink={onLink} />
              </div>
            </article>
          ) : (
            <div className="mx-auto max-w-5xl p-8">
              {doc && <p className="mb-4 rounded border border-amber-DEFAULT/40 bg-amber-DEFAULT/10 px-3 py-2 text-sm text-amber-DEFAULT">No existe la guía «{doc}». Elige una del índice.</p>}
              <h1 className="text-2xl font-bold text-text-primary">Guía de CPC Monitor</h1>
              <p className="mt-2 text-text-soft">
                Cómo se usa cada sección, en el mismo orden que el menú. Las tareas con vídeo llevan el icono ▶.
                Desde cualquier sección, el botón <b className="text-text-primary">?</b> junto al título abre su guía en un panel a la derecha, para seguirla mientras trabajas.
              </p>
              <button onClick={download}
                className="mt-4 inline-flex items-center gap-2 rounded border border-cyan-DEFAULT/40 bg-cyan-DEFAULT/10 px-4 py-2 text-sm font-semibold text-cyan-DEFAULT hover:bg-cyan-DEFAULT/20">
                ⤓ Descargar la guía en PDF
              </button>
              <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {GUIDES.map(g => (
                  <button key={g.id} onClick={() => openGuide(g.id)}
                    className="group overflow-hidden rounded-lg border border-bg-border bg-bg-card text-left transition-colors hover:border-cyan-DEFAULT/40">
                    <div className="relative flex aspect-video items-center justify-center bg-bg-surface">
                      {g.poster && <img src={g.poster} alt="" loading="lazy" onError={e => e.currentTarget.remove()}
                        className="absolute inset-0 h-full w-full object-cover opacity-70 group-hover:opacity-90" />}
                      <span className={`relative text-3xl ${g.video ? 'text-white/90' : 'text-text-tertiary'}`}>{g.video ? '▶' : '📖'}</span>
                    </div>
                    <div className="p-3">
                      <p className="num text-[10px] font-bold uppercase tracking-widest text-text-tertiary">{groupOf(g)}</p>
                      <p className="mt-0.5 font-semibold text-text-primary">{g.title}</p>
                    </div>
                  </button>
                ))}
              </div>
              {SHORTCUTS && (
                <section className="mt-10 text-[15px]">
                  <h2 className="text-lg font-bold text-text-primary">¿Qué quiero hacer?</h2>
                  <Blocks blocks={parseMarkdown(SHORTCUTS)} from="README.md" onLink={onLink} />
                </section>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
