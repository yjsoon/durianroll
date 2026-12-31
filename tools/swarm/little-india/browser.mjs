// External browser QA. No browser package is required by the game.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright')
const [origin, out, scenario = 'all', rounds = '20'] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--enable-unsafe-swiftshader'],
})
const url = new URL('/?trip=little-india', origin).href
const errors = []
const watch = (page) => {
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(90000)
}
const ready = async (page) => {
  await page.waitForSelector('#hud')
  assert.equal(await page.locator('#view').count(), 1)
}
const button = (page, name) => page.getByRole('button', { name })
const shot = async (page, name) => {
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  await page.screenshot({ path: `${out}/${name}.png` })
}
const lite = () => {
  const get = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (type, ...args) {
    return type === 'webgl2' ? null : get.call(this, type, ...args)
  }
}
async function menus() {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } })
  watch(page)
  await page.addInitScript(lite)
  await page.addInitScript(() => {
    window.scenes = []
    window.__THREE_DEVTOOLS__ = new EventTarget()
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
      if (detail.isScene) window.scenes.push(detail)
    })
  })
  const scene = async (inside) => {
    const stats = await page.evaluate(() => {
      let objects = 0,
        roots = 0,
        meshes = 0
      const maps = new Set()
      for (const scene of window.scenes)
        scene.traverse((obj) => {
          objects++
          if (obj.isMesh) meshes++
          if (obj.name === 'Tekka evening market') {
            roots++
            obj.traverse((m) => {
              if (m.material?.map) maps.add(m.material.map)
            })
          }
        })
      return {
        objects,
        meshes,
        roots,
        maps: maps.size,
        rgba: [...maps].reduce((sum, t) => sum + t.image.width * t.image.height * 4, 0),
      }
    })
    assert(stats.objects > 0)
    assert.equal(stats.roots, Number(inside))
    return stats
  }
  const slots = () => page.evaluate(() => [localStorage.sgMarketSave, localStorage.sgSave])
  for (let i = 0; i < Number(rounds); i++) {
    const street = i % 2 === 1,
      countdown = i % 4 < 2
    if (i < 4) {
      await page.goto(`${origin}/?pace=${countdown ? 'countdown' : 'free'}${street ? '&save=street' : ''}`)
      await ready(page)
      await page.keyboard.down('w')
      await page.waitForTimeout(1200)
      await page.keyboard.up('w')
    }
    assert.equal(await page.locator('#tekka').count(), 0)
    const before = await scene(false)
    assert.equal(
      await page.evaluate(
        () => performance.getEntriesByType('resource').filter((e) => e.name.includes('little-india')).length,
      ),
      0,
    )
    await page.keyboard.press('Escape')
    await button(page, /Day trips/).click()
    await button(page, /Last orders at Tekka/).click()
    await page.waitForSelector('#tekka')
    const during = await scene(true)
    const stored = await slots()
    const slot = JSON.parse(stored[i < 4 ? Number(street) : 1])
    assert(slot.elapsed > 0)
    if (i < 4) assert.equal(slot.countdown, countdown)
    assert.match(await page.locator('#tekka').innerText(), /0 aboard · 0\/3/)
    if (!i) {
      await page.keyboard.down('Shift')
      await page.keyboard.down('w')
      await page.waitForFunction(() => document.querySelector('#tekka').innerText.includes('1 aboard'))
      await page.keyboard.press('Escape')
      await page.keyboard.up('w')
      await page.keyboard.up('Shift')
      const frozen = await page.locator('#tekka').innerText()
      await page.waitForTimeout(500)
      assert.equal(await page.locator('#tekka').innerText(), frozen)
    } else await page.keyboard.press('Escape')
    await button(page, /Back to my roll/).waitFor()
    for (
      let j = 0;
      j < 8 && !(await page.evaluate(() => document.activeElement.textContent === 'Back to my roll'));
      j++
    )
      await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Back to my roll')
    await page.keyboard.press('Enter')
    await page.waitForURL((u) => !u.searchParams.has('trip'))
    await ready(page)
    assert.equal(new URL(page.url()).searchParams.get('save'), street || i >= 4 ? 'street' : null)
    assert.deepEqual(await slots(), stored)
    const after = await scene(false)
    if (!i || (i + 1) % 5 === 0) console.log(i + 1, { before, during, after })
  }
  await page.close()
}

async function mobile() {
  const page = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
  })
  watch(page)
  await page.addInitScript(lite)
  await page.goto(url)
  await ready(page)
  assert(
    await page.evaluate(
      () => matchMedia('(pointer:coarse)').matches && !!document.querySelector('#view').getContext('2d'),
    ),
  )
  await shot(page, 'portrait')
  const cdp = await page.context().newCDPSession(page)
  for (const [type, y] of [
    ['touchStart', 620],
    ['touchMove', 480],
  ])
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ id: 0, x: 90, y }] })
  await page.waitForFunction(() => document.querySelector('#tekka').innerText.includes('1 aboard'))
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.tap('#sound')
  assert.equal(await page.evaluate(() => localStorage.sgSound), 'off')
  await page.tap('#pause')
  await button(page, /Enable boost camera/).waitFor()
  await shot(page, 'pause')
  await page.setViewportSize({ width: 844, height: 390 })
  await button(page, 'Resume').tap()
  await shot(page, 'landscape')
  assert(!((await page.locator('#toasts').isVisible()) && (await page.locator('#pickup').isVisible())))
  await page.tap('#pause')
  await button(page, /Back to my roll/).tap()
  await page.waitForURL((u) => !u.searchParams.has('trip'))
  await ready(page)
  console.log('Lite touch, reduced motion, mute, rotate, pause and exit passed')
  await page.close()
}

async function webgl() {
  const page = await browser.newPage({ viewport: { width: 800, height: 450 }, deviceScaleFactor: 2 })
  watch(page)
  await page.addInitScript(() => {
    const proto = WebGL2RenderingContext.prototype
    let calls = 0,
      faces = 0,
      prev = 0
    window.samples = []
    for (const method of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const orig = proto[method]
      proto[method] = function (...a) {
        if (this.canvas.id === 'view') {
          calls++
          if (a[0] === this.TRIANGLES)
            faces +=
              (a[method.includes('Elements') ? 1 : 2] * (method.endsWith('Instanced') ? a.at(-1) : 1)) / 3
        }
        return orig.apply(this, a)
      }
    }
    function sample() {
      if (calls) {
        const now = performance.now()
        window.samples.push([now, now - prev, calls, faces])
        prev = now
        calls = faces = 0
      }
      requestAnimationFrame(sample)
    }
    sample()
  })
  await page.goto(url)
  await ready(page)
  await page.waitForFunction(() => samples.length >= 2)
  const cold = await page.evaluate(() => samples[0][0])
  await shot(page, 'arrival')
  await page.reload()
  await ready(page)
  const device = await page.evaluate(() => {
    const gl = document.querySelector('#view').getContext('webgl2')
    return [
      gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
      gl.drawingBufferWidth,
      gl.drawingBufferHeight,
    ]
  })
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  await page.waitForFunction(
    () => samples.length >= 38 && document.querySelector('#tekka').innerText.includes('aboard'),
  )
  const data = await page.evaluate(() => samples)
  console.log({
    device,
    cold,
    warm: data[0][0],
    n: data.length - 3,
    frameMs_calls_triangles: [1, 2, 3].map((k) => {
      const values = data
        .slice(3)
        .map((r) => r[k])
        .sort((a, b) => a - b)
      return [0.5, 0.95].map((q) => values[Math.ceil(q * values.length) - 1])
    }),
  })
  await shot(page, 'orders')
  await page.evaluate(() => {
    window.lose = document.querySelector('#view').getContext('webgl2').getExtension('WEBGL_lose_context')
    lose.loseContext()
  })
  await page.waitForSelector('#recover[open]')
  const frozen = await page.locator('#tekka').innerText()
  await page.keyboard.up('w')
  await page.keyboard.up('Shift')
  await page.evaluate(() => lose.restoreContext())
  await page.waitForSelector('#recover[open]', { state: 'hidden' })
  assert.equal(await page.locator('#tekka').innerText(), frozen)
  await button(page, 'Resume').click()
  await page.keyboard.down('w')
  await page.waitForFunction((old) => document.querySelector('#tekka').innerText !== old, frozen)
  await page.keyboard.up('w')
  console.log('WebGL loss, restore and resume passed')
  await page.close()
}
try {
  for (const fn of [menus, mobile, webgl]) if (scenario === 'all' || scenario === fn.name) await fn()
  assert.deepEqual(errors, [])
} finally {
  if (errors.length) console.error(errors.slice(0, 3))
  await browser.close()
}
