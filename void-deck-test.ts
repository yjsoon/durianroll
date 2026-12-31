/** Exhaustive centreline and prop checks, plus rolling trials at street scale. */
import { isCat } from './src/neighbours'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { Housing, type Flat } from './src/housing'
import { Game, marketSites, ring, type Chunk } from './src/game'
import { blockDestination } from './src/atlas-view'
import { clearViewpoint } from './src/location'
import { deckContacts, deckLimit, soffit } from './src/void-deck'
import { floorAt } from './src/actors'
import { box, polygon } from './src/contact'
import { place } from './src/guide'
const load = (k: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + k + '.bin')).toString())
const g = new Game(),
  world = load('overview')
const chunks: Chunk[] = world.chunks.map(load)
g.housing = new Housing(load('housing'))
g.configure(world, load('sky').sky, marketSites())
const shops = new Set<number>(load('shops').map((s: number[]) => s[0]))
for (const tile of chunks) {
  for (const [, , , outline, i] of tile.b) if (!g.omitted.has(i)) g.footprints.set(i, ring(outline))
}
g.onDeck = false
g.d = 0.85
let count = 0,
  samples = 0,
  total = 0,
  nPiers = 0
const ids = new Set<string>()
const badPositions: unknown[] = []
let clipped = 0,
  columns = 0,
  minGap = Infinity
const records: Flat[] = []
for (const row of g.housing.rows) {
  const [i, , , , floors, year, , , , , , len] = row
  const deck = g.deck(i)
  if (!len) {
    assert(!deck)
    continue
  }
  records.push(row)
  assert(year >= 1971 && floors >= 6 && len >= 9.6 && len <= 92 && !shops.has(i))
  const outline = g.footprints.get(i)!
  assert(deck && deck === g.deck(i))
  assert(blockDestination(row, g)!.note!.includes('Open void deck'))
  assert.equal(deck.piers.filter((p) => p.lift).length, 1)
  assert(deck.goods.some((t) => t.id.startsWith('vd' + i + '/') && isCat(t.k) && t.motion))
  assert(deck.goods.some((t) => t.k === -4 && t.motion))
  for (const t of deck.goods) {
    assert(!ids.has(t.id))
    ids.add(t.id)
    assert(floorAt(t) >= 0.075 && floorAt(t) <= 0.1)
    if (t.motion) continue
    if (polygon(t.x, t.z, outline, 0).distance >= 0) {
      clipped++
      if (badPositions.length < 5) badPositions.push([i, t.id, t.k, 'off floor'])
    }
    for (const p of deck.piers) {
      const q = box(t.x, t.z, p.x, p.z, p.a, p.w, p.d, soffit)
      if (q.distance < Math.min(0.23, t.r * 0.85)) {
        if (badPositions.length < 5) badPositions.push([i, t.id, t.k, 'pier', q.distance.toFixed(2)])
        columns++
      }
    }
  }
  // The entire middle aisle has space for the largest legal durian.
  for (let v = -0.45; v < len + 0.52; v += 0.45) {
    const [x, z] = deck.point(0, v)
    deckContacts(deck, x, z, 2.5, (h) => {
      minGap = Math.min(minGap, h.distance)
      assert(h.distance > deckLimit * 0.5)
    })
    samples++
  }
  count++
  total += len
  nPiers += deck.piers.length
}
console.log(
  count,
  'decks,',
  samples,
  'centreline probes,',
  Math.round(total),
  'm,',
  nPiers,
  'columns and lift cores,',
  ids.size,
  'unique IDs',
)
console.log(
  'Outside footprint',
  clipped,
  'column overlaps',
  columns,
  'minimum centreline clearance',
  minGap.toFixed(2),
  JSON.stringify(badPositions),
)
assert(count > 3000 && isFinite(minGap))
const through = (home: Flat, d: number, bank = 0) => {
  const deck = g.deck(home[0])!
  const outline = g.footprints.get(home[0])!
  g.taken.clear()
  g.x = home[8]
  g.z = home[9]
  g.yaw = -home[10]
  g.vx = g.vz = g.roof = g.elapsed = 0
  g.d = d
  g.bank = 0
  g.underBlock = undefined
  g.moving = false
  g.items = deck.goods
  g.streetTime = 0
  let inside = false
  const center = deck.point(0, deck.distance + 0.48)
  const along = () => (g.x - center[0]) * Math.sin(g.yaw) - (g.z - center[1]) * Math.cos(g.yaw)
  const initial = g.count
  for (let n = 0; n < 3700; n++) {
    if (bank > 0 && n === 0) {
      ;[g.x, g.z] = deck.point(0, 1.38)
      g.bank = bank
    }
    g.step(1 / 60, 0, 1, true)
    if (g.underBlock) {
      assert.equal(g.underBlock.home[0], home[0])
      if (!inside) assert(place(g).includes('Void deck'), home[3] + ' at ' + place(g))
      inside = true
      assert(g.d + g.roof <= deckLimit + 1e-5, home[3] + ' exceeded the ceiling ' + g.d + ' ' + g.roof)
    }
    if (d > deckLimit) {
      if (n > 420) break
    } else if (along() > 1.35 && !g.underBlock) break
  }
  if (d > deckLimit) {
    assert(!inside)
    assert(polygon(g.x, g.z, outline, 0).distance >= d * 0.477, home[3] + ' passed through a wall')
    return
  }
  assert(inside && along() > 1.35, home[3] + ' did not exit at ' + d + ' m, remaining ' + along().toFixed(3))
  assert(!g.underBlock, home[3] + ' did not clear wing, ' + along())
  if (bank > 0) {
    assert(g.d > deckLimit)
    return
  }
  assert(g.count > initial)
}
for (const code of ['521619', '310174', '560231', '163006']) {
  const f = g.housing.byPostal.get(code)!
  for (const d of [0.6, 0.85, 1.35, 2.25, 2.5, 2.7, 4.3]) through(f, d)
  through(f, 2.49, 1.1)
  const t = g.deck(f[0])!.piers[0]
  g.d = 0.85
  g.x = t.x
  g.z = t.z
  clearViewpoint(g)
  assert(box(g.x, g.z, t.x, t.z, t.a, t.w, t.d, soffit).distance > 0.42)
}
g.d = 0.85
g.underBlock = undefined
for (const code of ['510255', '521619']) {
  const f = g.housing.byPostal.get(code)!
  g.x = f[8]
  g.z = f[9]
  assert.notEqual(place(g), 'Changi Airport', code)
}
g.x = 14893
g.z = -8314
assert.equal(place(g), 'Changi Airport')
let tours = 0
for (let i = 0; i < records.length; i += process.argv.includes('--all') ? 1 : 137) {
  through(records[i], 0.85)
  if (++tours % 500 === 0) console.log(tours, 'clear routes')
}
console.log(tours, 'rolling tours passed')
assert.equal(clipped + columns, 0)
console.log('Entry, growth banking, exit, lift clearance and size rejection passed')
