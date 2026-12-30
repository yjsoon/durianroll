/** Test the full route from the postal link up to and through a void
 * deck. Moving traffic and residents can change between visits. */
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { type Flat } from './src/housing'
import { Game, type Chunk, extras } from './src/game'
import { Traffic } from './src/traffic'
import { Corners } from './src/corners'
import { surfaces } from './src/contact'
import keys from './src/street-files.json'
const read = (k: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + k + '.bin')).toString())
const homes: Flat[] = read('housing')
const game = new Game()
game.traffic = new Traffic(read('life'))
game.corners = new Corners(read('corners'))
const survey = new Set(keys),
  map = new Set<string>(read('overview').chunks)
const tiles = new Map<string, Chunk>()
let checked = 0,
  excluded = 0
const tally = new Map<string, number>()
const rows: [string, number, string[]][] = []
for (const h of homes) {
  const [i, no, name, postal, , , , , tx, tz, a, span] = h
  if (!span) continue
  const origin = Math.hypot(h[6] - tx, h[7] - tz)
  const length = origin + span + 2.2
  const x = h[6] - (Math.sin(a) * (span - origin)) / 2,
    z = h[7] - (Math.cos(a) * (span - origin)) / 2
  const cache = new Set<string>()
  for (let j = Math.floor((x - 155) / 2048); j <= Math.floor((x + 155) / 2048); j++)
    for (let k = Math.floor((z - 155) / 2048); k <= Math.floor((z + 155) / 2048); k++) {
      const key = j + '_' + k
      if (!map.has(key)) continue
      cache.add(key)
      if (tiles.has(key)) continue
      tiles.set(key, read(key))
      if (survey.has(key)) game.pavements.add(key, read('streets/' + key))
    }
  for (const key of tiles.keys())
    if (!cache.has(key)) {
      tiles.delete(key)
      game.pavements.remove(key)
    }
  const d = 0.85
  const props = extras(x, z, Math.max(d, length / 14), [...tiles.values()]).concat(
    game.stock,
    game.corners.around(x, z, d),
    game.pavements.around(x, z, d),
    game.traffic.around(x, z, d, 0),
  )
  const hits = new Set<string>()
  for (const t of props) {
    if (t.motion || t.indoor || t.s < 0.25 || t.k < 0) continue
    const dx = t.x - h[6],
      dz = t.z - h[7]
    const u = dx * Math.cos(a) - dz * Math.sin(a),
      v = -dx * Math.sin(a) - dz * Math.cos(a) + origin
    if (Math.abs(u) > t.r * 1.8 + 1 || v < -t.r * 1.8 - 1 || v > length + t.r * 1.8 + 1) continue
    for (let j = Math.max(v - t.r * 1.8 - 1, 0); j <= Math.min(length, v + t.r * 1.8 + 1); j += 0.18) {
      const px = h[6] - (j - origin) * Math.sin(a),
        pz = h[7] - (j - origin) * Math.cos(a)
      if (surfaces(t, px, pz, d).some((hit) => hit.distance < 0.561 && (hit.bottom ?? 0) < d)) {
        hits.add(t.name)
        break
      }
    }
  }
  checked++
  if (hits.size) {
    for (const name of hits) tally.set(name, (tally.get(name) ?? 0) + 1)
    rows.push([postal, i, [...hits]])
    excluded++
  }
}
console.log({ checked, excluded, tally, examples: rows.slice(0, 4) })
assert(checked > 3000)
if (process.argv[2] === '--apply') {
  const skip = new Set(rows.map((row) => row[1]))
  const clean = homes.map((r) => (skip.has(r[0]) ? r.slice(0, 11) : r))
  writeFileSync('public/map/housing.bin', gzipSync(JSON.stringify(clean), { level: 9 }))
  console.log('After street checks', checked - excluded, 'open decks')
} else assert.equal(excluded, 0, 'A shortcut has street furniture blocking the entrance or exit')
