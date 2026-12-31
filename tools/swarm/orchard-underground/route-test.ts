import assert from 'node:assert/strict'
import { Game, canTake } from '../../../src/game'
import { MRT } from '../../../src/mrt-data'
import { Route, start, clearance } from '../../../src/swarm/orchard-underground/route'
import { exit7 } from '../../../src/swarm/orchard-underground/rail'

const samples: number[] = []
function player(hz: number, diameter = 0.6) {
  const g = new Game(),
    r = new Route()
  Object.assign(g, start, {
    d: diameter,
    onDeck: false,
    outing: true,
    mrt: new MRT([]),
    orchard: r,
    items: [],
  })
  const n = Math.ceil(90 / hz)
  function until(goal: () => boolean, x: number, s: number, seconds = 12) {
    for (let j = 0; j < seconds * hz; j++) {
      if (goal()) return
      const a = r.inside ? Math.max(-1, Math.min(1, (x - g.x) * 1.5)) : 0
      const b = r.inside ? Math.max(-1, Math.min(1, (s + g.z) * 1.5)) : 1
      const c = Math.cos(g.yaw),
        h = Math.sin(g.yaw)
      const begin = performance.now()
      for (let i = 0; i < n; i++)
        g.step(
          1 / (hz * n),
          r.inside ? a * c - b * h : 0,
          r.inside ? a * h + b * c : Math.cos(g.yaw - start.yaw),
          true,
        )
      if (hz === 60 && r.inside) samples.push(performance.now() - begin)
    }
    assert.fail(`Missed ${x},${s} at ${hz} Hz: ${g.x},${-g.z} · ${g.elapsed} · ${r.inside}`)
  }
  function rollTo(x: number, s: number) {
    until(() => Math.hypot(g.x - x, r.s - s) < 0.09, x, s, 28)
  }
  return { g, r, until, rollTo }
}

function run(hz: number, reverse = false, rush = false, loops = 1) {
  const { g, r, until } = player(hz)
  r.reverse = reverse
  r.rush = rush
  let points = 0,
    count = 0
  for (let lap = 1; lap <= loops; lap++) {
    reverse = r.reverse
    until(() => r.inside, 0, 0, 4)
    const first = reverse ? 93 : 41,
      second = 134 - first,
      dir = reverse ? -1 : 1
    until(() => Math.abs(-g.z - first) < 0.12, 0, first, 22)
    assert.ok(r.paid)
    assert.ok(g.taken.has('orchard-underground/' + (reverse ? 'pass' : 'card')))
    until(() => g.x > 6.9, 7.3, first, 24)
    until(() => r.away !== undefined, 7.3, first, 16)
    until(() => g.x < 4, 0, first)
    until(() => g.x > 6.9, 7.3, first, 24)
    until(() => !r.away && !r.ride, 7.3, first, 16)
    until(() => g.x < 0.15, 0, first)
    until(() => Math.abs(-g.z - second) < 0.15, 0, second, 26)
    assert.ok(r.transfer)
    until(() => !r.inside, 0, second + 50 * dir, 22)
    assert.ok(!r.paid && r.completed)
    assert.ok(Math.abs(Math.cos(g.yaw - start.yaw) + 1) < 1e-6)
    assert.ok(Math.hypot(g.x - start.x, g.z - start.z) < 5)
    assert.equal(r.runs, lap)
    assert.equal(r.found.size, 4)
    if (lap > 2) assert.deepEqual([g.points, g.count], [points, count])
    points = g.points
    count = g.count
  }
  console.log(
    `${hz} Hz · ${rush ? 'rush' : 'normal'} · ${loops} trips · ${g.elapsed.toFixed(2)} s · ${g.count} items`,
  )
}
for (const hz of [12, 30, 60]) {
  run(hz)
  run(hz, true, true)
}
run(60, false, false, 20)

// Take the side aisle through all six lifts. Clear the column before turning in.
for (const diameter of [0.6, clearance]) {
  const { g, r, rollTo, until } = player(30, diameter)
  until(() => r.inside, 0, 0)
  rollTo(3.73, 2)
  rollTo(3.73, 41)
  assert.equal(r.lifts, 2)
  assert.ok(r.paid)
  rollTo(7.3, 41)
  until(() => r.rides === 2, 7.3, 41, 34)
  rollTo(3.73, 41)
  rollTo(3.73, 93)
  until(() => !r.inside, 3.73, 136, 30)
  assert.equal(r.lifts, 6)
  assert.equal(r.runs, 1)
  assert.ok(g.count > 0)
}

// Boost squarely into a pillar and into the glass between two platform doors.
{
  const { g, r, until, rollTo } = player(60)
  until(() => r.inside, 0, 0)
  rollTo(0, 13)
  const pause = (seconds: number, x: number, s: number) => {
    const by = r.time + seconds
    until(() => r.time >= by, x, s)
  }
  pause(2, 5, 13)
  assert.ok(g.x > 1.8 && g.x + g.d / 2 <= 2.351)
  rollTo(0, 13)
  rollTo(0, 42.65)
  pause(4, 9, 42.65)
  const t = r.services[1]
  assert.ok(g.x > 5 && g.x + g.d / 2 < t.edge)
  // Miss a full train, push on the closed leaf, then stop in the opening.
  until(() => t.phase < 0.4, 4.9, 41, 20)
  until(() => t.phase > t.dwell, 4.9, 41)
  assert.match(r.message, /Missed/)
  pause(2, 8, 41)
  assert.ok(g.x + g.d / 2 < t.edge && !r.ride)
  rollTo(t.edge + 0.08, 41)
  until(() => t.holding > 0.1, t.edge + 0.08, 41)
  assert.ok(t.open > 0.99)
  until(() => !!r.ride, 7.2, 41)
  pause(2, 12, 41)
  assert.ok(g.x + g.d / 2 <= t.edge + 3.021)
  until(() => r.rides === 2, 7.2, 41, 30)
  rollTo(0, 41)
  assert.ok(!r.ride && !r.away)
}

// Take the optional race at TE14. Arrive at the link with time for a clean run.
{
  const { r, until, rollTo } = player(30)
  r.rush = true
  until(() => r.inside, 0, 0)
  rollTo(0, 55)
  const t = r.services[3]
  until(() => t.until > 9 && t.until < 10, 0, 55, 16)
  rollTo(0, 93)
  rollTo(7.4, 93)
  until(() => !!r.ride, 7.4, 93)
  assert.ok(r.raced && r.ride === t)
}

// Wide loads remain outside, where ordinary collection still owns train cars.
{
  const { g, r } = player(60, 96)
  for (let i = 0; i < 60; i++) g.step(1 / 90, 0, 1, true)
  assert.ok(!r.inside && g.d > clearance)
  for (const p of [r.pieces[0], g.mrt!.trains[0].cars[1]]) {
    assert.ok(!canTake(4 * p.s - 0.001, p.s) && canTake(4 * p.s, p.s))
  }
  const portal = g.mrt!.byId.get('mE:NS22:7')!
  assert.ok(Math.hypot(portal.x - exit7[0], portal.z - exit7[1]) < 9)
  assert.ok(Math.abs(Math.hypot(start.x - portal.x, start.z - portal.z) - 9.2) < 0.01)
}
samples.sort((a, b) => a - b)
console.log(
  `60 Hz simulation: ${samples.length} frames, p50 ${samples[samples.length >> 1].toFixed(3)} ms, p95 ${samples[Math.floor(samples.length * 0.95)].toFixed(3)} ms`,
)
