// node --import tsx tools/swarm/coat-check/test.ts
import assert from 'node:assert/strict'
import { box, polygon } from '../../../src/contact'
import { Game } from '../../../src/game'
import { Ticket, reach } from '../../../src/swarm/coat-check'
import { Squeeze, holdSeconds } from '../../../src/swarm/street-stalls/squeeze'
import { hz, kimTian, sky } from './world'
import { settleLanding } from '../../../src/swarm/coat-check/landing'
import { CableRide, chosenLine } from '../../../src/cable-ride'
import { registerHooks } from 'node:module'
import { readLocation } from '../../../src/location'
import { streetStarts } from '../../../src/street-tour'

// As in ui-test.ts, the HUD's CSS is loaded separately in the browser.
const hooks = registerHooks({
  resolve(spec, context, next) {
    if (spec.endsWith('.css')) return { url: 'data:text/javascript,export default {}', shortCircuit: true }
    return next(spec, context)
  },
})
const { Hud } = await import('../../../src/hud')
hooks.deregister()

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
  assert(!body.squeeze.wading && body.squeeze.waded < 1)
  assert(Math.abs(body.x - face) < 1e-6, 'stopped ' + (body.x - face).toFixed(2) + ' m past the wall')
}
{
  // Mid-wade, three steps belong to something else. The wade is not resumed
  // where they end. Still in the pocket, the durian earns a new one.
  const body = pinned()
  for (let i = 0; i < 3; i++) body.step(dt, 0, 0, false)
  body.step(dt, 1, 0)
  assert(!body.squeeze.wading)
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
  assert(Math.abs(body.x - face) < 1e-9)
}
{
  // reset() alone, for a hop too short for the ticket to notice.
  const body = pinned()
  body.squeeze.reset()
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
console.log('Rule: travel, skipped steps and clock resets end a wade. Continuous motion is unchanged.')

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

// 4. Travel via the map and its public HUD action. Both should arrive
// with the same contact as a fresh Squeeze, even at an exact coordinate.
const tower = 57284
const at = (p: { x: number; z: number }) => p.x.toFixed(2) + ', ' + p.z.toFixed(2)
const state = (g: Game) => [g.d, g.bank, g.count, g.elapsed, g.taken.size]
assert.equal(sky[tower][4], 106.5)

async function travel(fresh: boolean) {
  const world = await kimTian()
  const { game: g, map } = world
  assert(await world.pin(), 'Kim Tian no longer pins the durian')
  g.wallHold.held = 1
  const before = state(g)
  const waded = fresh ? 0 : g.squeeze.waded
  if (fresh) {
    await map.jump(-2828, 305, true)
    g.squeeze = new Squeeze()
    g.yaw = Math.PI
  } else {
    const order: string[] = []
    // Real Hud.jump, with a small fixture for the button panel and camera.
    const hud = {
      g, map, travelling: false, ticker: {}, dialog: {
        querySelector: () => null, querySelectorAll: () => [],
      },
      directions: { reset() { order.push('directions') } },
      notify: assert.fail,
      arrive() {
        assert(!g.squeeze.wading && !g.wallHold.held && !g.moving)
        order.push('arrive')
      },
      close() { order.push('close') },
    }
    await Hud.prototype.jump.call(hud as unknown as InstanceType<typeof Hud>, -2828, 305, Math.PI)
    assert(!hud.travelling)
    assert.deepEqual(order, ['directions', 'arrive', 'close'])
  }
  assert.deepEqual(state(g), before, 'landing took a pickup or ran the clock')
  assert.deepEqual([g.x, g.z, g.vx, g.vz, g.yaw], [-2828, 305, 0, 0, Math.PI])
  assert(Math.abs(g.roof - 17.85) < 0.02, 'lost the supporting row of low roofs')
  const [cx, cz, , , height, width, depth] = sky[tower]
  const yaw = g.building(tower).yaw
  let maxStep = 0, minWall = Infinity, minPolygon = Infinity
  for (let i = 0; i < hz * 3; i++) {
    const { x, z } = g
    await world.forward()
    const r = g.visual * 0.49
    minWall = Math.min(minWall, box(g.x, g.z, cx, cz, yaw, width, depth, height).distance - r)
    minPolygon = Math.min(minPolygon, polygon(g.x, g.z, g.footprints.get(tower)!, height).distance - r)
    maxStep = Math.max(maxStep, Math.hypot(g.x - x, g.z - z))
  }
  assert.equal(g.squeeze.waded, waded, 'old wade resumed at the tower')
  assert(maxStep < 0.25, 'first-frame climb displacement ' + maxStep)
  // The game grows after contact, which can add 1 cm to the radius
  // before the next substep. The actual footprint must always be clear.
  assert(minWall > -0.02 && minPolygon > 0, 'overlap ' + minWall + ', ' + minPolygon)
  console.log('Travel to b57284', at(g), 'largest step', maxStep.toFixed(3),
    'm, minimum clearances (box, polygon)', minWall.toFixed(3), minPolygon.toFixed(3))
  return { x: g.x, z: g.z, d: g.d, maxStep, minWall, minPolygon }
}
const control = await travel(true)
const arrived = await travel(false)
assert.deepEqual(arrived, control)
assert(Math.abs(control.z - 303.02) < 0.01, at(control))

// 5. Continuous movement should still escape the real pocket without
// releasing the stick. Roof support now prevents incidental first-frame
// pickups so compare within a small tolerance, not an exact pickup list.
{
  const world = await kimTian()
  const { game, map } = world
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
  assert(Math.abs(game.squeeze.waded - 4.43) < 0.02 && Math.abs(moved - 178.07) < 0.4)
  console.log('Stays: one wade of', game.squeeze.waded.toFixed(2), 's and', moved.toFixed(1), 'm in 8 s')

  // Even a zero-distance map jump expires the old pocket. Standstill
  // under the new camera should neither collect the block nor move.
  game.squeeze = pinned().squeeze
  const target = [game.x, game.z] as const
  const was = state(game)
  await map.jump(...target, true)
  assert(!game.squeeze.wading)
  game.step(dt, 0, 0)
  assert.deepEqual(state(game), was)
  assert.deepEqual([game.x, game.z], target)

  // This concrete slab on the same tile has 8.788 m to the nearest
  // wall. A 15 m sphere is completely inside it, a 20 m sphere is not.
  game.d = 15
  const before = state(game)
  await map.jump(-3001, 389, true)
  const footprint = game.footprints.get(57223)!
  const shift = Math.hypot(game.x + 3001, game.z - 389)
  assert(shift > 0 && shift <= 2 * game.d)
  assert(polygon(game.x, game.z, footprint, 0).distance > game.d * 0.49)
  assert.deepEqual(state(game), before)
  game.d = 20
  await map.jump(-3001, 389, true)
  assert.deepEqual([game.x, game.z], [-3001, 389])
  // Never move a target that would need more than the bounded search.
  game.d = 10
  await map.jump(-2912, 84, true)
  assert.deepEqual([game.x, game.z], [-2912, 84])
  // A removed building no longer contributes walls or roof.
  game.taken.add('b57223')
  game.d = 15
  await map.jump(-3001, 389, true)
  assert.deepEqual([game.x, game.z], [-3001, 389])
  // Queenstown's fixed start deliberately uses ground height. Free travel
  // to the same address uses the local roofs instead.
  const train = readLocation(new URLSearchParams(streetStarts.train))!
  game.d = train.d
  await map.jump(train.x, train.z, true, true)
  assert.deepEqual([game.x, game.z, game.roof], [train.x, train.z, 0])
  settleLanding(game)
  assert.deepEqual([game.x, game.z], [train.x, train.z])
  assert(game.roof > 10 && game.roof < 11)
  console.log('Same place, buried, partial, bounded, removed and replay placements passed')
}

// 6. Cable rides normally get new Game instances. Cover a stronger
// in-place transition too: even before the ride clock starts, a wade
// cannot follow a player onto the wire.
for (const id of ['faber', 'sentosa']) {
  const g = new Game()
  g.squeeze = pinned().squeeze
  const ride = (g.cableRide = new CableRide(chosenLine(id)!))
  Object.assign(g, ride.start)
  ride.place(g)
  assert(!g.squeeze.wading)
  g.step(dt, 0, 0)
  assert.equal(g.elapsed, 0)
  const before = g.squeeze.waded
  for (let tick = 0; tick < hz; tick++) g.step(dt, 0, 1)
  assert(ride.s > 0 && g.roof > 0 && g.squeeze.waded === before)
}
console.log('Both cable departures passed')
console.log('coat-check passed')
process.exit(0)
