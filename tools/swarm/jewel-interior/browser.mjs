// Run against an integrated Vite preview. Keep Playwright outside the game.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright-core')
const [url, out] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--enable-unsafe-swiftshader'] })
const errors = []
const page = await browser.newPage({ viewport: { width: 800, height: 450 }, hasTouch: true, deviceScaleFactor: 1 })
page.setDefaultTimeout(60000)
page.on('pageerror', e => errors.push(String(e)))
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
const trip = new URL('?trip=jewel-interior', url).href
const snap = name => page.screenshot({ path: `${out}/${name}.png` })
try {
  await page.addInitScript(() => {
    if (!sessionStorage.fixture) {
      localStorage.sgMarketSave = 'untouched-market'
      localStorage.sgSave = 'untouched-street'
      sessionStorage.fixture = '1'
    }
    const gl = WebGL2RenderingContext.prototype
    let calls = 0, triangles = 0, previous = 0
    for (const method of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const draw = gl[method]
      gl[method] = function (...args) {
        calls++
        if (args[0] === this.TRIANGLES) triangles += (method.startsWith('drawArrays') ? args[2] : args[1]) * (method.endsWith('Instanced') ? args.at(-1) : 1) / 3
        return draw.apply(this, args)
      }
    }
    window.framesDrawn = []
    function sample(t) {
      if (calls && document.querySelector('#jewel')) {
        window.first ??= performance.now()
        if (previous) window.framesDrawn.push([t - previous, calls, triangles])
        previous = t
      }
      calls = triangles = 0
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  for (const pass of ['cold', 'warm']) {
    await page.goto(trip)
    await page.waitForFunction(() => window.first)
    console.log(pass, await page.evaluate(() => {
      const gl = document.querySelector('#view').getContext('webgl2')
      return [window.first, gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL), gl.drawingBufferWidth, gl.drawingBufferHeight]
    }))
  }
  await page.waitForFunction(() => window.framesDrawn.length > 8)
  await snap('start')
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  const zone = page.locator('#jewel .route b')
  await page.waitForFunction(() => document.querySelector('#jewel .route b')?.textContent === 'Link bridge')
  console.log('bridge', await page.locator('#jewel .ticket').innerText())
  await page.waitForFunction(() => document.querySelector('#jewel .route b')?.textContent === 'Rain Vortex')
  await page.keyboard.up('w')
  await page.keyboard.up('Shift')
  await page.waitForFunction(() => window.framesDrawn.length >= 140)
  console.log('adaptive canvas', await page.evaluate(() => [document.querySelector('#view').width, document.querySelector('#view').height]))
  console.log('frame intervals ms, calls, triangles p50/p95', await page.evaluate(() => {
    return [0, 1, 2].map(i => {
      const v = framesDrawn.slice(10).map(f => f[i]).sort((a, b) => a - b)
      return [v.length, ...[0.5, 0.95].map(p => v[Math.floor(v.length * p)])]
    })
  }))
  await page.keyboard.press('Escape')
  await page.locator('#jewel dialog[open]').waitFor()
  await snap('pause')
  const count = parseInt(await page.locator('#jewel .ticket small').innerText())
  assert(count >= 35)
  const frozen = await page.evaluate(() => window.framesDrawn.length)
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))
  assert.equal(await page.evaluate(() => window.framesDrawn.length), frozen)
  await page.getByText('Use steady camera').click()
  await page.locator('#jewel .audio').click()
  assert.deepEqual(await page.evaluate(() => [localStorage.sgSound, localStorage.sgSteady]), ['off', 'on'])
  await page.mouse.move(645, 310)
  await page.mouse.down()
  await page.mouse.move(530, 230, { steps: 6 })
  await page.mouse.up()
  await snap('pool')
  await page.locator('#jewel .pause').click()
  await page.locator('#jewel .exit').click()
  await page.waitForSelector('#hud:not([hidden])')
  await snap('outside')
  console.log('handoff', page.url(), await page.locator('#district').innerText(), await page.locator('#count').innerText())
  assert.equal(parseInt(await page.locator('#count').innerText()), count)
  assert.match(await page.locator('#district').innerText(), /Changi/)
  assert.equal(await page.locator('#jewel').count(), 0)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /Day trips/ }).click()
  await page.getByRole('button', { name: /Jewel after landing/ }).click()
  await page.waitForSelector('#jewel')
  assert.match(await zone.innerText(), /Arrivals/)
  assert.equal(parseInt(await page.locator('#jewel .ticket small').innerText()), 0)
  assert.deepEqual(await page.evaluate(() => [localStorage.sgMarketSave, localStorage.sgSave]), ['untouched-market', 'untouched-street'])
  await page.setViewportSize({ width: 390, height: 844 })
  assert(await page.evaluate(() => matchMedia('(pointer: coarse)').matches))
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))
  await snap('portrait')
  const session = await page.context().newCDPSession(page)
  const touch = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
  await touch('touchStart', { x: 81, y: 620 })
  await touch('touchMove', { x: 81, y: 465 })
  await page.waitForFunction(() => parseInt(document.querySelector('#jewel .ticket small').innerText) > 4)
  await touch('touchStart', { x: 81, y: 465, id: 0 }, { x: 300, y: 560, id: 1 })
  await touch('touchMove', { x: 81, y: 465, id: 0 }, { x: 364, y: 508, id: 1 })
  await snap('thumb')
  await touch('touchEnd')
  await page.locator('#jewel .pause').tap()
  await snap('mobile-menu')
  await page.locator('#jewel .exit').tap()
  await page.waitForSelector('#hud:not([hidden])')
  assert(parseInt(await page.locator('#count').innerText()) > 4)
  assert.deepEqual(await page.evaluate(() => [localStorage.sgMarketSave, localStorage.sgSave]), ['untouched-market', 'untouched-street'])
  console.log('Touch returned to T3', page.url())
  await page.goto(new URL('?changi=1', url).href)
  await page.waitForSelector('#hud:not([hidden])')
  assert.equal(await page.evaluate(() => performance.getEntriesByType('resource').filter(r => r.name.includes('jewel-interior')).length), 0)
  console.log('Plane spotting: no Jewel assets requested')
  assert.deepEqual(errors, [])
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
}
