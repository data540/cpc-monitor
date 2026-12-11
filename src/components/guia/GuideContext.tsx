'use client'
// Estado de la guía compartido por todas las secciones del dashboard: el panel lateral derecho
// (abierto/cerrado, guía actual e historial para «Atrás») y la navegación a la página Guía.
import React from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { GUIDE_FOR_SECTION, guideHref, sectionFromPath } from '@/lib/guia/guide'
import GuideDrawer, { DrawerState, DrawerTarget } from './GuideDrawer'

const OPEN_KEY = 'cpcmon_guide_drawer'

interface GuideContextValue {
  /** Panel abierto (siempre false en la página Guía, donde no se muestra). */
  drawerOpen: boolean
  toggleDrawer: () => void
  /** Abre la página Guía en una guía y ancla concretas (sin id: el índice). */
  openGuide: (id?: string, anchor?: string) => void
  /** La sección actual tiene guía y no es la propia página Guía. */
  available: boolean
}

const GuideContext = React.createContext<GuideContextValue | null>(null)

export const useGuide = () => {
  const ctx = React.useContext(GuideContext)
  if (!ctx) throw new Error('useGuide debe usarse dentro de GuideProvider')
  return ctx
}

export function GuideProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const section = sectionFromPath(pathname)
  const available = !!section && section !== 'guia'
  const sectionGuide = section ? GUIDE_FOR_SECTION[section] : undefined

  const [open, setOpen] = React.useState(false)
  const [state, setState] = React.useState<DrawerState | null>(null)

  // Recupera el panel abierto tras recargar (en un efecto: localStorage no existe en el servidor).
  React.useEffect(() => { setOpen(localStorage.getItem(OPEN_KEY) === '1') }, [])

  // El panel sigue a la sección activa: al cambiar de sección muestra su guía y vacía el historial.
  React.useEffect(() => {
    if (sectionGuide) setState({ current: { id: sectionGuide }, history: [] })
  }, [sectionGuide])

  const setOpenPersist = React.useCallback((value: boolean) => {
    setOpen(value)
    localStorage.setItem(OPEN_KEY, value ? '1' : '0')
  }, [])

  const toggleDrawer = React.useCallback(() => {
    if (!open && sectionGuide) setState({ current: { id: sectionGuide }, history: [] })
    setOpenPersist(!open)
  }, [open, sectionGuide, setOpenPersist])

  const close = React.useCallback(() => setOpenPersist(false), [setOpenPersist])

  const openGuide = React.useCallback((id?: string, anchor?: string) => {
    router.push(guideHref(id, anchor))
  }, [router])

  const drawerOpen = open && available && !!state
  const value = React.useMemo(() => ({ drawerOpen, toggleDrawer, openGuide, available }), [drawerOpen, toggleDrawer, openGuide, available])

  return (
    <GuideContext.Provider value={value}>
      <div className="flex h-screen overflow-hidden bg-bg-base">
        {/* El panel va al lado de esta columna y la estrecha: empuja el contenido en vez de taparlo */}
        <div className="relative h-full min-w-0 flex-1 overflow-y-auto">{children}</div>
        {drawerOpen && state && (
          <GuideDrawer state={state} onChange={setState as (s: DrawerState) => void} onClose={close} />
        )}
      </div>
    </GuideContext.Provider>
  )
}

export type { DrawerState, DrawerTarget }
