import { createDemoApi } from './api'
const h = createDemoApi({ roas: 'configured' })
const urls = ['/api/accounts', '/api/ai/models', '/api/campaigns?customerId=4810020001&days=30', '/api/campaigns/20102/expert-recommendation?customerId=4810020001',
  '/api/cpa/overview?customerId=4810020004&days=30', '/api/roas/clients', '/api/roas/clients/aurora', '/api/roas/clients/aurora/analysis?days=30', '/api/roas/clients/aurora/bing?days=30']
for (const u of urls) {
  const r = h('GET', new URL('http://x' + u), null)
  console.log(r.status, u, JSON.stringify(r.json).length)
}
const a: any = h('GET', new URL('http://x/api/roas/clients/aurora/analysis?days=30'), null).json
console.log('total', a.total.roas?.toFixed(2), a.total.target?.toFixed(2), a.total.light, '| tipos', a.byType.map((t: any) => `${t.label} ${t.roas?.toFixed(1)}/${t.target?.toFixed(1)} ${t.light}`).join(' · '))
console.log('mercados', a.byMarket.map((t: any) => `${t.label} ${t.roas?.toFixed(1)}/${t.target?.toFixed(1)} ${t.light}`).join(' · '))
console.log('ytd', a.ytd.map((y: any) => `${y.type} ${y.roas?.toFixed(1)} req ${y.requiredRest?.toFixed(1)} ${y.light}`).join(' · '))
console.log('campañas', a.campaigns.length, 'lights', JSON.stringify(a.campaigns.reduce((m: any, c: any) => (m[c.light] = (m[c.light] ?? 0) + 1, m), {})))
const b: any = h('GET', new URL('http://x/api/roas/clients/aurora/bing?days=30'), null).json
console.log('bing total', b.total.roas?.toFixed(2), b.total.target, b.total.light)
const ov: any = h('GET', new URL('http://x/api/campaigns?customerId=4810020001&days=30'), null).json
console.log(ov.metrics.map((m: any) => `${m.campaignName} ${m.cpcUsagePct}% ${m.recommendation.level}`).join('\n'))
const ex: any = h('GET', new URL('http://x/api/campaigns/20102/expert-recommendation'), null).json
console.log('expert', ex.recommendation.scenario, ex.recommendation.suggestedCeiling)
const au: any = h('POST', new URL('http://x/api/audit/collect'), JSON.stringify({ customerId: '4810020001', days: 30 })).json
console.log('audit findings', au.findings.length, au.findings.filter((f: any) => f.severity !== 'ok').length)
