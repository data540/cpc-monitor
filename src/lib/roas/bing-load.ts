// ── Carga del análisis de Bing (hoja de Google vía cuenta de servicio), con caché de 10 min ── Solo servidor.
import { cached } from '@/lib/cpa/route-helpers'
import { getServiceAccountToken, serviceAccountEmail } from '@/lib/google-sa'
import { prisma } from '@/lib/prisma'
import { analyze, computeWindows } from './analysis'
import { buildBingInput, channelMarketTargets, channelPlan, parseBingSheet } from './bing'
import type { RoasPeriod } from './load'
import { HttpError } from './schemas'
import { settingsKey, settingsOf } from './server'
import type { RoasAnalysis } from './types'

const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets'

// Acepta el enlace completo de la hoja o solo su ID; el gid del enlace elige la pestaña (si no, la primera)
export function parseSheetRef(ref: string): { id: string; gid: number | null } | null {
  const s = ref.trim()
  const id = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,})/)?.[1] ?? (/^[a-zA-Z0-9_-]{20,}$/.test(s) ? s : null)
  if (!id) return null
  const gid = s.match(/[#&?]gid=(\d+)/)?.[1]
  return { id, gid: gid ? Number(gid) : null }
}

async function sheetJson<T>(url: string, token: string): Promise<T> {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
  const j = await res.json()
  if (!res.ok) {
    const who = serviceAccountEmail()
    const hint = res.status === 403 || res.status === 404 ? ` Comparte la hoja como Lector con ${who ?? 'la cuenta de servicio'}.` : ''
    throw new HttpError(502, `Hoja de Bing: ${j?.error?.message ?? res.status}.${hint}`)
  }
  return j as T
}

export async function fetchBingSheet(ref: string, force: boolean) {
  const sheet = parseSheetRef(ref)
  if (!sheet) throw new HttpError(400, 'El enlace de la hoja de Bing no es válido')
  return cached(`bing-sheet:${sheet.id}:${sheet.gid ?? ''}`, force, async () => {
    const token = await getServiceAccountToken(['https://www.googleapis.com/auth/spreadsheets.readonly'])
    const meta = await sheetJson<{ sheets: { properties: { sheetId: number; title: string } }[] }>(`${SHEETS}/${sheet.id}?fields=sheets.properties(sheetId,title)`, token)
    const tab = meta.sheets.find(x => x.properties.sheetId === sheet.gid) ?? meta.sheets[0]
    if (!tab) throw new HttpError(502, 'La hoja de Bing no tiene pestañas')
    const range = encodeURIComponent(`'${tab.properties.title.replace(/'/g, "''")}'`)
    const v = await sheetJson<{ values?: unknown[][] }>(`${SHEETS}/${sheet.id}/values/${range}?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER`, token)
    return { ...parseBingSheet(v.values ?? []), tab: tab.properties.title }
  })
}

type ClientLite = { id: string; settings: unknown }

export async function loadBingAnalysis(client: ClientLite, days: RoasPeriod, force: boolean, end?: string): Promise<RoasAnalysis> {
  const s = settingsOf(client.settings)
  if (!s.bingSheet) throw new HttpError(409, 'Este cliente no tiene hoja de Bing. Añádela en Configuración → Reglas y umbrales.')
  const version = await prisma.targetVersion.findFirst({ where: { clientId: client.id, active: true }, include: { channels: true } })
  if (!version) throw new HttpError(409, 'Este cliente no tiene objetivos. Importa el Excel en Configuración.')

  return cached(`roas-bing:${client.id}:${version.id}:${settingsKey(client.settings)}:${days}:${end ?? ''}`, force, async () => {
    const sheet = await fetchBingSheet(s.bingSheet!, force)
    const windows = computeWindows(days, end ? new Date(Date.parse(end) + 864e5) : undefined)
    const { accounts, data } = buildBingInput(sheet.rows, windows, s)
    const lastDate = sheet.rows.reduce((m, r) => (r.date > m ? r.date : m), '')
    const warnings: string[] = []
    if (lastDate && lastDate < windows.cur.end) warnings.push(`La hoja de Bing llega hasta el ${lastDate}: los días posteriores cuentan como sin datos.`)
    if (sheet.skipped) warnings.push(`${sheet.skipped} filas de la hoja sin fecha, cuenta o campaña; se ignoran.`)
    const targets = version.channels.filter(c => c.channel === 'BING')
    if (!targets.length) warnings.push('El Excel de objetivos no tiene objetivo de Bing: se muestra el ROAS sin semáforo.')
    warnings.push('Bing solo tiene objetivo anual de canal: los mercados se comparan con él; tipos y campañas, sin objetivo (Marca y Genéricas no son comparables con un único ROAS).')

    return {
      channel: 'bing' as const,
      ...analyze({
      days, windows, accounts, data,
      plan: channelPlan(targets),
      markets: channelMarketTargets(targets),
      settings: s,
      fx: () => 1, // la hoja viene en EUR
      partial: false,
      warnings,
    }),
    }
  })
}
