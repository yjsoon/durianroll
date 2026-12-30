/** Offline reachability audit. Exercise the game wall resolver on every mapped
 * road polyline. Sample both the centre and detours inside the lane. */
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Game, marketSites, ring, type Chunk, type Item } from './src/game'
import { Passages, type PassageRow } from './src/passages'
import { Housing } from './src/housing'
import { cbd } from './src/cbd'
import { PolyIndex } from './src/geo'
import assert from 'node:assert/strict'
const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
const overview = read('overview'),
  sky = read('sky').sky
const g = new Game()
g.configure(overview, sky, marketSites())
g.housing = new Housing(read('housing'))
const rows: PassageRow[] = read('passages')
g.openings = new Passages(
  rows.filter(([i]) => !cbd.has(i) && !g.omitted.has(i)),
  sky,
)
const list: (Item & { poly: [number, number][] })[] = marketSites().map((s) => ({ ...s, poly: s.points! }))
for (const name of overview.chunks) {
  const chunk: Chunk = read(name)
  g.passages.add(chunk.r)
  for (const [, , , r, i] of chunk.b) {
    if (g.omitted.has(i)) continue
    g.footprints.set(i, ring(r))
    const t = g.building(i)
    list.push({ ...t, poly: t.points! })
  }
}
const index = new PolyIndex(list, 16)
function clear(x: number, z: number) {
  g.x = x
  g.z = z
  g.underBlock = g.underLink = undefined
  for (const b of index.near(x, z)) {
    if (Math.abs(b.x - x) > b.r + 0.3 || Math.abs(b.z - z) > b.r + 0.3) continue
    g.contact(b)
    if (Math.abs(g.x - x) + Math.abs(g.z - z) > 0.05) return false
  }
  return true
}
let paths = 0,
  samples = 0,
  km = 0,
  detours = 0,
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
      for (let a = 0; a < count; a++) {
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
        blocked++
        if (!hit) issues.push({ chunk, name, x: Math.round(x), z: Math.round(z) })
        hit = true
      }
    }
  }
}
console.log({ paths, km: Math.round(km), samples, detours, blocked, pathsWithOverlaps: issues.length })
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(issues))
assert(paths === 206328 && samples > 1e6)
assert(blocked === 0, 'Road overlap rate regressed')
