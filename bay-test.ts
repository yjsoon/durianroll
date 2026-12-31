// Use the game map, real geometry packs and normal physics for pier approaches.
import { Wake } from './src/wake'
import { surfaces } from './src/contact'
import { mood } from './src/durian'
import { lionCopy, sculpture, MerlionPark } from './src/merlion'
import { lion, jetHit, jetY, jetX, streamEnd, jetWidth } from './src/merlion-jet'
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Scene } from 'three'
import { finishTiles } from './tiles-test'
import { Game } from './src/game'
let simulateFailure = false
const read = (name: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + name + '.bin')).toString())
class DiskWorker {
  onmessage: any
  postMessage(name: string) {
    if (name === 'merlion' && simulateFailure) {
      this.onmessage({ data: { name, error: 'missing geometry', retry: false } })
      return
    }
    this.onmessage({ data: { name, data: read(name) } })
  }
}
Object.assign(globalThis, { Worker: DiskWorker, document: { createElement: () => createCanvas(8, 8) } })
const { IslandMap } = await import('./src/map')
const g = new Game(),
  map = new IslandMap(new Scene(), g, read('overview'), read('sky').sky)
await map.init()
g.outing = true
g.quick = g.countdown = g.cinematic = false

const wake = new Wake(read('overview'))
const statue = g.special.find((t) => t.id === 'LMerlion')!
assert.equal(statue.name, 'Merlion')
assert(surfaces(statue, lion.x + 4, lion.z, 1).some((s) => s.distance < 0))
assert(surfaces(statue, lion.x + 4.5, lion.z, 1).every((s) => s.distance > 0))
assert(surfaces(statue, lion.x - 2.27, lion.z, 6).some((s) => s.distance < 0 && s.top > 9))
let tick = 0
async function arrive(x: number, z: number, d: number, yaw = 0) {
  g.d = d
  g.yaw = yaw
  g.vx = g.vz = 0
  await map.jump(x, z, true)
  for (let i = 0; i < 2; i++) {
    await finishTiles()
    map.update(tick++)
  }
}
const data = read('merlion')
const m = sculpture(data)
assert.equal(m.index!.count / 3, 9594)
assert(m.attributes.position.count < 7000)
for (const field of ['position', 'normal', 'color']) assert(m.attributes[field].array.every(Number.isFinite))
m.computeBoundingBox()
assert(Math.abs(m.boundingBox!.max.y - 9.78) < 0.28)
assert.throws(() => sculpture({ ...data, i: [0, 1, 1e5] }))
assert.throws(() => sculpture({ ...data, c: [] }))
assert.throws(() => sculpture({ ...data, p: [NaN] }))
assert.equal(jetY(1), 0)
for (const d of [0.26, 0.6, 1.5, 2.85, 6, 10, 30]) {
  const r = d / 2
  for (let n = 0; n <= 32; n++) {
    const f = n / 32,
      x = lion.x + jetX(f)
    const y = jetY(f)
    const hit = jetHit(x, lion.z, d, y - r)
    assert(hit >= 0 && hit <= f)
    const distance = Math.hypot(lion.x + jetX(hit) - x, jetY(hit) - y)
    assert(distance <= r + jetWidth(hit) + 1e-5)
    assert.equal(jetHit(x, lion.z + r + 0.26, d, y - r), 1)
  }
}
assert.equal(jetHit(lion.x + 6, lion.z, 0.6, 0), 1, 'pass under the water')
await arrive(-143.2, -175, 2.85, -0.37)
const park = map.merlion!
assert(park && park.ready)
await park.ready
map.update(tick++)
assert(park.detail?.visible)
const root = map.landmark(statue.id)
assert(!root.getObjectByName('Merlion miniature')!.visible)
const gallery = lionCopy(root, true)
const sticker = lionCopy(root)
simulateFailure = true
const missing = new MerlionPark(root.clone())
missing.root.getObjectByName('Merlion sculpture')?.removeFromParent()
missing.root.getObjectByName('Merlion fountain')?.removeFromParent()
missing.update(g, 12)
await missing.ready
assert(!missing.detail && missing.fountain!.stream.count > 0)
assert(missing.root.getObjectByName('Merlion miniature')!.visible)
assert.equal(lionCopy(missing.root, true).children.length, 1)
simulateFailure = false
assert.equal(gallery.children.length, 2)
assert.equal(sticker.children.length, 1)
for (const copy of [gallery, sticker]) {
  assert(copy.children.every((p) => p.visible))
  assert(!copy.getObjectByName('Merlion fountain'))
}
let hits = 0,
  wetFrames = 0,
  peak = 0
const faces = new Set<string>()
for (let i = 0; i < 432; i++) {
  const before = g.lastShower
  g.step(1 / 60, 0, 1)
  if (i % 4 === 0) map.update(tick++)
  if (i % 30 === 0) await finishTiles()
  wake.update(g, 0)
  if (streamEnd(g) < 1) wetFrames++
  if (g.lastShower !== before && g.lastShower >= 0) hits++
  if (g.streetTime - g.lastShower < 1.1) faces.add(mood(g, g.streetTime))
  peak = Math.max(peak, wake.drops.count)
  assert(park.fountain!.stream.count > 20 && park.fountain!.stream.count <= 228)
}
assert.equal(hits, 1)
assert(wetFrames > 12 && peak >= 60)
assert(faces.has('wow') && faces.has('laugh'))
assert(!g.taken.has(statue.id))
await arrive(-530, -130, 2.85)
assert(!park.detail!.visible && !park.fountain!.root.visible)
assert(root.getObjectByName('Merlion miniature')!.visible)
await arrive(-151.6, -197, 2.85)
assert(park.detail!.visible && park.fountain!.root.visible)
g.d = 34.399
assert(!g.eligible(statue))
g.d = 34.4
assert(g.eligible(statue))
g.contact(statue)
map.update(tick++)
assert(g.taken.has(statue.id) && !root.visible)
assert.equal(streamEnd(g), 1)
console.log(
  'Merlion',
  m.attributes.position.count,
  'vertices, one splash,',
  wetFrames,
  'jet frames, peak',
  peak,
  'drops,',
  ...faces,
  'and no water in cargo',
)
