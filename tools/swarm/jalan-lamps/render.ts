// node --import tsx tools/swarm/jalan-lamps/render.ts [output directory]
// Before and after, side by side, from the real game with the patch applied.
// LiteRenderer only, in Node: no browser, server or GPU.
import { createCanvas, type Canvas } from '@napi-rs/canvas'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { patchedSource, root } from './patched'

const [W, H] = [960, 540]
const out = resolve(process.argv[2] ?? import.meta.dirname)
class DiskWorker {
  onmessage!: (event: { data: { name: string; data: unknown } }) => void
  postMessage(name: string) {
    this.onmessage({ data: { name, data: JSON.parse(gunzipSync(readFileSync(join(root, `public/map/${name}.bin`))).toString()) } })
  }
}
Object.assign(globalThis, {
  Worker: DiskWorker,
  innerWidth: W,
  innerHeight: H,
  devicePixelRatio: 1,
  window: { addEventListener() {} },
  document: { body: { prepend() {} }, createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { load } = patchedSource()
const { Game } = (await load('game.ts')) as typeof import('../../../src/game')
const { View } = (await load('view.ts')) as typeof import('../../../src/view')
const { IslandMap, load: data } = (await load('map.ts')) as typeof import('../../../src/map')
const { LiteRenderer } = (await load('lite.ts')) as typeof import('../../../src/lite')
const { joinRoad } = (await load('road-level.ts')) as typeof import('../../../src/road-level')
class Fixed extends LiteRenderer {
  override setPixelRatio() {
    this.ratio = 1
  }
}
const g = new Game()
g.outing = true
g.quick = g.countdown = g.cinematic = false
const lite = new Fixed()
const view = new View(g, lite)
const [overview, { sky }] = await Promise.all([data('overview'), data('sky')] as [Promise<never>, Promise<{ sky: never }>])
const map = (view.map = new IslandMap(view.scene, g, overview, sky))
await map.init()

const shots: [name: string, road: string, to: string, at: number, d: number, tilt: number][] = [
  ['esplanade', 'Esplanade Drive', 'North', 70, 1.3, 0.05],
  ['nicoll', 'Nicoll Highway', 'North-east', 190, 1.3, 0.2],
  ['bukit-timah', 'Bukit Timah Road', 'West', 120, 6, 0.1],
]
for (const [name, road, to, at, d, tilt] of shots) {
  const r = g.express!.elevated.find((r) => r.name === road && r.to === to)!
  const p = r.point(at)
  g.d = view.d = d
  g.yaw = p.yaw
  g.night = true
  await map.jump(p.x, p.z, true)
  g.onDeck = false
  joinRoad(g, r.id, at)
  map.dirty = true
  view.arrive()
  view.tilt = tilt
  for (let i = 0; i < 8; i++) {
    view.draw(1 / 30, i / 30)
    await new Promise((done) => setTimeout(done, 100))
  }
  const sheet = createCanvas(W * 2, H),
    c = sheet.getContext('2d')
  const lamps = map.highway!.root.getObjectByName('Jalan lamps')!
  const parent = lamps.parent!
  lamps.removeFromParent()
  view.draw(0, 1)
  c.drawImage(lite.domElement as unknown as Canvas, 0, 0)
  parent.add(lamps)
  view.draw(0, 1)
  c.drawImage(lite.domElement as unknown as Canvas, W, 0)
  writeFileSync(join(out, name + '.webp'), sheet.toBuffer('image/webp', 86))
  console.log(name, 'lamps', (lamps.children[1] as import('three').InstancedMesh).count, 'visible', lamps.visible)
}
process.exit()
