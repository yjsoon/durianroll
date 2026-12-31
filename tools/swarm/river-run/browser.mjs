// External QA driver. Point PLAYWRIGHT to an existing Playwright installation.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright')
const [origin, folder, rounds = '20'] = process.argv.slice(2)
mkdirSync(folder, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--enable-unsafe-swiftshader'],
})
const errors = []
const url = new URL('/?trip=river-run', origin).href
const readSlots = (page) =>
  page.evaluate(() => [localStorage.sgSave, localStorage.sgMarketSave, localStorage.sgGuide])
const ready = (page) => page.locator('#rr-route').waitFor()
const screenshot = async (page, name) => {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
  await page.screenshot({ path: `${folder}/${name}.png` })
}
try {
  const page = await browser.newPage({ viewport: { width: 720, height: 404 } })
  page.on('pageerror', (e) => errors.push(e.message))
  // Observe WebGL submissions without changing animation time or app state.
  await page.addInitScript(() => {
    if (!location.search.includes('river-run')) return
    const stats = (window.framesSeen = [])
    let count = 0,
      tris = 0,
      prev = 0
    const proto = WebGL2RenderingContext.prototype
    for (const name of ['drawElements', 'drawArrays', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const draw = proto[name]
      proto[name] = function (...args) {
        count++
        if (args[0] === this.TRIANGLES)
          tris +=
            (args[name.includes('Elements') ? 1 : 2] * (name.includes('Instanced') ? args.at(-1) : 1)) / 3
        return draw.apply(this, args)
      }
    }
    function tick() {
      const now = performance.now()
      if (count) {
        stats.push([now, now - prev, count, tris])
        prev = now
        count = tris = 0
      }
      requestAnimationFrame(tick)
    }
    tick()
  })
  await page.goto(url + '&webgl=1')
  await ready(page)
  const gpu = await page.evaluate(() => {
    const gl = document.querySelector('#view').getContext('webgl2')
    return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
  })
  await page.waitForFunction(() => window.framesSeen.length >= 3)
  const cold = await page.evaluate(() => framesSeen[0][0])
  await page.reload()
  await ready(page)
  await page.keyboard.down('Shift')
  await page.keyboard.down('ArrowUp')
  await page.waitForFunction(
    () => framesSeen.length >= 50 && document.querySelector('#rr-score').textContent.includes('1/4'),
    null,
    { timeout: 90000 },
  )
  await page.keyboard.up('ArrowUp')
  await page.keyboard.up('Shift')
  const data = await page.evaluate(() => framesSeen)
  const percentiles = [1, 2, 3].map((i) => {
    const a = data
      .slice(3)
      .map((f) => f[i])
      .sort((a, b) => a - b)
    return [0.5, 0.95].map((q) => +a[Math.floor(a.length * q)].toFixed(2))
  })
  console.log({ gpu, cold, warm: data[0][0], frames: data.length - 3, percentiles })
  await screenshot(page, 'webgl')
  await page.keyboard.press('Escape')
  await page.locator('dialog[open]').waitFor()
  const paused = await page.evaluate(() => framesSeen.length)
  await page.waitForTimeout(500)
  assert((await page.evaluate(() => framesSeen.length)) <= paused + 1)
  await page.click('#rr-giant')
  await ready(page)
  await page.waitForFunction(() => document.querySelector('#rr-score')?.textContent.includes('0/8'))
  await page.keyboard.press('Escape')
  await page.click('#rr-exit')
  await page.locator('#hud').waitFor()
  for (let i = 0; i < Number(rounds); i++) {
    const street = i >= Math.ceil(Number(rounds) / 2)
    if (street && i === Math.ceil(Number(rounds) / 2)) {
      await page.goto(new URL('/?save=street', origin).href)
      await page.locator('#hud').waitFor()
    }
    if (i === 0 || i === Math.ceil(Number(rounds) / 2)) {
      await page.keyboard.down('w')
      await page.waitForTimeout(420)
      await page.keyboard.up('w')
    }
    assert.equal(await page.locator('#view').count(), 1)
    assert.equal(
      await page.evaluate(
        () => performance.getEntriesByType('resource').filter((e) => e.name.includes('river-run')).length,
      ),
      0,
    )
    await page.click('#pause')
    await page.getByRole('button', { name: /Day trips/ }).click()
    await page.getByRole('button', { name: /Singapore River Run/ }).click()
    await ready(page)
    const stored = await readSlots(page)
    assert(JSON.parse(stored[street ? 0 : 1]).elapsed > 0, 'Main game did not save before navigation')
    assert.equal(await page.locator('#view').count(), 1)
    assert.equal(await page.locator('#rr-score').innerText(), '0.60 m · 0/4 cargo · 0')
    if (i === 0) {
      await page.keyboard.down('w')
      await page.keyboard.down('Shift')
      await page.waitForFunction(() => document.querySelector('#rr-score').textContent.includes('1/4'))
      await page.keyboard.up('w')
      await page.keyboard.up('Shift')
    }
    await page.click('#rr-pause')
    await page.click('#rr-exit')
    await page.locator('#hud').waitFor()
    assert.equal(new URL(page.url()).searchParams.get('save'), street ? 'street' : null)
    assert.deepEqual(await readSlots(page), stored, 'Save changed on the river')
    if ((i + 1) % 5 === 0) console.log(i + 1, 'menu round trips')
  }
  await page.close()
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  })
  phone.on('pageerror', (e) => errors.push(e.message))
  await phone.goto(url + '&lite=1')
  await ready(phone)
  assert(
    await phone.evaluate(
      () => matchMedia('(pointer:coarse)').matches && !!document.querySelector('#view').getContext('2d'),
    ),
  )
  await screenshot(phone, 'portrait')
  const cdp = await phone.context().newCDPSession(phone)
  const [stick, boost] = await Promise.all(
    ['#rr-stick', '#rr-boost'].map((s) => phone.locator(s).boundingBox()),
  )
  const touchPoints = [stick, boost].map(({ x, y, width, height }, id) => ({
    id,
    x: x + width / 2,
    y: y + height / 2 - (id ? 0 : 39),
  }))
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints })
  await phone.waitForFunction(() => document.querySelector('#rr-score').textContent.includes('1/4'))
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await phone.tap('#rr-pause')
  await phone.tap('#rr-steady')
  await screenshot(phone, 'manifest')
  await phone.tap('#rr-resume')
  await phone.tap('#rr-turn')
  await phone.tap('#rr-audio')
  assert.equal(await phone.locator('#rr-auto').innerText(), 'To Robertson')
  assert.equal(await phone.evaluate(() => localStorage.sgSound), 'off')
  await phone.setViewportSize({ width: 844, height: 390 })
  await screenshot(phone, 'landscape')
  await phone.tap('#rr-pause')
  await phone.tap('#rr-exit')
  await phone.locator('#hud').waitFor()
  assert.equal(await phone.evaluate(() => localStorage.sgSteady), 'on')
  assert.deepEqual(errors, [])
  console.log('Touch stick + boost, resume, turn, mute, reduced motion, resize and exit passed')
} finally {
  if (errors.length) console.error(errors.slice(0, 3))
  await browser.close()
}
