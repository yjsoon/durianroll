// node --import tsx tools/swarm/city-gaps/test.ts
// Reads only files in this repository. No browser, network or server.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { canTake, Game } from '../../../src/game'
import type { Item } from '../../../src/items'
import { specs } from '../../../src/props'
import { CityGaps, from, linkBay, pitch, tiles, unpack, type Bay } from '../../../src/swarm/city-gaps'
import { choose, clear, file, links, sparse, supplyAt } from './build'
import { bays } from './derive'
import { measure, sites, sizes } from './survey'
import { roll } from './towns'

const began = performance.now()
// The pack is exactly what the generator makes from the committed map.
const { packs, tally } = choose()
assert.equal(readFileSync(file, 'utf8'), JSON.stringify(packs, null, 0).replace(/","/g, '",\n"') + '\n', 'bays.json is stale')
assert.deepEqual(tiles().sort(), Object.keys(packs).sort())

// Each bay is the usual covered walkway on a surveyed linkway, clear of
// roads, buildings, crossings, rails, water and street furniture.
assert.equal(specs[38][0], 'Covered walkway')
assert.equal(specs[38][1], pitch)
const all: Bay[] = []
const ids = new Set<string>()
let rows = 0
for (const key of tiles()) {
  const [i, j] = key.split('_').map(Number)
  const surveyed = bays(links(key))
  const decoded = unpack(key)
  assert(decoded.length >= 2)
  let run = 0
  for (const [n, b] of decoded.entries()) {
    assert(!ids.has(b.id), 'duplicate ' + b.id)
    ids.add(b.id)
    assert(Math.floor(b.x / 2048) === i && Math.floor(b.z / 2048) === j, b.id + ' left its tile')
    assert(
      surveyed.some((c) => Math.hypot(c.x - b.x, c.z - b.z) < 0.3 && Math.abs(Math.sin(c.yaw - b.yaw)) < 0.01),
      b.id + ' is not on a surveyed linkway',
    )
    assert(clear(b), b.id + ' overlaps a road, building, rail, crossing or post')
    assert(supplyAt(b) < sparse + 2, b.id + ' stands where the street is already well furnished')
    // Rows are whole bays apart and at least two long.
    if (b.id.endsWith('/0')) {
      if (n) assert(run >= 2)
      run = 0
      rows++
    } else assert(Math.abs(Math.hypot(b.x - decoded[n - 1].x, b.z - decoded[n - 1].z) - pitch) < 1e-9)
    run++
  }
  assert(run >= 2)
  all.push(...decoded)
}
assert.equal(all.length, tally.chosen)
assert.equal(rows, tally.runs)
// No two roofs share a spot, across rows and tiles.
const spots = new Map<number, Bay[]>()
for (const b of all) {
  const u = Math.floor(b.x / 4),
    v = Math.floor(b.z / 4)
  for (let du = -1; du <= 1; du++)
    for (let dv = -1; dv <= 1; dv++)
      for (const o of spots.get((u + du) * 65536 + v + dv) ?? [])
        assert(Math.hypot(o.x - b.x, o.z - b.z) > 3.3, `${b.id} overlaps ${o.id}`)
  const k = u * 65536 + v
  if (!spots.has(k)) spots.set(k, [])
  spots.get(k)!.push(b)
}
const packBytes = gzipSync(readFileSync(file)).length,
  codeBytes = gzipSync(readFileSync('src/swarm/city-gaps/index.ts')).length
assert(packBytes < 24 * 1024 && codeBytes < 2048, 'download budget')

// The index: same items every time, nothing below 63 m, past 240 m or
// when off, and only the tiles around the durian stay decoded.
const busiest = Object.entries(packs).sort((a, b) => b[1].length - a[1].length)[0][0]
const home = unpack(busiest)[0]
const index = new CityGaps()
const first = index.around(home.x, home.z, from)
assert(first.length > 0 && first.every((t) => linkBay(t) && t.s === pitch && t.name === 'Covered walkway'))
assert.deepEqual(index.around(home.x, home.z, from), first)
assert.deepEqual(
  new CityGaps().around(home.x, home.z, from).map((t) => [t.id, t.x, t.z, t.yaw]),
  first.map((t) => [t.id, t.x, t.z, t.yaw]),
)
// Whenever a bay is offered it can be taken, so it never blocks a path.
assert(canTake(from, pitch))
assert.equal(index.around(home.x, home.z, from - 0.01).length, 0)
assert(index.around(home.x, home.z, 240).length > 0)
assert.equal(index.around(home.x, home.z, 240.1).length, 0)
CityGaps.enabled = false
assert.equal(index.around(home.x, home.z, 100).length, 0)
CityGaps.enabled = true
let held = 0,
  listed = 0
for (let lap = 0; lap < 20; lap++)
  for (const key of tiles()) {
    const [i, j] = key.split('_').map(Number)
    listed = Math.max(listed, index.around(i * 2048 + 1024, j * 2048 + 1024, 200).length)
    held = Math.max(held, index.size)
  }
assert(held <= 4200, `held ${held} items across the island`)
for (const d of [from - 1, 241]) {
  index.around(home.x, home.z, 200)
  assert(index.size > 0)
  index.around(home.x, home.z, d)
  assert.equal(index.size, 0, `items kept at ${d} m`)
}

// The rest needs the shared hooks in integrate.patch.
if (!('gaps' in new Game().pavements)) {
  console.log(
    `${tally.chosen} bays in ${tally.runs} rows; pack ${packBytes} B gzip, code ${codeBytes} B gzip. ` +
      'Pack and index passed. In-game checks NOT RUN: git apply tools/swarm/city-gaps/integrate.patch, then run this again.',
  )
  process.exit(0)
}

// The real contact rules. Stand a durian beside a row and hold forward:
// a fixture sets the start, the controls do the rest.
function approach(d: number, seconds = 4) {
  const g = new Game()
  const c = Math.cos(home.yaw),
    s = Math.sin(home.yaw),
    reach = d * 0.5 + 9
  Object.assign(g, { x: home.x - s * reach, z: home.z - c * reach, d, onDeck: false, cinematic: false, outing: true })
  g.yaw = Math.atan2(home.x - g.x, g.z - home.z)
  const taken: Item[] = [],
    bumped: string[] = []
  g.pickup = (t) => taken.push(t)
  g.bump = (t) => bumped.push(t.id)
  g.refresh([])
  const offered = g.items.filter(linkBay).length,
    others = g.items.length - offered
  const from = { x: g.x, z: g.z }
  for (let n = 0; n < seconds * 60; n++) {
    g.step(1 / 60, 0, 1)
    if (n % 20 === 0) g.refresh([])
  }
  return { g, taken, bumped, offered, others, travelled: Math.hypot(g.x - from.x, g.z - from.z) }
}
// Below 63 m the linkway is paint, as before: nothing to hit or take.
for (const d of [1.6, 3, 5.3, 19.2, from - 0.5]) {
  const small = approach(d, 8)
  assert(!small.offered && !small.g.items.some(linkBay) && !small.taken.length && !small.bumped.length, `a bay met a ${d} m durian`)
  // Straight across the row and three metres out the far side.
  assert(small.travelled > d * 0.5 + 12, `a ${d} m durian stopped after ${small.travelled.toFixed(1)} m`)
}
// From 63 m it takes the row without a bump, through the 150 m line too.
for (const d of [from, 100, 149, 151, 200, 239]) {
  const big = approach(d)
  assert(big.offered > 0, `no bays listed at ${d} m`)
  assert(big.g.taken.has(home.id) && big.taken.every(linkBay) && !big.bumped.length, `the row stayed at ${d} m`)
  if (d >= 150) assert.equal(big.others, 0)
}
const tooLarge = approach(241)
assert.equal(tooLarge.offered + tooLarge.others + tooLarge.taken.length, 0)
// A list left over from below 150 m offers nothing but bays afterwards.
const stale = approach(149, 0.1)
stale.g.items = [{ ...stale.g.items.find(linkBay)!, id: 'left-over', k: 20, s: 8, x: stale.g.x, z: stale.g.z }]
stale.g.d = 151
stale.g.step(1 / 60, 0, 1)
assert(!stale.g.taken.has('left-over'))

// The lists the real game builds at twelve town and shop streets.
const readings = await measure()
const at = (d: number) => readings.filter((r) => r.d === d)
const sum = (d: number, f: (r: (typeof readings)[number]) => number) => at(d).reduce((n, r) => n + f(r), 0)
console.log('Loose pickups within 150 m at 12 centres, before → after (bays); centres with none')
for (const d of sizes)
  console.log(
    `${String(d).padStart(4)} m  ${sum(d, (r) => r.before.loose)} → ${sum(d, (r) => r.after.loose)} (${sum(d, (r) => r.after.bays)})  ${at(d).filter((r) => !r.before.loose).length} → ${at(d).filter((r) => !r.after.loose).length}`,
  )
for (const r of readings) {
  // Everything else on offer is untouched, and no bay shows below 63 m.
  assert.equal(r.after.list - r.after.bays, r.before.list)
  assert.equal(r.after.blocks, r.before.blocks)
  assert.equal(r.after.loose - r.before.loose, r.after.bays)
  if (r.d < from) assert.equal(r.after.bays, 0)
}
for (const d of [151, 200, 239]) {
  assert.equal(at(d).filter((r) => !r.before.loose).length, sites.length, 'the gap this closes has gone')
  assert(at(d).filter((r) => r.after.loose > 0).length >= 10, `too few centres gained a list at ${d} m`)
}
assert.equal(sum(241, (r) => r.after.bays), 0)

// Two real rolls around a town centre, roofs off then on, and on again.
let waits = ''
for (const name of ['Punggol', 'Bedok Central']) {
  const [site, lat, lon] = sites.find((s) => s[0] === name)!
  const off = await roll(site, lat, lon, false),
    on = await roll(site, lat, lon, true),
    again = await roll(site, lat, lon, true)
  assert.deepEqual({ ...again, updateP95: 0 }, { ...on, updateP95: 0 }, 'the same roll differed')
  assert.equal(off.bays, 0)
  assert(on.stalls === 0 && off.stalls === 0)
  assert(on.band.bays >= 20 && on.band.picks >= off.band.picks + 20 && on.band.wait <= off.band.wait + 1e-6)
  waits += `${name}: ${off.band.picks} → ${on.band.picks} pickups from 150 to 240 m, longest wait ${off.band.wait} → ${on.band.wait} s. `
}
console.log(waits)
console.log(
  `${tally.chosen} bays in ${tally.runs} rows on ${Object.keys(packs).length} tiles, ${tally.metres} m of roof from ${tally.rings} surveyed outlines; ` +
    `${tally.blocked} blocked, ${tally.supplied} already furnished, ${tally.lone} lone. ` +
    `Pack ${packBytes} B gzip, code ${codeBytes} B gzip. At most ${listed} listed and ${held} held. ` +
    `Passed in ${((performance.now() - began) / 1000).toFixed(0)} s`,
)
