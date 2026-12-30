/** Sample mapped routes at sub-wheel intervals, including the split lanes
 * on either side of the BIZ2 pier. Check both sides of each size gate. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Game, ring, type Chunk } from './src/game'
import { area, inPoly, type Pt } from './src/geo'
import { polygon } from './src/contact'
import { Passages, type PassageRow } from './src/passages'
import { clearViewpoint } from './src/location'
import { Boom } from './src/boom'
import { cbd } from './src/cbd'
import { Housing } from './src/housing'
const read = (k: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + k + '.bin')).toString())
const g = new Game()
const overview = read('overview')
g.configure(overview, read('sky').sky, [])
g.housing = new Housing(read('housing'))
const rows: PassageRow[] = read('passages')
const raw = new Passages(rows, g.sky)
const active = rows.filter(([i]) => !g.omitted.has(i) && !cbd.has(i))
g.openings = new Passages(active, g.sky)
const ids = new Set<number>()
let footprints = 0
for (const [i, h, kind] of rows) {
  assert(!ids.has(i))
  ids.add(i)
  const plan = raw.get(i)!
  assert(
    plan.limit < plan.clearance && plan.limit > 0 && plan.clearance <= Math.max(g.sky[i][4], 4.8),
    String(i),
  )
  assert.equal(plan.mouths.length > 0, ['glass', 'link'].includes(kind))
  assert(!g.housing.byIndex.get(i)?.[11])
  const [x, z, w, l] = g.sky[i]
  for (const part of plan.parts) {
    assert(part.wall.length >= 3 && Math.abs(area(part.wall)) > 1e-6, 'area ' + i)
    for (const [u, v] of part.wall)
      assert(Math.abs(x - u) <= w / 2 + 1.4 && Math.abs(z - v) <= l / 2 + 1.4, 'bounds ' + i)
    footprints++
  }
}
const shops = read('shops')
const backed = shops.filter((s: any) => g.openings.backs(s))
assert(backed.length > 5000 && backed.length < shops.length)
console.log(
  active.length +
    ' active plans, ' +
    footprints +
    ' lower walls and columns, ' +
    backed.length +
    ' supported shopfronts',
)

// Hand-checked traces through the Fly Around SG road mouths in game metres.
// Unnamed underground parking ramps aren't through roads at ground level.
const lanes: [number, number, number[]][] = [
  [1695, 2, [-24339.8, -6192, -24343.98, -6181.95]],
  [5128, 2, [-19352.6, -6446.5, -19336.82, -6430.22]],
  [5129, 2.6, [-19421.4, -6513.7, -19412.2, -6503, -19406, -6497]],
  [27112, 2, [-9350.09, -1445.82, -9349.4, -1447.7, -9350.1, -1451.6, -9352.9, -1453.9]],
  [27152, 2, [-9490.6, -1306.7, -9505.1, -1315.6]],
  [28583, 2.8, [-8876.2, -2943.1, -8870.5, -2955.7]],
  [28799, 2, [-9000.2, -912.1, -8994.8, -931.68]],
  [28799, 2, [-8997.2, -911.1, -8991.8, -930.68]],
  [30456, 4.5, [-8464.7, -1331.5, -8460.8, -1321.7]],
  [34546, 2, [-7535, -2287.9, -7562, -2265.6]],
  [74185, 4.5, [-163, -1569.7, -148.8, -1586]],
  [77640, 1.5, [363.9, -696.8, 365, -695.9, 375.32, -692.5]],
  [105775, 2, [5098.8, -2214.4, 5080.8, -2202.3]],
]
const needed = new Set(lanes.map(([i]) => i))
assert.equal(needed.size, rows.filter((r) => r[5]).length)
for (const key of overview.chunks) {
  const chunk: Chunk = read(key)
  for (const [, , , r, i] of chunk.b) if (needed.has(i)) g.footprints.set(i, ring(r))
}
let n = 0
function contact(i: number, x: number, z: number, d: number) {
  Object.assign(g, { x, z, d, onDeck: false, underLink: undefined, bank: 0 })
  g.contact(g.building(i))
  return Math.hypot(g.x - x, g.z - z)
}
for (const [i, d, flat] of lanes) {
  const plan = g.openings.get(i)!
  const r = ring(flat)
  let inside: Pt | undefined
  for (let j = 1; j < r.length; j++) {
    const [x, z] = r[j - 1],
      dx = r[j][0] - x,
      dz = r[j][1] - z
    const parts = Math.ceil(Math.hypot(dx, dz) / 0.17)
    for (let l = 0; l <= parts; l++) {
      const a = x + (dx * l) / parts,
        b = z + (dz * l) / parts
      assert(contact(i, a, b, d) < 0.001, 'blocked at ' + [i, a, b])
      if (inPoly(a, b, g.footprints.get(i)!)) {
        assert.equal(g.underLink, plan, 'missing plan ' + i)
        if (!inside || l === Math.round(parts / 2)) inside = [a, b]
      }
      n++
    }
  }
  assert(inside)
  const [x, z] = inside
  // The old centre-line exception cannot let a large ball through the ceiling.
  g.passages.add([[12, 'Test lane', flat]], 'fixture')
  assert(contact(i, x, z, plan.limit + 0.02) > 0.1, 'exceeds limit ' + i)
  g.passages.remove('fixture')
}
// Covered parking and drop-off positions read from the independent road
// layer. A tall ball at the same point must hit the continuous floor above.
const drives: [number, number, number][] = [
  [5128, -19290.3, -6492.9],
  [27152, -9539.8, -1324.8],
  [34546, -7556.7, -2281.3],
  [77640, 444.5, -599.4],
  [68359, -1275.6, 1012.6],
  [68415, -1533.2, 1154],
  [71018, -663.1, -40.5],
  [71092, -541.4, 214.9],
  [71373, -638.9, 361],
  [71404, -872.5, 913.8],
  [71484, -731.5, 845.2],
  [71489, -987.7, 663.6],
  [74477, -354, 414.4],
  [74495, -99.4, 596.2],
]
for (const [i, x, z] of drives) {
  const plan = g.opening(i)!
  const t = g.building(i)
  assert(plan && t.points && inPoly(x, z, t.points), 'driveway ' + i)
  assert.equal(contact(i, x, z, 0.6), 0, 'under ' + i)
  assert.equal(g.underLink, plan)
  assert(contact(i, x, z, plan.limit + 0.012) > 0.2, 'headroom ' + i)
}
console.log(drives.length + ' secondary passages and CBD drop-offs, both sides of the height gate')
// A road ending on a continuous wall is not an entrance. Even if the
// line overlaps the wall, it cannot disable its collision.
const blank = g.sky.findIndex(
  (_, i) => !g.omitted.has(i) && !g.opening(i) && !cbd.has(i) && !g.housing?.byIndex.has(i),
)
const [u, v] = g.sky[blank]
g.footprints.set(blank, [
  [u, v - 1],
  [u + 1, v - 1],
  [u + 1, v + 1],
  [u, v + 1],
])
g.passages.add([[5, 'dead end', [u - 8, v, u, v]]], 'door')
assert(g.passages.has(u, v))
assert(contact(blank, u - 0.03, v, 0.6) > 0.23, 'garage wall must stay solid')
g.passages.remove('door')
const link = g.openings.get(74185)!
const a: Pt = [-155.9, -1577.85]
assert.equal(contact(74185, ...a, 4.48), 0)
g.bank = 100
g.grow(0.2, false)
assert.equal(g.d, 4.5)
assert(g.bank > 99.97)
g.yaw = 0.713
const boom = new Boom()
boom.measure(g, g.d, 17, 0.41, 0, 0, 0)
assert.equal(boom.clearance, link.clearance)
clearViewpoint(g)
assert.deepEqual([g.x, g.z], a)
g.d = 4.51
clearViewpoint(g)
assert(polygon(g.x, g.z, g.footprints.get(74185)!, 0).distance > 2.2)
g.underLink = undefined
g.grow(0.2, false)
assert(g.d > 4.51)
const pier: Pt = [-8997.88, -914.59]
assert(contact(28799, ...pier, 1.6) > 0.9)
assert(polygon(g.x, g.z, g.openings.get(28799)!.parts[2].wall, 0).distance > 0.77)
console.log(
  n +
    ' samples through ' +
    needed.size +
    ' mapped passages. Clearance, pier, camera, spawn and stored growth passed.',
)
