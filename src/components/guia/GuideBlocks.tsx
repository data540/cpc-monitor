'use client'
// Render del markdown de la guía (lo usan la página Guía y el panel lateral) y descarga en PDF.
import React from 'react'
import { Block, guideToHtml, Inline, parseInline, resolveLink } from '@/lib/guia/guide'
import { GUIDES, SHORTCUTS } from '@/lib/guia/files'

export type Navigate = (href: string, fromPath: string) => void

export const formatDate = (iso?: string) => {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso
}

/** Abre la guía entera en una pestaña y el diálogo de impresión («Guardar como PDF»). false si el navegador bloqueó la ventana. */
export const printGuide = (): boolean => {
  const win = window.open('', '_blank')
  if (!win) return false
  win.document.open()
  win.document.write(guideToHtml(GUIDES, SHORTCUTS, window.location.origin, new Date().toLocaleDateString('es-ES')))
  win.document.close()
  // Espera a los pósters de los vídeos para que salgan en el PDF.
  const images = Array.from(win.document.images)
  Promise.all(images.map(img => (img.complete ? null : new Promise(done => { img.onload = img.onerror = done }))))
    .then(() => { win.focus(); win.print() })
  return true
}

const InlineText: React.FC<{ nodes: Inline[]; from: string; onLink: Navigate }> = ({ nodes, from, onLink }) => (
  <>
    {nodes.map((n, i) => {
      switch (n.kind) {
        case 'text': return <React.Fragment key={i}>{n.text}</React.Fragment>
        case 'bold': return <strong key={i} className="font-semibold text-text-primary"><InlineText nodes={n.children} from={from} onLink={onLink} /></strong>
        case 'italic': return <em key={i}><InlineText nodes={n.children} from={from} onLink={onLink} /></em>
        case 'code': return <code key={i} className="num rounded bg-bg-hover px-1.5 py-0.5 text-[0.85em] text-cyan-DEFAULT break-all">{n.text}</code>
        case 'link': {
          const external = !resolveLink(from, n.href)
          return (
            <a key={i} href={external ? n.href : '#'} target={external ? '_blank' : undefined} rel={external ? 'noreferrer' : undefined}
              onClick={external ? undefined : e => { e.preventDefault(); onLink(n.href, from) }}
              className="text-cyan-DEFAULT underline decoration-cyan-DEFAULT/40 underline-offset-2 hover:decoration-cyan-DEFAULT">
              <InlineText nodes={n.children} from={from} onLink={onLink} />
            </a>
          )
        }
      }
    })}
  </>
)

export const Blocks: React.FC<{ blocks: Block[]; from: string; onLink: Navigate }> = ({ blocks, from, onLink }) => {
  const text = (s: string) => <InlineText nodes={parseInline(s)} from={from} onLink={onLink} />
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.kind) {
          case 'heading': {
            if (b.level === 1) return null // el título ya está en la cabecera
            const size = b.level === 2 ? 'text-lg mt-8 pb-2 border-b border-bg-border' : 'text-base mt-6'
            return React.createElement(`h${b.level}`, { key: i, id: b.anchor, className: `scroll-mt-6 font-bold text-text-primary ${size}` }, text(b.text))
          }
          case 'paragraph': return <p key={i} className="mt-3 leading-relaxed text-text-soft">{text(b.text)}</p>
          case 'quote': return <blockquote key={i} className="mt-3 border-l-2 border-cyan-DEFAULT/50 pl-4 text-text-secondary">{text(b.text)}</blockquote>
          case 'list': {
            const Tag = b.ordered ? 'ol' : 'ul'
            return (
              <Tag key={i} className={`mt-3 space-y-1.5 pl-6 text-text-soft ${b.ordered ? 'list-decimal' : 'list-disc'} marker:text-text-secondary`}>
                {b.items.map((item, j) => (
                  <li key={j} className="leading-relaxed pl-1">
                    {text(item.text)}
                    {item.children.length > 0 && <Blocks blocks={item.children} from={from} onLink={onLink} />}
                  </li>
                ))}
              </Tag>
            )
          }
          case 'table': return (
            <div key={i} className="mt-4 overflow-x-auto rounded-lg border border-bg-border">
              <table className="w-full text-sm">
                <thead className="bg-bg-card text-left text-[11px] uppercase tracking-wider text-text-secondary">
                  <tr>{b.header.map((h, j) => <th key={j} className="px-3 py-2 font-bold">{text(h)}</th>)}</tr>
                </thead>
                <tbody>
                  {b.rows.map((row, j) => (
                    <tr key={j} className="border-t border-bg-border align-top">
                      {row.map((cell, k) => <td key={k} className="px-3 py-2 text-text-soft">{text(cell)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
      })}
    </>
  )
}
