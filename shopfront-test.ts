import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { Shopfronts, type Shop } from './src/shopfronts'
import { Game, ring, type Chunk } from './src/game'
import { polygon } from './src/contact'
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
