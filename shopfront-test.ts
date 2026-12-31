import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { Shopfronts, type Shop } from './src/shopfronts'
import { Game, ring, type Chunk } from './src/game'
import { polygon } from './src/contact'
import { clearViewpoint } from './src/location'
const read = (name: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + name + '.bin')).toString())
const overview = read('overview'),
  g = new Game()
g.configure(overview, read('sky').sky, [])
g.onDeck = false
const rows: Shop[] = read('shops')
assert.equal(new Set(rows.map((r) => r[7])).size, rows.length)
const part = new Map<number, T.Group>()
const used = new Set(rows.map((s) => s[0]))
for (const key of overview.chunks) {
  const chunk: Chunk = read(key)
  for (const [, , , p, i] of chunk.b) if (used.has(i)) g.footprints.set(i, ring(p))
}
const scene = new T.Scene()
const shops = new Shopfronts(rows, scene)
Object.assign(globalThis, { document: { createElement: () => createCanvas(1, 1) } })
let painted = 0
while (shops.warmExit()) assert(++painted < 65)
assert(painted > 1 && !shops.root.children.length)
let windows = 0,
  goods = 0
for (const [id, x, z, yaw, w, name, , num, gap] of rows) {
  const shape = g.footprints.get(id)!
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  assert(shape && w > 4 && name.length >= 2 && gap >= 0 && gap <= 12)
  assert(Math.abs(polygon(x, z, shape, 1).distance) < 0.013, name)
  assert(polygon(x + c * 0 + s * 0.35, z + c * 0.35, shape, 1).distance > 0.19, name)
  if (g.omitted.has(id)) continue
  Object.assign(g, { x, z, d: 0.62 })
  if (gap > 0.73) {
    let hit = false
    shops.contact(g, (t, q) => {
      if (t.idx === id && q.distance <= -0.29) hit = true
    })
    assert(hit, name)
    windows++
  }
  for (const t of shops.goods(g))
    if (t.id.startsWith('door/' + num + '/')) {
      const f = (t.x - x) * s + (t.z - z) * c
      assert(f > t.r + 0.39 && f + t.r < gap, t.name + ' at ' + name)
      assert(!g.taken.has(t.id))
      goods++
    }
  part.set(id, new T.Group())
}
const cafe = rows.find((s) => s[7] === 11668402658)!
assert.equal(cafe[0], 71394)
assert.equal(cafe[5], 'Tanamera Coffee')
for (const [x, z] of [
  [cafe[1], cafe[2]],
  [-1500, 470],
  [-1370, 220],
  [cafe[1], cafe[2]],
]) {
  Object.assign(g, { x, z })
  shops.update(g, part)
  assert(shops.root.visible)
  assert.equal(shops.root.children.length, 1)
  const mesh = shops.root.children[0] as T.Mesh
  const a = mesh.geometry.attributes
  assert.equal(a.position.count, a.uv.count)
  assert.equal(a.position.count, a.normal.count)
  assert(a.position.array.every(Number.isFinite))
  assert(a.uv.array.every((v) => v >= 0 && v <= 1))
}
// Roll right up to the SGX café, then put the lens behind its window.
// Keep paving, unconnected shopfronts and collection state intact.
const normal = new T.Vector3(Math.sin(cafe[3]), 0, Math.cos(cafe[3]))
const door = new T.Vector3(cafe[1], 0.61, cafe[2])
const fruit = door.clone().addScaledVector(normal, 1.06)
const eye = fruit.clone().addScaledVector(normal, -1.31)
eye.y = 2.55
const single = new Shopfronts(
  [cafe, [71394, cafe[1] + 7, cafe[2], cafe[3], 6, 'Second shop', 'coffee', 2, 4]],
  scene,
)
Object.assign(g, { x: fruit.x, z: fruit.z, d: 1, shops: single })
single.update(g, part)
const index = (single.root.children[0] as T.Mesh).geometry.index!
const start = index.array.slice()
single.screen(eye, fruit, 1)
const masked = index.array.slice()
assert.notDeepEqual(masked, start)
const first = masked.findIndex((v, i) => v !== start[i])
assert(first > 300, 'Shop paving vanished')
const next = masked.findIndex((v, i) => i > first && v > 0)
assert(next > first + 140 && next < start.length - 160, 'A neighbouring shop vanished')
assert.deepEqual(masked.slice(next), start.slice(next))
single.screen(fruit.clone().addScaledVector(normal, 3), fruit, 1)
assert.deepEqual(index.array, start, 'The café should return as we look at it')
const overhead = fruit.clone().addScaledVector(normal, 0.28)
overhead.y = 3.7
single.screen(overhead, fruit, 1)
const shade = index.array.slice()
const shadeStart = shade.findIndex((v, i) => v !== start[i])
assert(shadeStart > first + 100 && shadeStart < next, 'Keep the window when the awning crosses the camera')
assert.deepEqual(shade.slice(next), start.slice(next))
const awningOnly = door.clone().addScaledVector(normal, 1.98)
awningOnly.y = 3.4
const under = door.clone().addScaledVector(normal, 1.9)
single.screen(awningOnly, under, 1)
const cloth = index.array.slice()
assert(
  cloth.findIndex((v, i) => v !== start[i]) > shadeStart,
  'Leave the name sign when only the cloth blocks the lens',
)
assert.deepEqual(cloth.slice(next), start.slice(next))
single.screen(eye, fruit, 1)
assert.deepEqual(index.array, masked, 'The shop must still clear if the lens enters the wall')
single.screen(overhead, fruit, 1)
assert.deepEqual(index.array, shade, 'The shop returns while the awning stays hidden')
single.screen(fruit.clone().add(new T.Vector3(1, 0, 1)), fruit, 1)
assert.deepEqual(index.array, start, 'Rolling below the awning should not hide it')
const clear = [g.x, g.z]
clearViewpoint(g)
assert.deepEqual([g.x, g.z], clear)
Object.assign(g, { x: door.x + 0.57 * normal.x, z: door.z + 0.57 * normal.z })
clearViewpoint(g)
const out = (g.x - door.x) * normal.x + (g.z - door.z) * normal.z
assert(out > 1.01 && out < 1.8, 'A shared link at the window needs to clear its ledge')
assert.equal(g.count, 0)
assert.equal(g.elapsed, 0)
g.d = 20
shops.update(g, part)
assert(!shops.root.visible)
assert(windows > 4000 && goods > 1200)
console.log(
  rows.length,
  'mapped shops,',
  windows,
  'window collisions,',
  goods,
  'pavement goods, four district visits with one shared material',
)
