// Markdown de docs/guia empaquetado con la app (equivalente al import.meta.glob de Vite).
// webpack resuelve require.context al compilar; next.config sirve los .md como texto (asset/source).
// En local, editar un .md recarga la guía sin reiniciar el servidor.
import { buildGuides } from './guide'

type MdContext = { keys(): string[]; (key: string): string | { default: string } }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ctx: MdContext = (require as any).context('../../../docs/guia', true, /\.md$/)

const FILES: Record<string, string> = Object.fromEntries(
  ctx.keys()
    .filter(k => k.startsWith('./')) // cada fichero aparece también con ruta absoluta; nos quedamos con la relativa
    .map(k => {
      const mod = ctx(k)
      return [k.slice(2), typeof mod === 'string' ? mod : mod.default]
    }),
)

export const { guides: GUIDES, shortcuts: SHORTCUTS } = buildGuides(FILES)
