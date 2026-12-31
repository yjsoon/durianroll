import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Shore } from '../../../src/water'
import { gap, paving, shift } from '../../../src/swarm/river-run/river'
import { Run } from '../../../src/swarm/river-run/run'
import { river, input } from './play'

const shore = new Shore(JSON.parse(gunzipSync(readFileSync('public/map/overview.bin')).toString()))
const empty = new Set<string>()
assert.deepEqual(
  river.bridges.map((b) => b.name),
  ['Alkaff', 'Clemenceau', 'Ord', 'Read', 'Coleman', 'Elgin', 'Cavenagh'],
)
for (const [i, p] of [
  [-1786, -566],
  [-1510, -633],
  [-1330, -656],
  [-1210, -465],
  [-889, -527],
  [-747, -452],
  [-406, -174],
].entries()) {
  assert(gap(river.bridges[i], { x: p[0], z: p[1] }) < 5)
}
let dry = 0,
  wet = 0
for (const bank of river.banks) {
  for (let i = 1; i < bank.length - 1; i++) {
    const p = bank.at(i, bank.side * 3.3)
    if (!shore.wet(p.x, p.z, empty)) dry++
  }
}
for (let i = 1; i < river.course.length - 1; i++)
  for (const side of [-6, 0, 6]) {
    const p = river.course.at(i, side)
    if (shore.wet(p.x, p.z, empty)) wet++
    else assert.fail(`fairway on land at ${i} + ${side}`)
  }
console.log({ dry, wet })
assert(dry > 4030)

for (const dock of river.docks) {
  const levels = [2, 0, -2, -4, -5.4].map((z) => river.ground(shift(dock, 0, z * dock.bank.side)).y)
  assert.equal(levels[0], paving)
  assert.equal(levels[4], 0)
  assert(levels.every((v, i) => !i || levels[i - 1] > v))
}
const start = new Run(river),
  [kaya] = start.fleet,
  service = kaya.service
assert(!start.eligible(kaya.item))
assert(start.eligible(start.manifest[0]))
assert(!start.eligible({ ...start.manifest[0], s: 0.151 }))
assert(new Run(river, true).eligible(kaya.item))
for (let t = 0; t < service.cycle; t += 0.25) {
  const p = service.pose(t)
  for (const x of [-5, 4])
    for (const z of [-1.7, 1.7]) {
      const q = shift(p, x, z)
      assert(shore.wet(q.x, q.z, empty), 'Boat hull leaves surveyed water at ' + t)
    }
  assert(gap(p, service.pose(t + 0.25)) < 3.6, 'Launch jumped at ' + t)
}
const crest = kaya.crests[0],
  listener = shift(crest, -8, 0)
assert.equal(kaya.wave(listener, 0), 0)
assert(kaya.wave(listener, 1.75) > 0.4)
assert.equal(kaya.wave(listener, 3.7), 0)
for (let i = 0; i < 720; i++) start.step(1 / 90, 0, 0)
assert.equal(kaya.speed, 0)
assert(gap(kaya.item, start.fleet[7].item) < 20 && start.fleet[7].speed > 5)
const before = start.fleet.map((b) => ({ ...b.item }))
for (let i = 0; i < 120; i++) start.step(0, 1, 1, true)
assert.deepEqual(
  start.fleet.map((b) => b.item),
  before,
)
for (let i = 0; i < 700; i++) start.step(1 / 90, 0, 0)
assert(kaya.speed > 5 && gap(kaya.item, before[0]) > 10)

const wall = new Run(river)
for (let i = 0; i < 270; i++) wall.step(1 / 90, -1, 0, true)
assert.equal(wall.lastImpact?.name, 'Shopfront')
assert(river.nearest(wall).distance < 9)
for (let i = 0; i < 160; i++) wall.step(1 / 90, 1, 0, true)
assert(wall.waterContact)
for (let i = 0; i < 170; i++) wall.step(1 / 90, -1, 0, true)
assert(!wall.waterContact && wall.roof === paving)

// An immediate upstream sprint leaves a boat under Cavenagh. Let it
// leave the downstream jetty, go back for it, then earn the reward once.
const chase = new Run(river, true)
while (chase.s >= 36 && chase.streetTime < 30) chase.step(1 / 90, 0, 1, true)
assert.equal(chase.fleet.filter((b) => chase.taken.has(b.item.id)).length, 7)
assert(!chase.returned)
chase.turn()
while (chase.streetTime < 37) chase.step(1 / 90, 0, 0)
while (chase.fleet.some((b) => !chase.taken.has(b.item.id)) && chase.streetTime < 60)
  chase.step(1 / 90, 0, 1, true)
chase.turn()
while (!chase.returned && chase.streetTime < 90) chase.step(1 / 90, 0, 1, true)
assert(chase.returned && chase.s < 36)
assert.match(chase.notice, /Whole fleet home/)
const points = chase.points
for (let i = 0; i < 90; i++) chase.step(1 / 90, 0, 0)
assert.equal(chase.points, points)

// Take the pepper first, intercept KAYA, then climb out on the left bank
// before Alkaff. The water bonus must survive the rest of the trade route.
const express = new Run(river)
while (express.streetTime < 1.95) express.step(1 / 90, 0, 1, true)
while (express.streetTime < 8) express.step(1 / 90, 0, 0)
while (express.streetTime < 8.84) express.step(1 / 90, 1, 0, true)
while (!express.surfed && express.streetTime < 40)
  express.step(1 / 90, 0, 1, express.streetTime < 11 || express.s < express.fleet[0].s - 12)
assert(express.surfed && express.stamps === 1)
express.turn(1)
for (let i = 0; i < 220 && express.waterContact; i++) express.step(1 / 90, -1, 0, true)
assert(!express.waterContact)
express.turn(1)
while (!express.delivered && express.streetTime < 190) express.step(1 / 90, 0, 1, true)
assert(express.arrived && express.delivered)
assert.match(express.notice, /Express delivery! \+1,500/)

// The exact same axes as play, substepped like the browser, including a
// voluntary turn at the far end. Never set a position, diameter or pickup.
for (const [route, hz] of [
  ['trade', 30],
  ['water', 60],
  ['surf', 12],
  ['giant', 30],
] as const) {
  const g = new Run(river, route === 'giant')
  const n = Math.ceil(90 / hz),
    under = new Set<string>(),
    seen = new Set<string>()
  let crossed = false,
    turned = false,
    wetTicks = 0,
    arrival = 0
  g.pickup = (item) => {
    assert(item.id.startsWith('river-run/') && !seen.has(item.id))
    seen.add(item.id)
  }
  for (let frame = 0; frame < hz * 250 && !g.returned; frame++) {
    const keys = input(g, route)
    for (let j = 0; j < n; j++) {
      g.step(1 / (n * hz), ...keys)
      assert(Number.isFinite(g.x + g.z + g.d + g.roof))
      if (g.waterContact) wetTicks++
      if (g.under) {
        under.add(g.under)
        assert(g.roof + g.d <= river.bridges.find((b) => b.name === g.under)!.height + 1e-6)
      }
      if (g.roof > 4.8 && gap(g, river.read) < 6) crossed = true
    }
    if (route === 'trade' && frame === 10 * hz) assert(g.count >= 5 && g.stamps === 1 && g.d > 0.6)
    if (!g.giant && !turned && g.s > 2006) {
      assert(g.arrived)
      if (route === 'trade') assert(crossed && g.delivered && g.stamps === 4 && wetTicks === 0)
      else {
        assert.deepEqual(
          [...under],
          river.bridges.map((b) => b.name),
        )
        assert(g.threaded && wetTicks > (frame - 12 * hz) * n)
        if (route === 'surf') assert(g.surfed)
      }
      arrival = g.streetTime
      g.turn()
      turned = true
    }
  }
  assert(g.returned, `${route} stopped at ${g.s}, ${g.lastImpact?.name}`)
  if (g.giant) assert(g.fleet.every((b) => seen.has(b.item.id)) && g.d > 48)
  assert.equal(g.count, seen.size)
  console.log({
    route,
    hz,
    arrival: +arrival.toFixed(2),
    home: +g.streetTime.toFixed(2),
    diameter: +g.d.toFixed(2),
    pickups: g.count,
  })
}
