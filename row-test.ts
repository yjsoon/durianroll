/** Test the route between the posts and every recessed wall on the map. */
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { Game, ring, type Chunk } from './src/game'
import { centroid, inPoly } from './src/geo'
import { polygon } from './src/contact'
import { RowHouses, streetWall, walkingLimit } from './src/rows'
import { firstKueh, pastries } from './src/kueh'
import { model, smallModel, specs } from './src/props'
import { sets } from './src/sets'

const read = (k: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + k + '.bin')).toString())
const g = new Game()
const overview = read('overview')
g.configure(overview, read('sky').sky, [])
const rows = (g.rows = new RowHouses(read('rows'), g))
const old = read('passages')
const occupied = new Set([...old, ...read('housing')].map((r) => r[0]))
g.loadOpenings([...old, ...rows.lower])
for (const k of overview.chunks) {
  const c: Chunk = read(k)
  for (const [, , , path, i] of c.b) {
    if (rows.byIndex.has(i)) g.footprints.set(i, ring(path))
  }
}
assert(rows.byIndex.size > 7100)
assert.equal(rows.byIndex.size, g.footprints.size)
let listed = 0,
  exposed = 0,
  arcades = 0,
  passes = 0,
  thin = 0
let privateLanes = 0
const goods = new Set<string>(),
  flavours = new Set<string>(),
  roads = new Set<string>()
const stores = new Set(read('shops').map((r: unknown[]) => r[0]))
const no = [] as number[]
const tally = new Map<number, number>()
for (const [i, h] of rows.byIndex) {
  const outline = g.footprints.get(i)!
  assert(!occupied.has(i))
  assert(h.elevations.length)
  for (const [k, bays, shop] of h.elevations) {
    const f = streetWall(outline, k)
    assert(Number.isFinite(f.x + f.z + f.yaw) && f.w >= 2.71 && bays >= 1)
    assert(!shop || stores.has(i))
    exposed++
  }
  if (h.match) listed++
  if (h.street === 'Koon Seng Road') privateLanes++
  const p = g.opening(i)
  assert.equal(!!p, h.arcade)
  if (!p) continue
  assert(h.trading && h.street && h.street !== 'Koon Seng Road' && !stores.has(i))
  assert.equal(p.limit, walkingLimit)
  const body = g.building(i),
    [k, bays] = h.elevations[0]
  const { x, z, w, c, s } = streetWall(outline, k)
  arcades++
  roads.add(h.street)
  assert.equal(p.parts.length, bays + 2)
  for (const pier of p.parts.slice(1)) {
    const [u, v] = centroid(pier.wall)
    Object.assign(g, { x: u, z: v, d: 0.6, onDeck: false, underLink: undefined, bank: 0 })
    g.contact(body)
    assert(Math.hypot(g.x - u, g.z - v) > 0.39 && g.underLink === p, 'post ' + i)
  }
  const steps = Math.ceil(w / 0.23)
  for (let j = 0; j <= steps; j++) {
    const m = (j / steps - 0.5) * (w - 0.94)
    const u = x + c * m - s * 1.34,
      v = z - s * m - c * 1.34
    Object.assign(g, { x: u, z: v, d: walkingLimit, onDeck: false, underLink: undefined, bank: 0 })
    g.contact(body)
    if (Math.hypot(g.x - u, g.z - v) > 0.001) {
      no.push(i)
      thin++
    }
    assert(g.underLink === p, 'lintel ' + i)
    passes++
  }
  const u = x - s * 1.34,
    v = z - c * 1.34
  Object.assign(g, { x: u, z: v, d: walkingLimit, onDeck: false, underLink: undefined, bank: 1 })
  g.contact(body)
  g.grow(0.1, false)
  assert.equal(g.d, walkingLimit)
  assert.equal(g.bank, 1)
  const things = rows.goods(g).filter((t) => t.table === body.id)
  assert(things.length >= bays)
  for (const t of things) {
    assert(!goods.has(t.id))
    goods.add(t.id)
    if (t.k >= firstKueh) flavours.add(t.name)
    assert(inPoly(t.x, t.z, outline))
    assert(
      p.parts.every((a) => polygon(t.x, t.z, a.wall, 0).distance >= 0.59),
      'jammed snack ' + i,
    )
    g.x = t.x
    g.z = t.z
    g.d = 0.6
    g.contact(t)
    assert(g.taken.has(t.id), 'missed ' + t.id)
  }
  Object.assign(g, { x: u, z: v, d: walkingLimit + 0.03, onDeck: false, underLink: undefined, bank: 0 })
  g.contact(body)
  assert(Math.hypot(g.x - u, g.z - v) > 0.45 && !g.underLink, 'too big ' + i)
  g.taken.add(body.id)
  assert(!rows.goods(g).some((t) => t.table === body.id))
  g.taken.delete(body.id)
  tally.set(bays, (tally.get(bays) ?? 0) + 1)
}
console.log({
  buildings: rows.byIndex.size,
  listed,
  exposed,
  privateLanes,
  arcades,
  roads: roads.size,
  passes,
  goods: goods.size,
  flavours,
  bays: [...tally],
  thin,
  failures: no.slice(0, 6),
})
assert(listed >= 4500 && privateLanes >= 22 && arcades > 2500 && roads.size > 110)
assert.equal(thin, 0)
assert.equal(flavours.size, pastries.length)
assert.deepEqual(new Set(sets.find((s) => s.title === 'Tea time')?.items), flavours)
for (const [j, [name]] of pastries.entries()) {
  const k = firstKueh + j
  assert.equal(specs[k][0], name)
  for (const geo of [model(k), smallModel(k)]) {
    geo.computeBoundingBox()
    const b = geo.boundingBox!
    assert(b.min.y >= -0.003 && b.max.y < 1 && b.max.x < 0.506 && b.min.x > -0.506, name)
  }
}
