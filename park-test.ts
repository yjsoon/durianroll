// Load the same map as the game, with the tile worker reading from disk.
// Check each selected approach, not just the centre of each parcel.
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Scene } from 'three'
import { finishTiles } from './tiles-test'
import { Game } from './src/game'
import { clearViewpoint } from './src/location'
import { findPark, parkName, parkVisits } from './src/parks'
import areas from './src/parks.json'
import { roadLink } from './src/road-directory'
import { place } from './src/guide'
const read = (name: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + name + '.bin')).toString())
class DiskWorker {
  onmessage: any
  postMessage(name: string) {
    this.onmessage({ data: { name, data: read(name) } })
  }
}
Object.assign(globalThis, { Worker: DiskWorker, document: { createElement: () => createCanvas(8, 8) } })
const { IslandMap } = await import('./src/map')
const g = new Game(),
  map = new IslandMap(new Scene(), g, read('overview'), read('sky').sky)
await map.init()
g.outing = true
g.quick = g.countdown = g.cinematic = false
let tick = 0
assert.equal(parkVisits.length, 73)
assert.equal(new Set(parkVisits.map((p) => p.name)).size, parkVisits.length)
assert.equal(areas.length, 77)
assert.equal(parkName(-891.27, -8534.58), 'Bishan–Ang Mo Kio Park')
assert.equal(parkName(-2321.38, -2029.5), undefined)
assert.equal(findPark('Bishan-Ang Mo Kio Park')?.name, 'Bishan–Ang Mo Kio Park')
for (const bad of [null, '', 'constructor', 'toString', '__proto__', 'Garden']) assert(!findPark(bad))
for (const [x, z, d, label] of [
  [369.83, -195.32, 3.45, 'Bayfront'],
  [-891.27, -8534.58, 3.88, 'Bishan–Ang Mo Kio Park'],
] as const) {
  g.d = d
  await map.jump(x, z, true)
  assert.equal(place(g), label)
}
let count = 0,
  latest = 0,
  least = Infinity
const names = new Set<string>()
for (const park of parkVisits) {
  const { x, z, name, yaw } = park
  const link = new URL(roadLink('https://example.org/?walk=dogs#x', { x, z, name, yaw, kind: 'park' })!)
  assert.equal(link.searchParams.size, 1)
  assert.equal(link.hash, '')
  assert.equal(findPark(link.searchParams.get('park')), park)
  g.count = g.elapsed = g.bank = g.streetTime = g.points = g.vx = g.vz = 0
  g.traction.momentum = 0
  g.moving = false
  g.book.clear()
  g.taken.clear()
  g.d = park.d
  g.yaw = yaw
  await map.jump(x, z, true)
  clearViewpoint(g)
  for (let i = 0; i < 2; i++) {
    await finishTiles()
    map.update(tick++)
  }
  const shift = Math.hypot(g.x - x, g.z - z)
  assert(shift < 0.4, name + ' starts ' + shift + ' m from its pin')
  assert.equal(parkName(g.x, g.z), name)
  const label = place(g)
  assert.equal(label, g.pavements.forest.place(g.x, g.z) ?? name)
  let first = -1
  for (let i = 0; i < 120; i++) {
    g.step(1 / 60, 0, 1)
    if (i % 6 === 0) {
      map.update((tick += 0.1))
      await finishTiles()
    }
    if (g.count && first < 0) first = i + 1
  }
  const along = (g.x - x) * Math.sin(yaw) - (g.z - z) * Math.cos(yaw)
  assert(along > 2.22, name + ' advanced ' + along + ' m')
  assert(
    g.count >= 2 && first <= 80,
    name + ' first group gave ' + g.count + ' items after ' + first + ' frames',
  )
  for (const k of g.book.keys()) names.add(k)
  latest = Math.max(latest, first / 60)
  least = Math.min(least, along)
  count += g.count
}
console.log(
  parkVisits.length,
  'park visits,',
  count,
  'first pickups,',
  names.size,
  'types. Latest first pickup',
  latest.toFixed(2) + 's, shortest distance',
  least.toFixed(2) + 'm',
)
