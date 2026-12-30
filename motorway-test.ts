import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Game } from './src/game'
import { Expressways } from './src/expressways'
import {
  drive,
  roadContact,
  level,
  joinRoad,
  cruiseControl,
  onRamp,
  takeExit,
  upcoming,
  openEdges,
  stacked,
  structures,
} from './src/road-level'
import { exitPin } from './src/road-directory'
import { ExpressTraffic, laneOffset } from './src/express-traffic'

const express = new Expressways(JSON.parse(gunzipSync(readFileSync('public/map/expressways.bin')).toString()))
const roads = express.roads

function start(id: number, at: number, side = 0) {
  const road = express.all[id],
    g = new Game()
  g.express = express
  g.motorwayTraffic = new ExpressTraffic(express)
  g.onDeck = g.countdown = false
  g.d = 2
  Object.assign(g, road.point(at, side))
  assert(joinRoad(g, id, at))
  return g
}

// Drive the entire centreline in simulated time, including changes
// between expressways. Never skip a curve by advancing the pointer.
let ticks = 0,
  forks = 0
for (const r of express.all) {
  const g = start(r.id, 0)
  cruiseControl(g)
  let prev = 0
  for (let i = 0; i < 100000 && g.cruise && g.carriage?.road === r; i++) {
    drive(g, 0, false, 1 / 30)
    if (g.cruise) roadContact(g)
    ticks++
    if (g.carriage?.road === r) {
      const at = g.carriage.at
      assert(at > prev && at - prev < 1.1 && Math.abs(g.carriage.lateral) < 0.04, r.code + ' lost at ' + prev)
      assert(Math.abs(level(r, at) - level(r, prev)) < 0.2)
      prev = at
    }
  }
  assert(r.length - prev < 1.1, r.code + ' stopped at ' + prev)
  const goal = r.merge?.road ?? r.next
  assert.equal(g.carriage?.road?.id, goal?.id, 'merge from ' + r.id)
  assert.equal(g.cruise, !!goal)
  assert(
    Math.abs(level(r, r.length) - (goal ? level(goal, r.merge?.at ?? 0) : onRamp)) < 0.05,
    'height ' + r.id,
  )
  for (const e of r.exits) {
    const target = e.choice
    if (!target) continue
    const a = r.point(e.at),
      b = target.road.point(target.at)
    assert(Math.hypot(a.x - b.x, a.z - b.z) < 0.01)
    assert(Math.abs(level(r, e.at) - level(target.road, target.at)) < 0.01, 'exit ' + r.code + ' ' + e.ref)
    const pin = exitPin(r, e)
    const car = start(pin.route!, pin.metres!)
    cruiseControl(car)
    assert.equal(upcoming(car)?.node, e.node, r.code + ' approach ' + e.ref)
    takeExit(car)
    assert.equal(car.turnOff?.node, e.node)
    takeExit(car)
    assert(!car.turnOff)
    takeExit(car)
    forks++
    const approach = car.carriage!.road
    for (let t = 0; t < 1500 && car.carriage?.road === approach; t++) {
      drive(car, 0, false, 1 / 30)
      if (car.cruise) roadContact(car)
    }
    assert.equal(car.carriage?.road.id, target.road.id, r.code + ' exit ' + e.ref)
    assert(!car.turnOff)
  }
}

assert.equal(forks, 210)
console.log('Took', forks, 'mapped exits from map pins.')

// The extreme cases here are KPE's short surface exits and the
// southbound PIE slip road that runs beside it for over 400 metres.
let mouths = 0,
  peakGrade = 0
for (const r of express.all) {
  for (const structure of structures(r)) {
    if (!structure.tunnel) continue
    for (const at of [structure.start, structure.end]) {
      if (at < 0 || at > r.length) continue
      mouths++
      assert(Math.abs(level(r, at) - onRamp) < 0.05, 'portal ' + r.id + ' at ' + at)
    }
  }
  for (let t = 2; t <= r.length; t += 2) {
    const slope = Math.abs(level(r, t) - level(r, t - 2)) / 2
    if (slope > peakGrade) peakGrade = slope
    assert(slope < 0.16, 'ramp too steep ' + r.id + ' at ' + t)
  }
  for (const f of r.forks) {
    if (!f.branch || stacked(r)) continue
    const end = Math.min(f.length, Math.max(5, f.hold))
    for (let t = 0; t <= end; t += 2) {
      const u = f.at + t * f.direction,
        v = f.offset + t * f.direction
      if (Math.abs(level(r, u) - level(f.other, v)) > 1) continue
      const a = r.point(u),
        b = f.other.point(v)
      if (Math.hypot(a.x - b.x, a.z - b.z) > r.width(u) + f.other.width(v) + 0.6) continue
      const side = f.side > 0 ? 2 : 1
      assert(openEdges(r, u) & side, 'barrier across ' + r.id + ' at ' + u)
    }
  }
}
console.log('Level portals', mouths, 'peak model grade', peakGrade.toFixed(3))

// A stationary durian can stop a lane. A tile refresh must not
// teleport queued cars or swap displays on a bus already in sight.
const r = roads[0],
  stop = 12026,
  side = laneOffset(r, stop, 1)
const g = start(r.id, stop, side)
g.items = g.motorwayTraffic!.around(g)
let arrived = 0,
  longest = 0,
  passed = 0,
  minGap = Infinity
const seen = new Set<string>(),
  services = new Set<string>()
for (let i = 0; i < 90 * 30; i++) {
  if (i % 13 === 0) {
    const before = new Map(g.actors.map((a) => [a.id, [a.x, a.z]]))
    g.items = g.motorwayTraffic!.around(g)
    for (const a of g.actors) if (before.has(a.id)) assert.deepEqual(before.get(a.id), [a.x, a.z])
  }
  if (i === 45 * 30) {
    Object.assign(g, r.point(stop))
    assert(joinRoad(g, r.id, stop))
  }
  g.step(1 / 30, 0, 0)
  let stopped = 0
  for (const car of g.actors) {
    const m = car.motion!,
      h = m.highway!
    assert(m.velocity >= 0 && m.velocity < 34, car.id + ' speed ' + m.velocity)
    if (h.route !== r || m.fade < 0.27) continue
    if (car.route) {
      services.add(car.route)
      assert(
        r.data.buses.some(
          ([a, b, ref, to]) =>
            ref === car.route && to === car.dest && h.at >= r.distance[a] && h.at <= r.distance[b],
        ),
      )
    }
    if (h.leader) {
      const gap = h.leader.at - h.at - h.gap + 2.6
      minGap = Math.min(minGap, gap)
      assert(gap > 2.59, car.id + ' gap ' + gap)
    }
    if (h.at < stop && h.lane === 1 && m.velocity < 0.1) stopped++
    if (h.at >= stop && h.at < stop + 1.25 && !seen.has(car.id)) {
      seen.add(car.id)
      if (h.lane === 0) arrived++
      else if (i < 45 * 30) assert.fail('Drove through the player')
      else passed++
    }
  }
  longest = Math.max(longest, stopped)
}
assert(longest >= 8 && arrived >= 12 && passed >= 8)
assert(services.size > 0)
console.log(
  'All',
  express.all.length,
  'road and ramp paths in',
  ticks,
  'steps. Peak queue',
  longest,
  'minimum gap',
  minGap.toFixed(2),
  'm,',
  passed,
  'passed after release,',
  arrived,
  'in the other lane.',
)

// Exercise the full contact loop on moving roads, including a portal
// from either direction and both ends of a viaduct.
let buses = 0
for (const pin of Object.keys(express.data.names)) {
  const { road, at } = express.start(pin)
  const g = start(road.id, at)
  g.items = g.motorwayTraffic!.around(g)
  cruiseControl(g)
  const seen = new Set<string>()
  for (let i = 0; i < 34 * 45; i++) {
    g.step(1 / 45, 0, 0, i > 800)
    assert(g.cruise && g.carriage?.road === road)
    assert(
      Math.abs(g.carriage.lateral) < 0.25,
      pin + ' offset ' + g.carriage.lateral + ' at ' + g.carriage.at,
    )
    for (const it of g.actors)
      if (it.route && Math.hypot(it.x - g.x, it.z - g.z) < 88 && g.reachable(it)) seen.add(it.id)
  }
  assert(g.carriage!.at > at + 450)
  buses += seen.size
  g.step(1 / 45, 0, -1)
  assert(!g.cruise)
}
console.log('Cruised from all 10 starts with live controls, saw', buses, 'bus trips.')
