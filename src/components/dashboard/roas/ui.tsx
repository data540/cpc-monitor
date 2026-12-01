'use client'

// Piezas de UI compartidas por ROAS Analysis (mismo estilo que CPA Analysis)
import type { ReactNode } from 'react'

export function Card({ title, children, right, className = '' }: { title?: string; children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <section className={`bg-bg-card border border-bg-border rounded-lg p-5 ${className}`}>
      {(title || right) && (
        <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
          {title && <h2 className="num text-[12px] font-bold text-text-secondary tracking-[0.15em] uppercase">{title}</h2>}
          {right}
        </div>
      )}
      {children}
    </section>
  )
}

export function Seg<T extends string | number>({ value, options, onChange }: { value: T; options: { v: T; l: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex border border-bg-line rounded-md overflow-hidden divide-x divide-bg-line">
      {options.map(o => (
        <button key={String(o.v)} onClick={() => onChange(o.v)}
          className={`num text-[12px] px-3.5 py-2 tracking-wide transition-colors ${value === o.v ? 'bg-cyan-DEFAULT/20 text-cyan-DEFAULT font-bold' : 'text-text-soft hover:text-text-primary hover:bg-bg-hover'}`}>
          {o.l}
        </button>
      ))}
    </div>
  )
}

export function Empty({ text }: { text: string }) {
  return <p className="num text-[12px] text-text-soft py-6 text-center">{text}</p>
}

export function Btn({ children, onClick, disabled, variant = 'normal', type = 'button' }: {
  children: ReactNode; onClick?: () => void; disabled?: boolean; variant?: 'normal' | 'primary' | 'danger'; type?: 'button' | 'submit'
}) {
  const cls = variant === 'primary' ? 'border-cyan-DEFAULT/60 text-cyan-DEFAULT hover:bg-cyan-DEFAULT/10'
    : variant === 'danger' ? 'border-red-DEFAULT/50 text-red-DEFAULT hover:bg-red-DEFAULT/10'
    : 'border-bg-line text-text-primary hover:bg-bg-hover'
  return (
    <button type={type} onClick={onClick} disabled={disabled}
      className={`num text-[12px] px-3 py-2 rounded-md border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${cls}`}>
      {children}
    </button>
  )
}

export const inputCls = 'num text-[12px] bg-bg-surface border border-bg-line rounded-md px-2.5 py-2 text-text-primary placeholder:text-text-soft'

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: 'no-store', ...init })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json.error ?? `Error ${res.status}`)
  return json as T
}

export const fmtRoas = (n: number | null | undefined) =>
  n === null || n === undefined || !isFinite(n) ? '—' : n.toLocaleString('es-ES', { maximumFractionDigits: n >= 100 ? 1 : 2 })
export const fmtEur = (n: number | null | undefined) =>
  n === null || n === undefined || !isFinite(n) ? '—' : `${Math.round(n).toLocaleString('es-ES')} €`
