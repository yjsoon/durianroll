import assert from 'node:assert/strict'
import { Game, opening, canTake, makeProp, trials } from './src/game'
import { mulberry, clamp } from './src/geo'
import { hallLocal, heading } from './src/market'
import { specs } from './src/props'

const random = mulberry(13317)
const totals: number[] = [],
  collisions: number[] = [],
  minutes: number[] = []
const problems: unknown[][] = []
const n = Number(process.argv[2] || 512)
for (let j = 0; j < n; j++) {
  const g = new Game()
  const fps = [30, 60, 90, 120][j % 4]
  const boost = j % 3 === 0
  const angle = 2 * Math.PI * random()
  const amplitude = 0.07 + random() * 0.43,
    off = (random() - 0.5) * 0.43
  const delay = random() * 2.7
  let maxU = 0,
    last = delay,
    stalled = 0,
    prev = 0.6
  const seen = new Set<string>()
  g.pickup = (i) => {
    assert(!seen.has(i.id) && canTake(g.d, i.s) && i.k !== -4 && i.indoor)
    seen.add(i.id)
  }
  for (let k = 0; k < fps * 47 && g.indoors; k++) {
    const t = k / fps
    if (t < delay) {
      g.step(1 / fps, 0, 0)
      continue
    }
    const { u, v } = hallLocal(g.x, g.z)
    const speed = j % 5 === 0 ? 0.72 : 1
    // Simulate wobbly thumbs, a detour between the tables and correction
    // towards the exit when the player feels a collision.
    const look = 0.213 * Math.sin(angle + t * 0.567)
    g.yaw = heading + look
    const target = j % 6 === 1 && u < 16 ? 2.6 : 0
    const recover = stalled > 0.6 ? Math.sin(stalled * 3.76) : 0
    const side = clamp(
      amplitude * Math.sin(angle + t * 1.157) + off - 0.295 * (v - target) - 0.6 * look + recover,
      -1,
      1,
    )
    g.step(1 / fps, side, speed, boost && Math.cos(t) > 0.09)
    assert(g.d >= prev && Number.isFinite(g.x) && Number.isFinite(g.z) && g.count === seen.size)
    prev = g.d
    if (u > maxU + 0.188) {
      maxU = u
      last = t
    }
    stalled = t - last
    if (stalled > 2.5) collisions.push(j)
  }
  const { u, v } = hallLocal(g.x, g.z)
  if (g.indoors || g.d < 1.5 || g.count < 5 || Math.abs(v) > 3.5)
    problems.push([j, u.toFixed(1), v.toFixed(1), g.d.toFixed(2), g.count])
  totals.push(g.d)
  minutes.push(g.elapsed)
}
totals.sort((a, b) => a - b)
console.log(
  'Hall tests',
  n,
  'diameters',
  totals[0],
  totals[Math.floor(n / 2)],
  totals.at(-1),
  'exit time',
  Math.min(...minutes),
  Math.max(...minutes),
  'stalls>2.5s',
  new Set(collisions).size,
  'problems',
  problems.length,
  problems.slice(0, 16),
)
const g = new Game()
const unique = opening().map((i) => i.id)
assert.equal(unique.length, new Set(unique).size)
for (let i = 0; i < 20000; i++) {
  const k = Math.floor(random() * specs.length),
    d = random() * 80
  const a = makeProp('item' + i, k, 0, 0)
  g.d = d
  const old = g.count
  g.take(a)
  g.take(a)
  assert.equal(g.count - old, Number(a.s <= d * 0.25))
}
console.log('Verified 20,000 pickup sizes and repeated contacts')
for (const trial of trials) {
  const runner = new Game()
  runner.trial = trial
  runner.step(1 / 60, 0, 0)
  assert.equal(runner.elapsed, 0)
  runner.step(1 / 60, 0, 1)
  runner.step(trial.time, 0, 0)
  assert.equal(runner.result, 'Time’s up!')
}
assert.equal(problems.length, 0)
