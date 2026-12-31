// Optional browser regression test. Build first, then point PLAYWRIGHT at an
// installed Playwright module and CHROME at Chromium if needed. No live host,
// user profile, credentials or pre-existing server are involved.
import { preview } from 'vite'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright')
const output = process.argv[2]
if (output) mkdirSync(output, { recursive: true })

const phones = [
  [390, 664],
  [320, 568],
  [375, 667],
  [430, 932],
  [390, 844],
  [360, 740],
  [640, 730],
  [640, 460],
  [667, 375],
  [568, 320],
  [844, 390],
  [820, 1180],
]
const compact = [
  [320, 568],
  [390, 664],
]
const visits = [
  ['road=Helix', phones],
  ['road=Cavenagh', compact],
  ['road=Orchard+Gateway+Bridge', compact],
  ['road=Bedok+arch', compact],
  ['road=PIE+Exit+12+Tuas', compact],
  ['at=1.2795548,103.8550511&heading=50&d=1.27', compact],
  ['', [...compact, [844, 390]]],
]
const elements = [
  '#tips',
  '#toasts',
  '#radar',
  '#challenge',
  '#location',
  '#pace',
  '#cruise',
  '#slip',
  '#target',
  '#count',
  '#score .plate',
  '#timer',
  '#chope',
  '.osm',
  '#hud nav',
]
const issues = []
let checked = 0
const server = await preview({ preview: { host: '127.0.0.1', port: 49351, open: false } })
try {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME,
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 664 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 1,
    })
    page.on('pageerror', (error) => issues.push(error.message))
    for (const [index, [query, sizes]] of visits.entries()) {
      await page.goto(new URL(query ? '?' + query : '', server.resolvedUrls.local[0]).href)
      await page.locator('#hud:visible').waitFor({ timeout: 60000 })
      await page.evaluate(() => document.fonts.ready)
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height })
        const boxes = await page.evaluate(
          (selectors) =>
            Object.fromEntries(
              selectors.flatMap((key) => {
                const e = document.querySelector(key)
                if (!e) return []
                const { left, top, right, bottom, width, height } = e.getBoundingClientRect()
                return width && height ? [[key, { left, top, right, bottom }]] : []
              }),
            ),
          elements,
        )
        const label = (query || 'market') + ' ' + width + '×' + height
        if (query === 'road=Bedok+arch' && !boxes['#cruise']) issues.push(label + ' missing Cruise button')
        if (index < 4) {
          if (!boxes['#tips']) issues.push(label + ' hides the touch controls')
          // Short landscape screens intentionally omit the transient text.
          if (height > 510 && !boxes['#toasts']) issues.push(label + ' hides the arrival name')
        }
        for (const key of ['#tips', '#toasts']) {
          const a = boxes[key]
          if (!a) continue
          if (a.left < 0 || a.top < 0 || a.right > width || a.bottom > height)
            issues.push(label + ' ' + key + ' off screen')
          for (const [other, b] of Object.entries(boxes)) {
            if (other === key || (key === '#toasts' && other === '#tips')) continue
            if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)
              issues.push(label + ' ' + key + ' overlaps ' + other)
          }
        }
        if (output && (width === 320 || (width === 390 && height === 664)))
          await page.screenshot({ path: output + '/' + index + '-' + width + 'x' + height + '.png' })
        checked++
      }
      console.log(query || 'market', sizes.length, 'layouts checked')
    }
  } finally {
    await browser.close()
  }
} finally {
  await server.close()
}
assert.deepEqual(issues, [])
console.log(checked, 'touch layouts clear')
