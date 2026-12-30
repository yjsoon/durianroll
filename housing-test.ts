import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { Housing, setFlatHeights, flatName, blockId } from './src/housing'
import { Game, ring, marketSites, requirement, type Chunk, type Sky } from './src/game'
import { blockDestination } from './src/atlas-view'
import { clearViewpoint } from './src/location'
import { label, caption } from './src/guide'
import { polygon } from './src/contact'
import corrections from './src/flat-heights.json'
const load = (name: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + name + '.bin')).toString())
const g = new Game(),
  world = load('overview'),
  sky: Sky[] = load('sky').sky
const homes = new Housing(load('housing'))
const { rows } = homes
assert.equal(rows.length, homes.byIndex.size)
assert.equal(rows.length, homes.byPostal.size)
assert(rows.length > 10000)
assert.equal(new Set(rows.map((r) => flatName(r))).size, rows.length)
for (const [i, x, z, base, h] of corrections) {
  const b = sky[i],
    floors = homes.byIndex.get(i)?.[4]
  assert(b && b[0] === x && b[1] === z && b[4] === base)
  if (floors) {
    assert(floors >= 4 && (base / floors < 2.4 || base / floors > 4.85))
    assert.equal(h, floors * 3 + 1.5)
  }
}
const [entry, x, z, h] = corrections[0]
const moved: Sky[] = []
moved[entry] = [x + 2, z, 20, 40, h, 20, 40, 0]
setFlatHeights(moved)
assert.equal(moved[entry][4], h)
g.configure(world, sky, marketSites())
g.housing = homes
for (const [i, , , , height] of corrections) assert.equal(g.building(i).height, height)
assert.equal(g.building(118780).height, 49.5)
for (const key of world.chunks) {
  const tile: Chunk = load(key)
  for (const [, , , outline, i] of tile.b) {
    if (!g.omitted.has(i) && outline.length >= 6) g.footprints.set(i, ring(outline))
  }
}
g.onDeck = false
g.d = 0.85
let closest = Infinity,
  singles = 0
for (const row of rows) {
  const [i, number, street, postal, floors, year, x, z, bx, bz, angle] = row
  assert.match(postal, /^\d{6}$/)
  assert.equal(homes.matches(postal)[0], row)
  assert.equal(homes.byIndex.get(i), row)
  assert(Number.isInteger(floors) && floors > 0 && year >= 1930)
  const site = blockDestination(row, g)!
  assert(site && site.id === blockId(i) && site.kind === 'block', postal)
  assert(world.chunks.includes(Math.floor(bx / 2048) + '_' + Math.floor(bz / 2048)), postal)
  assert.equal(site.yaw, -angle)
  assert.deepEqual(site.landing, [bx, bz])
  assert(site.note!.includes(postal) && site.note!.includes(String(year)))
  const range = Math.hypot(x - bx, z - bz)
  assert(
    range > 5.2 && range < 19 && (bx - x) * Math.sin(angle) + (bz - z) * Math.cos(angle) > range - 0.005,
    postal,
  )
  const t = g.omitted.has(i) ? g.special.find((t) => t.id === site.id)! : g.building(i)
  assert(t && t.id === site.id && site.note!.includes(requirement(4 * t.s)), postal)
  g.d = 4 * t.s - 0.001
  assert(!g.eligible(t))
  g.d = 4 * t.s
  assert(g.eligible(t))
  if (!g.omitted.has(i)) {
    assert.equal(label(t), 'Blk ' + number)
    assert.equal(caption(t), street + ' · ' + year)
    const outline = g.footprints.get(i)!
    const wall = polygon(x, z, outline, t.height!)
    assert(Math.abs(wall.distance) < 0.082, postal + ' sign is off the building')
    const sep = polygon(bx, bz, outline, t.height!).distance
    closest = Math.min(closest, sep)
    assert(sep > 1.8, postal)
  } else singles++
  g.d = 0.85
  g.x = bx
  g.z = bz
  g.yaw = -angle
  clearViewpoint(g)
  assert.equal(g.x, bx, postal + ' obstructed')
  assert.equal(g.z, bz, postal + ' obstructed')
}
assert.equal(singles, 2)
for (const [query, code] of [
  ['HDB block 619a Tampines St. 61', '521619'],
  ['Tampines St 61 619a', '521619'],
  ['Singapore 521619', '521619'],
  ['BLK71 SENG POH RD', '160071'],
  ['Blk 58 Seng Poh Road', '160058'],
  ['17 Tiong Bahru', '163017'],
  ['6 St Georges Lane', '320006'],
  ['231 AMK Ave 3', '560231'],
  ['174 lor 1 tpy', '310174'],
]) {
  const result = homes.matches(query)
  assert.equal(result.length, 1, query)
  assert.equal(result[0][3], code)
}
for (const [query, name] of [
  ['Tampines St 61', 'Tampines Street 61'],
  ['Lorong 1 Toa Payoh', 'Lorong 1 Toa Payoh'],
]) {
  assert.deepEqual(
    homes.matches(query),
    rows.filter((t) => t[2] === name),
  )
}
assert.equal(homes.matches('000000').length, 0)
for (const id of ['160071', '521619']) {
  const row = homes.byPostal.get(id)!
  g.taken.add(blockId(row[0]))
  const t = blockDestination(row, g)!
  assert(t.note!.includes('Collected') && !t.id)
}
console.log(
  rows.length,
  'blocks,',
  new Set(rows.map((row) => row[2])).size,
  'streets,',
  corrections.length,
  'height corrections and',
  singles,
  'conserved models',
)
console.log(
  'All postal lookups, sight bearings, arrival positions and size gates checked. Minimum distance to matched generic block',
  closest.toFixed(2),
  'm',
)
