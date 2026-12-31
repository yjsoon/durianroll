/** Match every highlighted destination in the stop picker to a moving bus.
 * Simulate arriving at different phases of that service and check that a
 * visible vehicle pauses at the projected stop and leaves on its own. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { aisle } from './src/market'
import { Traffic, type Network } from './src/traffic'
import { Game } from './src/game'
import { directory, stopView, searchStops, arrivalLink, findArrival } from './src/bus-stops'
import { advance } from './src/motion'
import { obscuresStop, postLocation } from './src/platform'
import { makeProp } from './src/items'
import { surfaces } from './src/contact'
import { shelterCenter } from './src/layby'
const life: Network = JSON.parse(gunzipSync(readFileSync('public/map/life.bin')).toString())
const g = new Game(),
  turns = JSON.parse(gunzipSync(readFileSync('public/map/turns.bin')).toString()),
  city = (g.traffic = new Traffic(life, turns))
// Prebuilding routes must not advance the traffic clock, change which
// bus reaches the market, or postpone expensive route creation until exit.
const exit = aisle(25, 0)
let chunks = 0
while (city.warmExit()) assert(++chunks < 300)
assert(chunks > 0)
assert.equal(city.nextTraffic, Infinity)
assert.equal(city.cached.size, chunks)
const fresh = new Traffic(life, turns)
const approach = (road: Traffic) =>
  road.around(exit.x, exit.z, 4, 18).map((t) => [t.id, t.x, t.z, t.yaw, t.route])
assert.deepEqual(approach(city), approach(fresh))
assert.equal(city.cached.size, chunks)
const entries = directory(city, g)
// Only the audit fixture carries the LTA stop order. Verify the actual
// arriving buses independently of the road generator's choice of lane.
const pair: {
  service: string
  calls: { code: string; previous: string; following: string; destination: string }[]
} = JSON.parse(readFileSync('tools/swarm/bus-check/service33.json', 'utf8'))
const stopsByCode = new Map(entries.map((stop) => [stop.code, stop]))
const approaches = new Set<string>()
assert.deepEqual(pair.calls.map((c) => c.code).sort(), ['10141', '10149'])
const routes = new Set<string>(),
  all = new Set<string>(),
  problems: string[] = []
const player = { x: 0, z: 0, d: 0.6 }
let farthest = 0
const blocked: string[] = []
for (const [idx, stop] of entries.entries()) {
  const { route, id, dest, at } = stop.service
  for (const number of stop.routes.split(' ')) all.add(number)
  if (!stop.active) continue
  routes.add(route)
  assert(stop.routes.split(' ').includes(route))
  const { objects } = city.street(id)
  const car = objects.find(
    (it) => it.k === 19 && it.route === route && it.dest === dest && it.motion?.halts?.includes(at),
  )
  assert(car && car.motion, 'No bus ' + stop.code)
  g.streetTime = idx * 71.9
  const { x, z, yaw, wait } = stopView(city, g, stop)
  assert([x, z, yaw, wait].every(Number.isFinite))
  Object.assign(player, { x, z })
  const arrive = g.streetTime + wait + 2.35
  advance(car, arrive + 0.86, 0, player)
  const a = car.x,
    b = car.z
  const d = Math.hypot(stop.x - a, stop.z - b)
  farthest = Math.max(farthest, d)
  const platform = shelterCenter(stop.code, stop.x, stop.z, a, b, car.yaw)
  const across = (a - platform.x) * Math.sin(car.yaw) + (b - platform.z) * Math.cos(car.yaw)
  const along = (a - platform.x) * Math.cos(car.yaw) - (b - platform.z) * Math.sin(car.yaw)
  assert(across > 2.78 && across < 4.85 && Math.abs(along) < 0.36, 'misaligned door ' + stop.code)
  const reason: string[] = []
  if (d > 14.5) reason.push('offset ' + d.toFixed(2))
  if (car.motion.fade < 0.5) reason.push('invisible')
  advance(car, arrive + 2.38, 0, player)
  if (Math.hypot(a - car.x, b - car.z) > 1e-3) reason.push('no dwell')
  advance(car, arrive + 6.46, 0, player)
  if (Math.hypot(a - car.x, b - car.z) < 3) reason.push('no departure')
  if (reason.length) problems.push(stop.code + ' ' + stop.name + ' ' + route + ' ' + reason.join(', '))
  // Now run the real yielding code continuously. A camera that lands
  // inside the lane can hold a bus indefinitely in front of its stop.
  advance(car, arrive - 2.35, 0, player)
  let halted = false,
    departed = false
  for (let frame = 1; frame <= 288; frame++) {
    advance(car, arrive - 2.35 + frame / 30, 1 / 30, player)
    const distance = Math.hypot(a - car.x, b - car.z)
    if (car.motion.boarding !== undefined && distance < 0.1) halted = true
    if (halted && car.motion.boarding === undefined && distance > 2.3) departed = true
  }
  if (!halted || !departed)
    blocked.push(stop.code + ' ' + (halted ? 'held' : 'missed') + ' ' + car.motion.wait.toFixed(1))
  city.cached.delete(id)
}
console.log('Continuous yielding checks', blocked.length, 'potential lane obstructions', blocked.slice(0, 30))
console.log(
  entries.length,
  'listings',
  entries.filter((s) => s.active).length,
  'stops with arrivals',
  all.size,
  'listed services',
  routes.size,
  'animated routes, largest projected stop offset',
  farthest.toFixed(2),
  'm',
)
console.log(problems.length, 'exceptions', problems.slice(0, 18))
assert.equal(problems.length, 0)
assert.equal(blocked.length, 0)

// A search can request another through service on the same road. Check
// every offered direction, including loops, express and short workings.
const chosen = new Set<string>()
let trips = 0
for (const stop of entries) {
  if (!stop.active) continue
  const { at, id } = stop.service
  const services = stop.routes.split(' ')
  assert(stop.choices.some((c) => c[0] === stop.service.route && c[1] === stop.service.dest))
  for (const [no, dest] of stop.choices) {
    assert(services.includes(no))
    const { x, z, wait } = stopView(city, g, stop, no)
    const { objects } = city.street(id)
    const car = objects.find((q) => q.route === no && q.dest === dest && q.motion?.halts?.includes(at))
    assert(car?.motion, 'No ' + no + ' at ' + stop.code)
    const arrival = g.streetTime + wait + 2.35
    advance(car, arrival + 1.25, 0, { x, z, d: 0.6 })
    assert(Math.hypot(stop.x - car.x, stop.z - car.z) < 14.5)
    assert(car.motion.boarding !== undefined && car.motion.fade > 0.5, no + ' not boarding ' + stop.code)
    const atX = car.x,
      atZ = car.z
    const call = no === pair.service ? pair.calls.find((c) => c.code === stop.code) : undefined
    if (call) {
      assert.equal(car.dest, call.destination)
      const from = stopsByCode.get(call.previous)!
      const to = stopsByCode.get(call.following)!
      const east = to.x - from.x,
        south = to.z - from.z
      const along = (yaw: number) => (east * Math.cos(yaw) - south * Math.sin(yaw)) / Math.hypot(east, south)
      assert(along(car.yaw) > 0.93 && along(car.yaw + Math.PI) < 0, 'Wrong direction at ' + stop.code)
      const platform = shelterCenter(stop.code, stop.x, stop.z, car.x, car.z, car.yaw)
      const gap = (atX - platform.x) * Math.sin(car.yaw) + (atZ - platform.z) * Math.cos(car.yaw)
      assert(gap > 2.78 && gap < 4.85, 'Door on wrong side at ' + stop.code)
      approaches.add(call.code)
      console.log(
        no,
        stop.code,
        car.dest,
        'heading dot',
        along(car.yaw).toFixed(3),
        'centre to shelter',
        gap.toFixed(2),
        'm',
      )
    }
    advance(car, arrival + 6.46, 0, { x, z, d: 0.6 })
    // The segment may already have wrapped to its first stop. What
    // matters at this platform is that the vehicle has pulled away.
    assert(Math.hypot(atX - car.x, atZ - car.z) > 3, 'did not pull away ' + stop.code + ' / ' + no)
    trips++
    chosen.add(no)
  }
  city.cached.delete(id)
}
assert.equal(approaches.size, 2, 'Both service 33 platforms have to see a bus')
console.log('Verified', trips, 'stop / service choices across', chosen.size, 'services.')
assert(trips > 21000 && chosen.size >= 600)
for (const [number, stop, destination] of [
  ['851', '10141', 'BT MERAH'],
  ['133', '03509', 'SHENTON WAY'],
  ['123M', '10141', 'HARBOURFRONT LOOP'],
  ['97e', '03509', 'TENGAH'],
]) {
  const a = searchStops(entries, number + ' ' + stop)[0]
  assert(a && a.stop.code === stop && a.route === number && a.dest === destination)
  stopView(city, g, a.stop, number)
  const { objects } = city.street(a.stop.service.id)
  assert(objects.some((q) => q.route === number && q.dest === destination))
  assert.throws(() => stopView(city, g, a.stop, '99999'))
  const original = stopView(city, g, a.stop)
  assert(Number.isFinite(original.wait))
}

assert(life.pads && Object.keys(life.pads).length === 4722)
assert.equal(Object.values(life.pads).filter((p) => !!p[1]).length, 3994)
assert.equal(life.pads['10141'][1], 'B03')
assert.equal(life.pads['54247'][1], 'B18')
assert(Object.values(life.pads).some(([len]) => len === 0))
for (const [code, [length, roof, u, v]] of Object.entries(life.pads)) {
  assert([0, 6, 9, 12].includes(length) && (!roof || /^B\d{1,3}[A-Z]?$/.test(roof)), code)
  if (!length) assert(Number.isFinite(u) && Number.isFinite(v))
}
for (const [code, no] of [
  ['03129', '107'],
  ['54247', '86'],
  ['03509', '97e'],
  ['10141', '123M'],
]) {
  const route = findArrival(city, g, new URLSearchParams({ stop: code, bus: no.toUpperCase() }))
  assert(route && route.stop.code === code && route.route === no)
  const link = new URL(arrivalLink('https://example.org/roll/?trial=1&postal=123456#frag', route))
  assert(link.pathname === '/roll/' && !link.hash)
  assert.equal(link.search, '?bus=' + no + '&stop=' + code)
  assert.equal(findArrival(city, g, link.searchParams)?.dest, route.dest)
}
assert(findArrival(city, g, new URLSearchParams('bus=86')))
for (const request of [
  'bus=99999&stop=03509',
  'bus=106&stop=MBS',
  'bus=33&stop=123456',
  'bus=!!!',
  'bus=',
  'stop=03509',
  'bus=107&stop=10141',
]) {
  assert.equal(findArrival(city, g, new URLSearchParams(request)), undefined)
}
console.log('Checked shelter assignments, service links and malformed arrivals')

// The hanging boards, bollards and roof need physical contact at the
// heights at which a player can see them. The camera can still follow
// a small durian between the two rows.
for (const length of [6, 9, 12] as const) {
  const fixture = makeProp('platform', 35, 7, -6, 0.78, length)
  fixture.platform = [length, '']
  const dist = (u: number, v: number, reach: number) => {
    const c = Math.cos(fixture.yaw),
      s = Math.sin(fixture.yaw)
    return Math.min(
      ...surfaces(fixture, fixture.x + c * u + s * v, fixture.z - s * u + c * v, reach).map(
        (p) => p.distance,
      ),
    )
  }
  assert(dist(0.54, 1.042, 0.62) < 0, 'through bollard')
  assert(dist(postLocation(length), 0.955, 0.39) < 0, 'through post')
  assert(dist(-0.8, 0.28, 0.61) > 0.31, 'exit blocked')
  assert(dist(length * 0.5, -0.43, 2.65) < 0, 'suspended plate')
  assert(dist(0, 0.13, 3.01) < 0, 'through roof')
  assert(dist(0, 0.13, 0.51) > 0.33, 'low passage')
  for (const yaw of [0, 0.49, 1.5, 3.8]) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    const shot = (u: number, v: number, y: number, dx: number, dz: number, dy: number) =>
      obscuresStop(length, yaw, c * u + s * v, c * v - s * u, y, c * dx + s * dz, c * dz - s * dx, dy, 0.17)
    assert(!shot(-0.86, 0.21, 0.68, 2.4, 0, 0.86), 'clear bench aisle hidden')
    assert(shot(-0.86, 0.21, 0.68, 2.4, 0, 3.0), 'looking through roof')
    assert(!shot(-0.2, 1.82, 0.68, -3.4, 0, 0.85), 'outside kerb hidden')
    assert(shot(-0.86, 0.21, 0.68, 0, -1.8, 0.29), 'rear screen invisible')
  }
}
console.log('Checked benches, clearances, boards and camera sightlines')
