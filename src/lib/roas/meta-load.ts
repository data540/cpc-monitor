// ── Carga del análisis de Meta (tabla de BigQuery de Funnel vía cuenta de servicio), con caché de 10 min ── Solo servidor.
// Solo campañas de la categoría «Venta» (los boosts orgánicos no cuentan). La cuenta factura en USD:
// se pasa a EUR con el tipo medio del BCE de cada periodo, porque los objetivos del Excel están en EUR.
import { cached } from '@/lib/cpa/route-helpers'
import { loadFx } from '@/lib/fx'
import { getServiceAccountToken, serviceAccountEmail } from '@/lib/google-sa'
import { prisma } from '@/lib/prisma'
import { analyze, computeWindows } from './analysis'
import { buildBingInput, channelMarketTargets, channelPlan, type BingRow } from './bing'
import type { RoasPeriod } from './load'
import { HttpError } from './schemas'
import { settingsKey, settingsOf } from './server'
import type { AccountInput } from './analysis'
import type { Market, RoasAnalysis } from './types'

export const META_CATEGORY = 'Venta'
const REGION_MARKET: Record<string, Market> = { 'espana': 'ES', 'europa': 'EU', 'america': 'AM' }
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()
const cap = (s: string) => s.replace(/-/g, ' ').replace(/(^|\s)\S/g, x => x.toLocaleUpperCase('es'))

export function parseTableRef(ref: string): { project: string; dataset: string; table: string } | null {
  const m = ref.trim().replace(/`/g, '').match(/^([a-z0-9-]+)[.:]([\w]+)\.([\w-]+)$/i)
  return m ? { project: m[1], dataset: m[2], table: m[3] } : null
}

interface BqResponse {
  jobComplete?: boolean; pageToken?: string; jobReference?: { jobId: string; location?: string }
  schema?: { fields: { name: string }[] }; rows?: { f: { v: string | null }[] }[]
  error?: { message: string }
}

async function bq(url: string, token: string, body?: object): Promise<BqResponse> {
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET', cache: 'no-store',
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const j = await res.json() as BqResponse
  if (!res.ok) {
    const hint = res.status === 403 || res.status === 404 ? ` Comparte la tabla como BigQuery Data Viewer con ${serviceAccountEmail() ?? 'la cuenta de servicio'}.` : ''
    throw new HttpError(502, `BigQuery (Meta): ${j.error?.message ?? res.status}.${hint}`)
  }
  return j
}

// Proyecto donde se ejecutan (y facturan) las consultas: el de la cuenta de servicio
function jobProject(): string {
  const p = process.env.GOOGLE_SERVICE_ACCOUNT_KEY && serviceAccountEmail()?.match(/@([^.]+)\.iam\.gserviceaccount\.com$/)?.[1]
  if (!p) throw new HttpError(500, 'No se puede deducir el proyecto de la cuenta de servicio')
  return p
}

// Filas diarias por campaña y país de la categoría Venta entre start y end
export async function fetchMetaRows(ref: string, start: string, end: string, force: boolean) {
  const t = parseTableRef(ref)
  if (!t) throw new HttpError(400, 'La tabla de Meta debe tener el formato proyecto.dataset.tabla')
  return cached(`meta-rows:${ref}:${start}:${end}`, force, async () => {
    const token = await getServiceAccountToken(['https://www.googleapis.com/auth/bigquery.readonly'])
    const project = jobProject()
    const query = `
      SELECT CAST(Date AS STRING) AS d, Campaign AS campaign, IFNULL(Country, '') AS country, IFNULL(Regin, '') AS region,
        IFNULL(Currency, 'EUR') AS currency,
        SUM(IFNULL(Cost, 0)) AS cost, SUM(IFNULL(Link_Clicks__Facebook_Ads, 0)) AS clicks, SUM(IFNULL(Impressions, 0)) AS impressions,
        SUM(IFNULL(Purchases__Facebook_Ads, 0)) AS conversions, SUM(IFNULL(Purchases_Conversion_Value__Facebook_Ads, 0)) AS value
      FROM \`${t.project}.${t.dataset}.${t.table}\`
      WHERE Categora = @category AND Date BETWEEN @start AND @end AND Campaign IS NOT NULL
      GROUP BY 1, 2, 3, 4, 5`
    let r = await bq(`https://bigquery.googleapis.com/bigquery/v2/projects/${project}/queries`, token, {
      query, useLegacySql: false, timeoutMs: 45000, maxResults: 20000,
      parameterMode: 'NAMED',
      queryParameters: [
        { name: 'category', parameterType: { type: 'STRING' }, parameterValue: { value: META_CATEGORY } },
        { name: 'start', parameterType: { type: 'DATE' }, parameterValue: { value: start } },
        { name: 'end', parameterType: { type: 'DATE' }, parameterValue: { value: end } },
      ],
    })
    const job = r.jobReference!
    const page = (tok?: string) => bq(`https://bigquery.googleapis.com/bigquery/v2/projects/${project}/queries/${job.jobId}?maxResults=20000${job.location ? `&location=${job.location}` : ''}${tok ? `&pageToken=${encodeURIComponent(tok)}` : ''}`, token)
    for (let i = 0; !r.jobComplete && i < 20; i++) r = await page()
    if (!r.jobComplete) throw new HttpError(504, 'BigQuery (Meta) tarda demasiado; prueba otra vez')

    const out: (BingRow & { region: string; currency: string; countryLabel: string })[] = []
    const push = (rows: BqResponse['rows']) => {
      for (const { f } of rows ?? []) {
        const [d, campaign, country, region, currency, cost, clicks, impressions, conversions, value] = f.map(x => x.v)
        out.push({
          // Funnel escribe el mismo país con y sin tilde ("españa" / "espana"): se agrupa sin tildes
          // Sin país (campañas de región): se usa la región ("España" se une así a españa)
          date: d!, campaign: campaign!, account: `${norm(region!)}|${norm(country || region!)}|${currency}`, region: region!, currency: currency!,
          countryLabel: (country || region!).trim().toLocaleLowerCase('es'),
          cost: Number(cost), clicks: Number(clicks), impressions: Number(impressions), conversions: Number(conversions), value: Number(value),
        })
      }
    }
    push(r.rows)
    for (let tok = r.pageToken, i = 0; tok && i < 50; i++) { const p = await page(tok); push(p.rows); tok = p.pageToken }
    return out
  })
}

// "europa|portugal|USD" → cuenta Meta · Portugal (mercado por la región de Funnel).
// labels: país sin tildes → forma con tildes vista en los datos, para mostrarlo bien
function metaAccount(key: string, labels: Map<string, string>): AccountInput {
  const [region, country, currency] = key.split('|')
  const name = country ? cap(labels.get(country) ?? country) : region ? cap(region) : 'Sin país'
  return { customerId: key, name: `Meta · ${name}`, currency: currency || 'EUR', market: REGION_MARKET[region] ?? 'EU' }
}

type ClientLite = { id: string; settings: unknown }

export async function loadMetaAnalysis(client: ClientLite, days: RoasPeriod, force: boolean, end?: string): Promise<RoasAnalysis> {
  const s = settingsOf(client.settings)
  if (!s.metaTable) throw new HttpError(409, 'Este cliente no tiene tabla de Meta. Añádela en Configuración → Reglas y umbrales.')
  const version = await prisma.targetVersion.findFirst({ where: { clientId: client.id, active: true }, include: { channels: true } })
  if (!version) throw new HttpError(409, 'Este cliente no tiene objetivos. Importa el Excel en Configuración.')

  return cached(`roas-meta:${client.id}:${version.id}:${settingsKey(client.settings)}:${days}:${end ?? ''}`, force, async () => {
    const windows = computeWindows(days, end ? new Date(Date.parse(end) + 864e5) : undefined)
    const earliest = [windows.ly.start, windows.ytd.start, windows.weeks.start, windows.prev.start].sort()[0]
    const rows = await fetchMetaRows(s.metaTable!, earliest, windows.cur.end, force)
    const labels = new Map<string, string>()
    for (const r of rows) {
      const k = norm(r.countryLabel), cur = labels.get(k)
      if (!cur || (r.countryLabel !== k && cur === k)) labels.set(k, r.countryLabel) // preferir la forma con tildes
    }
    const { accounts, data } = buildBingInput(rows, windows, s, key => metaAccount(key, labels))
    const fx = await loadFx(accounts.map(a => a.currency), earliest, windows.cur.end)

    const warnings: string[] = [`Solo campañas de la categoría «${META_CATEGORY}» (los boosts orgánicos no cuentan).`]
    const currencies = Array.from(new Set(accounts.map(a => a.currency))).filter(c => c !== 'EUR')
    if (currencies.length) warnings.push(`Importes de Meta en ${currencies.join(', ')} convertidos a EUR con el tipo medio del BCE de cada periodo.`)
    if (fx.missing.length) warnings.push(`Sin tipo de cambio BCE para ${fx.missing.join(', ')}`)
    const lastDate = rows.reduce((m, r) => (r.date > m ? r.date : m), '')
    if (lastDate && lastDate < windows.cur.end) warnings.push(`La tabla de Meta llega hasta el ${lastDate}: los días posteriores cuentan como sin datos.`)
    const targets = version.channels.filter(c => c.channel === 'META')
    if (!targets.length) warnings.push('El Excel de objetivos no tiene objetivo de Meta: se muestra el ROAS sin semáforo.')
    warnings.push('Meta solo tiene objetivo anual de canal: mercados y campañas se comparan con él.')

    return {
      ...analyze({ days, windows, accounts, data, plan: channelPlan(targets), markets: channelMarketTargets(targets), settings: s, fx: fx.avg, partial: false, warnings, campaignsVsTotal: true }),
      channel: 'meta' as const,
    }
  })
}
