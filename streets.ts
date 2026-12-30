/** Offline reachability audit. Exercise the game wall resolver on every mapped
 * road polyline. Sample both the centre and detours inside the lane. */
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Game, marketSites, ring, type Chunk, type Item } from './src/game'
import { Housing } from './src/housing'
import { PolyIndex, box } from './src/geo'
import assert from 'node:assert/strict'
const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
const overview = read('overview'),
  sky = read('sky').sky
const g = new Game()
g.configure(overview, sky, marketSites())
g.housing = new Housing(read('housing'))
g.loadOpenings(read('passages'))
const radius = g.d * 0.5
// Include the durian in the bounds so a wall just inside the next
// spatial-index cell cannot slip through the check.
function add(t: Item) {
  const { x0, z0, x1, z1 } = box(t.points!)
  const poly: [number, number][] = [
    [x0 - radius, z0 - radius],
    [x1 + radius, z1 + radius],
  ]
  return { ...t, poly }
}
const list = marketSites().map(add)
for (const name of overview.chunks) {
  const chunk: Chunk = read(name)
  for (const [, , , r, i] of chunk.b) {
    if (g.omitted.has(i)) continue
    g.footprints.set(i, ring(r))
    list.push(add(g.building(i)))
  }
}
const index = new PolyIndex(list, 16)
function clear(x: number, z: number) {
  g.x = x
  g.z = z
  g.underBlock = g.underLink = undefined
  for (const b of index.near(x, z)) {
    if (Math.abs(b.x - x) > b.r + radius || Math.abs(b.z - z) > b.r + radius) continue
    g.contact(b)
    if (Math.abs(g.x - x) + Math.abs(g.z - z) > 1e-5) return false
  }
  return true
}
// The front of a 60 cm ball can reach a door which its centre
// understandably can't occupy. Check from inside the lane, even when
// the endpoint falls on a corner of the building.
function reachDoor(x: number, z: number, ux: number, uz: number, len: number) {
  const reach = Math.min(radius + 0.099, len)
  for (const angle of [0, Math.PI / 8, -Math.PI / 8, Math.PI / 4, -Math.PI / 4]) {
    const dx = (ux * Math.cos(angle) - uz * Math.sin(angle)) * reach
    const dz = (uz * Math.cos(angle) + ux * Math.sin(angle)) * reach
    if (!clear(x + dx, z + dz)) continue
    // Walk up to the wall. Check that the resolved position is still free.
    for (let n = 9; n >= 0; n--) {
      if (clear(x + (dx * n) / 10, z + (dz * n) / 10)) continue
      const { x: a, z: b } = g
      if (Math.hypot(x - a, z - b) <= radius + 0.1 && clear(a, b)) return true
      break
    }
  }
  return false
}
let paths = 0,
  samples = 0,
  km = 0,
  detours = 0,
  atWall = 0,
  blocked = 0
const issues: { chunk: string; name: string; x: number; z: number }[] = []
for (const chunk of overview.chunks) {
  const data: Chunk = read(chunk)
  for (const [w, name, p] of data.r) {
    paths++
    let hit = false
    for (let j = 2; j < p.length; j += 2) {
      const dx = p[j] - p[j - 2],
        dz = p[j + 1] - p[j - 1],
        len = Math.hypot(dx, dz)
      if (!len) continue
      km += len / 1000
      const count = Math.ceil(len / 1.5)
      for (let a = 0; a <= count; a++) {
        const x = p[j - 2] + (dx * a) / count,
          z = p[j - 1] + (dz * a) / count
        samples++
        if (clear(x, z)) continue
        const side = Math.max(0.3, w * 0.45 - 0.3)
        if (
          clear(x + (dz / len) * side, z - (dx / len) * side) ||
          clear(x - (dz / len) * side, z + (dx / len) * side)
        ) {
          detours++
          continue
        }
        // A mapped garage or front door often ends on its building wall.
        // Verify the sphere can physically reach that terminal point,
        // within the source's 10 cm precision, and is stable on re-test.
        // This does not apply to interior samples or polyline bends.
        if ((a === 0 && j === 2) || (a === count && j === p.length - 2)) {
          const sign = a === 0 ? 1 : -1
          if (reachDoor(x, z, (sign * dx) / len, (sign * dz) / len, len)) {
            atWall++
            continue
          }
        }
        blocked++
        if (!hit) issues.push({ chunk, name, x: Math.round(x), z: Math.round(z) })
        hit = true
      }
    }
  }
}
console.log({
  paths,
  km: Math.round(km),
  samples,
  detours,
  atWall,
  blocked,
  pathsWithOverlaps: issues.length,
})
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(issues))
assert.equal(paths, 206328)
assert.equal(samples, 8127540)
assert.equal(blocked, 0, 'Road overlap rate regressed')
assert(atWall <= 1325 && detours <= 1282, 'Check for new driveway endpoints or obstructions')
