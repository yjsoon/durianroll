// Run after applying integrate.patch:
//   node --import tsx tools/swarm/rail-resume/test.ts
// Every comparison forks identical rolls. One keeps running, one goes through
// the JSON save and a new Game, and a control loads the same save without the
// `resume` key, which is what the base build wrote.
import assert from 'node:assert/strict'
import { Game } from '../../../src/game'
import { MRT } from '../../../src/mrt'
import { inventory, readRoll, saves } from '../../../src/saves'
import { rollUp } from '../../../src/swarm/mrt-snake/rail'
import { crossing, restoreResume, saveResume } from '../../../src/swarm/rail-resume'

const report: string[] = []
const m = (v: number) => v.toFixed(2)

// The save and restore lines of src/main.ts that carry street state.
function reload(g: Game, make: () => Game, keep = true) {
  const { x, z, d, bank, yaw, count, elapsed, streetTime, roof, onDeck } = g
  const text = JSON.stringify({
    version: 4, roof, x, z, d, bank, yaw, count, elapsed, streetTime,
    resume: keep ? saveResume(g) : undefined, onDeck, ...inventory(g),
  })
  saves.setItem('rail-resume', text)
  const next = make()
  const restored = readRoll('rail-resume', next)!
  assert('resume' in restored, 'apply tools/swarm/rail-resume/integrate.patch before this test')
  const { taken, matchWins, rotation, sticky, water, trail, finds, carriage, deliveries, shifted, drinks,
    resume, ...state } = restored
  Object.assign(next, state, { moving: false })
  for (const id of taken) next.taken.add(id)
  restoreResume(next, resume)
  return { game: next, bytes: text.length }
}

// 1. East West set 12: catch the tail car at street time zero with a 96 m fruit.
const hz = 60, seconds = 8, ids = [0, 1, 2, 3, 4, 5].map(n => 'mC:EW12:12:' + n)
function railRoll() {
  const g = new Game()
  g.mrt = new MRT([])
  g.onDeck = false
  return g
}
function caught() {
  const g = railRoll()
  const tail = g.mrt!.byId.get(ids[5])!, next = g.mrt!.byId.get(ids[4])!
  g.x = tail.x
  g.z = tail.z
  g.d = 96
  // Face along the departing train. Forward is (sin yaw, −cos yaw).
  g.yaw = Math.atan2(next.x - tail.x, tail.z - next.z)
  rollUp(g, g.mrt!.near(g.x, g.z, 200), g.x, g.z)
  assert.deepEqual([...g.taken], [ids[5]], 'the tail car at t = 0')
  return g
}
const pose = (g: Game) => {
  g.mrt!.update(g.streetTime, g.taken)
  return ids.map(id => {
    const { x, z, lift, yaw, tilt, active, tail } = g.mrt!.byId.get(id)!
    return { x, z, lift, yaw, tilt, active, tail }
  })
}
// Hold forward and note the street time of each further pickup.
function chase(g: Game, frames: number, peer?: Game) {
  const pickups: [string, number][] = []
  for (let i = 0; i < frames; i++) {
    const before = g.taken.size
    g.step(1 / hz, 0, 1)
    peer?.step(1 / hz, 0, 1)
    if (g.taken.size > before) pickups.push([[...g.taken].at(-1)!, g.streetTime])
    if (peer) {
      assert.deepEqual([peer.x, peer.z, peer.d, peer.streetTime], [g.x, g.z, g.d, g.streetTime], 'same roll')
      assert.deepEqual(pose(peer), pose(g), `train pose at ${g.streetTime} s`)
      assert.deepEqual([...peer.taken], [...g.taken], `inventory at ${g.streetTime} s`)
    }
  }
  return pickups
}
for (const at of [0.1, 1.5]) {
  // The clock runs while a restored roll waits for input, so wait in all three.
  const live = caught()
  for (let i = 0; i < Math.round(at * hz); i++) {
    live.step(1 / hz, 0, 0)
    pose(live) // the view places every train each frame
  }
  const train = live.mrt!.trains[live.mrt!.byId.get(ids[4])!.set!]
  const { braked, release } = train
  assert.deepEqual([braked, release], [0, 0.24])

  const saved = reload(live, railRoll), old = reload(live, railRoll, false)
  const again = saved.game.mrt!.trains[train.cars[4].set!]
  assert.deepEqual([again.braked, again.release], [braked, release], 'brake pulse and pickup spacing')
  assert.deepEqual(pose(saved.game), pose(live), 'pose on reload')
  const car = pose(live)[4], drift = pose(old.game)[4]
  const shift = Math.hypot(car.x - drift.x, car.z - drift.z)

  // Drive the old save first. It may not share a step with the live roll.
  const stale = chase(old.game, seconds * hz)
  const pickups = chase(live, seconds * hz, saved.game)
  assert(pickups.length && pickups[0][0] === ids[4], 'car 4 is the next pickup')
  assert(pickups[0][1] >= release, 'spacing holds after a reload')
  report.push(`MRT reload at ${at} s: next ${pickups[0][0]} at ${pickups[0][1].toFixed(3)} s both ways, ` +
    `${pickups.length} pickups and ${seconds * hz} frames of six poses equal; without the key car 4 sits ${m(shift)} m ahead ` +
    `and its pickup is at ${stale[0]?.[1].toFixed(3) ?? 'not within ' + seconds} s; key ${saved.bytes - old.bytes} bytes`)
  if (at === 0.1) {
    assert(stale[0][1] < release, 'control: the base reload ignores the 0.24 s spacing')
  } else {
    assert(shift > 14.5 && shift < 14.55, `control: car 4 shifts ${shift} m on a base reload`)
    assert.notEqual(stale[0]?.[1], pickups[0][1], 'control: the base reload changes the next pickup')
  }
}

// 2. The Seng Poh crossing: block the file as it is about to leave, then go.
const tile = '-2_-1', tick = 1 / 30
const kerb = { x: -2495.2, z: -40.4 }, aside = { x: -2470, z: -40.4 }
function street() {
  const g = new Game()
  g.onDeck = false
  g.d = 3
  g.pavements.add(tile, { foot: [], rail: [], bollard: [] })
  return g
}
const file = (g: Game) => g.actors.filter(t => t.id.startsWith('walk/lunch-rush/cross/'))
const along = (t: { x: number; z: number }) => ((t.x - kerb.x) * 5.9 + (t.z - kerb.z) * 7.8) / Math.hypot(5.9, 7.8)
function move(g: Game, frame: number, where: { x: number; z: number }) {
  g.x = where.x
  g.z = where.z
  g.streetTime = frame * tick
  g.items = g.pavements.around(g.x, g.z, g.d)
  g.moveActors(tick)
  const walkers = file(g)
  assert.equal(walkers.length, 6)
  return walkers.map(({ x, z, yaw, motion }) => ({ x, z, yaw, velocity: motion!.velocity, phase: motion!.phase }))
}
// Stand on the paint until `leave`, then wait 25 m away, clear of the file.
const spot = (leave: number) => (frame: number) => frame * tick < leave ? kerb : aside
// Rebuild one of two identical rolls at `at`, then compare every frame to 84 s.
// A heading is taken mid-crossing in each later signal cycle, per walker:
// +1 towards the far kerb, −1 back, 0 while the file waits.
function compare(where: (frame: number) => { x: number; z: number }, at: number, rebuild: (g: Game) => Game) {
  const live = street()
  let other = street(), jump: number[] = [], before: number[][] = []
  const heading: number[][][] = [[], []]
  for (let frame = 0; frame <= 84 / tick; frame++) {
    const time = frame * tick, fork = frame === Math.round(at / tick)
    if (fork) other = rebuild(other)
    const a = move(live, frame, where(frame)), b = move(other, frame, where(frame))
    if (fork) jump = a.map((p, i) => Math.hypot(p.x - b[i].x, p.z - b[i].z))
    if (time >= at && !jump.some(v => v > 1e-9)) assert.deepEqual(b, a, `crossing at ${time} s`)
    const now = [a.map(along), b.map(along)]
    if (time > at && Math.abs(time % 28 - 4.5) < tick / 2)
      for (const n of [0, 1]) heading[n].push(now[n].map((v, i) => Math.sign(v - before[n][i])))
    before = now
  }
  return { jump, heading }
}
const cycles = (h: number[][]) => h.map(six => new Set(six).size === 1 ? six[0] : `(${six})`).join(', ')
const evict = (g: Game) => {
  g.pavements.remove(tile)
  g.pavements.add(tile, { foot: [], rail: [], bollard: [] })
  return g
}
for (const at of [1.6, 9, 40]) {
  const streamed = compare(spot(5), at, evict)
  const saved = compare(spot(5), at, g => reload(g, street).game)
  const old = compare(spot(5), at, g => reload(g, street, false).game)
  for (const run of [streamed, saved]) {
    assert(run.jump.every(v => v === 0), `six positions at ${at} s: ${run.jump.map(m)}`)
    assert.deepEqual(run.heading[1], run.heading[0], 'next directions')
    assert(run.heading[0].length && run.heading[0].some(six => six.every(v => v)), 'the file walks again')
  }
  report.push(`Crossing rebuilt at ${at} s: six positions equal every frame to 84 s and next headings ` +
    `[${cycles(saved.heading[1])}] match the live [${cycles(saved.heading[0])}], after eviction and after reload; ` +
    `without the key slots 0–5 jump ${old.jump.map(m).join('/')} m and head [${cycles(old.heading[1])}]`)
  if (at === 9) assert.equal(m(old.jump[0]), '15.59', 'control: slot 0 on a base rebuild')
  if (at > 1.6) assert.notDeepEqual(old.heading[1], old.heading[0], 'control: a base rebuild reverses the file')
}
// A file that has left keeps walking when the fruit arrives after a reload.
const late = (frame: number) => frame * tick < 1.6 ? aside : kerb
const walking = compare(late, 1.6, g => reload(g, street).game)
assert(walking.jump.every(v => v === 0) && walking.heading[0][0].every(v => v === 1))
assert.deepEqual(walking.heading[1], walking.heading[0])
const stranded = compare(late, 1.6, g => reload(g, street, false).game)
assert.notDeepEqual(stranded.heading[1], stranded.heading[0], 'control: a base reload calls the file back')
report.push(`Fruit arriving at 1.6 s, just after a reload: the file keeps walking [${cycles(walking.heading[1])}]; ` +
  `without the key it is called back [${cycles(stranded.heading[1])}]`)

// 3. The key is absent until needed, expires, and ignores anything else.
const idle = railRoll()
idle.streetTime = 500
assert.equal(saveResume(idle), undefined, 'no key for an untouched roll')
const pulse = caught()
pulse.streetTime = 2.99
assert.deepEqual(saveResume(pulse), { rail: [['EW12:12', 0, 0.24]] })
pulse.streetTime = 3
assert.equal(saveResume(pulse), undefined, 'a finished pulse is not saved')
const waited = street()
waited.streetTime = 1.6
crossing(waited).cycle = 0
crossing(waited).held = true
assert.deepEqual(saveResume(waited), { lunch: [0, false, true] })
waited.streetTime = 56
assert.equal(saveResume(waited), undefined, 'the file is rebuilt from the timetable after a missed cycle')

const strict = railRoll()
strict.streetTime = 1.5
const untouched = () => strict.mrt!.trains.every(t => t.braked === -Infinity && t.release === -Infinity)
for (const bad of [
  null, 7, 'rail', [], { rail: 'EW12:12', lunch: 3 }, { rail: [null, 5, ['EW12:12'], ['EW12:12', '0', 0.24]] },
  { rail: [['EW12:12', 2, 2.24]] }, // braked after the clock
  { rail: [['EW12:12', 0, 1.75]] }, // spacing beyond now + 0.24
  { rail: [['EW12:12', 0.5, 0.2]] }, // release before the brake
  { rail: [['EW12:12', -9, -8.76]] }, // long finished
  { rail: [['EW12:999', 0, 0.24], ['XX00:0', 0, 0.24], ['EW12:12:5', 0, 0.24]] },
  { rail: [['EW12:12', 0, null]] }, { rail: [['EW12:12', 1e999, 0.24]] },
  { lunch: [1, false, null] }, // a cycle that has not started
  { lunch: [0.5, false, null] }, { lunch: [-1, false, true] }, { lunch: [0, 1, null] }, { lunch: [0, false, 'yes'] },
  { lunch: [0] },
]) {
  restoreResume(strict, bad)
  assert(untouched(), JSON.stringify(bad))
  assert.equal(saveResume(strict), undefined, JSON.stringify(bad))
}
strict.streetTime = 90
restoreResume(strict, { lunch: [1, true, false] })
assert.equal(saveResume(strict), undefined, 'a file two cycles old')
restoreResume(strict, { rail: [['EW12:12', 88, 88.24]], lunch: [2, true, false] })
assert.deepEqual(saveResume(strict), { rail: [['EW12:12', 88, 88.24]], lunch: [2, true, false] })

console.log(report.join('\n'))
console.log('rail-resume: ok')
