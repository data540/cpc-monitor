// Mosaico de las capturas de ensayo de un vídeo: node scripts/guia/mosaico.cjs <dir>
const { chromium } = require('playwright-core'); const fs = require('fs'); const path = require('path')
;(async () => {
  const dir = process.argv[2]
  const imgs = fs.readdirSync(dir).filter(f => f.startsWith('ensayo')).sort().map(f => 'data:image/png;base64,' + fs.readFileSync(path.join(dir, f)).toString('base64'))
  const b = await chromium.launch({ channel: 'chrome' }); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } })
  await p.setContent('<body style="margin:0;display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;background:#333">' + imgs.map(s => `<img src="${s}" style="width:100%">`).join('') + '</body>')
  await p.screenshot({ path: path.join(dir, 'mosaico.png'), fullPage: true }); await b.close()
})()
