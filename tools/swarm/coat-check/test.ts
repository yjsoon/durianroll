// node --import tsx tools/swarm/coat-check/test.ts
//
// Runs on this branch as it is and again after `git apply integrate.patch`.
// Unpatched, a wade must still follow the durian across a jump and through
// a tower, which keeps the reproduction honest. Patched, the same travel
// must stop at the first wall, and a wade that stays put must not change.
import assert from 'node:assert/strict'
import { polygon } from '../../../src/contact'
import type { Game } from '../../../src/game'
import { Ticket, reach } from '../../../src/swarm/coat-check'
import { Squeeze, holdSeconds, wadePace } from '../../../src/swarm/street-stalls/squeeze'
import { hz, kimTian, sky } from './world'

const patched = 'reset' in Squeeze.prototype
console.log(patched ? 'integrate.patch is applied' : 'Unpatched base: expecting the stale wade')

// 1. The ticket alone.
{
  const game = { elapsed: 0, x: 0, z: 0, visual: 40 }
  const ticket = new Ticket()
  const lapsed = (oldX: number, oldZ: number, dt: number) =>
    ticket.lapsed(game as Game, oldX, oldZ, dt)
  const stamp = () => ticket.stamp(game as Game)
  // Nothing has settled yet.
  assert(lapsed(0, 0, 1 / 60))
  // An hour of steps of uneven length, each beginning where the last ended.
  const rates = [20, 30, 60, 90, 144]
  for (let i = 0; game.elapsed < 3600; i++) {
    const dt = 1 / rates[i % rates.length]
    stamp()
    const { x, z } = game
    game.elapsed += dt
    game.x += Math.cos(i) * 50 * dt
    game.z += Math.sin(i) * 50 * dt
    assert(!lapsed(x, z, dt), 'a step in a row lapsed at ' + game.elapsed)
  }
  stamp()
  const { x, z, elapsed } = game
  // A paused game steps with no time at all, and a gantry after the walls
  // may shift the durian a little before the next step begins.
  assert(!lapsed(x, z, 0))
  game.elapsed = elapsed + 0.01
  assert(!lapsed(x + 40 * reach - 0.001, z, 0.01))
  // Put down elsewhere with the clock stopped, as travel does.
  assert(lapsed(x + 40 * reach + 0.001, z, 0.01))
  assert(lapsed(x, z - 2000, 0.01))
  // A step the street never settled: the hall, an expressway, a grove.
  game.elapsed = elapsed + 0.02
  assert(lapsed(x, z, 0.01))
  // A restored or restarted clock.
  game.elapsed = 0.01
  assert(lapsed(x, z, 0.01))
}

// 2. Squeeze against the one-wall-at-a-time pushes of Game.resolve.
type Disc = { x: number; z: number; r: number }
class Body {
  x = 0
  z = 0
  vx = 0
  vz = 0
  elapsed = 0
  squeeze = new Squeeze()
  constructor(
    public visual: number,
    readonly walls: Disc[],
  ) {}
  get speed() {
    return Math.pow(this.visual, 0.77) * 2.1 * 0.75
  }
  // `street` false is a step that some other part of the game resolves.
  step(dt: number, aimX: number, aimZ: number, street = true) {
    const oldX = this.x,
      oldZ = this.z,
      r = this.visual * 0.49,
      sp = this.speed
    this.elapsed += dt
    const f = 1 - Math.exp(-dt * 8)
    this.vx += (aimX * sp - this.vx) * f
    this.vz += (aimZ * sp - this.vz) * f
    this.x += this.vx * dt
    this.z += this.vz * dt
    if (!street) return
    for (const w of this.walls) {
      const far = Math.hypot(this.x - w.x, this.z - w.z) || 1e-9
      const nx = (this.x - w.x) / far,
        nz = (this.z - w.z) / far
      const distance = far - w.r
      if (distance >= r) continue
      this.squeeze.push(this.elapsed, nx, nz)
      this.x += nx * (r - distance)
      this.z += nz * (r - distance)
      const force = Math.max(0, -(nx * this.vx + nz * this.vz))
      this.vx += nx * force
      this.vz += nz * force
    }
    this.squeeze.settle(this as unknown as Game, oldX, oldZ, dt, aimX * sp, aimZ * sp)
  }
  // Travel: somewhere else, at rest, with the play clock where it was.
  land(x: number, z: number) {
    this.x = x
    this.z = z
    this.vx = this.vz = 0
  }
}
// Three 30 m towers leave room for 20 m. One wall stands alone far away.
const towers: Disc[] = [0, 1, 2].map((i) => ({
  x: 40 * Math.cos((i * 2 * Math.PI) / 3 + 0.3),
  z: 40 * Math.sin((i * 2 * Math.PI) / 3 + 0.3),
  r: 30,
}))
const lone: Disc = { x: 5000, z: 0, r: 100 }
const size = 24.5,
  r = size * 0.49,
  face = lone.x - lone.r - r
const dt = 1 / hz
function pinned() {
  const body = new Body(size, [...towers, lone])
  for (let i = 0; i < hz * 3 && !body.squeeze.wading; i++) body.step(dt, 1, 0)
  assert(body.squeeze.wading, 'the pocket no longer pins')
  return body
}
{
  // Mid-wade, land a step short of the lone wall and hold the stick into it.
  const body = pinned()
  body.land(face - 0.1, 0)
  for (let i = 0; i < hz * 3; i++) body.step(dt, 1, 0)
  if (patched) {
    assert(!body.squeeze.wading && body.squeeze.waded < 1)
    assert(Math.abs(body.x - face) < 1e-6, 'stopped ' + (body.x - face).toFixed(2) + ' m past the wall')
  } else {
    assert(body.squeeze.wading && body.x - face > body.speed * wadePace * 2.9, 'the stale wade is gone')
  }
}
{
  // Mid-wade, three steps belong to something else. The wade is not resumed
  // where they end. Still in the pocket, the durian earns a new one.
  const body = pinned()
  for (let i = 0; i < 3; i++) body.step(dt, 0, 0, false)
  body.step(dt, 1, 0)
  assert.equal(body.squeeze.wading, !patched)
  for (let i = 0; i < hz * holdSeconds + 2; i++) body.step(dt, 1, 0)
  assert(body.squeeze.wading)
}
{
  // Just out of a wade the walls are eased. Land 10 m inside the lone wall
  // with the stick centred: a fresh durian is put outside it in one step.
  const body = pinned()
  for (let i = 0; i < hz * 30 && body.squeeze.wading; i++) body.step(dt, 1, 0)
  assert(!body.squeeze.wading)
  body.land(face + 10, 0)
  body.step(dt, 0, 0)
  if (patched) assert(Math.abs(body.x - face) < 1e-9)
  else assert(body.x - face > 9, 'the stale easing is gone')
}
if (patched) {
  // reset() alone, for a hop too short for the ticket to notice.
  const body = pinned()
  ;(body.squeeze as unknown as { reset(): void }).reset()
  assert(!body.squeeze.wading)
  body.step(dt, 1, 0)
  assert(!body.squeeze.wading)

  // A wade that stays put is the same wade. Step for step, at uneven frame
  // rates and on every heading, it matches a Squeeze whose ticket never lapses.
  const rates = [30, 144, 60, 90, 20]
  for (let heading = 0; heading < 16; heading++) {
    const aimX = Math.cos((heading * Math.PI) / 8),
      aimZ = Math.sin((heading * Math.PI) / 8)
    const checked = new Body(size, towers),
      plain = new Body(size, towers)
    Object.assign(plain.squeeze, { ticket: { lapsed: () => false, stamp() {} } })
    for (let i = 0; i < 1200; i++) {
      const step = 1 / rates[i % rates.length]
      checked.step(step, aimX, aimZ)
      plain.step(step, aimX, aimZ)
      assert(checked.x === plain.x && checked.z === plain.z, 'heading ' + heading + ' differs at step ' + i)
    }
    assert(checked.squeeze.waded > holdSeconds && Math.hypot(checked.x, checked.z) > 40)
  }
}
console.log(
  patched
    ? 'Rule: a wade ends with travel, a skipped step or a clock set back, and is otherwise unchanged'
    : 'Rule: on the base a wade and its easing survive travel and skipped steps',
)

// 3. The cost of the check on every street step.
{
  const game = { elapsed: 0, x: 0, z: 0, visual: 40 } as Game
  const ticket = new Ticket()
  const steps = 4e6
  let lapses = 0
  const began = performance.now()
  for (let i = 0; i < steps; i++) {
    const { x, z } = game
    game.elapsed += dt
    game.x += 0.1
    if (ticket.lapsed(game, x, z, dt)) lapses++
    ticket.stamp(game)
  }
  const micros = ((performance.now() - began) * 1000) / steps
  assert.equal(lapses, 1)
  assert(micros < 1, 'the check costs ' + micros.toFixed(3) + ' µs a step')
  console.log('Budget: ' + micros.toFixed(3) + ' µs a step')
}

// 4. Travel on the real map. Wade in the Kim Tian pocket, jump 90 m to the
// street south of the 106.5 m tower b57284, face it and hold forward for 3 s.
const tower = 57284
async function travel(fresh: boolean) {
  const world = await kimTian()
  const { game, map } = world
  assert(await world.pin(), 'Kim Tian no longer pins the durian')
  await map.jump(-2828, 305, true)
  const kept = game.squeeze.wading
  // The control arrives with a Squeeze that has never been anywhere.
  if (fresh) game.squeeze = new Squeeze()
  game.yaw = Math.PI
  const before = game.squeeze.waded
  // Metres of the durian's radius past the tower's outline, and for how long.
  let overlap = 0,
    within = 0
  for (let i = 0; i < hz * 3; i++) {
    await world.forward()
    overlap = game.visual * 0.49 - polygon(game.x, game.z, game.footprints.get(tower)!, 0).distance
    if (overlap > 0) within += 1 / hz
  }
  return { x: game.x, z: game.z, d: game.d, kept, overlap, within, waded: game.squeeze.waded - before }
}
const at = (p: { x: number; z: number }) => p.x.toFixed(2) + ', ' + p.z.toFixed(2)
assert.equal(sky[tower][4], 106.5)
const control = await travel(true)
// Low roofs under the landing shove a fresh durian about for its first nine
// steps, on both builds. After that it rests clear of the tower.
assert(control.overlap < -3 && control.within < 0.15 && control.waded === 0, at(control))
assert(Math.abs(control.z - 303.02) < 0.01, at(control))
const arrived = await travel(false)
if (patched) {
  // Cleared by the jump itself, before any step could ask the ticket.
  assert(!arrived.kept, 'the jump kept the wade')
  assert(arrived.x === control.x && arrived.z === control.z, at(arrived) + ' is not ' + at(control))
  assert(arrived.within === control.within && arrived.waded === 0)
} else {
  assert(arrived.kept && arrived.waded > 2.99, 'the stale wade is gone')
  assert(Math.abs(arrived.z - 339.43) < 0.01 && arrived.overlap > 30 && arrived.within > 2.5, at(arrived))
}
console.log(
  'Travel: ends at ' +
    at(arrived) +
    ' at ' +
    arrived.d.toFixed(2) +
    ' m, ' +
    Math.abs(arrived.overlap).toFixed(1) +
    (arrived.overlap > 0 ? ' m into b57284, ' : ' m clear of b57284, ') +
    arrived.within.toFixed(2) +
    ' s overlapping it, waded ' +
    arrived.waded.toFixed(2) +
    ' s. Fresh Squeeze: ' +
    at(control),
)

// 5. Without a jump the same wade runs its course on both builds.
{
  const world = await kimTian()
  const { game } = world
  assert(await world.pin())
  const from = { x: game.x, z: game.z }
  let wades = 1
  for (let i = 0; i < hz * 8; i++) {
    const was = game.squeeze.wading
    await world.forward()
    if (game.squeeze.wading && !was) wades++
  }
  const moved = Math.hypot(game.x - from.x, game.z - from.z)
  assert(wades === 1 && !game.squeeze.wading, wades + ' wades')
  assert(Math.abs(game.squeeze.waded - 4.44) < 0.006 && Math.abs(moved - 178.4) < 0.06)
  console.log(
    'Stays: one wade of ' + game.squeeze.waded.toFixed(2) + ' s, then ' + moved.toFixed(1) + ' m on in 8 s',
  )
}
console.log('coat-check passed')
process.exit(0)
