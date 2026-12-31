/** Run with node --import tsx park-canopy-test.ts. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { souvenirKey } from './src/districts'
import { Game, type Item } from './src/game'
import { Groves, parkKind, parkSpecies, type Greenery } from './src/groves'
import { Woodland } from './src/woodland'
import { VisibleRows } from './src/visible-rows'
import { parkCanopy, parkGrass, parkSpecimen, parkSticker } from './src/park-canopy'
import { shortName } from './src/districts'
import { surfaces, yields } from './src/contact'
import { walks } from './src/walks'
import { saves, readRoll, inventory } from './src/saves'
import { LiteRenderer } from './src/lite'

function read(key: string) {
  const data = readFileSync('public/map/' + key + '.bin')
  if (key === 'park-canopy') assert(data.length < 170000)
  if (key === 'park-meadow') assert(data.length < 59000)
  return JSON.parse(gunzipSync(data).toString())
}

const trees: Greenery = read('park-canopy')
const meadow: Greenery = read('park-meadow')
const road: Greenery = read('greenery')
function audit(layer: Greenery, width: number) {
  const ids = new Set<number>()
  for (const [key, list] of Object.entries(layer)) {
    const [i, j] = key.split('_').map(Number)
    assert(list.length > 0 && list.length % width === 0)
    assert(list.every(Number.isInteger))
    for (let k = 0; k < list.length; k += width) {
      assert(list[k] >= 0 && list[k] < 256 && list[k + 1] >= 0 && list[k + 1] < 256)
      const x = 256 * i + list[k],
        z = 256 * j + list[k + 1]
      if (width === 5) {
        assert(list[k + 2] >= 5 && list[k + 2] <= 26 && list[k + 3] > 0)
        assert(list[k + 4] >= 10 && list[k + 4] <= 14)
      }
      const id = x * 100000 + z
      assert(!ids.has(id), 'duplicate park coordinates')
      ids.add(id)
    }
  }
  return ids
}
const locations = audit(trees, 5)
const flowers = audit(meadow, 2)
assert(locations.size > 30000 && flowers.size > 16000)
for (const xy of flowers) assert(!locations.has(xy))

// The optional layers may arrive in either order, even during play.
const shared = Object.keys(trees).find((key) => road[key])!
const [a, b] = shared.split('_').map(Number)
const nearby = (g: Groves) => g.around(a * 256 + 128, b * 256 + 128, 2)
const groves = new Groves(road)
const before = nearby(groves)
groves.add(trees)
const after = nearby(groves)
assert(after.length > before.length)
const other = new Groves(trees)
other.add(road)
assert.deepEqual(
  after.map((t) => t.id),
  nearby(other).map((t) => t.id),
)
assert(nearby(new Groves(road)).every((t) => parkKind(t) === undefined))
assert.equal(groves.around(0, 0, 150).length, 0)

// The original trees keep priority even when the infill download finishes first.
const infill: Greenery = read('infill')
const overlap = Object.keys(trees).find((key) => road[key] && infill[key])!
const [i, j] = overlap.split('_').map(Number)
const ids = (g: Groves) => g.around(i * 256 + 128, j * 256 + 128, 2).map(t => t.id)
const layers = [road, trees, infill].map(layer => ({ [overlap]: layer[overlap] }))
const expected = layers.flatMap(layer => ids(new Groves(layer)))
for (const order of ['012', '021', '102', '120', '201', '210']) {
  const g = new Groves()
  for (const index of order) {
    g.add(layers[+index], index === '2')
    ids(g) // Decode between arrivals, as during a roll.
  }
  assert.deepEqual(ids(g), expected, order)
}

const park = new Groves(trees)
function corridor(x: number, z: number, heading: number, back: number, front: number) {
  const dx = Math.sin(heading),
    dz = -Math.cos(heading)
  let closest = Infinity
  for (const t of park.around(x, z, 1)) {
    const p = Math.max(back, Math.min(front, (t.x - x) * dx + (t.z - z) * dz))
    closest = Math.min(closest, Math.hypot(t.x - x - p * dx, t.z - z - p * dz))
  }
  return closest
}
for (const {
  start: { x, z, yaw, d },
} of Object.values(walks))
  assert(corridor(x, z, yaw, -d * 4.1, 68) > Math.max(3.8, d * 1.15), 'walk blocked')
const pins = JSON.parse(readFileSync('src/parks.json', 'utf8')).filter((row: unknown[][]) => row[1].length)
for (const [name, [x, z, yaw]] of pins) assert(corridor(x, z, yaw, -3, 5) > 2, name + ' approach blocked')
console.log(pins.length, 'park approaches clear')
for (const species of [10, 11, 12, 13, 14]) {
  let lo = Infinity
  for (const list of Object.values(trees))
    for (let i = 0; i < list.length; i += 5) if (list[i + 4] === species) lo = Math.min(lo, list[i + 2])
  assert.equal(lo, 5, 'collection shows the first collectible height')
}

function inspect(geo: T.BufferGeometry, max: number) {
  assert(geo.index && geo.index.count > 0 && geo.index.count / 3 <= max)
  for (const field of ['position', 'normal', 'color'])
    assert(geo.getAttribute(field).array.every(Number.isFinite))
  for (const index of geo.index.array) assert(index < geo.attributes.position.count)
  geo.computeBoundingBox()
  return geo.boundingBox!
}
for (let kind = 10; kind <= 14; kind++) {
  for (const [lod, limit] of [
    [0, 800],
    [10, 200],
    [20, 40],
  ]) {
    const box = inspect(parkCanopy(kind + lod), limit)
    assert(box.min.y >= -0.045 && box.min.y < 0.003 && box.max.y >= 0.9 && box.max.y < 1.06)
  }
  assert.equal(parkSpecimen(kind).geometry, parkCanopy(kind))
}
inspect(parkGrass(false), 100)
inspect(parkGrass(true), 290)

const scene = new T.Scene(),
  wood = new Woodland(scene)
const rows = new VisibleRows()
const { x, z, yaw, d } = walks.dogs.start
const nearbyTrees = park.around(x, z, d)
assert(nearbyTrees.filter((t) => Math.hypot(t.x - x, t.z - z) <= 100).length >= 60)
assert(park.around(-2163.7, -6714.75, 3.5).every((t) => Math.hypot(t.x + 2163.7, t.z + 6714.75) > 55))
wood.meadow = meadow
const treesByKind = new Map<number, Item>()
for (const [u, v] of [
  [x, z],
  [-1588, -8711],
  [5510, -1515],
  [10502, -10616],
]) {
  const from = park.around(u, v, d)
  wood.begin()
  rows.begin()
  wood.grass(u, v, d)
  for (const t of from) {
    const kind = parkKind(t)!
    assert(kind && t.k === (kind === 13 ? 17 : 18))
    assert.equal(shortName(t), parkSpecies[kind - 10])
    if (!treesByKind.has(kind)) treesByKind.set(kind, t)
    wood.draw(t, Math.hypot(t.x - u, t.z - v), d, [])
  }
  wood.finish(rows)
  const active = (scene.children as T.InstancedMesh[]).filter((m) => m.visible)
  const sum = (m: T.InstancedMesh[]) => m.reduce((n, m) => n + m.count, 0)
  assert(active.length <= 18)
  assert(active.every((m) => m.count < m.instanceMatrix.count))
  assert(sum(active.filter((m) => m.instanceColor)) > from.length * 0.82)
  if (u === x)
    assert(active.some((m) => m.name === 'Park wildflowers') && active.some((m) => m.name === 'Park grass'))
  const camera = new T.PerspectiveCamera(56, 16 / 9, 0.01, 440)
  camera.position.set(u, 6, v)
  camera.lookAt(u + 8, 3, v - 11)
  const all = sum(active)
  rows.select(camera, false)
  assert(sum(active) > 0 && sum(active) < all)
}
assert.equal(treesByKind.size, 5)
wood.begin()
wood.grass(x, z, 19)
wood.finish()
assert(scene.children.every((m) => !m.visible))

// Exercise contact, attached meshes, the ordinary save reader and replay.
Object.assign(globalThis, {
  innerWidth: 720,
  innerHeight: 405,
  devicePixelRatio: 1,
  window: { addEventListener() {} },
  document: { body: { prepend() {} }, createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { View } = await import('./src/view')
const { IslandMap } = await import('./src/map')
const g = new Game(),
  view = new View(g, new LiteRenderer())
view.map = new IslandMap(view.scene, g, read('overview'), read('sky').sky)
g.groves = groves
g.onDeck = false
g.pickup = (t) => view.attach(t)
for (const t of treesByKind.values()) {
  g.x = t.x
  g.z = t.z
  g.d = 0.6
  g.refresh([])
  assert(g.items.some((o) => o.id === t.id))
  assert(!yields(t, g.d) && surfaces(t, t.x, t.z, g.d)[0].distance < 0)
  assert(yields(t, t.s * 2))
  g.d = t.s * 4 - 0.01
  g.contact(t)
  assert(!g.taken.has(t.id))
  g.x = t.x
  g.z = t.z
  g.d = t.s * 4
  view.d = g.visual
  g.contact(t)
  assert(g.taken.has(t.id))
  const prev = g.count
  g.contact(t)
  assert.equal(g.count, prev)
}
const sticky = view.stickers.map((o) => ({
  item: o.userData.item,
  p: o.userData.finalPos.toArray(),
  q: o.userData.finalRot.toArray(),
  d: o.userData.d,
  s: o.userData.original,
}))
assert.equal(sticky.length, 5)
assert.deepEqual(new Set(sticky.map(({ item }) => item.name)), new Set(parkSpecies))
assert.equal(new Set(sticky.map(({ item }) => souvenirKey(item))).size, 5)
assert(g.sets.awardAt(g.elapsed)?.title === 'Park canopy')
saves.setItem(
  'park-test',
  JSON.stringify({
    x,
    z,
    d: g.d,
    yaw,
    elapsed: g.elapsed,
    count: g.count,
    rotation: view.shell.quaternion.toArray(),
    sticky,
    ...inventory(g),
  }),
)
const saved = readRoll('park-test', g)
assert(saved?.sticky && saved.sticky.length === 5)
for (const rec of saved.sticky) {
  const kind = parkKind(rec.item)!
  const original = treesByKind.get(kind)!
  assert.deepEqual(rec.item.crown, original.crown)
  assert(saved.taken.includes(original.id))
  view.attach(rec.item, true)
  const shape = view.stickers.at(-1)!.children[0] as T.Mesh
  assert.equal(shape.geometry, parkCanopy(kind + 10))
  assert.deepEqual(shape.scale.toArray(), parkSticker(original).scale.toArray())
}
const first = sticky[0].item
assert.equal(parkKind({ ...first, crown: undefined }), undefined)
assert.equal(parkKind({ ...first, crown: [2, NaN] }), undefined)
assert.equal(parkKind({ ...first, crown: [77, 10] }), undefined)
console.log(locations.size, 'park trees,', flowers.size, 'tufts, five species retained after save and reload')
