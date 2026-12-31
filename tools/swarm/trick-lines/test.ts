import assert from 'node:assert/strict'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { play } from '../../play-route/route'
import { visited } from '../../../src/day-trips'
import { heading, world } from '../../../src/market'

// Drive from the LTA segment itself, independently of the course transform.
const streets = JSON.parse(gunzipSync(readFileSync('public/map/streets/-1_-1.bin')).toString())
const [x, z, u, v] = streets.kerb[2698].slice(4, 8)
const yaw = Math.atan2(z - v, x - u)
const c = Math.sin(yaw),
  s = -Math.cos(yaw)
const start = { x: (x + u) / 2 - 4.1 * c, z: (z + v) / 2 - 4.1 * s, yaw, d: 0.6 }
const baseline = process.argv.includes('--base')
const dir = process.env.CAPTURE
if (dir) mkdirSync(dir, { recursive: true })
const course = baseline ? undefined : await import('../../../src/swarm/trick-lines')
if (course) assert(Math.hypot(course.start.x - start.x, course.start.z - start.z) < 0.001)
for (const hz of [30, 20, 60] as const) {
  let kerb = 0,
    bank = 0,
    high = 0,
    turned = false
  let cue = 0,
    turn = 0,
    touchdown = 0
  const run = await play({
    start: { ...start, pitch: 0.14 },
    seconds: 10,
    hz,
    enter({ game, view }) {
      course?.enter(game, view)
    },
    controls({ game: g, time }) {
      const f = (g.x - start.x) * c + (g.z - start.z) * s - 4.1
      if (Math.abs(f) < 0.1) kerb = Math.max(kerb, g.roof)
      if (Math.abs(f - 5.3) < 0.3) bank = Math.max(bank, g.roof)
      if (f > 8.99) high = Math.max(high, g.roof)
      if (g.tricks?.turnNow && !cue) cue = time
      if (f >= 5 && !turned) {
        turned = true
        turn = time
      }
      if (g.tricks?.wins.size && !touchdown) {
        assert.equal(g.roof, 0)
        assert.match(g.tricks.status, /Jade.*Bullseye/)
        touchdown = time
      }
      return { forward: 1, side: turned ? 1 : 0 }
    },
    capture: ({ frame }) =>
      hz === 30 && [1, 69, 87, 146, 153, 167, 203, 225, 235, 242, 250, 255, 270].includes(frame),
    png: ({ frame }, b) => {
      if (dir) writeFileSync(`${dir}/${baseline ? 'base' : 'line'}-${frame}.png`, b)
    },
  })
  console.log({
    hz,
    kerb,
    bank,
    high,
    cue,
    turn,
    touchdown,
    load: run.loadMs,
    update: run.updateMs,
    view: run.viewMs,
    raster: run.rasterMs,
    bytes: run.mapBytes,
    scene: run.trace[0].scene,
    captures: run.captures,
    pickups: run.pickups.map((p) => p.name),
    stalls: run.stalls,
    points: run.points,
  })
  if (!baseline) {
    assert(kerb >= 0.055, 'missing raised kerb support')
    assert(bank > 0.09, 'missing bank support')
    assert(high > 0.23, 'no rise after rolling off the lip')
    assert(cue > 0 && turn - cue >= 0.18, 'no advance turn cue')
    assert(touchdown > 8 && touchdown < 8.6 && visited('trick-lines'))
    assert.equal(run.stalls.length, 0)
    assert.equal(run.pickups.filter((p) => p.id.startsWith('trick-lines/')).length, 4)
    for (const p of run.pickups) assert(p.d >= p.span * 4)
  }
}

if (!course) process.exit(0)
// Follow a short Coral jump with a clean retry, then repeat it. Reverse
// physically back up the run-in. Never warp or refill the collected kueh.
let leg = 0,
  reverseAt = 0,
  banked = false,
  before = 0
const results: string[] = []
const retry = await play({
  start,
  hz: 30,
  seconds: 55,
  size: [360, 640],
  enter({ game, view }) {
    course.enter(game, view)
    game.steady = true
  },
  controls({ game: g, time }) {
    const f = (g.x - start.x) * c + (g.z - start.z) * s - 4.1
    const r = (g.z - start.z) * c - (g.x - start.x) * s
    const line = g.tricks!
    assert(!line.art.track.children[0].visible, 'moving burst in steady mode')
    if (!reverseAt && /Short|Bullseye|Landed|Missed|broken|Wide|Long/.test(line.status)) {
      results.push(line.status)
      if (!leg) assert.equal(line.wins.size, 0)
      else {
        assert.equal(line.wins.size, 1)
        assert.equal(g.points - before, leg === 1 ? 1000 : 0)
      }
      reverseAt = time + 0.3
    }
    if (reverseAt) {
      if (time < reverseAt) return {}
      if (f >= -3.7) return { forward: -1, side: Math.max(-1, Math.min(1, -0.9 * r)), boost: true }
      leg++
      before = g.points
      reverseAt = 0
      banked = false
    }
    if (f >= 5) banked = true
    return { forward: 1, side: banked ? -1 : 0, boost: banked && leg > 0 }
  },
  done: () => results.length === 3,
  capture: ({ frame }) => [160, 254, 620].includes(frame),
  png: ({ frame }, b) => {
    if (dir) writeFileSync(`${dir}/retry-${frame}.png`, b)
  },
})
assert.equal(results.length, 3)
assert.match(results[0], /Short/)
assert.match(results[1], /Coral.*Bullseye/)
assert.equal(new Set(retry.pickups.map((p) => p.id)).size, retry.pickups.length)
console.log('Return', results, retry.seconds, retry.stalls)

// Rebuild and dispose on the same live map: a page unload would mask
// leaked geometry and extra copies of the snack trail.
await play({
  start,
  hz: 20,
  seconds: 9,
  enter({ game: g, view }) {
    const count = () => {
      let n = 0
      view.scene.traverse(() => n++)
      return n
    }
    const samples = []
    const stock = g.stock.length
    for (let i = 0; i < 20; i++) {
      const line = course.enter(g, view)
      view.draw(0, 0)
      assert.equal(g.items.filter((p) => p.id.startsWith('trick-lines/')).length, 5)
      const on = count()
      course.leave(g, view)
      view.draw(0, 0)
      assert(!g.tricks && !line.art.track.parent)
      assert(!g.items.some((p) => p.id.startsWith('trick-lines/')))
      assert.equal(g.stock.length, stock)
      samples.push([on, count()])
    }
    console.log('20 mounts [on,off]', samples[0], samples.at(-1))
    assert.deepEqual(samples.at(-1), samples[1])
    course.enter(g, view)
  },
  controls: ({ time }) => (time < 0.5 ? { turn: 0.5 } : time < 1 ? { turn: -0.5 } : { forward: 1 }),
  done: ({ game }) => {
    assert(!game.tricks!.wins.size)
    return game.tricks!.status.startsWith('Missed turn')
  },
}).then((run) => assert(run.seconds < 9, 'straight line should miss the fork'))

for (const d of [1.3, 120]) {
  const run = await play({
    start: { ...start, d },
    hz: 20,
    seconds: 3,
    enter({ game, view }) {
      course.enter(game, view)
    },
    controls: () => ({ forward: 1 }),
    done: ({ game: g }) => {
      assert.equal(g.tricks!.art.track.visible, d < 2)
      assert(!g.tricks!.wins.size)
      return false
    },
  })
  console.log('Return size', d, '→', run.trace.at(-1)!.d, 'm', run.pickups.length, 'pickups')
}

// Same solid Block 58 wall as tools/play-route/obstacle, with tricks active.
const wall = await play({
  start: { ...world(74, 8.4), yaw: heading, d: 1 },
  hz: 30,
  seconds: 9,
  enter({ game, view }) {
    course.enter(game, view)
  },
  controls: ({ time }) => (time < 1.25 ? {} : time < 7 ? { forward: 1 } : { forward: -1, turn: 0.12 }),
})
assert.equal(wall.stalls.length, 1)
assert(wall.stalls[0].from < 6 && wall.stalls[0].to >= 7 && wall.stalls[0].to < 9)
assert(Math.hypot(wall.trace[6].x - wall.trace.at(-1)!.x, wall.trace[6].z - wall.trace.at(-1)!.z) > 1)
console.log('Block 58 contact and recovery', wall.stalls)
