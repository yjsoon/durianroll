import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { aboveWater, type Street } from './src/bay-paths'
import { PassageIndex, type Chunk } from './src/game'
import { boardwalk } from './src/marina-shore'
import { lotusPools } from './src/lotus-pools'
import { Shore } from './src/water'

const roads = new PassageIndex()
// An 8 m carriageway, 1.18 m verge and 0.5 m overlap at each end.
// Rotating the rectangle must not add a semicircle into the water.
roads.add([[8, 'bridge', [0, 1, 6, 9]]], 'road')
for (const side of [-1, 1]) {
  const at = (distance: number) => roads.has(3 + side * distance * 0.8, 5 - side * distance * 0.6)
  assert(at(5.17) && !at(5.19))
}
assert(roads.has(6.294, 9.392) && !roads.has(6.306, 9.408))
// A right-angle bend has a mitred corner and square ends. Both
// sources share a cell. Unloading either must preserve the other.
const bend: Street = [6, 'footway', [0, 0, 10, 0, 10, 10]]
bend.foot = 1
roads.add([bend], 'walk')
roads.remove('road')
assert(!roads.has(3, 5))
assert(roads.has(12.99, -2.99) && !roads.has(13.01, -2.99))
assert(!roads.has(-0.01, 0))
roads.remove('walk')
assert.equal(roads.cells.size, 0)

const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
const shore = new Shore(read('overview'), lotusPools)
const taken = new Set<string>()
const afloat = (x: number, z: number) => shore.wet(x, z, taken) && !boardwalk(x, z) && !roads.has(x, z)
const elevated: Street[] = []
for (const key of ['0_-1', '-1_-1']) {
  const { r } = read(key) as Chunk
  roads.add(r, key)
  elevated.push(...r.filter(aboveWater))
}
// Sweep across the lanes, median and both pavements inside each rail.
for (const [z, left, right] of [
  [-300, 522.72, 558.83],
  [-230, 520.68, 556.81],
  [-300, -235.46, -193.58],
  [-355, -225.71, -183.99],
]) {
  for (let x = left + 0.12; x < right - 0.12; x += 0.05)
    assert(!afloat(x, z), 'gap in bridge at ' + x + ',' + z)
  assert(afloat(left - 0.15, z) && afloat(right + 0.15, z), 'dry beyond railing')
}
// A separate bridge overhead should leave an uninterrupted channel.
assert.equal(elevated.length, 16)
for (const [, name, line] of elevated) {
  for (let i = 2; i < line.length; i += 2) {
    const x = (line[i - 2] + line[i]) / 2,
      z = (line[i - 1] + line[i + 1]) / 2
    if (shore.wet(x, z, taken)) assert(afloat(x, z), 'dry under ' + name)
  }
}
for (const [x, z] of [
  [409.3, -195.44],
  [355, -194.18],
]) {
  assert(!afloat(x, z + 0.06) && afloat(x, z - 0.06), 'timber edge')
}
assert(!afloat(468.8, -179) && afloat(468.92, -179), 'pontoon')
assert(!afloat(-162.42, -204) && afloat(-162.32, -204), 'Merlion jet')
assert(afloat(368.4, -163) && afloat(399.2, -143) && afloat(419.6, -150), 'lotus pools')
console.log('Street edges, curved walkway, both quays, bridge decks and 16 raised spans passed')
