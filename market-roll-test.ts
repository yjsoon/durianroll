/** Deterministic controller fuzzing for the food centre. Each seed drives
 * a whole run, including the target time of each input, from a fresh Game.
 * npm run test-ramp -- <count> <first seed>. To replay seed 38, use 1 38. */
import assert from 'node:assert/strict'
import { Game, canTake } from './src/game'
import { mulberry, clamp } from './src/geo'
import { hallLocal, heading, marketLimit } from './src/market'

const count = +process.argv[2] || 64
const first = +process.argv[3] || 0
const times: number[] = [],
  returns: number[] = [],
  exits: number[] = [],
  trouble: number[] = []
const rates = [20, 24, 28, 30, 35, 45, 60, 90, 120, 144]
let seen = 0,
  launches = 0,
  wallHits = 0,
  longReturns = 0
function run(seed: number) {
  const rand = mulberry(Math.imul(8340871, seed + 1))
  const hz = rates[seed % rates.length]
  const g = new Game()
  g.countdown = g.quick = rand() < 0.5
  const taken = new Set<string>()
  let minD = g.d
  g.pickup = (t) => {
    assert(t.indoor && t.k !== -4 && !taken.has(t.id) && canTake(g.d, t.s), 'incorrect pickup ' + t.id)
    taken.add(t.id)
    seen++
    const before = g.count
    g.take(t)
    assert.equal(before, g.count, 'double dip ' + t.id)
  }
  g.bump = () => {
    wallHits++
  }
  const a = rand() * 6.28
  const charge = rand() < 0.77 ? 0.22 + rand() * 0.66 : 0
  const wobble = rand() * 0.54 + 0.035
  const reverse = rand() < 0.22 ? 0.33 + rand() * 1.29 : 0
  let reverseStart = 3 + rand() * 4
  const target = rand() * 7 - 2.8,
    turn = rand() > 0.8 ? 0.85 : 0.21
  const frequency = 0.43 + rand()
  const wave = 0.25 + rand() * 2.42
  const speed = rand() * 0.39 + 0.61
  let best = 0,
    last = 0,
    slow = 0,
    nextCharge = charge > 0 ? 0 : 3.4 + rand() * 2.4,
    endCharge = charge
  let aiming = rand() < 0.65
  let fired = -1
  const after = rand() > 0.55
  let lastU = 0,
    lastV = 0
  for (let t = 0; t < 65 && g.indoors; ) {
    const { u, v } = hallLocal(g.x, g.z)
    const reverseHeld = t >= reverseStart && t < reverseStart + reverse
    const stuck = t - last > 1.3
    const aim = target * (u < 16 && !stuck ? 1 : 0)
    const angle = turn * Math.sin(a + frequency * t)
    const look = angle * (t < 9 && !stuck ? 1 : 0.17)
    g.yaw = heading + look
    const goal = aiming ? aim : u < 12 && !stuck ? 2.24 : 0
    const side = clamp(
      (goal - v) * 0.64 - 0.88 * look + (stuck ? 0.83 * Math.sin(t * 3.3) : wobble * Math.sin(a + wave * t)),
      -1,
      1,
    )
    if (after && u < 29 && t > Math.max(nextCharge, endCharge) + 1.38 && t < 12 && !stuck) {
      nextCharge = t + 0.34 + 0.72 * rand()
      endCharge = nextCharge + rand() * 0.8
      aiming = rand() < 0.74
    }
    const boost = Math.sin(a + 2 * t) > 0.33 || stuck
    g.flick.held = t >= nextCharge && t < endCharge
    const dt = Math.min(0.12, (0.53 + rand() * 0.94) / hz + (rand() < 0.004 ? 0.073 : 0))
    const ticks = Math.ceil(dt * 90)
    for (let n = 0; n < ticks && g.indoors; n++) {
      const local = hallLocal(g.x, g.z)
      lastU = local.u
      lastV = local.v
      g.step(dt / ticks, side, reverseHeld ? -0.81 : stuck ? 1 : speed, boost)
      if (g.flick.running && fired !== g.flick.fired) {
        fired = g.flick.fired
        launches++
      }
      const q = hallLocal(g.x, g.z)
      if (!g.indoors) break
      assert(Number.isFinite(g.x + g.z + g.d + g.roof + g.vx + g.vz))
      assert(g.count === taken.size && g.d >= minD && g.d <= marketLimit + 1e-7)
      minD = g.d
      // Check the inner faces of the two solid counters and the rails.
      assert(q.u >= -6.841 && (q.u >= 45 || (q.v >= -3.321 && q.v <= 6.621)))
      if (q.u >= 35 && q.u < 45) assert(Math.abs(q.v) + Math.min(2.23, g.d * 0.49) < 2.39, 'rail clip')
    }
    if (process.argv.includes('--trace') && t % 0.2 < dt)
      console.log(
        'roll',
        t.toFixed(2),
        u.toFixed(2),
        v.toFixed(2),
        g.d.toFixed(2),
        best.toFixed(2),
        g.flick.drawing ? 'charge' : reverseHeld ? 'brake' : boost ? 'boost' : 'roll',
        g.lastImpact?.name,
      )
    if (u > best + 0.23) {
      best = u
      last = t
    }
    // Time to beat the furthest point, including time voluntarily
    // reversing, winding a dash or turning around the outer table.
    if (t > 10 && t > reverseStart + reverse + 1) slow = Math.max(slow, t - last)
    t += dt
  }
  times.push(+g.elapsed.toFixed(3))
  exits.push(g.d)
  returns.push(+slow.toFixed(2))
  if (slow > 3) {
    longReturns++
    console.log('Long return, seed', seed, +slow.toFixed(3))
  }
  const { u, v } = hallLocal(g.x, g.z)
  if (g.indoors || u < 49.47 || Math.abs(v) > 5.6 || lastU < 49.24 || Math.abs(lastV) > 5.6 || g.count < 4) {
    if (trouble.length < 10)
      console.log('exit check', seed, g.elapsed, u, v, lastU, lastV, g.count, g.d, g.indoors, slow)
    trouble.push(seed)
  }
}
for (let i = 0; i < count; i++) {
  try {
    run(first + i)
  } catch (e) {
    console.error('Reproduce with npm run test-ramp -- 1', first + i)
    throw e
  }
  if (i && i % 250 === 0) console.log(i, seen, wallHits, launches, trouble.length)
}
const distribution = (v: number[]) => {
  v.sort((a, b) => a - b)
  return [0, 0.5, 0.95, 0.99, 1].map((q) => +v[Math.floor(q * (v.length - 1))].toFixed(3))
}
console.log({
  first,
  count,
  seen,
  launches,
  wallHits,
  times: distribution(times),
  exitSize: distribution(exits),
  returns: distribution(returns),
  longReturns,
  problems: trouble.length,
  seeds: trouble.slice(0, 20),
})
assert.equal(trouble.length, 0)
