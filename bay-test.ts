// Use the game map, real geometry packs and normal physics for pier approaches.
import { Wake } from './src/wake'
import { polygon, surfaces } from './src/contact'
import { Boom } from './src/boom'
import {
  flyerPlan as f,
  flyerHeadroom,
  flyerItems,
  flyerLift,
  flyerPool,
  supports,
  terminalPoint,
  stays,
  courtBeds,
} from './src/flyer-plan'
import { mood } from './src/durian'
import { lionCopy, sculpture, MerlionPark } from './src/merlion'
import { lion, jetHit, jetY, jetX, streamEnd, jetWidth } from './src/merlion-jet'
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Mesh, Raycaster, Scene, Vector3 } from 'three'
import { finishTiles } from './tiles-test'
import { Game, makeProp, type Item } from './src/game'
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

// Singapore Flyer. Sample each slab, both sides of the entrance, the
// support collars and the swept envelope of the moving observation wheel.
const flyer = g.special.find((t) => t.id === 'LSingapore Flyer')!
assert.equal(flyer.s, 165)
assert.deepEqual([flyer.x, flyer.z], [f.x, f.z])
const at = (x: number, z: number, h = 2) => surfaces(flyer, x + f.x, z + f.z, h)
const gate = f.entry
for (const h of [0.7, 3, gate.height]) {
  for (let z = 14; z < 61; z += 0.5)
    assert(
      at(gate.x, z, h).every((w) => w.distance > h * 0.5),
      'clear arcade at ' + z,
    )
  for (const d of [-1, 1]) {
    const left = at(gate.x + d * (gate.half - 0.1), 34, h)[0]
    assert(Math.abs(left.distance - 0.1) < 1e-5 && d * left.nx < -0.99)
  }
}
assert(at(gate.x, 34, gate.height + 0.01)[0].distance < 0)
assert(at(6, 52)[0].nz > 0.97 && at(6, 22)[0].nz < -0.97)
assert.deepEqual(
  at(5, 47, 15)
    .slice(0, 3)
    .map((h) => [h.bottom || 0, h.top, h.distance < 0]),
  [
    [0, 7, true],
    [7, 14, false],
    [14, 21, false],
  ],
)
for (const [x, z] of supports) {
  assert(polygon(x, z, f.inner, 0).distance < -f.post)
  assert(at(x, z).some((w) => Math.abs(w.distance + f.post) < 1e-7))
}
for (const [u, v] of stays) {
  const [x, z] = terminalPoint(u, v)
  assert(polygon(x, z, f.floors[2].points, 0).distance < -0.875)
  assert(polygon(x, z, f.inner, 0).distance > 0.875)
  assert(Math.abs(v) > f.halfCabin)
}
for (const [x, z, r] of courtBeds) {
  assert(polygon(x, z, f.inner, 0).distance < -r)
  assert(Math.hypot(x - f.pond.x, z - f.pond.z) > 8 + r)
  assert(at(x, z).some((w) => Math.abs(w.distance + r) < 1e-7))
}
assert.equal(flyerPool.length, 48)
for (let i = 0; i < flyerPool.length; i += 2)
  assert(Math.abs(Math.hypot(flyerPool[i] - 803, flyerPool[i + 1] + 488) - 7.19) < 1e-5)
assert(!at(0, 0, 15).some((h) => h.top === 165))
assert(at(0, 0, 15.01).some((h) => h.top === 165 && h.distance < 0 && h.bottom === 15))
for (const sign of [-1, 1]) {
  const ray = (u: number, v: number) => at(...terminalPoint(u, v), 90).find((h) => h.top === 165)!
  assert(ray(74.8 * sign, 0).distance < 0 && ray(75.2 * sign, 0).distance > 0)
  assert(ray(0, sign * 3.9).distance < 0 && ray(0, sign * 4.1).distance > 0)
}
const souvenirs: Item[] = []
flyerItems((x, z, make) => souvenirs.push(...make()), makeProp)
assert.equal(souvenirs.length, new Set(souvenirs.map((s) => s.id)).size)
for (const it of souvenirs) {
  assert(
    surfaces(flyer, it.x, it.z, it.s).every((hit) => hit.distance > it.r * 0.87),
    it.id,
  )
  assert(Math.hypot(it.x - 803, it.z + 488) > 8 + it.r, it.id)
}

// Stream the actual terminal. The horizontal ray sees through the arcade
// while the vertical sees its ceiling and each terrace above it.
g.bank = 0
await arrive(787, -426, 5.1)
const spin = map.flyer!
const site = map.landmark(flyer.id)
assert(site.visible && spin.assembly.visible)
site.updateMatrixWorld()
const terminal = spin.assembly.children[0] as Mesh
const cast = (x: number, y: number, z: number, dx: number, dy: number, dz: number) =>
  new Raycaster(new Vector3(f.x + x, y, f.z + z), new Vector3(dx, dy, dz)).intersectObject(terminal, false)
assert(cast(gate.x, 2, 55, 0, 0, -1)[0].distance > 53)
assert(cast(gate.x, 0.1, 37, 0, 1, 0)[0].distance > gate.height)
assert(cast(1.23, 22.6, 67, 0, 0, -1)[0].point.z > f.z + 35.4)
assert.equal(flyerHeadroom(787, -451, 5, 0), gate.height)
assert.equal(flyerHeadroom(795, -451, 5, 0), Infinity)
assert.equal(flyerHeadroom(787, -464, 6, 0), Infinity)
assert.equal(flyerHeadroom(787, -424, 5, 0), Infinity)
assert.equal(flyerLift(f.x + f.pad.x, f.z + f.pad.z, gate.height, 0, 1), 0)
const boom = new Boom()
let inside = 0
for (let i = 0; i < 386 && g.z > -483; i++) {
  g.step(1 / 60, 0, 1, true)
  if (i % 8 === 0) map.update(tick++)
  if (g.z < -437 && g.z > -464) {
    inside++
    assert(g.roof < 0.1 && g.d <= gate.height)
    boom.measure(g, g.d, g.d * 3.8, 0.1, g.roof, 1 / 60, 0)
    assert(boom.clearance <= gate.height)
  }
}
assert(g.z <= -483 && g.d > gate.height && inside > 110)
assert(souvenirs.filter((it) => g.taken.has(it.id)).length > 18)
const size = g.d
await arrive(f.x + f.pad.x, f.z + 5, size, Math.PI)
let highest = 0
for (let i = 0; i < 670 && g.z < -426; i++) {
  g.step(1 / 60, 0, 1)
  highest = Math.max(highest, g.roof)
  if (i % 8 === 0) map.update(tick++)
}
assert(highest >= 21 && g.z >= -426 && g.roof < 0.1, 'roll off the rooftop lift')
assert(!g.taken.has(flyer.id))
console.log(
  'Singapore Flyer garden passage,',
  inside,
  'frames under cover and an exit via the',
  highest,
  'm terrace',
)
