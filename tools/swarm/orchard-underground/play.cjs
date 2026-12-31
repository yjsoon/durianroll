// Optional browser proof. Run against the patched Vite development server (README).
// Observe the live View/Game instances, advance only the animation clock and keys.
const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { mkdirSync } = require('node:fs')
const dir = process.argv[2],
  lite = process.argv.includes('--lite'),
  movie = process.argv.includes('--movie')
const phone = process.argv.includes('--phone')
mkdirSync(dir, { recursive: true })

async function main(browser) {
  const page = await browser.newPage({
    viewport: phone ? { width: 390, height: 844 } : { width: 896, height: 504 },
    hasTouch: phone,
    isMobile: phone,
    reducedMotion: phone ? 'reduce' : 'no-preference',
  })
  page.on('pageerror', (e) => {
    console.error(e)
    process.exitCode = 1
  })
  page.on('response', (r) => {
    if (!r.ok() && r.status() !== 304) console.error(r.status(), r.url())
  })
  page.on('console', (e) => {
    if (e.type() === 'error' && !e.text().includes('WebGL context')) console.error(e.text().slice(0, 240))
  })
  await page.addInitScript((lite) => {
    performance.setResourceTimingBufferSize(2000)
    if (lite) {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
        return kind === 'webgl2' ? null : get.call(this, kind, ...rest)
      }
    }
    for (const key of ['sgSave', 'sgMarketSave']) localStorage.setItem(key, 'preserve-' + key)
    const raf = window.requestAnimationFrame
    window.requestAnimationFrame = (cb) => {
      if (cb.name !== 'frame' || !document.querySelector('#orchard')) return raf.call(window, cb)
      window.frame = cb
      window.replayClock ??= performance.now()
      return 0
    }
  }, lite)
  const url = (process.env.BASE || 'http://localhost:5180') + '/?trip=orchard-underground'
  await page.goto(url)
  await page.waitForFunction(() => window.frame, undefined, { timeout: 90000 })
  console.log('First draw (ms)', await page.evaluate(() => Math.round(window.replayClock)))
  await page.evaluate(async () => {
    const live = (path) =>
      import(performance.getEntriesByType('resource').find((e) => new URL(e.name).pathname === path).name)
    const { View } = await live('/src/view.ts'),
      { Interior } = await live('/src/swarm/orchard-underground/interior.ts')
    for (const cls of [View, Interior]) {
      const draw = cls.prototype.draw
      cls.prototype.draw = function (...args) {
        if (cls === View) window.v = this
        else window.station = this
        return draw.apply(this, args)
      }
    }
    window.tick = () => {
      const start = performance.now()
      window.frame((window.replayClock += 100))
      const { game: g, renderer } = window.v,
        r = g.orchard
      const gl = renderer.getContext?.()
      // End-to-end software WebGL measurement including a one-pixel readback fence.
      if (gl) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
      return {
        ms: performance.now() - start,
        s: r.s,
        x: g.x,
        t: r.time,
        inside: r.inside,
        away: !!r.away,
        ride: !!r.ride,
        riding: r.travel,
        rides: r.rides,
        lift: r.lift?.time,
        runs: r.runs,
        finds: r.found.size,
        points: g.points,
        count: g.count,
        phase: r.services[1].phase,
        calls: renderer.info?.render.calls,
        tri: renderer.info?.render.triangles,
      }
    }
  })
  const tick = () => page.evaluate(() => window.tick())
  let p = await tick()
  const meta = () =>
    page.evaluate(() => {
      const v = window.v,
        r = v.renderer,
        gl = r.getContext?.(),
        b = window.station?.station.boards
      let street = 0,
        inside = 0
      v.scene.traverse(() => street++)
      window.station?.scene.traverse(() => inside++)
      return {
        renderer: gl
          ? gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
          : 'Lite',
        resolution: [r.domElement.width, r.domElement.height],
        street,
        inside,
        children: v.scene.children.length,
        boards: b?.materials.size,
        cargo: v.stickers.length,
        memory: r.info?.memory,
        steady: v.game.steady,
        attached: [v.shell, v.shadow, v.sparks.mesh, v.ride.burst].every(
          (o) => o.parent === (v.game.orchard.inside ? window.station.scene : v.scene),
        ),
        saves: ['sgSave', 'sgMarketSave'].every((k) => localStorage.getItem(k) === 'preserve-' + k),
      }
    })
  const before = await meta()
  console.log('Before', before)
  assert.equal(before.renderer === 'Lite', lite)
  const shot = (name) => page.screenshot({ path: `${dir}/${name}.jpg`, quality: 93 })
  let frame = 0,
    recording = movie
  const snap = async () => {
    if (recording) await shot(String(frame++).padStart(4, '0'))
  }
  const samples = []
  async function go(keys, goal, limit = 260) {
    for (const key of keys) await page.keyboard.down(key)
    let i = 0
    while (!goal(p)) {
      if (i++ >= limit) throw new Error(`Stalled ${keys}: ${JSON.stringify(p)}`)
      p = await tick()
      if (p.inside && p.t !== samples.at(-1)?.t) samples.push(p)
      await snap()
    }
    for (const key of keys) await page.keyboard.up(key)
  }
  const wait = async (n) => go([], () => n-- <= 0)
  const w = ['Shift', 'w'],
    d = ['Shift', 'd'],
    a = ['Shift', 'a']
  await shot('street')
  if (phone) {
    const cdp = await page.context().newCDPSession(page)
    const touch = (type, x, y) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
    await page.getByRole('button', { name: 'Rush hour' }).tap()
    await tick()
    await page.getByTitle('Swap starting line').tap()
    await tick()
    await touch('touchStart', 84, 596)
    await touch('touchMove', 84, 440)
    await go([], (p) => p.inside && p.s < 121, 90)
    await shot('phone')
    await touch('touchEnd')
    await wait(3)
    const yaw = () => page.evaluate(() => window.v.game.yaw)
    const original = await yaw()
    await touch('touchStart', 286, 379)
    for (let x = 300; x <= 370; x += 14) {
      await touch('touchMove', x, 379)
      await tick()
    }
    await touch('touchEnd')
    await tick()
    assert.ok(Math.abs((await yaw()) - original) > 0.25)
    await touch('touchStart', 358, 83)
    await touch('touchEnd')
    await page.waitForFunction((y) => window.v.game.yaw === y, original, { timeout: 2000 })
    await tick()
    await page.setViewportSize({ width: 760, height: 370 })
    await page.waitForFunction(() => window.v.camera.aspect === 760 / 370)
    await tick()
    await shot('landscape')
    await page.locator('#sound').tap()
    await page.locator('#pause').tap()
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForFunction(() => window.v.camera.aspect === 390 / 844)
    await shot('pause')
    assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'false')
    await page.getByText('Lift to street', { exact: true }).tap()
    await wait(2)
    assert.ok(!p.inside && !p.runs && (await meta()).saves && before.steady)
    console.log('Touch entry, orbit, reset, resize, pause, lift and saves OK')
    return
  }
  await snap()
  await go(w, (p) => p.inside)
  console.log('First entry ms', p.ms, await meta())
  await go(w, (p) => p.s >= 12)
  await shot('gates')
  await go(w, (p) => p.s >= 33)
  await shot('island')
  await go(w, (p) => p.s >= 40.52)
  await wait(5)
  await go(d, (p) => p.x > 4.25)
  await shot('platform')
  await go(d, (p) => p.x > 7.04)
  await wait(3)
  await shot('aboard')
  await go([], (p) => p.ride && p.riding > 1.6)
  await shot('shuttle')
  await page.keyboard.press('Escape')
  const hold = await tick()
  await wait(5)
  assert.deepEqual([p.t, p.phase, p.riding], [hold.t, hold.phase, hold.riding])
  assert.ok(p.ride)
  await page.getByText('Resume', { exact: true }).click()
  await go([], (p) => p.away)
  await shot('neighbour')
  await go([], (p) => p.rides === 2)
  await shot('arrival')
  await go(a, (p) => p.x < 0.43)
  await wait(6)
  await go(w, (p) => p.s >= 58)
  await shot('transfer')
  await go(w, (p) => p.s >= 87)
  await shot('te14')
  await go(w, (p) => p.s >= 111)
  await shot('exit')
  await go(w, (p) => !p.inside)
  await wait(5)
  await shot('return')
  recording = false
  console.log('Finish', p, await meta())
  assert.equal(p.runs, 1)
  assert.equal(p.finds, 4)
  const points = p.points
  const after = await meta()
  assert.ok(after.cargo > 0 && after.saves && after.attached)
  for (const k of ['ms', 'calls', 'tri']) {
    const values = samples
      .slice(1)
      .map((p) => p[k])
      .filter((x) => x !== undefined)
      .sort((a, b) => a - b)
    if (values.length)
      console.log(
        k,
        values.length,
        'p50/p95/max',
        ...[0.5, 0.95, 1].map((q) => values[Math.ceil(q * values.length) - 1]),
      )
  }
  await page.keyboard.press('t')
  await wait(12)
  await go(w, (p) => p.inside, 40)
  console.log('Re-entry ms', p.ms, await meta())
  assert.ok(p.s > 130 && (await meta()).attached)
  await go(a, (p) => p.x >= 2.95)
  await wait(5)
  await go(w, (p) => p.lift > 0.65, 40)
  await shot('lift')
  await page.keyboard.press('Escape')
  await page.getByText('Lift to street', { exact: true }).click()
  await wait(3)
  if (process.argv.includes('--repeat')) {
    for (let n = 0; n < 18; n++) {
      await go(['Shift', 's'], (p) => p.inside, 24)
      await go(['Shift', 's'], (p) => !p.inside, 24)
      const state = await meta()
      assert.ok(state.attached && state.inside === after.inside && state.cargo === after.cargo && state.saves)
      assert.equal(p.points, points)
    }
  }
  const again = await meta()
  console.log('Last exit', again)
  assert.ok(again.attached && again.inside === after.inside && again.saves)
}
chromium
  .launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] })
  .then(async (browser) => {
    try {
      await main(browser)
    } finally {
      await browser.close()
    }
  })
