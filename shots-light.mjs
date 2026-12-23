import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const BASE = process.env.BASE || 'http://127.0.0.1:5199'
const OUT = process.env.OUT || '/workspace/shots'
const TAG = process.env.TAG || 'light'
const PAGES = (process.env.PAGES || '/admin,/admin/registrations').split(',')
fs.mkdirSync(OUT, { recursive: true })

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-color-profile=srgb'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 200)))

await page.goto(`${BASE}/login`, { waitUntil: 'networkidle2' })
await page.type('input[autocomplete="username"]', 'admin')
await page.type('input[autocomplete="current-password"]', 'localtest123')
await Promise.all([
  page.waitForNavigation({ waitUntil: 'networkidle2' }).catch(() => {}),
  page.click('button[type="submit"]'),
])
await new Promise((r) => setTimeout(r, 1500))

// switch to light theme
const btn = await page.$('button[aria-label="Toggle dashboard theme"]')
if (btn) { await btn.click(); await new Promise((r) => setTimeout(r, 800)) }
else console.log('no theme toggle found')

for (const p of PAGES) {
  await page.goto(`${BASE}${p}`, { waitUntil: 'networkidle2' })
  await new Promise((r) => setTimeout(r, 1500))
  const safe = p.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '')
  const file = `${OUT}/${TAG}-${safe}.png`
  await page.screenshot({ path: file })
  console.log('shot', file)
}
await browser.close()
