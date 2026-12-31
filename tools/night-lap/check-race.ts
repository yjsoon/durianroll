import assert from 'node:assert/strict'
import { Race, coast, tick, countIn, type Input } from '../../src/night-lap/race'
import { Recorder, best, saveBest, pack, unpack, sample, gap } from '../../src/night-lap/ghost'
import {
  ideal,
  snacks,
  turnAt,
  turnAngle,
  start,
  stretch,
  line,
  safeSpeed,
  splits,
} from '../../src/night-lap/line'
import { turns, finish, length } from '../../src/night-lap/course'
import { clamp } from '../../src/geo'

assert.equal(snacks.length, 102)
assert.equal(snacks[101].s < finish, true)
assert.ok(Math.abs(length - 4927.88) < 0.02)
assert.ok(start < 0 && finish > 4700 && finish < length)
for (const p of snacks) {
  assert(Math.abs(p.lane) < 4)
  assert(Number.isFinite(p.x + p.z))
}
for (let i = 0; i < turns.length; i++) {
  assert.equal(turnAt(turns[i] - 9), i)
  assert.equal(turnAt(turns[i] + 9), i + 1)
  assert.ok(Math.abs(turnAngle[i]) > 0.22)
}
assert.equal(turnAt(start), 0)
assert.equal(stretch(2924), 'Fullerton hairpin')
assert.equal(stretch(2850), 'Fullerton hairpin')
assert.equal(stretch(2790), 'Anderson Bridge')
const test = new Race()
test.advance(1, { ...coast, boost: true })
assert.equal(test.player.s, start)
assert.equal(test.time, 0)
test.start()
for (let i = 0; i < countIn * 120; i++) {
  assert.equal(test.phase, 'lights')
  test.advance(tick)
}
assert.equal(test.time, 0)
assert.deepEqual(
  test.events.map((e) => (e.event === 'light' ? e.red : 0)),
  [1, 2, 3, 4, 5, 0],
)
assert.equal(test.phase, 'race')
test.start()
test.advance(1)
assert(test.player.speed > 10)
test.advance(0.5, { ...coast, brake: true })
assert(test.player.speed <= 9.1)
assert.equal(test.phase, 'race')
test.charge = 1
test.requestBoost()
test.advance(0.15)
assert.equal(test.boosted, 1)
assert(test.surge > 2)
assert(test.player.speed > 12)

type Pilot = (r: Race) => Input
const steer = (r: Race) => clamp((ideal(r.player.s + r.player.speed * 0.1) - r.player.lane) * 0.56, -1, 1)
const rapid: Pilot = (r) => ({
  steer: steer(r),
  boost: r.canBoost && safeSpeed(r.player.s) > 43,
  brake: false,
})
function run(name: string, hz: number, pilot: Pilot) {
  const race = new Race()
  const rec = new Recorder()
  let hits = 0,
    closest = 99,
    wall = 0,
    passes = 0
  race.sample = rec.capture
  race.start()
  for (let i = 0; i < hz * 180 && !race.finishTime; i++) {
    const first = race.player.s
    race.advance(1 / hz, pilot(race))
    assert.ok(race.player.s >= first - 0.2)
    for (const r of race.racers) {
      assert(Math.abs(r.lane) + r.radius < 7)
      assert(Number.isFinite(r.speed) && r.speed >= 0 && r.speed < 110)
      if (r === race.player || r.finish || Math.abs(r.s - race.player.s) > 8) continue
      const a = line(r.s, r.lane),
        b = line(race.player.s, race.player.lane)
      const u = clamp((b.x - a.x) * Math.sin(a.yaw) - (b.z - a.z) * Math.cos(a.yaw), -r.shaft, r.shaft)
      const dist = Math.hypot(b.x - a.x - u * Math.sin(a.yaw), b.z - a.z + u * Math.cos(a.yaw))
      closest = Math.min(closest, dist - r.radius - race.player.radius)
    }
    for (const e of race.events) {
      if (e.event === 'pass') passes++
      if (e.event === 'bump') {
        hits++
        if (e.wall) wall++
      }
    }
    race.events.length = 0
  }
  assert(race.finishTime > 75 && race.finishTime < 170)
  assert.equal(race.phase, 'parade')
  assert.equal(race.hits, hits)
  assert.equal(race.sectors.length, splits.length)
  assert.equal(race.sectors[2], race.finishTime)
  assert.equal(race.remaining, 0)
  assert.equal(
    race.food,
    race.picked.reduce((a, b) => a + b, 0),
  )
  assert.equal(
    race.sets,
    Array.from({ length: 34 }, (_, i) => race.picked.slice(i * 3, i * 3 + 3).every(Boolean)).filter(Boolean)
      .length,
  )
  assert.ok(closest >= 0, 'car interpenetration ' + closest)
  const lap = rec.finish(race)!
  const raw = pack(lap)
  assert.ok(raw.length < 20000)
  const restored = unpack(raw)!
  assert(restored)
  assert.deepEqual(restored.trace, lap.trace)
  assert.equal(sample(restored, -5).s, start)
  assert.ok(Math.abs(sample(restored, restored.time + 10).s - finish) < 1e-4)
  for (let t = 1; t < restored.time; t += 0.0127) {
    const { s, lane } = sample(restored, t)
    assert.ok(Math.abs(gap(restored, s, t)) < 0.051)
    assert.ok(Math.abs(lane) < 6.24)
    assert.ok(s >= start && s <= finish)
  }
  console.log(
    name,
    hz,
    'Hz',
    race.elapsed.toFixed(3),
    'P' + race.rank,
    race.food,
    'snacks',
    race.boosted,
    'surges',
    hits,
    'hits',
    wall,
    'wall',
    passes,
    'passes',
    closest.toFixed(3),
    'm clearance',
  )
  const final = race.rank
  for (let i = 0; i < 10; i++) race.advance(1)
  assert.equal(race.rank, final)
  assert.equal(race.elapsed, race.finishTime)
  assert(race.player.s <= finish + 18.02)
  return { lap, race }
}
const idle = run('coast', 60, () => coast)
for (const hz of [5, 20, 30, 90, 120]) {
  const res = run('coast', hz, () => coast)
  assert.deepEqual(res.lap, idle.lap)
}
assert.equal(idle.race.rank, 6)
const laps = [20, 30, 60, 120].map((hz) => run('race', hz, rapid))
for (const { race } of laps) {
  assert.equal(race.rank, 1)
  assert(race.food >= 95 && race.boosted >= 8)
  assert(race.finishTime + 9 < idle.race.finishTime)
}
for (const dir of [-1, 1]) {
  const { race } = run('hold', 30, () => ({ ...coast, steer: dir }))
  assert(race.hits >= 1 && race.rank === 6)
}

const m = new Map<string, string>()
const store = {
  getItem: (k: string) => m.get(k) ?? null,
  setItem: (k: string, s: string) => {
    m.set(k, s)
  },
}
const denied = {
  getItem() {
    throw Error('off')
  },
  setItem() {
    throw Error('quota')
  },
}
assert.equal(best(denied), undefined)
assert.equal(saveBest(idle.lap, denied), 'session')
assert.equal(best(denied)?.time, idle.lap.time)
assert.equal(saveBest(laps[0].lap, store), 'saved')
assert.equal(m.size, 1)
assert.equal(saveBest(idle.lap, store), 'slower')
assert.ok(best(store)!.time < idle.lap.time)
for (const bad of [
  null,
  '',
  'not JSON',
  'null',
  '["n",[],0]',
  pack(idle.lap).slice(0, -9),
  '['.repeat(90000),
  '[60,[10,5,60],"!"]',
  '[60,[10,30,60],"AAAA"]',
])
  assert.equal(unpack(bad), undefined)
console.log('Standing grid, 19 bends, photo finish and personal lap replay passed')
