// ── Recogida de datos de Google Ads para ROAS Analysis ──
// Por cuenta: métricas por campaña en la ventana actual, la anterior, la del año anterior,
// el acumulado del año y las últimas semanas. Solo servidor.
import { makeGaql, type CollectCtx } from '@/lib/cpa/collect'
import type { RMetrics } from './types'
import { addM, emptyM } from './analysis'

export interface DateRange { start: string; end: string }

export interface CampRow {
  id: string; name: string; status: string; channel: string; bidding: string | null
  troas: number | null
  cur: RMetrics; prev: RMetrics; ly: RMetrics; ytd: RMetrics
  isShare: number | null; isLostBudget: number | null; isLostRank: number | null
}
export interface WeekRow { campaignId: string; name: string; channel: string; week: string; m: RMetrics }
export interface AccountData { customerId: string; campaigns: CampRow[]; weeks: WeekRow[]; unavailable: string[] }

const n = (v: unknown) => (v === undefined || v === null || v === '' ? 0 : Number(v))
const nn = (v: unknown) => (v === undefined || v === null || v === '' ? null : Number(v))
const readM = (m: any = {}): RMetrics => ({
  cost: n(m.costMicros) / 1e6, clicks: n(m.clicks), impressions: n(m.impressions),
  conversions: n(m.conversions), value: n(m.conversionsValue),
})

const FIELDS = 'metrics.cost_micros, metrics.clicks, metrics.impressions, metrics.conversions, metrics.conversions_value'
const META = 'campaign.id, campaign.name, campaign.status, campaign.advertising_channel_type'
const between = (r: DateRange) => `segments.date BETWEEN '${r.start}' AND '${r.end}'`

export async function collectAccount(ctx: CollectCtx, w: { cur: DateRange; prev: DateRange; ly: DateRange; ytd: DateRange; weeks: DateRange }): Promise<AccountData> {
  const unavailable: string[] = []
  const gaql = makeGaql(ctx, unavailable)

  const [cur, prev, ly, ytd, weeks] = await Promise.all([
    gaql('Ventana actual', `
      SELECT ${META}, campaign.bidding_strategy_type, campaign.maximize_conversion_value.target_roas, campaign.target_roas.target_roas,
        metrics.search_impression_share, metrics.search_budget_lost_impression_share, metrics.search_rank_lost_impression_share, ${FIELDS}
      FROM campaign WHERE ${between(w.cur)} AND metrics.impressions > 0`,
      `SELECT ${META}, campaign.bidding_strategy_type, ${FIELDS} FROM campaign WHERE ${between(w.cur)} AND metrics.impressions > 0`),
    gaql('Ventana anterior', `SELECT ${META}, ${FIELDS} FROM campaign WHERE ${between(w.prev)} AND metrics.impressions > 0`),
    gaql('Año anterior', `SELECT ${META}, ${FIELDS} FROM campaign WHERE ${between(w.ly)} AND metrics.impressions > 0`),
    gaql('Acumulado del año', `SELECT ${META}, ${FIELDS} FROM campaign WHERE ${between(w.ytd)} AND metrics.impressions > 0`),
    gaql('Semanas', `SELECT ${META}, segments.week, ${FIELDS} FROM campaign WHERE ${between(w.weeks)} AND metrics.impressions > 0`),
  ])

  const byId = new Map<string, CampRow>()
  const row = (r: any): CampRow => {
    const id = String(r.campaign?.id ?? '')
    let c = byId.get(id)
    if (!c) {
      c = {
        id, name: r.campaign?.name ?? id, status: r.campaign?.status ?? 'UNKNOWN', channel: r.campaign?.advertisingChannelType ?? 'UNKNOWN',
        bidding: null, troas: null, cur: emptyM(), prev: emptyM(), ly: emptyM(), ytd: emptyM(),
        isShare: null, isLostBudget: null, isLostRank: null,
      }
      byId.set(id, c)
    }
    return c
  }

  for (const r of cur) {
    const c = row(r)
    c.cur = addM(c.cur, readM(r.metrics))
    c.bidding = r.campaign?.biddingStrategyType ?? null
    c.troas = nn(r.campaign?.maximizeConversionValue?.targetRoas) ?? nn(r.campaign?.targetRoas?.targetRoas)
    c.isShare = nn(r.metrics?.searchImpressionShare)
    c.isLostBudget = nn(r.metrics?.searchBudgetLostImpressionShare)
    c.isLostRank = nn(r.metrics?.searchRankLostImpressionShare)
  }
  for (const r of prev) { const c = row(r); c.prev = addM(c.prev, readM(r.metrics)) }
  for (const r of ly) { const c = row(r); c.ly = addM(c.ly, readM(r.metrics)) }
  for (const r of ytd) { const c = row(r); c.ytd = addM(c.ytd, readM(r.metrics)) }

  return {
    customerId: ctx.customerId,
    campaigns: [...byId.values()],
    weeks: weeks.map(r => ({ campaignId: String(r.campaign?.id ?? ''), name: r.campaign?.name ?? '', channel: r.campaign?.advertisingChannelType ?? 'UNKNOWN', week: String(r.segments?.week ?? ''), m: readM(r.metrics) })),
    unavailable,
  }
}
