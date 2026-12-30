import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { heritage, trees, neighbourhood, byTrunk, treeName } from './src/heritage'
import { Game, extras } from './src/game'
import { model, smallModel } from './src/props'
import { ring } from './src/game'
import { clearViewpoint } from './src/location'
import { cityItems } from './src/districts'
import { place } from './src/guide'
const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
const overview = read('overview'),
  g = new Game()
g.configure(overview, read('sky').sky, cityItems())
g.loadOpenings(read('passages'))
g.onDeck = false
assert.equal(trees.length, 255)
assert.equal(new Set(trees.map((t) => t.id)).size, trees.length)
assert.equal(heritage.length, 255 + 77)
assert.equal(neighbourhood(-705.59, 718.73)?.area, 'Downtown Core')
assert.equal(neighbourhood(14893, -8314)?.area, 'Changi')
assert.equal(neighbourhood(-2637, 0)?.area, 'Bukit Merah')
assert.equal(neighbourhood(25000, 13300), undefined)
for (const mesh of [model(62), smallModel(62)]) {
  for (const name of ['position', 'normal', 'color'])
    assert(mesh.attributes[name].array.every(Number.isFinite))
  mesh.computeBoundingBox()
  assert(Math.abs(mesh.boundingBox!.min.y) < 0.005)
  assert(Math.abs(mesh.boundingBox!.max.y - 1) < 0.001)
}
let unmapped = 0,
  shifted = 0
const loaded = new Set()
let maxGap = 0
for (const p of heritage) {
  const [x, z] = p.approach
  const key = Math.floor(x / 2048) + '_' + Math.floor(z / 2048)
  assert(overview.chunks.includes(key), p.slug)
  if (!loaded.has(key)) {
    const tile = read(key)
    for (const [, , , pts, i] of tile.b) if (!g.omitted.has(i)) g.footprints.set(i, ring(pts))
    g.passages.add(tile.r, key)
    loaded.add(key)
  }
  assert(/^https:\/\/(heritagetrees\.nparks|www\.roots)\.gov\.sg\//.test(p.url))
  assert(p.note.length && p.name.length)
  Object.assign(g, { x, z, d: 0.6, yaw: p.yaw })
  clearViewpoint(g)
  assert(place(g).length)
  const gap = Math.hypot(x - g.x, z - g.z)
  maxGap = Math.max(maxGap, gap)
  if (!p.where) unmapped++
  assert(Math.hypot(p.u - g.x, p.v - g.z) < 70, p.slug)
  if (p.kind === 'monument') continue
  assert.equal(Math.hypot(p.x - p.u, p.z - p.v) < 10.1, true)
  if (p.x !== p.u || p.z !== p.v) shifted++
  const t = trees.find((t) => t.id === p.id)!
  assert(t && treeName(t) === p.name)
  assert(byTrunk(t.x, t.z))
  assert(extras(x, z, 1, []).some((q) => q.id === t.id))
  Object.assign(g, { x: t.x, z: t.z, d: t.s * 4 - 0.01 })
  g.contact(t)
  assert(!g.taken.has(t.id))
  g.d = t.s * 4
  g.contact(t)
  assert(g.taken.has(t.id))
  assert(g.book.get('Heritage tree'))
}
assert(unmapped <= 5)
assert(maxGap < 24)
assert.equal(g.book.get('Heritage tree'), trees.length)
console.log(
  'Verified',
  heritage.length,
  'map stops,',
  trees.length,
  'tree pickups at 88 m,',
  shifted,
  'trunks shifted,',
  unmapped,
  'outside simplified coastline. Max arrival correction',
  maxGap,
)
