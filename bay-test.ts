// Use the game map, real geometry packs and normal physics for pier approaches.
import { Wake } from './src/wake'
import { polygon, surfaces } from './src/contact'
import { Boom } from './src/boom'
import { flyerCopy } from './src/flyer'
import { pocketLandmark } from './src/landmarks'
import { Sightline } from './src/sightline'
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
import { Box3, Matrix4, Mesh, Raycaster, Scene, Vector3 } from 'three'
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
park.update(g, 32)
assert(park.detail!.visible && !root.getObjectByName('Merlion miniature')!.visible)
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
  if (Number.isFinite(flyerHeadroom(it.x, it.z, it.s, 0))) {
    // Until collectible, even a direct roll over a pot should fit.
    for (const hit of surfaces(it, it.x, it.z, it.s)) assert(it.s * 4 + hit.top < gate.height, it.id)
  }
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

// Brush the arcade pots with a fruit close to the former height cutoff.
g.bank = 0
await arrive(790.43, -425, 4.705)
for (let i = 0; i < 530 && g.z > -475; i++) {
  const prev = g.z
  g.step(1 / 60, 0, 1)
  if (i % 8 === 0) map.update(tick++)
  assert(Math.abs(g.z - prev) < 0.4, 'no ejection on a planter')
}
assert(g.z <= -475)

// The wheel has one shared capsule mesh. Test the full swept cylinder,
// not just the phase we happened to arrive at. Its low arc must stay
// over the open courtyard, inside the glass and above the pool.
const pods = spin.pods
assert.equal(pods.count, 28)
assert.equal(f.period, 240)
assert.equal(f.hub + f.outer, 165)
for (const mesh of [terminal, pods, spin.rim]) {
  const attrs = mesh.geometry.attributes
  for (const k of ['position', 'normal', 'color']) assert(attrs[k].array.every(Number.isFinite))
  const n = attrs.normal
  for (let i = 0; i < n.count; i++) assert(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.99)
}
const p = pods.geometry.getAttribute('position')
for (let i = 0; i < p.count; i++) {
  assert(Math.abs(p.getZ(i)) <= f.halfCabin)
  assert(Math.hypot(p.getX(i), p.getY(i)) <= f.outer - f.cabin + 1e-5)
}
for (let i = -100; i <= 100; i++) {
  const a = i * 0.005
  if (f.hub - f.outer * Math.cos(a) > 22) continue
  const u = f.outer * Math.sin(a)
  for (const v of [-f.halfCabin, 0, f.halfCabin]) {
    const [x, z] = terminalPoint(u, v)
    assert(polygon(x, z, f.inner, 0).distance < -0.31, 'clear the top terrace')
  }
}
const pose = new Matrix4()
const identity = new Matrix4()
const centres = new Set<number>()
for (const t of [0, 0.5, 1, 1.25, 7, 60, 119.95, 120, 171, 180, 239.99, 240, 1791.62]) {
  spin.turn(t)
  const phase = ((t % 240) * Math.PI) / 120
  assert(Math.abs(spin.rim.rotation.z - phase) < 1e-6)
  const rev = pods.instanceMatrix.version
  spin.turn(t)
  assert.equal(pods.instanceMatrix.version, rev, 'no upload for a paused frame')
  centres.clear()
  for (let i = 0; i < pods.count; i++) {
    pods.getMatrixAt(i, pose)
    const a = phase + (i * Math.PI) / 14
    const centre = new Vector3().setFromMatrixPosition(pose)
    assert(Math.abs(centre.x - f.cabin * Math.cos(a)) < 1e-5)
    assert(Math.abs(centre.y - f.cabin * Math.sin(a)) < 1e-5)
    assert.equal(centre.z, 0)
    assert(pose.setPosition(0, 0, 0).equals(identity), 'level floor')
    centres.add(Math.atan2(centre.y, centre.x))
  }
  assert.equal(centres.size, 28)
}
for (const [x, z] of f.vents)
  assert(at(x, z, 23).some((hit) => hit.top > 22 && hit.bottom === 21 && hit.distance < 0))
assert(at(f.sign.x, f.sign.z, 22).some((hit) => hit.top === f.sign.top && hit.distance < 0))

// Changing distance switches to a single miniature. A gallery visit
// must never hide the live wheel, inherit its sightline cut or edit its
// transform. Pile geometry has a separate, more limited budget.
const mini = site.getObjectByName('Flyer miniature') as Mesh
spin.update(g, 900)
assert(!spin.assembly.visible && mini.visible)
new Sightline().use(mini)
spin.update(g, 899)
assert(spin.assembly.visible && !mini.visible)
const model = flyerCopy(site)
assert.equal(model.children.length, 1)
const copy = model.children[0] as Mesh
assert(copy.visible && !mini.visible && copy !== mini)
assert(copy.geometry === mini.geometry && copy.material !== mini.material)
const pile = pocketLandmark(flyer.name)!
for (const o of [model, pile]) {
  const bounds = new Box3().setFromObject(o, true)
  assert(Math.abs(bounds.max.y - 165) < 1e-4)
  assert(bounds.min.y >= -0.001)
}
assert((pile.children[0] as Mesh).geometry.attributes.position.count / 3 < 2400)
g.d = 204
spin.update(g, 22)
assert(!spin.assembly.visible && mini.visible)
g.d = 659.999
assert(!g.eligible(flyer))
const beforeX = g.x,
  beforeZ = g.z
g.contact(flyer)
assert(!g.taken.has(flyer.id))
assert(Math.hypot(g.x - beforeX, g.z - beforeZ) < g.d * 0.5, 'one correction for overlapping contacts')
g.d = 660
assert(g.eligible(flyer))
g.contact(flyer)
map.update(tick++)
assert(g.taken.has(flyer.id) && !site.visible)
assert(copy.visible && !g.won)
console.log(pods.count, 'level Flyer capsules in one instance batch, 240 s rotation, 660 m pickup')
