/** Run entire through lanes at game speed, including red lights, a player
 * blocking one lane, the passing bus and a collected vehicle. */
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { Game } from './src/game'
import { Traffic } from './src/traffic'
import { laneData, moveTraffic } from './src/lanes'
import { type Item } from './src/items'
import { position } from './src/motion'
import { carDimensions, roadVehicle } from './src/fleet'
const network = JSON.parse(gunzipSync(readFileSync('public/map/life.bin')).toString())
const traffic = new Traffic(network, JSON.parse(gunzipSync(readFileSync('public/map/turns.bin')).toString()))
const player = { x: 0, z: 0, d: 1.25, yaw: 0, taken: new Set<string>() }

function overlaps(a: Item, b: Item) {
  const x = a.x - b.x,
    z = a.z - b.z
  const r = (a.s + b.s) * 0.5 + 0.36
  if (x * x + z * z > r * r) return false
  const ha = a.s / 2,
    hb = b.s / 2
  const waist = (it: Item) => (it.k === 19 ? 1.29 : it.k === 21 ? 1 : carDimensions(it.k)[0] / 2)
  const wa = waist(a),
    wb = waist(b)
  const u = Math.abs(Math.sin(a.yaw - b.yaw)),
    v = Math.abs(Math.cos(a.yaw - b.yaw))
  const sa = Math.sin(a.yaw),
    ca = Math.cos(a.yaw),
    sb = Math.sin(b.yaw),
    cb = Math.cos(b.yaw)
  return (
    Math.abs(x * ca - z * sa) < ha + hb * v + wb * u &&
    Math.abs(x * sa + z * ca) < wa + hb * u + wb * v &&
    Math.abs(x * cb - z * sb) < hb + ha * v + wa * u &&
    Math.abs(x * sb + z * cb) < wb + ha * u + wa * v
  )
}
let count = 0,
  paths = 0,
  queues = 0,
  minGap = 1e4
const failed = new Set<number>()
const hits = new Set<string>()
for (const key in laneData) {
  const id = Number(key)
  const [name, , oneWay] = traffic.data.roads[id]
  assert(oneWay)
  const { objects } = traffic.street(id)
  const cars = objects.filter((it) => roadVehicle(it.k) && it.motion)
  const through = cars.filter((it) => it.k !== 19)
  const lanes = [...new Set(through.map((it) => it.motion!.path))]
  assert.equal(lanes.length, laneData[id].length, name)
  assert.equal(cars.length, new Set(cars.map((it) => it.id)).size)
  if (id === 8183) {
    assert.equal(name, 'Shenton Way')
    assert.equal(lanes.length, 3)
    assert(cars.some((a) => a.route === '106' && a.stop === '03129'))
    assert(cars.some((a) => a.k === 15))
  }
  const testLane = lanes[0]
  position(testLane, testLane.length * 0.5, player)
  player.taken.clear()
  count += through.length
  paths += lanes.length
  let waiting = 0
  const dt = 1 / 20
  for (let n = 0; n <= 20 * 48; n++) {
    if (n === 640) {
      const stopped = through.find((it) => it.motion!.path === testLane && it.motion!.velocity < 0.25)
      if (stopped) player.taken.add(stopped.id)
      player.x = 1e6
    }
    for (const a of cars) {
      if (!player.taken.has(a.id)) moveTraffic(a, n * dt, n ? dt : 0, player)
    }
    let queued = 0
    for (let j = 0; j < cars.length; j++) {
      const a = cars[j],
        m = a.motion!
      assert(Number.isFinite(a.x + a.z + a.yaw))
      if (player.taken.has(a.id) || m.fade < 0.75) continue
      if (m.headway !== undefined) {
        minGap = Math.min(minGap, m.headway)
        if (m.velocity < 0.25 && m.headway < 3) queued++
      }
      for (let k = 0; k < j; k++) {
        const b = cars[k]
        if (player.taken.has(b.id) || b.motion!.fade < 0.75 || (b.k === 19 && a.k === 19)) continue
        if (overlaps(a, b)) {
          if (!failed.has(id))
            hits.add(
              name +
                ' ' +
                id +
                ' at ' +
                (n * dt).toFixed(2) +
                's ' +
                a.id +
                ' ' +
                a.name +
                ' vs ' +
                b.id +
                ' ' +
                b.name,
            )
          failed.add(id)
        }
      }
    }
    waiting = Math.max(waiting, queued)
  }
  if (waiting) queues++
}
console.log(
  paths +
    ' lanes, ' +
    count +
    ' cars, ' +
    queues +
    ' queues, min gap ' +
    minGap.toFixed(2) +
    ' m, ' +
    failed.size +
    ' sections with contact',
)
if (hits.size) console.error([...hits].slice(0, 10))
assert(paths > 270 && queues > 90 && minGap > 1)
assert.equal(failed.size, 0)

// Exercise the roads as a group. Independently testing each path would
// miss crossing traffic, a car cutting across a bus bay or a queue of cars
// occupying exactly the same spot as the front car at a red light.
const places = [
  [-705.59, 718.73, 2],
  [-710, 730, 2.64],
  [-2546, -113, 1],
  [-2618, -97, 1],
  [-787, 831, 1],
  [-1870, -1959, 1],
  [-348, 452, 1],
  [-2552, -6, 1],
]
for (const [x, z, d] of places) {
  const g = new Game()
  Object.assign(g, { x, z, d, traffic, onDeck: false })
  let total = 0
  for (let f = 0; f < 150 * 30; f++) {
    if (f % 30 === 0) g.items = traffic.around(x, z, g.d, g.streetTime, g.taken)
    g.step(1 / 30, 0, 0)
    const active = g.actors.filter(
      (a) => roadVehicle(a.k) && a.motion!.fade > 0.5 && Math.hypot(x - a.x, z - a.z) < 68,
    )
    for (let i = 0; i < active.length; i++) {
      const a = active[i]
      for (let j = 0; j < i; j++) {
        const b = active[j]
        if (overlaps(a, b))
          assert.fail(
            a.id + ' crossed ' + b.id + ' at ' + x + ', ' + z + ' after ' + g.streetTime.toFixed(1) + ' s',
          )
      }
    }
    total += active.length
  }
  assert(total > 4000)
}
console.log('150 seconds at each of eight locations, including both 33 stops and the Shenton Way link')
