// ── Importador del Excel de objetivos en formato Air Europa (formato estándar) ──
// Localiza los bloques por etiquetas (año, "Valor Conv", "Inversión", "Conversiones",
// "Clics", MARCA / GENERICAS / DEMAND GEN / TOTAL, meses), no por coordenadas fijas.
// Solo servidor.
import ExcelJS from 'exceljs'
import type { ImportedChannel, ImportedMarket, ImportedMonthly, ImportResult, Market, TargetType } from '../types'

export const AIR_EUROPA_IMPORTER = 'air-europa'

type Cell = string | number | null
type Grid = Cell[][] // [fila][columna], base 0

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const TYPE_BY_LABEL: Record<string, TargetType> = { marca: 'MARCA', genericas: 'GENERICAS', 'demand gen': 'DEMAND_GEN', total: 'TOTAL' }
const MARKET_BY_LABEL: Record<string, Market> = { espana: 'ES', europa: 'EU', america: 'AM' }
type Metric = 'convValue' | 'investment' | 'conversions' | 'clicks'
const METRIC_BY_LABEL: Record<string, Metric> = {
  'valor conv': 'convValue', inversion: 'investment', conversiones: 'conversions', clics: 'clicks',
}

// Minúsculas, sin acentos, sin espacios sobrantes
export const norm = (v: unknown) => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

// Número desde celda: admite "458.231 €", "31%", "–"
export function toNum(v: Cell): number | null {
  if (typeof v === 'number') return isFinite(v) ? v : null
  if (typeof v !== 'string') return null
  const s = v.replace(/[€$%\s]/g, '').replace(/\./g, '').replace(',', '.')
  if (!s || !/^-?\d+(\.\d+)?$/.test(s)) return null
  return Number(s)
}
const isYear = (v: Cell) => { const n = toNum(v); return n !== null && Number.isInteger(n) && n >= 2000 && n <= 2100 ? n : null }

function cellValue(v: ExcelJS.CellValue): Cell {
  if (v === null || v === undefined) return null
  if (typeof v === 'number' || typeof v === 'string') return v
  if (typeof v === 'boolean') return v ? 1 : 0
  if (v instanceof Date) return v.toISOString()
  if (typeof v === 'object') {
    if ('result' in v) return cellValue((v as { result: ExcelJS.CellValue }).result)
    if ('richText' in v) return (v as ExcelJS.CellRichTextValue).richText.map(t => t.text).join('')
    if ('text' in v) return String((v as { text: unknown }).text)
    if ('error' in v) return null
  }
  return null
}

function toGrid(ws: ExcelJS.Worksheet): Grid {
  const g: Grid = []
  ws.eachRow({ includeEmpty: false }, (row, r) => {
    const line: Cell[] = []
    row.eachCell({ includeEmpty: false }, (cell, c) => { line[c - 1] = cellValue(cell.value) })
    g[r - 1] = line
  })
  return g
}
const at = (g: Grid, r: number, c: number): Cell => g[r]?.[c] ?? null

function findSheet(wb: ExcelJS.Workbook, name: string): Grid | null {
  const ws = wb.worksheets.find(w => norm(w.name) === norm(name))
  return ws ? toGrid(ws) : null
}

// Bloques "métrica × tipo × mes" de un año: la cabecera de métrica tiene el año justo encima
// y los tipos a su derecha; debajo, 12 filas de meses y una fila TOTAL.
interface Block { year: number; metric: Metric; byType: Map<TargetType, (number | null)[]>; totalRow: Map<TargetType, number | null> }

function parseBlocks(g: Grid): Block[] {
  const out: Block[] = []
  for (let r = 0; r < g.length; r++) {
    const row = g[r] ?? []
    for (let c = 0; c < row.length; c++) {
      const metric = METRIC_BY_LABEL[norm(row[c])]
      if (!metric) continue
      const year = isYear(at(g, r - 1, c))
      if (!year) continue
      // Columnas de tipo a la derecha de la cabecera
      const cols = new Map<TargetType, number>()
      for (let k = c + 1; k <= c + 6; k++) {
        const t = TYPE_BY_LABEL[norm(at(g, r, k))]
        if (t && !cols.has(t)) cols.set(t, k)
      }
      if (!cols.size) continue
      const byType = new Map<TargetType, (number | null)[]>()
      const totalRow = new Map<TargetType, number | null>()
      for (const t of cols.keys()) byType.set(t, Array(12).fill(null))
      for (let rr = r + 1; rr <= r + 14; rr++) {
        const label = norm(at(g, rr, c))
        const mi = MONTHS.indexOf(label)
        if (mi >= 0) for (const [t, k] of cols) byType.get(t)![mi] = toNum(at(g, rr, k))
        else if (label === 'total') { for (const [t, k] of cols) totalRow.set(t, toNum(at(g, rr, k))); break }
      }
      out.push({ year, metric, byType, totalRow })
    }
  }
  return out
}

// "Objetivos ROAS": fila con España / Europa / América y debajo filas con año + "ROAS real|objetivo"
function parseMarkets(g: Grid, warnings: string[]): { markets: ImportedMarket[]; actualYears: Set<number> } {
  const markets: ImportedMarket[] = []
  const actualYears = new Set<number>()
  for (let r = 0; r < g.length && !markets.length; r++) {
    const cols = new Map<Market, number>()
    ;(g[r] ?? []).forEach((v, c) => { const m = MARKET_BY_LABEL[norm(v)]; if (m) cols.set(m, c) })
    if (cols.size < 3) continue
    for (let rr = r + 1; rr < Math.min(g.length, r + 15); rr++) {
      const line = g[rr] ?? []
      const yc = line.findIndex(v => isYear(v) !== null)
      if (yc < 0) { if (markets.length) break; else continue }
      const year = isYear(line[yc])!
      const label = norm(line.slice(yc + 1).find(v => typeof v === 'string'))
      if (!label.includes('roas')) continue
      const isActual = label.includes('real')
      if (isActual) actualYears.add(year)
      for (const [m, c] of cols) {
        const roas = toNum(at(g, rr, c))
        if (roas === null) continue
        // Solo una fila por año y mercado (la BD lo exige): si hay real y objetivo del mismo año, manda el objetivo
        const i = markets.findIndex(x => x.year === year && x.market === m)
        if (i < 0) markets.push({ year, market: m, roas, isActual })
        else if (markets[i].isActual && !isActual) markets[i] = { year, market: m, roas, isActual }
      }
    }
  }
  if (!markets.length) warnings.push('No se encontraron los objetivos por mercado (España / Europa / América) en la pestaña "Objetivos ROAS".')
  return { markets, actualYears }
}

// "META y BING": título del canal, cabecera con Año / Inversión / ROAS / Valor Conv y filas por año
function parseChannels(g: Grid | null, warnings: string[]): ImportedChannel[] {
  if (!g) { warnings.push('No hay pestaña "META y BING": se importan solo los objetivos de Google Ads.'); return [] }
  const out: ImportedChannel[] = []
  let channel: 'META' | 'BING' | null = null
  for (let r = 0; r < g.length; r++) {
    const first = norm((g[r] ?? []).find(v => v !== null && v !== undefined && v !== ''))
    if (first === 'meta' || first === 'bing') { channel = first === 'meta' ? 'META' : 'BING'; continue }
    if (!channel || first !== 'ano') continue
    const head = Array.from(g[r] ?? [], norm) // Array.from rellena los huecos de la fila dispersa
    const ci = head.indexOf('inversion (€)') >= 0 ? head.indexOf('inversion (€)') : head.findIndex(h => h.startsWith('inversion'))
    const cr = head.indexOf('roas')
    const cv = head.findIndex(h => h.startsWith('valor conv'))
    const cy = head.indexOf('ano')
    for (let rr = r + 1; rr < g.length; rr++) {
      const year = isYear(at(g, rr, cy))
      if (!year) break
      const investment = toNum(at(g, rr, ci)), roas = toNum(at(g, rr, cr)), convValue = toNum(at(g, rr, cv))
      if (investment !== null && roas !== null && convValue !== null) out.push({ year, channel, investment, roas, convValue })
    }
    channel = null
  }
  return out
}

const close = (a: number, b: number, tol = 0.005) => Math.abs(a - b) <= Math.max(1, Math.abs(b)) * tol

export async function importAirEuropa(buffer: ArrayBuffer | Buffer): Promise<ImportResult> {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(buffer as ArrayBuffer)
  const warnings: string[] = []

  const roasSheet = findSheet(wb, 'ROAS')
  if (!roasSheet) throw new Error('El Excel no tiene la pestaña "ROAS" (formato Air Europa).')
  const objSheet = findSheet(wb, 'Objetivos ROAS')
  const crSheet = findSheet(wb, 'CR')

  const blocks = parseBlocks(roasSheet)
  const clickBlocks = crSheet ? parseBlocks(crSheet).filter(b => b.metric === 'clicks') : []
  if (!crSheet) warnings.push('No hay pestaña "CR": sin clics planificados no se podrá comparar el CPC ni el CR con el plan.')

  const { markets, actualYears } = objSheet ? parseMarkets(objSheet, warnings) : (warnings.push('No hay pestaña "Objetivos ROAS".'), { markets: [], actualYears: new Set<number>() })
  const channels = parseChannels(findSheet(wb, 'META y BING'), warnings)

  const years = [...new Set(blocks.map(b => b.year))].sort()
  if (!years.length) throw new Error('No se encontraron bloques anuales en la pestaña "ROAS" (cabeceras "Valor Conv" e "Inversión" con el año encima).')
  const thisYear = new Date().getFullYear()

  const monthly: ImportedMonthly[] = []
  for (const year of years) {
    const get = (m: Metric, src = blocks) => src.find(b => b.year === year && b.metric === m)
    const value = get('convValue'), inv = get('investment'), conv = get('conversions'), clicks = get('clicks', clickBlocks)
    if (!value || !inv) { warnings.push(`${year}: faltan los bloques de Valor Conv o Inversión; se omite el año.`); continue }
    const isActual = actualYears.size ? actualYears.has(year) : year < thisYear
    if (!clicks && crSheet) warnings.push(`${year}: no hay clics en la pestaña CR.`)

    for (const type of ['MARCA', 'GENERICAS', 'DEMAND_GEN', 'TOTAL'] as TargetType[]) {
      const vs = value.byType.get(type), is = inv.byType.get(type)
      if (!vs || !is) { warnings.push(`${year}: falta la columna ${type} en Valor Conv o Inversión.`); continue }
      let missing = 0
      for (let mi = 0; mi < 12; mi++) {
        const v = vs[mi], i = is[mi]
        if (v === null || i === null) { missing++; continue }
        monthly.push({
          year, month: mi + 1, type, convValue: v, investment: i,
          conversions: conv?.byType.get(type)?.[mi] ?? null,
          clicks: clicks?.byType.get(type)?.[mi] ?? null,
          isActual,
        })
      }
      if (missing) warnings.push(`${year} ${type}: ${missing} mes(es) sin datos de valor o inversión.`)
      // La suma de meses debe cuadrar con la fila TOTAL del bloque
      const sumV = vs.reduce<number>((a, x) => a + (x ?? 0), 0), totV = value.totalRow.get(type)
      if (totV != null && !close(sumV, totV)) warnings.push(`${year} ${type}: la suma mensual de valor (${Math.round(sumV)}) no cuadra con su fila TOTAL (${Math.round(totV)}).`)
    }
    // El TOTAL debe ser la suma de los tres tipos
    for (let mi = 0; mi < 12; mi++) {
      const parts = (['MARCA', 'GENERICAS', 'DEMAND_GEN'] as TargetType[]).map(t => inv.byType.get(t)?.[mi] ?? 0)
      const tot = inv.byType.get('TOTAL')?.[mi]
      if (tot != null && !close(parts.reduce((a, b) => a + b, 0), tot)) {
        warnings.push(`${year}: la inversión TOTAL de ${MONTHS[mi]} no es la suma de Marca + Genéricas + Demand Gen.`)
      }
    }
  }

  return { importer: AIR_EUROPA_IMPORTER, monthly, markets, channels, warnings }
}
