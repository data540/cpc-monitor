// npm test — comprueba el parser de la guía y la guía real de docs/guia (enlaces, anclas, vídeos y PDF).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {
  buildGuides, GUIDE_FOR_SECTION, guideHref, guideToHtml, parseGuide, parseInline, parseMarkdown, readerBody,
  resolveLink, sectionFromPath, slugify,
} from './guide'

const ROOT = process.cwd()

const DOC = `---
id: cpa-analysis
titulo: "CPA Analysis · demo"
seccion: cpa-analysis
video: /guia/04-cpa-analysis.mp4
actualizado: 2026-12-11
---

# CPA Analysis

### 1. Elige la cuenta
**Texto:** Pulsa **Cargar**.
**Voz:** «Elige la cuenta.»
**Pantalla:** elegir la cuenta.

## Guion del vídeo
### Escena 1
**Voz:** «Hola.»
`

test('frontmatter, póster y sección salen de la cabecera de la guía', () => {
  const g = parseGuide('04-cpa-analysis/cpa-analysis.md', DOC)
  assert.equal(g.id, 'cpa-analysis')
  assert.equal(g.title, 'CPA Analysis · demo')
  assert.equal(g.section, 'cpa-analysis')
  assert.equal(g.video, '/guia/04-cpa-analysis.mp4')
  assert.equal(g.poster, '/guia/04-cpa-analysis.jpg')
  assert.equal(g.updated, '2026-12-11')
})

test('el lector quita el guion del vídeo y las líneas Voz / Pantalla, y deja el Texto', () => {
  const body = readerBody(DOC.split('---\n').slice(2).join('---\n'))
  assert.match(body, /Pulsa \*\*Cargar\*\*\./)
  assert.doesNotMatch(body, /Voz|Pantalla|Guion|Texto:/)
})

test('un vídeo que no es una ruta significa sin vídeo; una sección desconocida, ninguna', () => {
  const g = parseGuide('x.md', '---\nid: x\nseccion: (todas)\nvideo: no\n---\n# X\n')
  assert.equal(g.video, undefined)
  assert.equal(g.section, undefined)
})

test('orden de la guía: carpeta, README primero, luego «orden» del frontmatter y luego el nombre', () => {
  const md = (id: string, orden?: number) => `---\nid: ${id}\n${orden ? `orden: ${orden}\n` : ''}---\n# ${id}\n`
  const { guides } = buildGuides({
    '05-x/b.md': md('b', 1), '05-x/a.md': md('a', 2), '05-x/z.md': md('z'), '05-x/README.md': md('r'), '01-y/y.md': md('y'),
  })
  assert.deepEqual(guides.map(g => g.id), ['y', 'r', 'b', 'a', 'z'])
})

test('la sección activa sale de la ruta', () => {
  assert.equal(sectionFromPath('/dashboard'), 'overview')
  assert.equal(sectionFromPath('/dashboard/'), 'overview')
  assert.equal(sectionFromPath('/dashboard/cpa-analysis'), 'cpa-analysis')
  assert.equal(sectionFromPath('/dashboard/roas-analysis/algo'), 'roas-analysis')
  assert.equal(sectionFromPath('/dashboard/guia'), 'guia')
  assert.equal(sectionFromPath('/login'), undefined)
  assert.equal(guideHref(), '/dashboard/guia')
  assert.equal(guideHref('overview', 'tarea-x'), '/dashboard/guia?doc=overview&a=tarea-x')
})

test('las anclas de los títulos coinciden con los enlaces de la guía', () => {
  assert.equal(slugify('Tarea: cambiar el techo de CPC de varias campañas'), 'tarea-cambiar-el-techo-de-cpc-de-varias-campañas')
  assert.equal(slugify('Tarea: cambiar de canal (Google Ads, Bing y Meta)'), 'tarea-cambiar-de-canal-google-ads-bing-y-meta')
  assert.equal(slugify('Filtros equivalentes en Google Ads'), 'filtros-equivalentes-en-google-ads')
})

test('los enlaces relativos se resuelven a rutas de la guía', () => {
  assert.deepEqual(resolveLink('01-overview/overview.md', '../00-inicio/conceptos-clave.md#cpc'),
    { path: '00-inicio/conceptos-clave.md', anchor: 'cpc' })
  assert.deepEqual(resolveLink('05-roas-analysis/README.md', 'historial.md'),
    { path: '05-roas-analysis/historial.md', anchor: undefined })
  assert.deepEqual(resolveLink('README.md', '09-audit/audit.md'), { path: '09-audit/audit.md', anchor: undefined })
  assert.equal(resolveLink('README.md', 'https://example.com'), undefined)
})

test('bloques de markdown: títulos, listas anidadas, tablas y citas', () => {
  const blocks = parseMarkdown([
    '## Tarea', '', '1. Uno', '2. Dos:', '   - **A**', '   - B', '3. Tres', '',
    '| Quiero | Ve a |', '|---|---|', '| x | [Y](y.md) |', '', '> Nota', '', 'Texto',
    'seguido.',
  ].join('\n'))
  assert.deepEqual(blocks.map(b => b.kind), ['heading', 'list', 'table', 'quote', 'paragraph'])
  const list = blocks[1] as Extract<typeof blocks[number], { kind: 'list' }>
  assert.equal(list.ordered, true)
  assert.equal(list.items.length, 3)
  assert.equal(list.items[1].children.length, 1)
  assert.equal((blocks[4] as { text: string }).text, 'Texto seguido.')
})

test('en línea: negrita, cursiva, código y enlaces', () => {
  assert.deepEqual(parseInline('Pulsa **Cargar** y *mira* `x` en [Audit](../09-audit/audit.md).'), [
    { kind: 'text', text: 'Pulsa ' },
    { kind: 'bold', children: [{ kind: 'text', text: 'Cargar' }] },
    { kind: 'text', text: ' y ' },
    { kind: 'italic', children: [{ kind: 'text', text: 'mira' }] },
    { kind: 'text', text: ' ' },
    { kind: 'code', text: 'x' },
    { kind: 'text', text: ' en ' },
    { kind: 'link', href: '../09-audit/audit.md', children: [{ kind: 'text', text: 'Audit' }] },
    { kind: 'text', text: '.' },
  ])
})

// ── La guía real de docs/guia ──
const readGuide = () => {
  const root = path.join(ROOT, 'docs/guia')
  const files: Record<string, string> = {}
  const walk = (dir: string) => fs.readdirSync(dir, { withFileTypes: true }).forEach(e => {
    const full = path.join(dir, e.name)
    if (e.isDirectory()) walk(full)
    else if (e.name.endsWith('.md')) files[path.relative(root, full).replace(/\\/g, '/')] = fs.readFileSync(full, 'utf8')
  })
  walk(root)
  return buildGuides(files)
}

test('la guía real: cada sección tiene su guía y todos los enlaces y anclas internos existen', () => {
  const { guides, shortcuts } = readGuide()
  assert.ok(shortcuts && shortcuts.includes('|'), 'faltan los atajos «¿Qué quiero hacer?» del README')
  const ids = new Set(guides.map(g => g.id))
  assert.equal(ids.size, guides.length, 'hay ids de guía repetidos')
  for (const id of Object.values(GUIDE_FOR_SECTION)) assert.ok(ids.has(id), `falta la guía ${id}`)
  const anchorsOf = (p: string) => new Set(parseMarkdown(guides.find(g => g.path === p)!.body)
    .filter(b => b.kind === 'heading').map(b => (b as { anchor: string }).anchor))
  const sources: [string, string][] = [...guides.map(g => [g.path, g.body] as [string, string]), ['README.md', shortcuts!]]
  for (const [from, body] of sources) {
    for (const m of Array.from(body.matchAll(/\]\(([^)\s]+)\)/g))) {
      const target = resolveLink(from, m[1])
      if (!target) continue
      assert.ok(guides.some(g => g.path === target.path), `${from}: enlace roto ${m[1]}`)
      if (target.anchor) assert.ok(anchorsOf(target.path).has(target.anchor), `${from}: ancla rota ${m[1]}`)
    }
  }
})

test('la guía real: la versión para PDF incluye todas las guías y sus enlaces apuntan dentro del documento', () => {
  const { guides, shortcuts } = readGuide()
  const html = guideToHtml(guides, shortcuts, 'https://app.test', '11/12/2026')
  for (const g of guides) assert.ok(html.includes(`id="g-${g.id}"`), `falta ${g.id} en el PDF`)
  const ids = new Set(Array.from(html.matchAll(/ id="([^"]+)"/g)).map(m => m[1]))
  for (const m of Array.from(html.matchAll(/href="#([^"]*)"/g))) assert.ok(ids.has(m[1]), `enlace roto en el PDF: #${m[1]}`)
  assert.ok(html.includes('https://app.test/guia/01-overview.mp4'))
  assert.ok(!/\*\*(Voz|Pantalla)/.test(html))
})

test('la guía real: existen los vídeos que enlaza (se graban en la fase 4)', () => {
  const { guides } = readGuide()
  const missing = guides.filter(g => g.video && !fs.existsSync(path.join(ROOT, 'public', g.video))).map(g => g.video)
  assert.deepEqual(missing, [], `faltan vídeos: ${missing.join(', ')}`)
})
