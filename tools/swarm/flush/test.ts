// Run the integrated game from the repository root with npm run test-flush.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { canTake, Game } from '../../../src/game'
import type { Item } from '../../../src/items'
import { corridor, type Habitat } from '../../../src/habitats'
import { advance, tau } from '../../../src/motion'
import { hen, isBird, mynah, pigeon, rooster } from '../../../src/neighbours'

const tiles: Record<string, Habitat> = JSON.parse(gunzipSync(readFileSync('public/map/habitats/0_0.bin')).toString())
const { c } = tiles['-2_-1']
const flock = (j: number) => corridor(c, j, -4096, -2048).filter((t) => isBird(t.k))
// The pigeons review #98 rolled at, behind Bukit Ho Swee.
const reviewed = 1045, id = 'walk/-64069/-7026/a0'
assert.equal(flock(reviewed)[0].id, id)
const away = { x: 1e9, z: 0, d: 1 }
const fixed = (n: number, digits = 3) => +n.toFixed(digits)
const pace = (d: number) => Math.max(1.85, d ** 0.77 * 2.1) * 0.75

// 1. The review's roll through the real physics step, 90 substeps a second.
function roll(d: number) {
  const g = new Game(), birds = flock(reviewed), bird = birds[0], dt = 1 / 90
  g.onDeck = false
  g.d = d
  g.streetTime = 20
  g.items = birds
  g.x = bird.x - 4.2
  g.z = bird.z - 4.2
  g.yaw = Math.atan2(bird.x - g.x, g.z - bird.z)
  let peak = 0, air = 0, speed = 0, caught: number | undefined, landed = true
  for (let i = 0; i < 6 * 90 && caught === undefined; i++) {
    g.yaw = Math.atan2(bird.x - g.x, g.z - bird.z)
    g.step(dt, 0, 1)
    peak = Math.max(peak, bird.lift ?? 0)
    if (bird.lift) air += dt
    speed = Math.max(speed, Math.hypot(g.vx, g.vz))
    if (g.taken.has(id)) (caught = (i + 1) * dt), (landed = !bird.lift)
  }
  return { d, peak: fixed(peak), air: fixed(air, 2), speed: fixed(speed, 2), caught: caught && fixed(caught), landed }
}
const rolls = [1.35, 1.36, 1.39].map(roll)
console.log('Review roll at', id)
console.table(rolls)

// 2. Cost of one bird per physics step: catchable far and near, then too big to catch.
function cost(d: number, gap: number) {
  const bird = flock(reviewed)[0], player = { x: 0, z: 0, d, vx: 2, vz: 0 }, n = 150_000
  advance(bird, 20, 0, away)
  const start = performance.now()
  for (let i = 0; i < n; i++) {
    player.x = bird.x - gap
    player.z = bird.z
    advance(bird, 20 + i / 90, 1 / 90, player)
  }
  return Math.round(((performance.now() - start) / n) * 1e6)
}
const best = (d: number, gap: number) => Math.min(...[0, 1, 2, 3, 4].map(() => cost(d, gap)))
const ns = { far: best(3, 60), near: best(3, 3), small: best(0.7, 60) }
console.log('advance() per bird, ns:', ns)

// Below catch size the pigeon still makes the full-height escape. At catch
// size it hops, lands and is collected at the original instant.
assert.deepEqual(rolls.map(r => r.caught), [undefined, 2.378, 2.344])
assert(rolls[0].peak === 0.79 && rolls[0].caught === undefined && rolls[0].air > 0.85)
for (const r of rolls.slice(1)) {
  assert(r.peak > 0.08 && r.peak < 0.12 && r.air > 0.3 && r.air <= 0.37, 'no short hop at d = ' + r.d)
  assert(r.caught && r.landed)
}
assert(ns.far < 1500 && ns.near < 1500 && ns.small < 1500)

// 3. Straight passes at constant speed. Feeding the motion a distant player
// replays the unpatched walk, so each pass has an exact before and after.
const g = new Game()
g.onDeck = false
type Pass = { j: number; n: number; d: number; speed: number; angle: number; side: number; start: number; dt: number }
function pass({ j, n, d, speed, angle, side, start, dt }: Pass, hop: boolean, dash?: { speed: number; frame?: number }) {
  const bird = flock(j)[n], ux = Math.cos(angle), uz = Math.sin(angle)
  advance(bird, start, 0, away)
  g.d = d
  g.taken.clear()
  const run = g.reach(bird) + 1.5 + speed * 1.2
  g.x = bird.x - ux * run - uz * side
  g.z = bird.z - uz * run + ux * side
  const out = { at: undefined as number | undefined, peak: 0, air: 0, beat: 0, lift: 0, first: 0, frame: 0, track: [] as number[] }
  let sprint = dash?.frame ?? Infinity
  for (let i = 0; i * dt < (2 * run) / speed + 1; i++) {
    const t = start + i * dt, v = i >= sprint ? dash!.speed : speed
    g.vx = ux * v
    g.vz = uz * v
    advance(bird, t, dt, hop ? g : { ...away, d })
    g.x += g.vx * dt
    g.z += g.vz * dt
    const lift = bird.lift ?? 0
    out.track.push(bird.x, bird.z, bird.yaw)
    if (lift) {
      out.air += dt
      out.first ||= i * dt
      out.frame ||= i + 1
      out.beat = Math.max(out.beat, bird.motion!.phase / tau)
      if (dash && hop) sprint = out.frame
    }
    out.peak = Math.max(out.peak, lift)
    const dist = Math.hypot(bird.x - g.x, bird.z - g.z)
    const reach = g.reach(bird)
    g.contact(bird)
    if (g.taken.has(bird.id)) {
      // Mid-air the bodies must really overlap, as for any flushed bird.
      if (lift) assert(Math.hypot(dist, 0.039 + lift + bird.s * 0.41 - d / 2) <= d / 2 + bird.r + 0.05)
      else assert(dist <= reach + 1e-9)
      return { ...out, at: i * dt, lift }
    }
    g.d = d
  }
  return out
}
const sites = new Map<number, [number, number]>()
for (let j = 0; j < c.length && sites.size < 4; j += 5)
  flock(j).forEach((t, n) => sites.has(t.k) || sites.set(t.k, [j, n]))
assert.deepEqual([...sites.keys()].sort(), [pigeon, mynah, rooster, hen])
let total = 0, hopped = 0, same = 0, misses = 0, dashes = 0, cut = 0
const random = Math.random
Math.random = () => assert.fail('bird motion must stay seeded')
for (const [k, [j, n]] of sites) {
  const s = flock(j)[n].s, flier = k === pigeon || k === mynah
  for (const scale of [1, 1.5, 4]) {
    const d = s * 4 * scale
    for (const rate of [0.3, 1, 2.4]) for (let a = 0; a < 4; a++) for (let o = -8; o <= 8; o++) for (const start of [20, 23.7]) {
      const run: Pass = { j, n, d, speed: pace(d) * rate, angle: a * 1.57 + 0.3, side: (o / 8) * (d * 0.65 + s), start, dt: 1 / (90 + 30 * (a % 2)) }
      const before = pass(run, false), after = pass(run, true)
      total++
      if (after.peak) hopped++
      if (before.at === undefined) misses++
      // Same ground track, same catch, same instant.
      assert.equal(before.peak, 0)
      assert.deepEqual(after.track, before.track)
      assert.equal(after.at, before.at)
      if (after.at === undefined) continue
      same++
      assert.equal(after.lift, 0, 'still airborne when the ordinary reach arrived')
    }
    // Shape: about a third of the bird's length for fliers, a sixth for fowl.
    const hop = pass({ j, n, d, speed: pace(d), angle: 0.3, side: 0, start: 20, dt: 1 / 120 }, true)
    assert.deepEqual(hop, pass({ j, n, d, speed: pace(d), angle: 0.3, side: 0, start: 20, dt: 1 / 120 }, true))
    assert(hop.peak >= s * (flier ? 0.25 : 0.125) && hop.peak <= s * (flier ? 0.32 : 0.19) && hop.peak < 0.14)
    assert(hop.air > 0.27 && hop.air < (flier ? 0.37 : 0.31) && hop.beat > 0.85 && hop.beat < 1.1)
    assert(hop.at! - hop.first - hop.air > 0.05, 'no time to settle')
    // A full flick dash that fires as the bird takes off, after a slow creep.
    // Its descent shortens and the catch still occurs at the same instant.
    for (let o = -8; o <= 8; o++) {
      const run: Pass = { j, n, d, speed: pace(d) * 0.3, angle: 0.3, side: (o / 8) * (d * 0.65 + s), start: 20, dt: 1 / 90 }
      const after = pass(run, true, { speed: pace(d) * 3.7 })
      if (!after.frame) continue
      assert.equal(after.at, pass(run, false, { speed: pace(d) * 3.7, frame: after.frame }).at)
      if (after.at === undefined) continue
      dashes++
      assert.equal(after.lift, 0)
      if (after.air < 0.25) cut++
    }
    if (scale === 1) console.log(flock(j)[n].name, { hop: fixed(hop.peak), air: fixed(hop.air, 2), beats: fixed(hop.beat, 2) })
  }
}
assert(hopped > total * 0.98 && same > total * 0.6 && misses > total * 0.1 && dashes > 100 && cut > dashes * 0.5)
console.log({ passes: total, hopped, collected: same, passedBy: misses, changed: 0, dashes, cutShort: cut })

// 4. Flockmates get their own seeded height, the same on every run.
const heights = () => flock(reviewed).map((t, n) => fixed(pass({ j: reviewed, n, d: 1.4, speed: 2, angle: 0.3, side: 0, start: 20, dt: 1 / 120 }, true).peak, 4))
assert.deepEqual(heights(), heights())
assert(new Set(heights()).size > 1)

// 5. A durian that lingers at hopping range: at most one hop every 3 s, and
// a bird inside the ordinary reach margin stays on the ground.
for (const [gap, wanted] of [[0.63, true], [0.3, false]] as const) {
  const bird = flock(reviewed)[0], player = { x: 0, z: 0, d: 1.4, vx: 0, vz: 0 }, starts: number[] = []
  advance(bird, 20, 0, away)
  for (let i = 0; i < 90 * 12; i++) {
    player.x = bird.x + g.reach(bird) + gap
    player.z = bird.z
    advance(bird, 20 + i / 90, 1 / 90, player)
    if (bird.motion!.flight !== starts.at(-1)) starts.push(bird.motion!.flight!)
  }
  assert.equal(starts.length > 0, wanted)
  assert(starts.length < 5 && starts.every((t, i) => !i || t - starts[i - 1] > 3))
}
// After a real flush the bird rests at its landing spot for the usual 7 s,
// even if the durian grows to catch size meanwhile.
{
  const bird = flock(reviewed)[0], player = { x: 0, z: 0, d: 1.3, vx: 0, vz: 0 }
  advance(bird, 20, 0, away)
  let flushed = 0, next = 0
  for (let i = 0; i < 90 * 9; i++) {
    player.x = bird.x + g.reach(bird) + 0.63
    player.z = bird.z
    advance(bird, 20 + i / 90, 1 / 90, player)
    flushed ||= bird.motion!.flight!
    if (i === 30) assert(bird.lift! > 0.6), (player.d = 1.4)
    if (bird.motion!.flight !== flushed) next ||= bird.motion!.flight!
  }
  assert(flushed === 20 && next - flushed > 7 && next - flushed < 7.1)
}
// 6. Returning to the seeded patrol must not pull a slow pigeon or myna
// backwards at the seven-second boundary. Use every small flier in this
// tile, triggering real takeoffs instead of assigning flight timestamps.
const locals: Item[] = []
for (let j = 0; j < c.length; j += 5) locals.push(...flock(j))
const fliers = locals.filter(it => it.k === pigeon || it.k === mynah)
assert.equal(fliers.length, 376)
const arrivals = [0, 7, 20, 40]
const fresh = (it: Item) => ({ ...it, motion: { ...it.motion! } })
for (const hz of [20, 30, 60, 120]) {
  const dt = 1 / hz
  let maxStep = 0, jumps = 0, total = 0, travel = 0
  for (const original of fliers) for (const start of arrivals) {
    const bird = fresh(original), walker = fresh(original)
    advance(bird, start, 0, away)
    const launch = { x: bird.x, z: bird.z, d: 0.6 }
    advance(bird, start, dt, launch)
    assert.equal(bird.motion.flight, start)
    advance(bird, start + 0.44, dt, away)
    assert(Math.abs(bird.lift! - 0.79) < 1e-6)
    advance(bird, start + 0.9, dt, away)
    assert.equal(bird.lift, 0)
    if (Math.hypot(bird.x - launch.x, bird.z - launch.z) >= 1.35) travel++
    // All the way from touchdown to the handoff, limit travel to the
    // walking speed plus 29 mm of lateral sway at 0.94 rad/s. Bound head
    // turns as well, including those near a path reversal.
    const limit = Math.hypot(bird.motion.speed, 0.029 * 0.94) * dt + 1e-8
    for (let frame = Math.round(hz * 0.9) + 1; frame <= hz * 7; frame++) {
      const { x, z, yaw } = bird
      advance(bird, start + frame / hz, dt, away)
      const step = Math.hypot(bird.x - x, bird.z - z)
      const angle = bird.yaw - yaw
      assert(Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) < dt * 6, 'instant head turn after landing')
      if (step > limit) jumps++
      if (frame === hz * 7) maxStep = Math.max(maxStep, step)
    }
    advance(walker, start + 7, dt, away)
    assert.deepEqual([bird.x, bird.z, bird.yaw, bird.motion.phase], [walker.x, walker.z, walker.yaw, walker.motion.phase])
    total++
  }
  console.log('Flight handoffs', { hz, total, jumps, maxStepCm: fixed(maxStep * 100, 2) })
  assert.equal(jumps, 0, 'bird jumped after landing')
  assert(travel > total * 0.7, 'the flock stopped making full-length flights')
}

// 7. Flick at the top of a hop. The bird needs several short steps to
// descend, without dropping from the crest or missing a ground pickup.
for (const hz of [90, 120]) {
  const dt = 1 / hz
  let biggest = 0, landed = 0
  for (const original of locals) {
    const bird = fresh(original), walker = fresh(original)
    const d = 4 * bird.s
    const speed = pace(d)
    g.taken.clear()
    g.d = d
    g.vx = speed * 0.3
    g.vz = 0
    advance(bird, 20, 0, away)
    g.x = bird.x - d * 0.65 - bird.r - 0.2 - (g.vx + 1) * (2 * dt + 0.39)
    g.z = bird.z
    let steps = 0
    for (let i = 0; i * dt < 0.7; i++) {
      if (i * dt >= 0.165) g.vx = speed * 3.7
      const last = bird.lift!
      advance(bird, 20 + i * dt, dt, g)
      advance(walker, 20 + i * dt, dt, away)
      assert(bird.x === walker.x && bird.z === walker.z && bird.yaw === walker.yaw)
      if (i === 1) assert(bird.lift! > 0)
      if (bird.lift! < last) steps++
      biggest = Math.max(biggest, last - bird.lift!)
      g.x += g.vx * dt
      const groundContact = Math.hypot(walker.x - g.x, walker.z - g.z) <= g.reach(walker)
      g.contact(bird)
      assert.equal(g.taken.has(bird.id), groundContact)
      if (groundContact) {
        assert.equal(bird.lift, 0)
        assert(steps >= 2, 'the bird dropped to the pavement in one frame')
        landed++
        break
      }
    }
  }
  assert.equal(landed, locals.length)
  assert(biggest < 3.25 * dt, 'abrupt descent during a flick')
  console.log('Crest dashes', { hz, landed, maxStepCm: fixed(biggest * 100, 2) })
}

// 8. The pickup tolerance also decides whether a full flight is allowed.
for (const [kind, [j, n]] of sites) {
  for (const delta of [-2e-7, -5e-8, 0]) {
    const b = flock(j)[n], d = b.s * 4 + delta
    advance(b, 20, 0, away)
    advance(b, 20, 1 / 90, { x: b.x, z: b.z, d })
    assert.equal(b.motion!.flight === undefined, canTake(d, b.s), 'threshold for ' + kind)
  }
}
// A smaller roll returning after the hop cooldown can still start a
// full flight. Retained motion objects must not reuse stale hop durations.
{
  const bird = flock(reviewed)[0]
  advance(bird, 20, 0, away)
  advance(bird, 20, 1 / 90, { x: bird.x + 1.4 * 0.65 + bird.r + 0.63, z: bird.z, d: 1.4 })
  advance(bird, 20.18, 1 / 90, away)
  assert(bird.lift! > 0 && bird.lift! < 0.12)
  advance(bird, 28, 1 / 90, { x: bird.x, z: bird.z, d: 0.6 })
  advance(bird, 28.44, 1 / 90, away)
  assert(Math.abs(bird.lift! - 0.79) < 1e-6)
}
Math.random = random
console.log('Flush passed')
