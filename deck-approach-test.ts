/** Check postal arrivals against the same estate, traffic and shop
 * geometry as the game. Test both mouths of a through route. Exclude
 * moving residents and traffic, which can change between visits. */
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import type { Flat } from './src/housing'
import type { Item } from './src/items'
import { Game, type Chunk, extras, ring, marketSites } from './src/game'
import { polygon, surfaces } from './src/contact'
import { clearViewpoint } from './src/location'
import { Traffic } from './src/traffic'
import { Corners } from './src/corners'
import { Groves } from './src/groves'
import { Shopfronts, type Shop } from './src/shopfronts'
import grounds from './src/grounds.json'
import keys from './src/street-files.json'

const apply = process.argv.includes('--apply')
const read = (k: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + k + '.bin')).toString())
const homes: Flat[] = read('housing')
const game = new Game()
const overview = read('overview')
game.configure(overview, read('sky').sky, marketSites())
game.traffic = new Traffic(read('life'))
game.groves = new Groves(read('greenery'))
game.onDeck = false
const d = (game.d = 0.85)
game.shops = new Shopfronts(
  read('shops').filter((r: Shop) => game.openings.backs(r)),
  new Scene(),
)
const supplement = read('junctions')
game.corners = new Corners(read('corners'), supplement.corners)
game.pavements.loadHeads(supplement.poles)
const survey = new Set(keys),
  tiles = new Map<string, Chunk>()
const tileNo = (h: Flat) => Math.floor(h[8] / 2048) * 1000 + Math.floor(h[9] / 2048)
let checked = 0
const moved: string[] = []
const blocked: string[] = []
const failed: string[] = []
const tally = new Map<string, number>()
function surveyAt(x: number, z: number) {
  // A small LRU keeps neighbouring tiles hot across boundaries.
  const cache = new Set<string>()
  const near: Chunk[] = []
  for (let i = Math.floor((x - 152) / 2048); i <= Math.floor((x + 152) / 2048); i++)
    for (let j = Math.floor((z - 152) / 2048); j <= Math.floor((z + 152) / 2048); j++) {
      const key = i + '_' + j
      if (!overview.chunks.includes(key)) continue
      cache.add(key)
      let chunk = tiles.get(key)
      if (!chunk) {
        chunk = read(key) as Chunk
        if (apply)
          for (const [, , , outline, id] of chunk.b)
            if (outline.length >= 6 && !game.omitted.has(id)) game.footprints.set(id, ring(outline))
        if (survey.has(key)) {
          const data = read('streets/' + key)
          // The new yard fixtures reserve the final entrance paths.
          // Only the read-only pass loads that downstream layer.
          if (!apply && grounds.includes(key)) data.grounds = read('grounds/' + key)
          game.pavements.add(key, data)
        }
      } else tiles.delete(key)
      tiles.set(key, chunk)
      near.push(chunk)
    }
  while (tiles.size > 9) {
    const key = tiles.keys().next().value!
    assert(!cache.has(key))
    tiles.delete(key)
    game.pavements.remove(key)
  }
  return near
}

const blocks = (t: Item, x: number, z: number) => {
  const width = 1.88 * t.r + 1
  return (
    Math.abs(t.x - x) < width &&
    Math.abs(t.z - z) < width &&
    surfaces(t, x, z, d).some((h) => h.distance < 0.561 && (h.bottom ?? 0) < d)
  )
}
for (const h of [...homes].sort((a, b) => tileNo(a) - tileNo(b))) {
  const [idx, , , postal, , , px, pz, tx, tz, a, span] = h
  const at = Math.hypot(tx - px, tz - pz)
  const s = Math.sin(a),
    c = Math.cos(a)
  const mid = span ? (at - span) * 0.5 : at
  const x = (game.x = px + s * mid),
    z = (game.z = pz + c * mid)
  const reach = 24 + (span || 0) * 0.5
  const near = surveyAt(x, z)
  const props = extras(x, z, Math.max(d, reach / 7), near)
    .concat(
      game.stock,
      game.groves.around(x, z, d),
      game.shops.goods(game),
      game.corners.around(x, z, d),
      game.pavements.around(x, z, d),
      game.traffic.around(x, z, d, 0),
    )
    .filter(
      (t) =>
        !t.motion &&
        !t.indoor &&
        t.s > d * 0.25 &&
        t.k >= 0 &&
        Math.abs(t.x - x) < reach + 1.88 * t.r &&
        Math.abs(t.z - z) < reach + 1.88 * t.r,
    )

  let first = Infinity
  if (span) {
    checked++
    for (const t of props) {
      const dx = t.x - px,
        dz = t.z - pz,
        v = s * dx + c * dz,
        r = t.r * 1.88 + 1
      if (Math.abs(dx * c - dz * s) > r) continue
      for (let q = Math.max(v - r, -span - 2.2); q <= Math.min(at, v + r, first); q += 0.18)
        if (blocks(t, px + q * s, pz + q * c)) {
          first = q
          tally.set(t.name, (tally.get(t.name) ?? 0) + 1)
          break
        }
    }
  }
  const open = (x: number, z: number) => !props.some((t) => blocks(t, x, z))
  if (apply && (!open(tx, tz) || (first > 5.6 && first < at))) {
    // Keep the sign and bearing. Step towards the entrance first,
    // then try a little further away on the checked camera line.
    const outline = game.footprints.get(idx)
    const limit = first > 5.6 ? first - 0.33 : Infinity
    const shifts = [-1, 1].flatMap((f) => Array.from({ length: 50 }, (_, i) => f * (0.41 + 0.26 * i)))
    for (const shift of shifts) {
      const r = at + shift
      if (r < 5.32 || r > Math.min(limit, at + 2.2, 18.46)) continue
      const u = Math.round((px + r * s) * 10) / 10,
        v = Math.round((pz + r * c) * 10) / 10
      if (!open(u, v) || !outline || polygon(u, v, outline, 1).distance < 1.92) continue
      game.x = u
      game.z = v
      clearViewpoint(game)
      if (game.x !== u || game.z !== v) continue
      h[8] = u
      h[9] = v
      moved.push(postal)
      break
    }
  }
  if (!open(h[8], h[9])) failed.push(postal)
  if (first <= Math.hypot(h[8] - px, h[9] - pz)) {
    blocked.push(postal)
    if (apply) h.length = 11
  }
}
console.log({
  addresses: homes.length,
  adjusted: moved.length,
  checked,
  blocked: blocked.length,
  tally,
  failed,
  open: checked - blocked.length,
})
assert(checked > 3000 && homes.length > 10000)
assert.equal(failed.length, 0, 'Obstructed postal arrival')
if (apply) writeFileSync('public/map/housing.bin', gzipSync(JSON.stringify(homes), { level: 9 }))
else assert.equal(blocked.length, 0, 'A shortcut has furniture blocking the entrance or exit')
