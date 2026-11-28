/**
 * Renders the campus stills into public/stills using your installed Google Chrome.
 * Start the site first (npm run dev), then run: npm run stills
 * Optional: npm run stills -- day walk
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import puppeteer from 'puppeteer-core'

const BASE = process.env.BASE_URL ?? 'http://localhost:5173'
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const SIZES = {
  surface: { 1440: [1440, 900], 390: [390, 844] },
  day: { 1440: [1440, 900], 390: [390, 844] },
  relief: { 1440: [1440, 2480], 390: [390, 2900] },
  walk: { 1440: [1440, 1100], 390: [390, 940] },
  night: { 1440: [1440, 900], 390: [390, 844] },
}

const wanted = process.argv.slice(2)
await mkdir('public/stills', { recursive: true })
let anchors = {}
try {
  anchors = JSON.parse(await readFile('src/frames/anchors.json', 'utf8'))
} catch {}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--use-angle=metal', '--ignore-gpu-blocklist'],
  protocolTimeout: 120000,
})
const page = await browser.newPage()
page.on('pageerror', (e) => console.error(e.message))
page.on('console', (m) => m.type() === 'error' && console.error(m.text()))

for (const [shot, sizes] of Object.entries(SIZES)) {
  if (wanted.length && !wanted.includes(shot)) continue
  for (const [key, [w, h]] of Object.entries(sizes)) {
    await page.goto(`${BASE}/studio?shot=${shot}&w=${w}&h=${h}`, { waitUntil: 'load' })
    await page.waitForFunction('window.__still', { timeout: 90000, polling: 500 })
    const still = await page.evaluate('window.__still')
    await writeFile(`public/stills/${shot}-${key}.webp`, Buffer.from(still.dataUrl.split(',')[1], 'base64'))
    anchors[`${shot}-${key}`] = still.anchors
    console.log(`rendered ${shot} at ${w} x ${h}`)
  }
}
await writeFile('src/frames/anchors.json', JSON.stringify(anchors, null, 2) + '\n')
await browser.close()
