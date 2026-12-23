import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const BASE = process.env.BASE || 'http://127.0.0.1:5199'
const OUT = process.env.OUT || '/workspace/shots'
const PAGES = (process.env.PAGES || '/login,/admin,/admin/registrations,/admin/colleges').split(',')
const TAG = process.env.TAG || 'before'

fs.mkdirSync(OUT, { recursive: true })

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none', '--force-color-profile=srgb'],
})

const viewports = [
  { name: 'desktop', width: 1440, height: 900, dsf: 1 },
  { name: 'phone', width: 390, height: 844, dsf: 2 },
]

for (const vp of viewports) {
  const page = await browser.newPage()
  await page.setViewport({ width: vp.width, height: vp.height, deviceScaleFactor: vp.dsf })
  page.on('console', (m) => {
    const t = m.text()
    if (m.type() === 'error') console.log(`[console:${vp.name}]`, t.slice(0, 300))
  })
  page.on('pageerror', (e) => console.log(`[pageerror:${vp.name}]`, String(e).slice(0, 300)))

  // sign in once per viewport (localStorage is per browser profile, but keep it simple)
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle2' })
  const hasUser = await page.$('input[autocomplete="username"]')
  if (hasUser) {
    await page.type('input[autocomplete="username"]', 'admin')
    await page.type('input[autocomplete="current-password"]', 'localtest123')
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle2' }).catch(() => {}),
      page.click('button[type="submit"]'),
    ])
    await new Promise((r) => setTimeout(r, 1500))
  }

  for (const p of PAGES) {
    await page.goto(`${BASE}${p}`, { waitUntil: 'networkidle2' })
    await new Promise((r) => setTimeout(r, 1800))
    const url = page.url()
    const safe = p.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'root'
    const file = `${OUT}/${TAG}-${vp.name}-${safe}.png`
    await page.screenshot({ path: file })
    console.log(`shot ${file}  <- ${url}`)
    if (process.env.FULLPAGE === '1') {
      await page.screenshot({ path: file.replace('.png', '-full.png'), fullPage: true })
    }
  }
  await page.close()
}

await browser.close()
