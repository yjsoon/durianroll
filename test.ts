import { objective } from './src/guide'
import { Driver } from './src/drive'
import { Traffic, type Network } from './src/traffic'
import { advance } from './src/motion'
import { hallLocal } from './src/market'
import { heading as insideHeading } from './src/market'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import {
  Game,
  marketSites,
  canTake,
  ring,
  extras,
  opening,
  format,
  trials,
  spots,
  type Chunk,
  type Item,
} from './src/game.ts'
import { aisle, local, start, world, heading } from './src/market.ts'
import { landmarks } from './src/landmarks.ts'
import { model, specs } from './src/props.ts'
import { inPoly } from './src/geo.ts'
import { Corners } from './src/corners'
const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
const overview = read('overview'),
  sky = read('sky').sky
// The drains in Edgedale Plains cut a ring out of the mainland. They
// must leave the neighbourhood dry and Coney Island separately removable.
assert.equal(overview.islands[17], 'Coney Island')
assert(inPoly(7410, -13900, ring(overview.land[17])))
for (const [x, z] of [
  [7318, -12844],
  [6842, -13174],
  [5591, -14330],
]) {
  assert(!inPoly(x, z, ring(overview.land[17])))
  assert(overview.land.some((p: number[]) => inPoly(x, z, ring(p))))
  assert(!overview.water.some((p: number[]) => inPoly(x, z, ring(p))))
}
const specials = landmarks.map((l) => ({
  k: -2,
  id: 'L' + l.name,
  x: l.x,
  z: l.z,
  yaw: 0,
  r: l.radius,
  s: l.size,
  name: l.name,
}))
const network: Network = read('life')
const routeKeys = ['-2_0', '-2_-1', '-1_0', '-1_-1', '0_0', '0_-1']
const survey = routeKeys.map((s) => read('streets/' + s))
const cache = new Map<string, Chunk>()
const get = (key: string) => {
  if (!cache.has(key)) cache.set(key, read(key))
  return cache.get(key)!
}
function setup() {
  const g = new Game()
  g.configure(overview, sky, [...marketSites(), ...specials])
  const junctions = read('junctions')
  g.pavements.loadHeads(junctions.poles)
  g.loadOpenings(read('passages'))
  const chunks = [get('-2_0'), get('-2_-1')]
  for (const c of chunks) {
    g.passages.add(c.r)
    for (const [, , , r, i] of c.b) g.footprints.set(i, ring(r))
  }
  routeKeys.forEach((name, i) => g.pavements.add(name, survey[i]))
  g.corners = new Corners(read('corners'), junctions.corners)
  g.traffic = new Traffic(network)
  g.refresh(chunks)
  return g
}
for (const l of landmarks) {
  const mesh = l.make()
  mesh.traverse((o) => {
    if ('geometry' in o) assert((o.geometry as any).attributes.position.array.every(Number.isFinite), l.name)
  })
}
for (let k = 0; k < specs.length; k++)
  assert(model(k).attributes.position.array.every(Number.isFinite), specs[k][0])
assert(canTake(0.6, 0.15))
assert(!canTake(0.6, 0.151))
const g = setup()
// Loading, deleting, or clearing inventory must also reach the fast
// numeric index. IDs for bus stops and other items can start with b.
g.taken.add('bus15')
g.taken.add('b0')
g.taken.add('b120050')
assert(g.taken.buildings[0] && g.taken.buildings[120050] && !g.taken.buildings[15])
g.taken.delete('b0')
assert(!g.taken.buildings[0])
g.taken.clear()
assert(!g.taken.buildings[120050])
let lastSize = 0.6,
  stage = 1
const run = (seconds: number, side: number, forward: number) => {
  for (let i = 0; i < seconds * 60; i++) {
    g.step(1 / 60, side, forward)
    if (g.d >= stage) {
      console.log(
        'Passed',
        stage,
        'after',
        g.elapsed.toFixed(1),
        's at',
        Math.round(local(g.x, g.z).f),
        'm with',
        g.count,
        'pickups',
      )
      stage *= 2
    }
    assert(g.d >= lastSize && Number.isFinite(g.x) && Number.isFinite(g.z))
    lastSize = g.d
    if (g.sea || g.result) return
  }
}
run(65, 0, 1)
console.log('First straight roll', format(g.d), g.count, Math.round(g.x), Math.round(g.z))
assert(g.d > 3 && g.count > 15)
for (const [n, x, z] of spots.slice(0, 16)) {
  const k = Math.floor(x / 2048) + '_' + Math.floor(z / 2048)
  assert(overview.chunks.includes(k), n)
  const c = get(k)
  assert(c.r.length > 0, n)
}
const trial = setup()
trial.trial = trials[0]
for (let i = 0; i < 90 * 60 + 2 && !trial.result; i++) trial.step(1 / 60, 0, 1)
assert.equal(trial.result, 'Steady lah!')
function finish(end: Game) {
  assert(end.sea)
  for (const island of end.islands) {
    assert(canTake(end.d + end.bank, island.s))
    for (let n = 0; n < 2000 && !end.taken.has(island.id); n++) {
      end.yaw = Math.atan2(island.x - end.x, end.z - island.z)
      end.step(1 / 60, 0, 1)
    }
    assert(end.taken.has(island.id), island.name)
  }
  assert(end.won)
  end.step(5.1, 0, 0)
  assert.equal(end.result, 'Win liao lor!')
  console.log('Passed island route', end.result, end.collectedIslands, Math.round(end.elapsed) + 's')
  assert(end.collectedIslands === 22)
}

function roadTest(frameStep: number, challenge?: number) {
  const a = setup()
  if (challenge !== undefined) a.trial = trials[challenge]
  assert(a.indoors)
  const chunks = [get('-2_0'), get('-2_-1'), get('-1_0'), get('-1_-1'), get('0_0'), get('0_-1')]
  const driver = new Driver(a)
  let nextX = Infinity,
    nextZ = Infinity,
    lastD = 0,
    indoor = true,
    milestone = 1
  let previous = 0.6
  const ids = new Set<string>(),
    food = new Set<string>(),
    routes = new Set<string>()
  a.pickup = (item) => {
    assert(!ids.has(item.id), 'duplicate ' + item.id)
    assert(item.k !== -4, 'a walker must keep their outfit as a rider')
    assert(canTake(a.d, item.s), item.name + ' at ' + format(a.d))
    ids.add(item.id)
    if (item.indoor) food.add(item.name)
    if (item.k === 19) routes.add(item.route!)
    assert.equal(ids.size, a.count)
  }
  let atSands = 0
  for (let n = 0; n < 60 * (a.trial?.time ?? 210) && !driver.done && !a.result; n++) {
    if (
      n % frameStep === 0 &&
      (Math.hypot(a.x - nextX, a.z - nextZ) >= Math.max(5, a.d * 0.61) ||
        Math.abs(a.d - lastD) > a.d * 0.14 ||
        indoor !== a.indoors)
    ) {
      nextX = a.x
      nextZ = a.z
      lastD = a.d
      indoor = a.indoors
      a.refresh(chunks)
    }
    driver.tick(1 / 60)
    assert(Number.isFinite(a.x) && Number.isFinite(a.z) && Number.isFinite(a.d))
    assert(a.d >= previous)
    previous = a.d
    if (a.d >= milestone) {
      if (frameStep === 2) console.log('Route', driver.duration.toFixed(1), format(a.d), a.count)
      milestone *= 2
    }
    if (a.showcase > 0 && !atSands) atSands = driver.duration
  }
  if (a.trial) {
    assert.equal(a.result, 'Steady lah!', a.trial.title)
    assert(a.d >= a.trial.target && a.elapsed <= a.trial.time)
    console.log(a.trial.title, 'success in', a.elapsed.toFixed(2), 's')
    return
  }
  assert(driver.done && !driver.stuck, 'replay failed or jammed at turn ' + driver.at)
  assert(atSands > 0 && atSands < 210)
  assert(a.taken.has('LMarina Bay Sands'))
  assert(routes.size >= 1)
  assert(
    food.has('Bandung') && food.has('Kopi peng') && food.has('Chope tissue') && food.has('Sugarcane juice'),
  )
  const peak = a.d
  assert(!a.sea)
  console.log(
    'Roll at ' + (60 / frameStep).toFixed(1) + ' fps simulation',
    format(peak),
    atSands.toFixed(2) + 's to MBS',
    ids.size + ' items including buses',
    Array.from(routes).join(', '),
    driver.stuck + ' jams',
  )
  if (frameStep === 2) {
    driver.onward()
    assert(!driver.done && driver.full)
    while (!driver.done && driver.duration < 350) driver.tick(1 / 60)
    assert(driver.done && a.sea && a.won)
    assert.equal(a.result, 'Win liao lor!')
    assert.equal(a.collectedIslands, 22)
    console.log(
      'Passed MBS replay continuation through',
      a.collectedIslands,
      'islands at',
      driver.duration.toFixed(2) + 's',
    )
  } else {
    for (let i = 0; i < 60 * 60 && !a.sea; i++) a.step(1 / 60, 0, 1)
    finish(a)
  }
}
for (const i of trials.keys()) roadTest(3, i)
roadTest(2)
roadTest(1)
roadTest(5)
roadTest(12)

assert.equal(network.centres.find((q) => q[2] === 'Tiong Bahru Market')?.[3], 83)
const traffic = new Traffic(network)
for (const [stop, route, dest, name] of [
  ['10141', '33', 'KENT RIDGE', 'Tiong Bahru Road'],
  ['10149', '33', 'BEDOK', 'Tiong Bahru Road'],
  ['03501', '106', 'BT BATOK', 'Bayfront Avenue'],
  ['03509', '106', 'SHENTON WAY', 'Bayfront Avenue'],
]) {
  const idx = network.roads.findIndex((road) =>
    road[4].some((s) => s[1] === stop && s[2] === route && s[3] === dest),
  )
  assert(idx >= 0, stop)
  assert.equal(network.roads[idx][0], name)
  const vehicle = traffic.street(idx).objects.find((i) => i.k === 19)!
  assert.equal(vehicle.route, route)
  assert.equal(vehicle.dest, dest)
  const timing = vehicle.motion!
  const arrival =
    (timing.stop! + timing.halts!.indexOf(timing.stop!) * timing.dwell! - timing.offset) / timing.speed
  const passenger = { x: 0, z: 0, d: 0 }
  advance(vehicle, arrival + 0.5, 0, passenger)
  const { x, z } = vehicle
  const [sx, sz] = network.stops.find((q) => q[2] === stop)!
  assert(Math.hypot(x - sx, z - sz) < 12, 'stop mismatch at ' + stop)
  advance(vehicle, arrival + 2.3, 0, passenger)
  assert(Math.hypot(vehicle.x - x, vehicle.z - z) < 0.0001, 'failed to dwell at ' + stop)
  advance(vehicle, arrival + 6.5, 0, passenger)
  assert(Math.hypot(vehicle.x - x, vehicle.z - z) > 8, 'failed to depart ' + stop)
}
assert(!network.roads.some(([name, , , , stops]) => name === 'Seng Poh Road' && stops.length))
const guide = setup()
guide.elapsed = 9
guide.d = 3.18
// From the food centre, guide the player down the travelator before naming a street.
assert.deepEqual(objective(guide, 0), { name: 'Market exit', ...aisle(49.48, 0) })
guide.items = []
guide.onDeck = false
guide.d = 190
const goal = objective(guide, 0)!
assert(goal && Number.isFinite(goal.x) && Number.isFinite(goal.z))
guide.d = 1359
assert.notEqual(objective(guide, 0)?.name, 'Marina Bay Sands')
guide.d = 1360
assert.equal(objective(guide, 9)?.name, 'Marina Bay Sands')
guide.sea = true
assert.equal(objective(guide, 9)?.name, guide.islands[0].name)
const auto = setup()
const people = auto.actors.filter((p) => p.k === -4 && p.indoor)
assert(people.length >= 8)
const positions = people.map((p) => [p.x, p.z])
for (let n = 0; n < 120; n++) auto.step(1 / 60, 0, 0)
assert.equal(auto.elapsed, 0)
assert(people.every(({ x, z }, i) => Math.hypot(x - positions[i][0], z - positions[i][1]) > 0.1))
for (const p of people) auto.take(p)
assert.equal(auto.count, 0)
assert.equal(auto.d, 0.6)
for (const p of people) {
  auto.d = 4 * p.s - 0.001
  assert(!auto.eligible(p))
  auto.d = 4 * p.s
  assert(auto.eligible(p))
  auto.take(p)
  auto.take(p)
}
assert.equal(auto.count, people.length)
console.log(
  'Verified moving crowd, no player movement on idle and confirmed bus service directions, arrivals and departures.',
)
