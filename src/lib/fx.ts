// ── Tipos de cambio diarios del BCE (vía api.frankfurter.dev, sin clave) ──
// rate = unidades de la divisa por 1 EUR → importe en EUR = importe / rate.
// Solo servidor. Caché en memoria 12 h.

const TTL_MS = 12 * 60 * 60 * 1000
const g = globalThis as unknown as { __fxCache?: Map<string, { at: number; rates: Record<string, Record<string, number>> }> }
const cache = (g.__fxCache ??= new Map())

export interface FxTable {
  // Media del tipo diario en [start, end]; si no hay días hábiles en el rango, el último anterior
  avg: (currency: string, start: string, end: string) => number | null
  missing: string[]
}

export async function loadFx(currencies: string[], start: string, end: string): Promise<FxTable> {
  const symbols = [...new Set(currencies.map(c => c.toUpperCase()).filter(c => c !== 'EUR'))].sort()
  if (!symbols.length) return { avg: () => 1, missing: [] }

  // Pedimos unos días antes para tener tipo aunque el rango empiece en fin de semana
  const from = new Date(Date.parse(start) - 7 * 864e5).toISOString().slice(0, 10)
  const key = `${symbols.join(',')}:${from}:${end}`
  let rates = cache.get(key)?.at && Date.now() - cache.get(key)!.at < TTL_MS ? cache.get(key)!.rates : null
  if (!rates) {
    try {
      const res = await fetch(`https://api.frankfurter.dev/v1/${from}..${end}?base=EUR&symbols=${symbols.join(',')}`, { cache: 'no-store' })
      if (!res.ok) throw new Error(`FX ${res.status}`)
      rates = ((await res.json()).rates ?? {}) as Record<string, Record<string, number>>
      cache.set(key, { at: Date.now(), rates })
    } catch (e) {
      console.warn('[fx] no se pudieron obtener los tipos de cambio', e)
      rates = {}
    }
  }
  const days = Object.keys(rates).sort()
  const missing = symbols.filter(s => !days.some(d => rates![d][s]))

  return {
    missing,
    avg(currency, s, e) {
      const c = currency.toUpperCase()
      if (c === 'EUR') return 1
      const inRange = days.filter(d => d >= s && d <= e).map(d => rates![d][c]).filter((x): x is number => typeof x === 'number')
      if (inRange.length) return inRange.reduce((a, b) => a + b, 0) / inRange.length
      const before = days.filter(d => d < s && rates![d][c]).pop()
      return before ? rates![before][c] : null
    },
  }
}
