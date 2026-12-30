/** Test both approaches and all six stops on the rejoined streets. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { coveredRoads, stitchRoutes } from './src/covered-roads'
import { Traffic, type Network } from './src/traffic'
import { saves, readRoll } from './src/saves'
import { Game } from './src/game'
import { advance, position } from './src/motion'
const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
const source: Network = read('life'),
  traffic = new Traffic(source)
assert.equal(stitchRoutes(traffic.data), traffic.data)
const stops: string[] = []
let cars = 0
for (const {
  before,
  after,
  street,
  lanes,
  path: [x, z, u, v],
} of coveredRoads) {
  const { path, objects } = traffic.street(before)
  assert.equal(traffic.street(after).objects.length, 0)
  assert(path.length > 780)
  assert.equal(traffic.nearest((x + u) / 2, (z + v) / 2, 0.3), street)
  assert(source.roads[after][3].length > 0)
  const i = path.line.findIndex((q, i) => i % 2 === 0 && q === x && path.line[i + 1] === z)
  assert(i > 0 && i < path.line.length - 4)
  const start = path.distance[i / 2],
    end = path.distance[i / 2 + 1]
  assert.equal(path.line[i + 2], u)
  assert.equal(path.line[i + 3], v)
  for (const id of [before, after]) {
    const road = source.roads[id]
    for (const [dist, code] of road[4]) {
      const origin = new Traffic({ ...source, roads: [road] }).street(0).path
      const initial = { x: 0, z: 0, yaw: 0 },
        now = { ...initial }
      position(origin, dist, initial)
      const [here] = traffic.stopServices.get(code)!
      assert.equal(here.street, before)
      position(path, here.station[0], now)
      assert(Math.hypot(initial.x - now.x, initial.z - now.z) < 0.001)
      stops.push(code)
    }
  }
  const actors = objects.filter((o) => o.motion && o.motion.road === before)
  assert(actors.length > 12)
  for (const it of actors) {
    const m = it.motion!,
      player = { x: 0, z: 0, d: 0.6 }
    const entry =
      (start + (m.dwell ?? 0) * (m.halts?.filter((d) => d < start).length ?? 0) - m.offset) / m.speed
    for (let f = -12; f <= ((end - start) / m.speed) * 30 + 12; f++) {
      const a = it.x,
        b = it.z
      advance(it, entry + f / 30, 0, player)
      assert.equal(m.fade, 1)
      if (f > -12) assert(Math.hypot(a - it.x, b - it.z) < 0.5, street + ' discontinuity')
      const side = Math.abs((it.x - x) * (v - z) - (it.z - z) * (u - x)) / (end - start)
      assert(side + 1.21 < lanes * 1.7, street + ' wide of road')
    }
    cars++
  }
}
assert.equal(stops.length, 6)
console.log(
  cars,
  'vehicles travelled through four directed underpasses without fading,',
  stops.length,
  'unchanged stop positions',
)

// The same deck previously had two generic overpass pickups.
for (const ids of [[481532589], [481532592], [481532589, 481532592]]) {
  const old = ids.map((id) => ({
    k: 61,
    id: 'overpass/w' + id,
    idx: id === 481532589 ? 421 : 422,
    yaw: 0,
    s: 67.3,
    name: 'Overhead bridge',
  }))
  saves.setItem(
    'testEco',
    JSON.stringify({
      x: 0,
      z: 0,
      d: 360,
      count: ids.length,
      elapsed: 10,
      yaw: 0,
      taken: old.map((it) => it.id),
      finds: old,
      sticky: old.map((item) => ({ item, s: 0.91, d: 350, p: [0, 1, 0], q: [0, 0, 0, 1] })),
    }),
  )
  const legacy = readRoll('testEco', new Game())!
  assert.deepEqual(legacy.taken, ['overpass/w502258427'])
  assert.equal(legacy.sticky.length, 1)
  assert.equal(legacy.sticky[0].item.name, 'Eco-Link@BKE')
  assert.equal(legacy.finds.length, 1)
  assert.equal(legacy.finds[0].id, legacy.sticky[0].item.id)
  saves.removeItem('testEco')
}
console.log('All three legacy BKE inventories keep the correct planted bridge and souvenir.')
