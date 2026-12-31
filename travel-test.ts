/** Exercise the live loader protocol with disk tiles, asynchronous replies,
 * repeated jumps and no browser. Catch stale callbacks and unbounded caches. */
import './tiles-test'
import * as T from 'three'
import { createCanvas } from '@napi-rs/canvas'
import { Game, canTake, spots } from './src/game'
import { directory, stopView } from './src/bus-stops'
import sites from './src/arrivals.json'
import { landmarksForTrips, landingPlace } from './src/visits'
import { start, heading } from './src/market'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
const inflight = new Set<string>()
const streetKeys = JSON.parse(readFileSync('public/map/streets/index.json', 'utf8'))
const overview = read('overview')
assert.deepEqual(streetKeys, JSON.parse(readFileSync('src/street-files.json', 'utf8')))
for (const key of streetKeys) assert(overview.chunks.includes(key))
class Worker {
  onmessage: any
  postMessage(name: string) {
    assert(!inflight.has(name), 'duplicate ' + name)
    inflight.add(name)
    setImmediate(() => {
      inflight.delete(name)
      this.onmessage({ data: { name, data: read(name) } })
    })
  }
}
Object.assign(globalThis, { Worker, document: { createElement: () => createCanvas(8, 8) } })
const { IslandMap } = await import('./src/map')
const g = new Game(),
  scene = new T.Scene(),
  map = new IslandMap(scene, g, overview, read('sky').sky)
await map.init()
const ways = directory(g.traffic!, g)
assert.equal(ways.length, g.traffic!.data.stops.length)
assert(ways.length > 3000)
assert(
  ways
    .find((a) => a.code === '10141')
    ?.routes.split(' ')
    .includes('123M'),
)
assert(
  ways
    .find((a) => a.code === '03509')
    ?.routes.split(' ')
    .includes('518'),
)
const places = spots.concat([spots[4], spots[15], spots[19], spots[0]])
let largest = 0,
  detailed = 0,
  maxItems = 0,
  maxHeap = 0,
  count = 0
async function arrive(x: number, z: number, exact = false) {
  const requested = Math.floor(x / 2048) + '_' + Math.floor(z / 2048)
  await Promise.all([map.request(requested), map.jump(x, z, exact)])
  const key = Math.floor(g.x / 2048) + '_' + Math.floor(g.z / 2048)
  while (inflight.size) await new Promise<void>((resolve) => setImmediate(resolve))
  map.update(++count)
  largest = Math.max(largest, map.chunks.size)
  detailed = Math.max(detailed, map.survey.loaded.size)
  maxItems = Math.max(maxItems, g.items.length)
  maxHeap = Math.max(maxHeap, process.memoryUsage().heapUsed / 1048576)
  assert.equal(map.pending.size, 0)
  assert.equal(map.plannedStreets.size, 0)
  assert(Number.isFinite(g.x) && Number.isFinite(g.z))
  assert.equal(new Set(g.items.map((a) => a.id)).size, g.items.length, 'duplicate ID')
  if (streetKeys.includes(key)) assert(map.survey.loaded.has(key), 'Missing survey ' + key)
  if (g.indoors) assert.equal(x, start.x)
  const live = new Set<number>()
  for (const d of map.chunks.values()) for (const b of d.b) live.add(b[4])
  for (const id of g.footprints.keys()) assert(live.has(id), 'old footprint ' + id)
  assert(map.survey.loaded.size <= 16 && map.chunks.size <= 16)
}
for (const [title, x, z] of places) {
  await arrive(x, z)
  const pickups = g.items.filter(
    (i) => i.k >= 0 && canTake(g.d, i.s) && !!i.indoor === g.indoors && !g.taken.has(i.id),
  )
  const nearest = Math.min(...pickups.map((i) => Math.hypot(i.x - g.x, i.z - g.z)))
  assert(nearest < 2, title + ' nearest ' + nearest)
}
const expected = spots.slice(1).map(([n, x, z]) => [x, z, n] as const)
const trips = landmarksForTrips(g.mrt!).map((t) => [...landingPlace(t), t.name] as const)
expected.push(...trips.slice(0, 19))
expected.push(
  ...g
    .traffic!.data.centres.filter((p) => p[2] !== 'Tiong Bahru Market')
    .map(([x, z, n]) => [x, z, n] as const),
)
expected.push(...trips.slice(19))
assert.equal(sites.length, expected.length)
assert.equal(expected[485][2], 'Jelutong Tower', 'reserve visits must preserve every earlier save ID')
assert.equal(expected[468][2], 'Faber Peak', 'cable visits must follow the first 468 picnic IDs')
assert.equal(expected[461][2], 'Afro Asia Building', 'Shenton trips must follow the first 461 picnic IDs')
assert.equal(new Set(sites.map(([u, v]) => u + ',' + v)).size, expected.length, 'distinct destinations')
const failed: string[] = []
for (const [n, [x, z, name]] of expected.entries()) {
  const [u, v, bx, bz, yaw] = sites[n]
  assert(x === u && z === v, 'outdated arrival ' + name)
  await arrive(x, z)
  assert(g.x === bx && g.z === bz && g.yaw === yaw, name + ' spawn')
  const items = g.items.filter((t) => t.id.startsWith('visit' + n + '/'))
  assert(items.length >= 6, name + ' supplies')
  if (name === 'Jelutong Tower') {
    assert.equal(g.pavements.forest.place(bx, bz), 'Sime Track')
    assert(items.every((it) => it.k >= 115 && it.k <= 117 && g.pavements.forest.onPath(it.x, it.z)))
  }
  for (const it of items) assert(g.traffic!.verge.allows(it), 'road overlap ' + name + ' ' + it.name)
  for (let i = 0; i < 145; i++) g.step(1 / 60, 0, 1)
  const snacks = items.filter((t) => g.taken.has(t.id))
  if (snacks.length < 3) failed.push(name + ' ' + snacks.length + ' pickups')
  g.taken.clear()
  g.count = 0
  g.d = 0.6
  g.moving = false
  g.elapsed = 0
  g.bank = 0
  g.book.clear()
  g.vx = g.vz = 0
}
console.log('All walking arrivals', expected.length, 'failed', failed)
assert.equal(failed.length, 0)
for (const target of ways.filter((d) => d.pin)) {
  const { x, z, yaw, wait } = stopView(g.traffic!, g, target)
  g.streetTime += wait
  await arrive(x, z, true)
  g.yaw = yaw
  for (let i = 0; i < 144; i++) g.step(1 / 60, 0, 0)
  const { route, dest } = target.service
  assert(
    g.items.some(
      (i) => i.route === route && i.dest === dest && Math.hypot(i.x - target.x, i.z - target.z) < 12,
    ),
    target.name,
  )
  const camera = new T.Vector3(g.x - Math.sin(yaw) * 2.2, 1, g.z + Math.cos(yaw) * 2.2)
  let opening = false,
    alighted = false,
    boarded = false,
    closed = false
  for (let i = 0; i < 310; i++) {
    g.step(1 / 60, 0, 0)
    if (i % 6) continue
    map.actors.update(g, camera)
    const q = map.actors.passengers.active.get('stop' + target.code)
    assert(q, 'Missing bus shelter ' + target.code)
    if (q.boarding) {
      opening = true
      alighted ||= q.exit.visible && q.exit.position.z > 0.35
      assert(map.actors.doors.mesh.count >= 4, 'missing animated leaves')
      if (!q.line.visible && q.left > g.streetTime) boarded = true
    } else if (boarded) closed = true
  }
  assert(
    opening && boarded && alighted && closed,
    'Stop ' + target.code + ' doors ' + [opening, boarded, closed],
  )
  console.log('Stopped, boarded and departed', route, dest, target.code)
  assert.equal(g.elapsed, 0)
}
await arrive(start.x, start.z)
g.yaw = heading
assert(g.indoors)
for (let i = 0; i < 300; i++) g.step(1 / 60, 0, 1)
assert(g.count > 4)
console.log(
  'Verified jumps, stops and return to market',
  count,
  'maximum chunks',
  largest,
  'surveys',
  detailed,
  'active items',
  maxItems,
  'peak sampled heap MiB',
  Math.round(maxHeap),
)
