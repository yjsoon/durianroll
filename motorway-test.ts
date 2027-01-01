import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Game, makeProp } from './src/game'
import { Directions } from './src/directions'
import { objective } from './src/guide'
import { radarPickups } from './src/radar'
import { MRT } from './src/mrt-data'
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

// Stopping Cruise restores street pickups on the surface, but not on a flyover.
for (const code of ['CTE', 'PIE']) {
  const { road, at } = express.start(code)
  const g = start(road.id, at)
  const cone = makeProp('cone', 7, g.x, g.z)
  g.items = [cone]
  cruiseControl(g)
  g.step(1 / 60, 0, 0)
  assert(!g.taken.has(cone.id))
  assert.equal(radarPickups(g, 174).length, 0, code + ' in Cruise')
  cruiseControl(g)
  const surface = code === 'CTE'
  assert.equal(radarPickups(g, 174).includes(cone), surface)
  assert.equal(objective(g, -6), surface ? cone : undefined)
  g.step(1 / 60, 0, 0)
  assert.equal(g.taken.has(cone.id), surface)

  g.d = 4.2
  g.items = [makeProp('a', 7, g.x + 8, g.z), makeProp('b', 7, g.x + 9, g.z)]
  assert.equal(!!new Directions().alternative(g), surface)
}

// A reload keeps a 4.8 m durian in the tunnel it rolled into.
for (const road of roads) {
  const section = road.sections.find((s) => s.grade < 0)
  if (!section) continue
  const g = start(road.id, (section.start + section.end) / 2)
  g.d = 4.8
  assert(!joinRoad(g, road.id), 'too wide to start here')
  assert(joinRoad(g, road.id, undefined, true) && g.tunnel && g.carriage!.road === road)
  for (let i = 0; i < 60; i++) g.step(1 / 60, 0, 1)
  assert(g.tunnel, road.name + ' lost the durian')
}

// Check every 1.5 m of elevated railway. Both bogies take the same
// vertical profile as the deck, including the pair over Tuas Flyover.
const rail = new MRT([])
let headroom = Infinity
const overRoad = new Set<string>()
for (const a of rail.items) {
  if (a.k !== -7) continue
  const count = Math.ceil(a.s / 1.5)
  for (let j = 0; j <= count; j++) {
    const d = a.s * (j / count - 0.5),
      x = a.x + d * Math.cos(a.yaw),
      z = a.z - d * Math.sin(a.yaw)
    const beam = a.railY! + d * Math.tan(a.tilt) - 2.38
    express.around(
      x,
      z,
      22,
      ({ road }, at, _, gap) => {
        if (road.span(at).grade < 0 || gap > road.width(at) + 2.45) return
        const room = beam - level(road, at)
        headroom = Math.min(headroom, room)
        assert(room >= 5.5, a.id + ' above ' + road.name + ' at ' + at + ' has ' + room + ' m')
        overRoad.add(a.id + '|' + road.id)
      },
      true,
    )
  }
  const p = a.pier
  if (p)
    express.around(
      p.x,
      p.z,
      22,
      ({ road }, at, _, gap) => {
        if (road.span(at).grade < 0 || level(road, at) > p.height + 0.66) return
        assert(gap >= road.width(at) + 1.1, a.id + ' pillar blocks ' + road.name)
      },
      true,
    )
}
assert(overRoad.size >= 85)
console.log(overRoad.size, 'rail span and road pairs. Minimum clearance', headroom.toFixed(2), 'm')
const tuas = start(2, 22820)
tuas.refresh([JSON.parse(gunzipSync(readFileSync('public/map/-11_-3.bin')).toString())])
for (const it of tuas.items)
  if (it.k === 20)
    express.around(
      it.x,
      it.z,
      18,
      ({ road }, at, _, gap) => {
        if (road.span(at).grade < 0 || level(road, at) > it.s + 1) return
        assert(gap >= road.width(at) + 2.4, 'street lamp breaks through ' + road.code)
      },
      true,
    )

// Check the underside at five lateral offsets, including the outside
// edges of the parapets. A ramp merging onto one of these roads is a
// junction, not a second road passing underneath.
const crossings = new Set<string>()
let clearance = Infinity,
  connections = 0
for (const a of express.elevated) {
  for (const { road: b } of a.approaches) {
    const join = b.merge!
    assert.equal(join.road.id, a.id)
    const u = b.point(b.length),
      v = a.point(join.at)
    assert(Math.hypot(u.x - v.x, u.z - v.z) < 0.15)
    assert(Math.abs(level(b, b.length) - level(a, join.at)) < 0.01)
    // Left wheels, centre and right wheels should all meet the
    // sloping road. A level centreline alone can hide a 70 cm step.
    for (let d = 0; d < 8; d += 1.5) {
      const w = b.width(b.length - d)
      for (const side of [-w, 0, w]) {
        const p = b.point(b.length - d, side)
        const along = (p.x - v.x) * Math.sin(v.yaw) - (p.z - v.z) * Math.cos(v.yaw)
        assert(Math.abs(level(b, b.length - d, side) - level(a, join.at + along)) < 0.015)
      }
    }
    connections++
  }
  if (!a.data.crown) continue
  for (let s = 0; s < a.length; s += 0.8) {
    const w = a.width(s)
    for (const side of [-w - 0.9, -w * 0.5, 0, w * 0.5, w + 0.9]) {
      const p = a.point(s, side)
      express.around(
        p.x,
        p.z,
        20,
        ({ road: b }, at, _, gap) => {
          if (b.arterial || b.span(at).grade < 0 || gap > b.width(at) + 0.5) return
          if (b.merge?.road === a && at > b.length - 45) return
          // The ends of Upper Changi Rd East and Clementi Rd meet
          // the corresponding slip lanes on the surface.
          if (b.length - at < 20 && Math.min(s, a.length - s) < 30 && a.name === b.name) return
          if (Math.abs(Math.sin(b.point(at).yaw - p.yaw)) < 0.41) return
          if (Math.min(at, b.length - at) < 0.6) return
          const room = level(a, s) - level(b, at)
          assert(
            room > 6.45,
            a.name + ' above ' + b.code + ' at ' + at + ' has ' + room + ' m between road surfaces',
          )
          clearance = Math.min(clearance, room)
          crossings.add(a.id + '|' + b.id)
        },
        true,
      )
    }
  }
}
assert(connections >= 17 && crossings.size >= 91)
console.log(
  connections,
  'raised joins and',
  crossings.size,
  'crossing pairs. Minimum separation',
  clearance.toFixed(2),
  'm',
)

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
    assert(target, r.code + ' ' + e.ref + ' has no turn')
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

// Check that buses disappear at the end of the observed section,
// including short runs which leave an exit before the ramp ends.
const directed = express.all.flatMap((r) => r.data.buses)
assert.equal(directed.length, 1503)
assert.equal(new Set(directed.map((b) => b[2])).size, 264)
assert.equal(new Set(directed.map((b) => b[4])).size, 408)
const bridgeRuns = express.elevated.flatMap((r) => r.data.buses)
assert.equal(bridgeRuns.length, 532)
assert.equal(new Set(bridgeRuns.map((b) => b[2])).size, 195)
const connectorRuns = express.all.filter((r) => r.link).flatMap((r) => r.data.buses)
assert.equal(connectorRuns.length, 483)
assert.equal(new Set(connectorRuns.map(([, , service]) => service)).size, 154)
for (const r of express.all) {
  for (const [a, b, service, to, relation] of r.data.buses) {
    assert(a >= 0 && a < b && b < r.distance.length && service && to && relation > 0)
  }
}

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
  'mainline, ramp and arterial paths in',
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

// The inexpensive checks above exercise the whole graph without cars.
// Opt into a second pass with live traffic and physical contact on each
// exit. Launch each from the same map pin the player would select.
if (process.argv.includes('--traffic')) {
  const crossed = new Set<string>(),
    numbers = new Set<string>()
  let count = 0,
    steps = 0
  for (const r of express.roads)
    for (const exit of r.exits) {
      if (!exit.choice) continue
      const target = exit.choice.road,
        pin = exitPin(r, exit)
      const game = start(pin.route!, pin.metres!)
      game.streetTime = target.id * 0.47
      cruiseControl(game)
      takeExit(game)
      game.items = game.motorwayTraffic!.around(game)
      let entered = false,
        stalled = 0
      const goal = target.merge?.road ?? target.next
      const label = r.code + ' ' + exit.ref + ' to ' + exit.choice.name
      for (let i = 0; i < 12600; i++) {
        const pt = game.carriage
        if (!game.cruise || !pt) break
        if (pt.road === target) {
          entered = true
          if (!target.link) break
        } else if (entered || pt.road.id !== pin.route) break
        const x = game.x,
          z = game.z
        game.step(1 / 30, 0, 0)
        steps++
        stalled = Math.hypot(x - game.x, z - game.z) < 0.005 ? stalled + 1 : 0
        assert(stalled < 100, label + ' stalled at ' + pt.at)
        if (!entered || i % 4) continue
        for (const it of game.actors) {
          const m = it.motion!,
            p = m.highway!
          if (p.route !== target || m.fade < 0.25) continue
          crossed.add(it.id)
          if (it.route) {
            numbers.add(it.route)
            assert(
              target.data.buses.some(
                ([a, b, ref, to]) =>
                  ref === it.route &&
                  to === it.dest &&
                  p.at >= target.distance[a] &&
                  p.at <= target.distance[b],
              ),
              it.id + ' off its mapped route',
            )
          }
          const gap = Math.abs(p.at - pt.at) - it.s * 0.5 - game.d * 0.5
          if (Math.abs((m.lateral ?? 0) - pt.lateral) < 1.6)
            assert(gap >= -0.25, label + ' rear-end contact ' + it.id)
        }
      }
      assert(entered, label)
      if (target.link) assert(goal ? game.carriage?.road === goal : !game.cruise, label + ' incomplete')
      count++
    }
  assert.equal(count, forks)
  assert(numbers.size > 50)
  console.log(count, 'live turns,', steps, 'frames,', crossed.size, 'vehicles and', numbers.size, 'services.')
}
if (process.argv.includes('--traffic') || process.argv.includes('--crossings')) {
  let vehicles = 0,
    steps = 0,
    worst = 0
  const buses = new Set<string>()
  for (const road of express.elevated) {
    const label = road.name + ' ' + road.to + ' ' + road.id
    const game = start(road.id, 0)
    game.streetTime = road.id * 0.47
    cruiseControl(game)
    game.items = game.motorwayTraffic!.around(game)
    const seen = new Set<string>()
    let stalled = 0
    const max = Math.ceil(road.length / 4 + 4) * 30
    for (let i = 0; i < max && game.cruise; i++) {
      const before = game.carriage!.at
      game.step(1 / 30, 0, 0)
      steps++
      const pt = game.carriage
      if (!pt) {
        assert(road.length - before < 1.1, label + ' dropped at ' + before)
        break
      }
      assert.equal(pt.road.id, road.id, label)
      assert(Math.abs(pt.lateral) + game.d / 2 <= road.width(pt.at) + 0.62, label)
      stalled = pt.at - before < 0.005 ? stalled + 1 : 0
      worst = Math.max(worst, stalled)
      assert(stalled < 100, label + ' stalled at ' + before)
      if (i % 5) continue
      for (const it of game.actors) {
        const m = it.motion!,
          p = m.highway!
        if (p.route !== road || m.fade < 0.25) continue
        seen.add(it.id)
        if (it.route) {
          buses.add(it.route)
          assert(
            road.data.buses.some(
              ([a, b, ref, to]) =>
                ref === it.route && to === it.dest && p.at >= road.distance[a] && p.at <= road.distance[b],
            ),
            it.id + ' off route',
          )
        }
        const half = it.k === 19 ? 1.3 : 1.1
        assert(Math.abs(m.lateral ?? 0) + half <= road.width(p.at) + 0.03, label + ' lane edge')
        if (Math.abs((m.lateral ?? 0) - pt.lateral) < 1.6)
          assert(
            Math.abs(p.at - pt.at) - it.s * 0.5 - game.d * 0.5 >= -0.25,
            label + ' rear-end ' + it.id + ' at ' + p.at + ' durian ' + pt.at,
          )
      }
    }
    assert(!game.cruise && !game.carriage, label + ' incomplete')
    vehicles += seen.size
  }
  console.log(
    express.elevated.length,
    'live crossings,',
    steps,
    'frames,',
    vehicles,
    'vehicles,',
    buses.size,
    'bus services. Longest stop',
    worst,
    'frames.',
  )
}
