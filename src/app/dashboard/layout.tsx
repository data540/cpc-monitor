import { GuideProvider } from '@/components/guia/GuideContext'

// Todas las secciones del dashboard comparten el panel lateral de la guía (botón «?»).
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <GuideProvider>{children}</GuideProvider>
}
