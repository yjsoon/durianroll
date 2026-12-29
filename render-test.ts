import { finishTiles } from './tiles-test'
import { createCanvas } from '@napi-rs/canvas'
import { Game } from './src/game'
import { LiteRenderer } from './src/lite'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { heading } from './src/market'
const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
class DiskWorker {
  onmessage: any
  postMessage(name: string) {
    this.onmessage({ data: { name, data: read(name) } })
  }
}
Object.assign(globalThis, {
  innerWidth: 1200,
  innerHeight: 750,
  devicePixelRatio: 1,
  window: { addEventListener() {} },
  Worker: DiskWorker,
  document: {
    body: { prepend() {} },
    createElement: () => Object.assign(createCanvas(8, 8), { style: {} }),
  },
})
const { IslandMap } = await import('./src/map.ts')
const { View } = await import('./src/view.ts')
const game = new Game(),
  r = new LiteRenderer(),
  view = new View(game, r)
const map = new IslandMap(view.scene, game, read('overview'), read('sky').sky)
view.map = map
await map.init()
const frames = process.argv[2]
if (frames) mkdirSync(frames, { recursive: true })
let time = 0
function frame(name: string) {
  const start = performance.now()
  view.d = game.visual
  view.draw(0.016, (time += 2))
  assert(new Set(r.buf).size > 80)
  console.log(name, Math.round(performance.now() - start) + 'ms')
  if (frames) writeFileSync(frames + '/' + name + '.png', (r.domElement as any).toBuffer('image/png'))
}
frame('market')
game.step(1.25, 0, 0)
frame('diners')
Object.assign(globalThis, { innerWidth: 390, innerHeight: 840 })
view.resize()
frame('mobile')
Object.assign(globalThis, { innerWidth: 1200, innerHeight: 750 })
view.resize()
game.pickup = (t) => view.attach(t)
for (let j = 0; j < 210; j++) {
  let { x, z } = game
  game.step(1 / 60, 0, 1)
  view.roll(game.x - x, game.z - z)
}
frame('pickup')
game.d = 65
game.yaw = Math.PI * 0.49
await map.jump(-130, 140)
await finishTiles()
map.update(time)
frame('bay')
game.d = 440
game.yaw = heading
await map.jump(-1540, 970)
await finishTiles()
map.update(time)
frame('towers')
game.d = 1600
game.sea = true
await map.jump(-1766, 1700)
await finishTiles()
map.update(time)
frame('offshore')
