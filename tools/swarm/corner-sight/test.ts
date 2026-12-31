// node --import tsx tools/swarm/corner-sight/test.ts
// The first half needs no map. The second half rolls two real lanes and a
// street tour, and needs integrate.patch applied.
import assert from 'node:assert/strict'
import * as T from 'three'
import type { Boom } from '../../../src/boom'
import type { Game } from '../../../src/game'
import {
  CornerSight,
  approach,
  craneRate,
  craneTop,
  handover,
  lead,
  probeLimit,
  zoomRate,
} from '../../../src/swarm/corner-sight'
import { Eased } from '../../../src/swarm/corner-sight/ease'
import { Field } from '../../../src/swarm/corner-sight/field'
import { phone } from './budget'

let checks = 0
const ok = (value: unknown, message: string) => {
  assert(value, message)
  checks++
}
const near = (a: number, b: number, slack: number, message: string) =>
  ok(Math.abs(a - b) <= slack, `${message}: ${a} is not within ${slack} of ${b}`)

// --- Easing ---------------------------------------------------------------
{
  const e = new Eased(0)
  let fastest = 0,
    last = 0,
    turned = false,
    slope = 0
  for (let i = 0; i < 240; i++) {
    e.step(1, 0.1, 2, 1 / 60)
    const speed = (e.value - last) * 60
    if (speed < slope - 1e-9 && speed > 0) turned = true
    // One hump: once the speed falls it never picks up again.
    else if (turned) ok(speed <= slope + 1e-9, 'easing speeds up twice')
    slope = speed
    fastest = Math.max(fastest, speed)
    ok(e.value <= 1 + 1e-12, 'easing overshot its target')
    last = e.value
  }
  near(e.value, 1, 1e-4, 'easing settles')
  ok(fastest <= 2, `speed limit of 2 was exceeded: ${fastest}`)
  ok(fastest > 1.2, 'the speed limit is far from being reached, so the test proves nothing')
  // Starts from rest: the first sixtieth of a second covers under 2 % of the way.
  const start = new Eased(0)
  start.step(1, 0.1, 99, 1 / 60)
  ok(start.value < 0.05 && start.value > 0, 'easing starts with a jump')
  // A stalled tab hands in one very long frame.
  const long = new Eased(0)
  long.step(1, 0.1, 99, 3)
  ok(long.value <= 1 && long.value > 0.99, 'a long frame overshoots or stalls')
  // Moving target the other way.
  for (let i = 0; i < 300; i++) e.step(-0.5, 0.3, 1, 1 / 30)
  near(e.value, -0.5, 1e-3, 'easing follows a new target downwards')
}

// --- Rays against models ---------------------------------------------------
const lambert = new T.MeshLambertMaterial()
function slab(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, material: T.Material = lambert) {
  const g = new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0)
  const m = new T.Mesh(g, material)
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
  return m
}
function building(x: number, z: number, ...parts: T.Object3D[]) {
  const group = new T.Group()
  group.position.set(x, 0, z)
  for (const p of parts) {
    p.position.x -= x
    p.position.z -= z
    group.add(p)
  }
  group.updateMatrixWorld(true)
  return group
}
const models = (...list: T.Object3D[]) => new Map(list.map((m, i) => [i, m]))
{
  const field = new Field()
  // A wall 20 cm thick, 4 m long and 3 m tall, standing 100 m east of the origin.
  const wall = building(100, 50, slab(99, 0, 49.9, 103, 3, 50.1))
  field.gather([wall], 1, 100, 50, 3, 0.1, 6)
  // The face that lies on the paving is left out with the paving.
  ok(field.count === 10, `a box on the ground is ten triangles, gathered ${field.count}`)
  ok(field.blocked(101, 1, 48, 101, 1, 52), 'a ray through the wall is clear')
  ok(field.blocked(101, 1, 52, 101, 1, 48), 'the wall only blocks from one side')
  ok(!field.blocked(101, 3.5, 48, 101, 3.5, 52), 'a ray over the wall is blocked')
  ok(!field.blocked(98.5, 1, 48, 98.5, 1, 52), 'a ray past the end of the wall is blocked')
  ok(!field.blocked(101, 1, 48, 101, 1, 49.8), 'a ray that stops short of the wall is blocked')
  ok(field.blocked(98, 0.5, 49, 104, 2.5, 51), 'a slanted ray misses the wall')
  near(field.first(101, 1, 48, 101, 1, 52), (49.9 - 48) / 4, 1e-6, 'nearest hit along a ray')
  near(field.first(101, 1, 52, 101, 1, 48), (52 - 50.1) / 4, 1e-6, 'nearest hit from the far side')
  ok(field.first(101, 3.5, 48, 101, 3.5, 52) === 1, 'a clear ray reports a hit')
  ok(field.tally() === 9 && field.tally() === 0, 'ray counter')

  // What must not be gathered.
  const glass = new T.MeshLambertMaterial({ transparent: true })
  const many = new T.InstancedMesh(new T.BoxGeometry(1, 3, 1), lambert, 4)
  many.position.set(0, 1.5, 0)
  const paving = slab(99, 0, 49, 103, 0.05, 51)
  const flat = new T.Mesh(new T.BufferGeometry(), lambert)
  flat.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), 3))
  const none = building(100, 50, slab(99, 0, 49.9, 103, 3, 50.1, glass), many, paving, flat)
  field.gather([none], 2, 100, 50, 3, 0.1, 6)
  ok(field.count === 0, `glass, instances, paving and collapsed faces were gathered: ${field.count}`)
  // Distant buildings cost one comparison, and a part of a long facade
  // that lies outside the box is left behind.
  const far = building(160, 50, slab(159, 0, 49.9, 163, 3, 50.1))
  const long = building(100, 50, slab(60, 0, 49.9, 140, 3, 50.1), slab(120, 0, 30, 121, 3, 31))
  field.gather([far, long], 3, 100, 50, 3, 0.1, 6)
  // Front, back and top of the long wall. Its two ends are 40 m away.
  ok(field.count === 6, `expected three faces of the long wall, gathered ${field.count}`)
  // Turned and scaled models go through the general path.
  const turned = building(100, 50, slab(99, 0, 49.9, 103, 3, 50.1))
  turned.rotation.y = Math.PI / 2
  turned.updateMatrixWorld(true)
  field.gather([turned], 4, 100, 50, 4, 0.1, 6)
  ok(!field.blocked(101, 1, 48, 101, 1, 52), 'a turned wall kept its old place')
  ok(field.blocked(98, 1, 49, 102, 1, 49), 'a turned wall is not where the turn puts it')

  // Staleness: time, movement, a bigger question and a changed model list.
  field.gather([wall], 5, 100, 50, 3, 0.1, 6)
  ok(!field.stale(100, 50, 3, 6, 5, 0.016), 'a fresh set is stale')
  ok(!field.stale(101.7, 50, 3, 6, 5, 0.016), 'a short walk makes the set stale')
  ok(field.stale(101.9, 50, 3, 6, 5, 0.016), 'a long walk leaves the set in place')
  ok(field.stale(100, 50, 3.2, 6, 5, 0.016), 'a longer boom reuses a small set')
  ok(field.stale(100, 50, 3, 6, 6, 0.016), 'a new building is not noticed')
  ok(field.stale(100, 50, 3, 6, 5, 4.1), 'the set never expires')
  // The cap holds, and the store grows without losing what it has.
  const city: T.Object3D[] = []
  for (let i = 0; i < 80; i++) city.push(building(100 + (i % 9) - 4, 50 + Math.floor(i / 9) - 4, slab(100, 0, 50, 100.5, 3, 50.5)))
  field.gather(city, 6, 100, 50, 8, 0.1, 6, 600)
  ok(field.count === 600, `cap of 600 gave ${field.count}`)
  field.gather(city, 7, 100, 50, 8, 0.1, 6)
  ok(field.count === 800, `eighty boxes are 800 triangles, gathered ${field.count}`)
}

// --- The solver, against a stand-in for Boom --------------------------------
type Arm = { radius: number; lift: number }
/** Answers like Boom: the share of the boom that is clear behind the fruit. */
class Outline {
  clearance = Infinity
  calls = 0
  private ratio = 1
  constructor(public room: (g: Game) => number) {}
  reset() {
    this.ratio = 1
  }
  measure(g: Game, d: number, radius: number, pitch: number, _floor: number, dt: number, portrait: number): Arm {
    this.calls++
    const base = Math.min(1.285, Math.max(-0.15, pitch)) + 0.177 + portrait * 0.084
    const least = Math.min(1, ((2.28 - 0.31 * portrait) * d) / radius)
    const free = this.room(g)
    const goal = Math.min(1, Math.max(least, free))
    const lift = free < least ? Math.min(0.71, Math.acos(free / least) - base) : 0
    this.ratio = dt ? this.ratio + (goal - this.ratio) * (1 - Math.exp(-dt * (goal < this.ratio ? 25 : 4.2))) : goal
    return { radius: radius * this.ratio, lift: Math.max(0, lift) }
  }
}
const player = (over: Partial<Game> = {}) =>
  ({ x: 0, z: 0, yaw: 0, vx: 0, vz: 0, d: 0.6, sea: false, indoors: false, ...over }) as Game
const d = 0.6,
  radius = 2.29,
  pitch = 0.079,
  base = pitch + 0.177
function sight(room: (g: Game) => number) {
  const street = new Outline(room),
    outline = new Outline(room)
  return { sight: new CornerSight(street as unknown as Boom, outline as unknown as Boom), street, outline }
}
const open = () => 1
/** Clear until the heading passes 0.6 rad, then a wall a quarter of a boom behind. */
const corner = (g: Game) => (g.yaw > 0.6 ? 0.25 : 1)
const dt = 1 / 60

// 1. A turn into a wall: crane, do not zoom; start before the wall; ease.
{
  const { sight: s, outline } = sight(corner)
  const g = player()
  let arm: Arm = { radius, lift: 0 },
    liftBefore = 0,
    fastestZoom = 0,
    fastestCrane = 0,
    shortest = radius
  for (let i = 0; i < 300; i++) {
    const t = i * dt
    g.yaw = Math.min(Math.PI / 2, Math.max(0, (t - 1) * 2))
    const next = s.measure(g, d, radius, pitch, 0, dt, 0)
    fastestZoom = Math.max(fastestZoom, Math.abs(Math.log(next.radius / arm.radius)) / dt)
    fastestCrane = Math.max(fastestCrane, Math.abs(next.lift - arm.lift) / dt)
    shortest = Math.min(shortest, next.radius)
    arm = next
    // The last frame on which Boom itself still sees a clear street.
    if (g.yaw <= 0.6) liftBefore = arm.lift
    ok(s.eased, 'a small fruit on the street is not marked as eased')
  }
  ok(liftBefore > 0.25, `the crane had only risen ${liftBefore} rad when the wall arrived`)
  near(arm.radius, radius, 1e-3, 'the boom changed length on a turn the crane could take')
  ok(shortest > radius * 0.999, `the boom dipped to ${shortest} on the way`)
  // Same plan distance from the fruit as Boom's own answer, reached by height.
  const reach = Math.cos(base + arm.lift),
    theirs = (0.6 * radius * Math.cos(base + 0.71)) / radius
  near(reach, theirs, 0.02, 'the craned lens stands where the outline allows')
  ok(base + arm.lift <= craneTop + 1e-6, 'the crane went over the top')
  ok(fastestZoom <= zoomRate, `zoom moved at ${fastestZoom} per second`)
  ok(fastestCrane <= craneRate, `crane turned at ${fastestCrane} rad/s`)
  ok(fastestCrane > 1, 'the crane never hurried, so the limit is untested')
  // One question a frame at rest, a second one only while turning or rolling.
  ok(outline.calls > 300 && outline.calls <= 600, `asked the outline ${outline.calls} times in 300 frames`)
  const still = sight(open)
  for (let i = 0; i < 60; i++) still.sight.measure(player(), d, radius, pitch, 0, dt, 0)
  ok(still.outline.calls === 60 && still.street.calls === 0, 'a fruit at rest costs more than one question a frame')
}

// 1b. A thumb drag turns three times as fast as the keys. The crane may
// then run half as fast again, and no faster; the boom still holds its length.
{
  const { sight: s } = sight(corner)
  const g = player()
  let arm: Arm = { radius, lift: 0 },
    fastest = 0
  for (let i = 0; i < 200; i++) {
    g.yaw = Math.min(Math.PI / 2, Math.max(0, (i * dt - 1) * 7))
    const next = s.measure(g, d, radius, pitch, 0, dt, 0)
    fastest = Math.max(fastest, Math.abs(next.lift - arm.lift) / dt)
    ok(next.radius > radius * 0.999, 'a drag shortened the boom')
    arm = next
  }
  ok(fastest > craneRate * 0.9 && fastest <= craneRate * 1.5, `on a drag the crane turned at ${fastest} rad/s`)
}

// 2. A fin the outline does not know about: found by the rays, cleared by the crane.
function lens(g: Game, arm: Arm) {
  const a = base + arm.lift
  return {
    x: g.x - Math.sin(g.yaw) * arm.radius * Math.cos(a),
    y: 0.065 + d * 0.559 + arm.radius * Math.sin(a),
    z: g.z + Math.cos(g.yaw) * arm.radius * Math.cos(a),
  }
}
const cy = 0.065 + d * 0.559
{
  const g = player()
  // Heading north, the lens stands to the south (+z). A tall fin 1.2 m behind.
  const fin = models(building(0, 1.3, slab(-1, 0, 1.2, 1, 5, 1.4)))
  const blind = sight(open).sight
  const without = blind.measure(g, d, radius, pitch, 0, 0, 0)
  ok(without.radius === radius && without.lift === 0, 'no models, no outline hit, yet the arm moved')
  const { sight: s } = sight(open)
  let arm = s.measure(g, d, radius, pitch, 0, 0, 0, fin)
  // With no time step the answer is the target itself.
  ok(arm.radius === radius, `a fin shortened the boom to ${arm.radius}`)
  ok(arm.lift > 0.7 && arm.lift < 1.05, `crane for a fin 1.2 m behind: ${arm.lift}`)
  const at = lens(g, arm)
  ok(at.z < 1.2, 'the craned lens is still behind the fin')
  ok(!s.field.blocked(at.x, at.y, at.z, 0, cy, 0), 'the fin still covers the fruit')
  ok(s.stats.gathers === 1 && s.stats.triangles === 8 && s.stats.rays > 0, 'probe counters')
  // The same fin beside the lens line leaves the camera alone.
  const beside = models(building(1.5, 1.3, slab(1, 0, 1.2, 2, 5, 1.4)))
  arm = sight(open).sight.measure(g, d, radius, pitch, 0, 0, 0, beside)
  ok(arm.lift === 0 && arm.radius === radius, 'a fin beside the view moved the camera')
  // Too big for alleys: no rays, whatever stands there.
  const big = sight(open).sight
  const bigArm = big.measure(player({ d: 4 }), probeLimit + 0.5, 12, 0.2, 0, 0, 0, fin)
  ok(bigArm.lift === 0 && big.stats.rays === 0 && big.stats.gathers === 0, 'rays were cast for a fruit over the probe limit')
}

// 3. A wall close behind and a canopy overhead: the crane is shut, so come
// closer, and do it within the zoom limit.
{
  const g = player()
  const shop = models(building(0, 1, slab(-2, 0, 0.5, 2, 6, 0.7), slab(-2, 2.2, -0.2, 2, 2.4, 3)))
  const { sight: s } = sight(open)
  const target = s.measure(g, d, radius, pitch, 0, 0, 0, shop)
  ok(target.radius < radius * 0.7, `under a canopy the boom stayed at ${target.radius}`)
  const at = lens(g, target)
  ok(at.y < 2.2 && at.z < 0.5, `lens at height ${at.y}, ${at.z} m behind`)
  ok(!s.field.blocked(at.x, at.y, at.z, 0, cy, 0), 'wall or canopy still covers the fruit')
  // Arriving there from an open street takes time.
  const moving = sight(open).sight
  let arm = moving.measure(g, d, radius, pitch, 0, dt, 0)
  let fastest = 0
  for (let i = 0; i < 120; i++) {
    const next = moving.measure(g, d, radius, pitch, 0, dt, 0, shop)
    fastest = Math.max(fastest, Math.abs(Math.log(next.radius / arm.radius)) / dt)
    arm = next
  }
  near(arm.radius, target.radius, 0.01, 'the eased boom arrives at the target')
  ok(fastest <= zoomRate && fastest > 0.8, `zoom moved at ${fastest} per second`)
  // And nothing fits at all: keep the pose that shows the most.
  const box = models(building(0, 0, slab(-0.5, 0, 0.45, 0.5, 6, 0.6), slab(-0.5, 0.75, -0.5, 0.5, 0.9, 0.6)))
  const trapped = sight(open).sight.measure(g, d, radius, pitch, 0, 0, 0, box)
  ok(Number.isFinite(trapped.radius) && Number.isFinite(trapped.lift) && trapped.radius >= 0.59 * radius, 'no answer in a closet')
}

// 4. A wall ahead starts the crane before any turn.
{
  const g = player({ vz: -1.6 })
  // Heading north (-z) at walking pace towards a wall 2 m ahead.
  const ahead = models(building(0, -2.1, slab(-3, 0, -2.2, 3, 5, -2)))
  const { sight: s } = sight(open)
  const arm = s.measure(g, d, radius, pitch, 0, 0, 0, ahead)
  ok(arm.radius === radius, 'a wall ahead changed the boom length')
  ok(arm.lift > 0.1 && arm.lift <= approach, `crane for a wall 2 m ahead: ${arm.lift}`)
  const further = models(building(0, -4.1, slab(-3, 0, -4.2, 3, 5, -4)))
  ok(sight(open).sight.measure(g, d, radius, pitch, 0, 0, 0, further).lift === 0, 'a wall 4 m ahead raised the crane')
  ok(sight(open).sight.measure(player(), d, radius, pitch, 0, 0, 0, ahead).lift === 0, 'a parked fruit raised the crane')
}

// 5. The turn is read ahead by `lead` seconds, on every other frame.
{
  const seen: number[] = []
  const { sight: s } = sight((g) => (seen.push(g.yaw), 1))
  const g = player()
  let twice = 0
  for (let i = 0; i < 60; i++) {
    g.yaw = i * dt * 1.5
    seen.length = 0
    s.measure(g, d, radius, pitch, 0, dt, 0)
    ok(g.yaw === i * dt * 1.5 && g.x === 0 && g.z === 0, 'the question about the future moved the player')
    ok(seen.at(-1) === g.yaw, 'the present must be asked last')
    if (seen.length === 2 && i > 30) {
      twice++
      near(seen[0] - seen[1], 1.5 * lead, 0.03, 'heading read ahead')
    } else ok(seen.length <= 2, 'more than two questions on one frame')
  }
  ok(twice >= 13 && twice <= 16, `the future was asked on ${twice} of the last 29 frames`)
  // Rolling straight on costs no second outline question, yet the place
  // two diameters on is still probed: a fin behind where the fruit will
  // be raises the crane, and the same fin does nothing to a fruit at rest.
  const later = models(building(1.2, 1.1, slab(0.9, 0, 1, 1.5, 5, 1.2)))
  const rolling = sight(open)
  const slide = rolling.sight.measure(player({ vx: 40 }), d, radius, pitch, 0, dt, 0, later)
  ok(rolling.outline.calls === 1, `a straight roll asked the outline ${rolling.outline.calls} times`)
  ok(rolling.sight.stats.rays > 4, 'the place ahead was not probed')
  ok(rolling.sight.stats.rays <= 32, 'repeated clear probes before a known obstruction')
  // A fin just beyond the future fruit blocks every angle. The first
  // usable present-time pose is still the right fallback.
  const fin = models(building(1.2, 0.125, slab(0.9, 0, 0.1, 1.5, 6, 0.15)))
  const blocked = sight(open).sight
  const fallback = blocked.measure(player({ vx: 40 }), d, radius, pitch, 0, dt, 0, fin)
  near(fallback.radius, radius, 1e-6, 'future wall shortened the current view')
  near(fallback.lift, 0, 1e-6, 'future wall tilted the current view')
  ok(blocked.stats.rays <= 48, 'all future angles blocked yet still testing the present at every angle')
  const parked = sight(open).sight
  parked.measure(player(), d, radius, pitch, 0, dt, 0, later)
  const resting = parked.measure(player(), d, radius, pitch, 0, dt, 0, later)
  ok(resting.lift === 0, 'a fin beside a parked fruit raised the crane')
  ok(slide.lift < 0.05, `the crane started with a jump of ${slide.lift}`)
  let risen = 0
  for (let i = 0; i < 30; i++) risen = rolling.sight.measure(player({ vx: 40 }), d, radius, pitch, 0, dt, 0, later).lift
  ok(risen > 0.3, `a fin behind the place ahead raised the crane by only ${risen}`)
}

// 6. Under a ceiling: no crane, and the pin waits for the lens to come down.
{
  const { sight: s } = sight(corner)
  const g = player({ yaw: 1.2 })
  let arm = s.measure(g, d, radius, pitch, 0, 0, 0)
  ok(arm.lift > 0.9 && arm.radius === radius, 'expected a craned lens to start from')
  const height = lens(g, arm).y
  ok(s.ceiling(Infinity) === Infinity, 'open sky was given a ceiling')
  // The view finds a slab at 2 m, below the lens.
  ok(height > 2, 'the lens must start above the slab for this test')
  let limit = s.ceiling(2)
  ok(limit >= height + 0.36, `the pin snapped the lens down from ${height} to ${limit - 0.36}`)
  let previous = arm,
    steps = 0
  for (; steps < 240 && limit > 2; steps++) {
    arm = s.measure(g, d, radius, pitch, 0, dt, 0)
    ok(arm.lift <= previous.lift + 1e-9, 'the crane rose under a ceiling')
    ok(Math.abs(arm.lift - previous.lift) / dt <= craneRate, 'the crane dropped faster than its limit')
    const y = lens(g, arm).y
    limit = s.ceiling(2)
    ok(limit === 2 || limit >= y + 0.36, 'the pin cut in before the lens was down')
    previous = arm
  }
  ok(limit === 2 && steps > 5 && steps < 120, `the pin was held off for ${steps} frames`)
  // Settled: Boom's own answer for a wall behind, 60 % of the boom and its lift.
  for (let i = 0; i < 240; i++) arm = s.measure(g, d, radius, pitch, 0, dt, 0)
  near(arm.radius / radius, 0.6, 0.01, 'boom length under a ceiling')
  near(arm.lift, 0.71, 0.01, 'lift under a ceiling')
  // Out from under it the crane returns, eased.
  s.ceiling(Infinity)
  const out = s.measure(g, d, radius, pitch, 0, dt, 0)
  ok(out.lift - arm.lift < craneRate * dt && out.lift >= arm.lift, 'the crane jumped back')
}

// 7. Between the piers of a five-foot way the lens stays almost level.
{
  const { sight: s } = sight(corner)
  const g = player({ yaw: 1.2 })
  let arm = s.measure(g, d, radius, pitch, 0, 0, 0)
  ok(s.rise(arm.lift, true) === arm.lift, 'the five-foot way cut the lift instead of easing it')
  for (let i = 0; i < 120; i++) {
    const next = s.measure(g, d, radius, pitch, 0, dt, 0)
    ok(Math.abs(next.lift - arm.lift) / dt <= craneRate, 'lift cut on entering a five-foot way')
    arm = next
    s.rise(arm.lift, true)
  }
  near(arm.lift, 0.085, 0.005, 'lift in a five-foot way')
}

// 8. Replays and street tours, the sea, the market hall and big fruit get
// Boom itself: same numbers, same easing, no rays.
{
  for (const [name, g, size] of [
    ['tour', player(), d],
    ['sea', player({ sea: true }), d],
    ['hall', player({ indoors: true }), d],
    ['large', player({ d: 12 }), handover[1]],
  ] as const) {
    const { sight: s, street, outline } = sight(corner)
    const reference = new Outline(corner)
    s.manual = name === 'tour'
    for (let i = 0; i < 200; i++) {
      g.yaw = Math.min(1.5, i * dt * 2)
      const step = i ? dt : 0
      const mine = s.measure(g, size, radius, pitch, 0, step, 0, models(building(0, 1, slab(-1, 0, 0.9, 1, 5, 1.1))))
      const theirs = reference.measure(g, size, radius, pitch, 0, step, 0)
      assert.deepEqual(mine, theirs, name + ': the arm differs from Boom on frame ' + i)
      checks++
    }
    ok(!s.eased, name + ': marked as eased')
    ok(s.rise(0.5, true) === 0.085 && s.rise(0.5, false) === 0.5, name + ': five-foot limit')
    ok(s.ceiling(2) === 2 && s.ceiling(Infinity) === Infinity, name + ': ceiling')
    street.clearance = 3.3
    ok(s.clearance === 3.3, name + ': clearance')
    ok(outline.calls === 0 && s.stats.calls === 0 && s.stats.rays === 0, name + ': the solver ran')
  }
  // Taking over from a tour continues from where Boom had the lens.
  const { sight: s } = sight(corner)
  const g = player({ yaw: 1.2 })
  s.manual = true
  let arm = { radius, lift: 0 }
  for (let i = 0; i < 90; i++) arm = s.measure(g, d, radius, pitch, 0, dt, 0)
  s.manual = false
  const next = s.measure(g, d, radius, pitch, 0, dt, 0)
  ok(Math.abs(Math.log(next.radius / arm.radius)) / dt <= zoomRate, 'the boom jumped on taking over')
  ok(Math.abs(next.lift - arm.lift) / dt <= craneRate, 'the crane jumped on taking over')
}

// 9. Growing out of the alleys: a fade into Boom between 9 m and 12 m.
{
  const g = player({ yaw: 1.2, d: 10.5 })
  const { sight: s } = sight(corner)
  const reference = new Outline(corner)
  let arm = { radius: 0, lift: 0 },
    theirs = arm
  for (let i = 0; i < 400; i++) {
    arm = s.measure(g, 10.5, 36, 0.3, 0, dt, 0)
    theirs = reference.measure(g, 10.5, 36, 0.3, 0, dt, 0)
  }
  ok(!s.eased, 'the fade is marked as eased')
  // Settled, mine is a full boom craned up, Boom's is 60 % of it. Halfway through the fade:
  const least = (2.28 * 10.5) / 36
  near(arm.radius, 36 * (1 + least) * 0.5, 0.2, 'boom halfway through the hand-over')
  ok(arm.lift > theirs.lift, 'lift halfway through the hand-over')
  const small = sight(corner).sight
  small.measure(player({ d: 8.9 }), handover[0] - 0.1, 30, 0.3, 0, dt, 0)
  ok(small.eased, 'below the hand-over the arm is eased')
}

// 10. reset() forgets everything.
{
  const { sight: s } = sight(corner)
  const g = player({ yaw: 1.2 })
  for (let i = 0; i < 60; i++) s.measure(g, d, radius, pitch, 0, dt, 0)
  s.ceiling(2)
  s.rise(0, true)
  s.reset()
  g.yaw = 0
  const arm = s.measure(g, d, radius, pitch, 0, dt, 0)
  ok(arm.radius === radius && arm.lift === 0, 'reset left the lens where it was')
}
console.log(checks, 'checks without the map')

// --- Real lanes ---------------------------------------------------------------
const { drive, summary, spread } = await import('./drive')
const { corners } = await import('./corners')
const { play } = await import('../../play-route/route')
const { Boom: StreetBoom } = await import('../../../src/boom')
const { StreetTour, streetStarts } = await import('../../../src/street-tour')
const { readLocation } = await import('../../../src/location')
const { finishTiles } = await import('../../../tiles-test')

const pooled: number[] = []
for (const name of ['eng-watt', 'little-india']) {
  const lane = corners.find((c) => c.name === name)!
  for (const reverse of [false, true]) {
    let stats: CornerSight['stats'] | undefined
    const { rows, run, arm } = await drive(lane, {
      reverse,
      prepare({ view }) {
        const boom = (view as unknown as { boom: CornerSight }).boom
        assert(boom instanceof CornerSight, 'Apply tools/swarm/corner-sight/integrate.patch before the lane tests')
        stats = boom.stats
      },
    })
    const s = summary(rows)
    const label = name + (reverse ? ' back' : '')
    ok(run.stalls.length === 0 && s.seconds > 6 && s.seconds < 14, label + ': the drive did not go round the corner')
    ok(s.unoccluded >= 0.98, `${label}: fruit in clear view ${s.unoccluded * 100} % of the time`)
    ok(s.longestHiddenSeconds <= 0.1, `${label}: hidden for ${s.longestHiddenSeconds} s`)
    ok(s.buried <= 0.01, `${label}: lens inside a building ${s.buried * 100} % of the time`)
    // Measured to the middle of the fruit, which bobs a little on its own.
    ok(s.peakZoomRate <= zoomRate * 1.5, `${label}: lens distance changed at ${s.peakZoomRate} per second`)
    ok(s.peakTiltRate <= craneRate * 1.1, `${label}: lens tilted at ${s.peakTiltRate} rad/s`)
    ok(s.ahead >= 0.95, `${label}: pavement ahead in view ${s.ahead * 100} %`)
    const cost = spread(arm)
    pooled.push(...arm)
    ok(stats!.cranes > 10 && stats!.gathers >= 3, label + ': the solver never worked')
    // The phone budget in counts, which do not depend on the machine.
    ok(stats!.triangles <= phone.triangles, `${label}: ${stats!.triangles} triangles in the set`)
    ok(stats!.rays / stats!.calls <= phone.raysPerFrame, `${label}: ${stats!.rays / stats!.calls} rays a frame`)
    ok(stats!.outlines / stats!.calls <= phone.outlinesPerFrame, `${label}: ${stats!.outlines / stats!.calls} outline questions a frame`)
    console.log(label.padEnd(18), s.unoccluded * 100 + ' % clear', 'zoom', s.peakZoomRate, 'tilt', s.peakTiltRate, 'arm ms', cost.p50, cost.p95, 'rays/frame', +(stats!.rays / stats!.calls).toFixed(1))
  }
}

// And in time. A busy machine can double a timing, so only twice the
// budget fails the test. bench.ts prints the careful numbers.
{
  const cost = spread(pooled)
  ok(cost.p95 <= phone.armMsOnThisHost * 2, `camera arm p95 ${cost.p95} ms over four drives`)
  console.log('camera arm over four drives, ms', JSON.stringify(cost), cost.p95 <= phone.armMsOnThisHost ? 'within' : 'OVER', 'the', phone.armMsOnThisHost, 'ms budget')
}

// The Bugis street tour swings its own camera under a link bridge. With
// the flag Watch sets, every frame must come from Boom unchanged.
{
  let frames = 0
  await play({
    start: readLocation(new URLSearchParams(streetStarts.bugis))!,
    hz: 30,
    seconds: 1 / 30,
    controls: () => ({}),
    async enter({ game, view }) {
      const boom = (view as unknown as { boom: CornerSight }).boom
      boom.manual = true
      const shadow = new StreetBoom()
      const measure = boom.measure.bind(boom)
      boom.measure = (g, size, reach, tilt, floor, step, portrait, solids) => {
        const mine = measure(g, size, reach, tilt, floor, step, portrait, solids)
        assert.deepEqual(mine, shadow.measure(g, size, reach, tilt, floor, step, portrait), 'tour frame ' + frames)
        assert.equal(boom.clearance, shadow.clearance)
        frames++
        return mine
      }
      const tour = new StreetTour(game, 'bugis')
      view.tilt = tour.tilt
      view.draw(0, 0)
      while (!tour.done) {
        for (let i = 0; i < 2; i++) {
          const { x, z } = game
          tour.tick(1 / 60)
          view.roll(game.x - x, game.z - z)
        }
        view.tilt = tour.tilt
        view.draw(1 / 30, tour.duration)
        await finishTiles()
      }
      ok(boom.stats.calls === 0 && boom.stats.rays === 0 && !boom.eased, 'the solver ran during a tour')
      boom.measure = measure
      boom.manual = false
    },
  })
  ok(frames > 600, `only ${frames} tour frames were compared`)
  console.log('Bugis tour:', frames, 'frames identical to Boom')
}
console.log(checks, 'checks')
await import('./shortlist')
process.exit(0)
