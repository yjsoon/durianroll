// Run from the project root with Node 24.6 or newer.
//   node --import tsx tools/check-lite.ts
//   node --import tsx tools/check-lite.ts --night --portrait --frames=15 --reference=/path/to/lite.ts
// A reference is an earlier copy of src/lite.ts. Both renderers receive the
// same live scene and camera. Only render(), including the canvas upload, is
// timed. The CPU numbers describe this Node thread, not phone or GPU speed.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import { finishTiles } from '../tiles-test'
import { Game } from '../src/game'
import { LiteRenderer } from '../src/lite'
import { heading } from '../src/market'
import { Walk } from '../src/walks'

const { values } = parseArgs({
  options: {
    frames: { type: 'string', default: '5' },
    portrait: { type: 'boolean' },
    night: { type: 'boolean' },
    reference: { type: 'string' },
    candidate: { type: 'string' },
  },
})
const frames = Number(values.frames)
assert(Number.isInteger(frames) && frames > 0, 'Choose a positive number of frames')
class Disk {
  onmessage!: (e: { data: unknown }) => void
  postMessage(name: string) {
    const data = JSON.parse(gunzipSync(readFileSync('public/map/' + name + '.bin')).toString())
    this.onmessage({ data: { name, data } })
  }
}
Object.assign(globalThis, {
  innerWidth: values.portrait ? 390 : 800,
  innerHeight: values.portrait ? 844 : 450,
  devicePixelRatio: 1,
  Worker: Disk,
  window: { addEventListener() {} },
  document: {
    body: { prepend() {} },
    createElement: () => Object.assign(createCanvas(8, 8), { style: {} }),
  },
})

// Keep imports of the supplied renderer copies tied to this game's art
// and Three.js version. No git history, source rewriting or builds needed.
const copies = new Set<string>()
const current = new URL('../src/lite.ts', import.meta.url).href
registerHooks({
  resolve(spec, context, next) {
    return next(spec, copies.has(context.parentURL ?? '') ? { ...context, parentURL: current } : context)
  },
})
async function loadRenderer(path?: string): Promise<LiteRenderer> {
  if (!path) return new LiteRenderer()
  const url = pathToFileURL(path).href
  copies.add(url)
  return new (await import(url)).LiteRenderer()
}
const { View } = await import('../src/view')
const { IslandMap, load } = await import('../src/map')
const game = new Game()
game.night = !!values.night
const prepare = new LiteRenderer()
prepare.render = (scene, camera) => {
  camera.updateMatrixWorld()
  scene.updateMatrixWorld()
}
const view = new View(game, prepare)
const map = new IslandMap(view.scene, game, await load('overview'), (await load<any>('sky')).sky)
view.map = map
await map.init()
game.pickup = (item) => view.attach(item)
const candidate = await loadRenderer(values.candidate)
const reference = await loadRenderer(values.reference)
for (const r of [candidate, reference]) r.setSize(prepare.w, prepare.h)
console.log('Lite', candidate.w, '×', candidate.h, game.night ? 'night' : 'day', frames, 'frames per scene')
const cpu = () => {
  const { user, system } = process.threadCpuUsage()
  return (user + system) / 1000
}
const draw = (r: LiteRenderer) => {
  const start = cpu()
  r.render(view.scene, view.camera)
  return cpu() - start
}
const summary = (ms: number[]) => {
  ms.sort((a, b) => a - b)
  const p = (q: number) => ms[Math.floor(ms.length * q)].toFixed(2)
  return p(0.5) + ' / ' + p(0.9)
}
let clock = 0
for (const scene of ['market', 'Orchard', 'bay', 'skyline', 'sea']) {
  if (scene === 'Orchard') {
    game.outing = true
    game.quick = false
    game.walk = new Walk('orchard')
    const { x, z, d, yaw } = game.walk.site.start
    game.yaw = yaw
    game.d = d
    await map.jump(x, z, true)
  } else if (scene !== 'market') {
    game.walk = undefined
    game.outing = false
    const bay = scene === 'bay'
    game.sea = scene === 'sea'
    game.d = bay ? 65 : game.sea ? 1600 : 440
    game.yaw = bay ? Math.PI * 0.49 : heading
    await map.jump(bay ? -130 : game.sea ? -1766 : -1540, bay ? 140 : game.sea ? 1700 : 970)
  }
  if (scene !== 'market') view.arrive()
  await finishTiles()
  const before: number[] = [],
    after: number[] = []
  const dt = 1 / 60
  // Allow new tiles, mip levels and shader state to settle outside the sample.
  for (let i = -9; i < frames; i++) {
    const { x, z } = game
    game.step(dt, 0, i < 0 ? 0 : 1)
    if (i >= 0) view.roll(game.x - x, game.z - z)
    view.d = game.visual
    map.update(clock)
    view.draw(dt, (clock += dt))
    await finishTiles()
    if (i < -4) continue
    // Alternate order so neither renderer always gets a warmer cache.
    if (i % 2) {
      after.push(draw(candidate))
      before.push(draw(reference))
    } else {
      before.push(draw(reference))
      after.push(draw(candidate))
    }
    if (i < 0) {
      before.pop()
      after.pop()
    }
    for (const key of ['buf', 'depth'] as const) {
      const a = Buffer.from(reference[key].buffer)
      const b = Buffer.from(candidate[key].buffer)
      assert(a.equals(b), scene + ' frame ' + i + ' differs in ' + key)
    }
    if (!i) {
      assert(new Set(candidate.buf).size > 80, scene + ' has insufficient colour detail')
      assert(candidate.depth.some((z) => z > 0), scene + ' has no depth')
      assert.equal(!!view.scene.userData.night, !!values.night)
    }
  }
  console.log(scene, 'colour and depth identical, p50 / p90 CPU ms', summary(before), '→', summary(after))
}
