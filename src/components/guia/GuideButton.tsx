'use client'
import { useGuide } from './GuideContext'

/** Botón «?» de la cabecera de cada sección: abre o cierra su guía en el panel lateral. */
export function GuideButton({ className = '' }: { className?: string }) {
  const { drawerOpen, toggleDrawer, available } = useGuide()
  if (!available) return null
  return (
    <button type="button" onClick={toggleDrawer} aria-label="Ver la guía de esta sección" aria-pressed={drawerOpen}
      title={drawerOpen ? 'Cerrar la guía (Esc)' : 'Ver la guía de esta sección'}
      className={`num flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[12px] font-bold transition-colors ${
        drawerOpen
          ? 'border-cyan-DEFAULT bg-cyan-DEFAULT/25 text-cyan-DEFAULT'
          : 'border-cyan-DEFAULT/50 bg-cyan-DEFAULT/10 text-cyan-DEFAULT hover:bg-cyan-DEFAULT/20'
      } ${className}`}>
      ?
    </button>
  )
}
