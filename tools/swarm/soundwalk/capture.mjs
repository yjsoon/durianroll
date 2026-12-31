// Optional Chromium proof, against npm run local. No runtime dependency.
// Run with an external playwright-core install and CHROME (see README).
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright-core')
const dir = process.argv[2]
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--disable-webgl'] })
try {
  const page = await browser.newPage({ viewport: { width: 768, height: 432 }, deviceScaleFactor: 2 })
  page.on('pageerror', (e) => {
    throw e
  })
  await page.addInitScript(() => {
    performance.setResourceTimingBufferSize(1500)
    localStorage.setItem('sgSound', 'off')
    const raf = requestAnimationFrame
    window.requestAnimationFrame = (f) => {
      if (f.name !== 'frame') return raf(f)
      window.stepFrame = f
      return 1
    }
    window.pad = {
      index: 0,
      connected: true,
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
    }
    navigator.getGamepads = () => [pad]
  })
  await page.goto((process.env.ORIGIN || 'http://localhost:5173') + '/?trip=soundwalk')
  async function prepare() {
    await page.waitForFunction(() => window.stepFrame && document.querySelector('#soundwalk'))
    await page.evaluate(async () => {
      const live = (path) =>
        performance.getEntriesByType('resource').find((r) => r.name.includes(path))?.name ?? path
      const { LiteRenderer } = await import(live('/src/lite.ts')),
        { Walk } = await import(live('/src/swarm/soundwalk/walk.ts'))
      const { world } = await import('/src/market.ts')
      const render = LiteRenderer.prototype.render,
        update = Walk.prototype.update
      // Like tools/play-route: skip rasterisation only between captured frames.
      LiteRenderer.prototype.render = function (scene, camera) {
        if (window.draw) return render.call(this, scene, camera)
        camera.updateMatrixWorld()
        scene.updateMatrixWorld()
      }
      const trace = (window.trace = [])
      let game
      Walk.prototype.update = function (g) {
        update.call(this, g)
        game = g
        trace.push([[...this.voices], this.room, g.elapsed - g.lastPickup < 0.15])
      }
      let now = performance.now(),
        at = 0
      const path = [
        world(50, -2),
        world(58, 8),
        world(68, 2),
        world(98, -1),
        { x: -2552, z: -6 },
        { x: -2496, z: -40 },
        { x: -2507, z: -57 },
        { x: -2533, z: -82 },
        { x: -2555, z: -88 },
        { x: -2555, z: -115 },
        { x: -2560, z: -115 },
      ]
      const again = !!localStorage['sgTrip/soundwalk']
      if (again) path.push(path[9], { x: -2546, z: -86 }, path[8])
      window.advance = (n, draw, neutral = false) => {
        for (let i = 0; i < n; i++) {
          const waiting = again && at === 11 && game.soundwalk.target === 'air'
          const p = waiting || neutral ? undefined : path[at]
          if (game && p) {
            const dx = p.x - game.x,
              dz = p.z - game.z
            if (Math.hypot(dx, dz) < (at === 8 ? 0.75 : 2)) at++
            const a = Math.atan2(dx, -dz) - game.yaw
            const turn = Math.max(-1, Math.min(1, Math.atan2(Math.sin(a), Math.cos(a)) * 1.6))
            // Undo the standard pad's radial response to get the desired turn.
            const axis =
              Math.sign(turn) *
              (0.18 + (0.8 * (Math.sqrt(0.56 ** 2 + (1.76 * Math.abs(turn)) / 1.27) - 0.56)) / 0.88)
            pad.axes = [Math.sin(a - turn / 10), -Math.cos(a - turn / 10), axis, 0]
            pad.buttons[0].pressed = true
          } else {
            pad.axes = [0, 0, !neutral && game && Math.sin(-3.1 - game.yaw) < -0.04 ? -0.67 : 0, 0]
            pad.buttons[0].pressed = false
          }
          window.draw = draw && i === n - 1
          stepFrame((now += 50))
        }
        return [at, game?.x, game?.z, game?.soundwalk.count, game?.streetTime]
      }
    })
  }
  await prepare()
  const cuts = [
    [0, 5, 'Tiong Bahru · Ceiling fan and trays'],
    [13, 18, 'Block 58 · Gate and mynas'],
    [37, 41, 'Crossing · Signal ticks'],
    [52, 56, 'Covered way · Double echo'],
    [71, 76, 'Stop 10149 · Bus 33 exhales'],
  ]
  let frame = 0,
    index = 0,
    muted = 0,
    last
  for (let end = 0; end <= 1520; end += 2) {
    const cut = cuts.find(([a, b]) => end >= 20 * a && end < 20 * b)
    const take = !!cut || end % 20 === 0
    if (!take) continue
    last = await page.evaluate(([n]) => advance(n, true), [end - frame + Number(!end)])
    assert(Number.isFinite(last[1]), 'Run against a fresh Vite server, without hot updates')
    frame = end
    if (end % 100 === 0) console.log(end / 20, last)
    const bytes = await page.screenshot({ type: 'jpeg', quality: 86, timeout: 30000 })
    if (end % 20 === 0) writeFileSync(`${dir}/silent${muted++}.jpg`, bytes)
    if (cut) writeFileSync(`${dir}/cut${index++}.jpg`, bytes)
  }
  assert.equal(last[3], 5)
  assert.deepEqual(
    await page.evaluate(() => [
      localStorage.sgSound,
      localStorage['sgTrip/soundwalk'],
      document.querySelectorAll('#soundwalk i svg').length,
    ]),
    ['off', '1', 5],
  )
  // Render the isolated trip stems from the exact same game events, in
  // stereo at simulation speed, independent of screenshot encoding delays.
  const samples = await page.evaluate(async () => {
    const { Mix } = await import('/src/swarm/soundwalk/mix.ts')
    const ctx = new OfflineAudioContext(2, 24000 * 77, 24000),
      mix = new Mix(ctx, ctx.destination)
    trace.forEach((args, i) => mix.update(...args, i / 20))
    const decoded = [...mix.clips.values()].reduce((n, b) => n + b.length * 4, 0)
    const result = await ctx.startRendering()
    mix.dispose()
    const pcm = new Int16Array(result.length * 2)
    for (let c = 0; c < 2; c++)
      result
        .getChannelData(c)
        .forEach((v, i) => (pcm[i * 2 + c] = Math.min(32767, Math.max(-32768, Math.round(v * 55000)))))
    const bytes = new Uint8Array(pcm.buffer),
      parts = []
    for (let i = 0; i < bytes.length; i += 32768)
      parts.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 32768))))
    return { parts, decoded }
  })
  console.log('Mono clip bytes', samples.decoded)
  assert.equal(samples.decoded, 460800)
  // Re-enter with the saved stamp, enable the real audio graph with a
  // gesture, then pause at the open doors before doubling back to the roof.
  await page.reload()
  await prepare()
  await page.evaluate(() => {
    window.panners = 0
    const pan = AudioContext.prototype.createStereoPanner
    AudioContext.prototype.createStereoPanner = function () {
      window.panners++
      return pan.call(this)
    }
  })
  await page.locator('#sound').click()
  await page.evaluate(() => advance(4, false))
  await page.waitForFunction(() => window.panners === 6)
  const doors = await page.evaluate(() => advance(1460, true))
  assert.equal(doors[3], 4)
  await page.keyboard.press('Escape')
  assert.deepEqual(await page.evaluate(() => advance(24, false, true)), doors)
  await page.getByRole('button', { name: 'Resume', exact: true }).click()
  // The controller deliberately ignores held sticks until neutral after a menu.
  await page.evaluate(() => advance(2, false, true))
  const back = await page.evaluate(() => advance(220, true))
  assert.equal(back[3], 5)
  assert.deepEqual(
    await page.evaluate(() => [
      panners,
      localStorage.sgSound,
      document.querySelector('#soundwalk i:last-child svg').getAttribute('aria-label'),
    ]),
    [6, 'on', 'Roof echo'],
  )
  console.log('Sound on, paused during boarding, return', back)
  await page.screenshot({ path: `${dir}/return.jpg` })
  const stereo = Buffer.concat(samples.parts.map((p) => Buffer.from(p, 'base64')))
  writeFileSync(`${dir}/walk.pcm`, Buffer.concat(cuts.map(([a, b]) => stereo.subarray(a * 96000, b * 96000))))
  const movie = ['-v', 'error', '-y', '-framerate', '10', '-i']
  const codec = ['-pix_fmt', 'yuv420p', '-vcodec', 'libx264', '-threads', '2', '-preset', 'fast']
  let length = 0
  const captions = cuts.map(([a, b, title]) => {
    const begin = length
    length += b - a
    return `drawtext=text='${title}':fontsize=19:fontcolor=white:box=1:boxcolor=0x163649:boxborderw=7:x=(w-text_w)/2:y=h-35:enable='between(t,${begin},${length - 0.01})'`
  })
  execFileSync('ffmpeg', [
    ...movie,
    `${dir}/cut%d.jpg`,
    '-f',
    's16le',
    '-ar',
    '24000',
    '-ac',
    '2',
    '-i',
    `${dir}/walk.pcm`,
    '-vf',
    `scale=960:540,pad=960:586,${captions.join(',')}`,
    ...codec,
    `${dir}/stereo.mp4`,
  ])
  execFileSync('ffmpeg', [
    ...movie,
    `${dir}/silent%d.jpg`,
    '-vf',
    'scale=960:540',
    ...codec,
    `${dir}/muted.mp4`,
  ])
} finally {
  await browser.close()
}
