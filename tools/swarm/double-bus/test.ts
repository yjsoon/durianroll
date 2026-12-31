// Two buses for one berth. Needs tools/swarm/double-bus/integrate.patch;
// without it the cold stream below fails with both bodies 0.86 m apart.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Game } from '../../../src/game'
import { Traffic } from '../../../src/traffic'
import { directory } from '../../../src/bus-stops'
import { advance } from '../../../src/motion'
import type { Item } from '../../../src/items'
import { clearance, lane, space, width } from '../../../src/swarm/double-bus'

const read = (name: string) => JSON.parse(gunzipSync(readFileSync(`public/map/${name}.bin`)).toString())
const life = read('life'),
  turns = read('turns')
const local = 'car6116/0',
  through = 'car5862/0'

// Body corners and a polygon test that shares nothing with clearance().
type Pose = { x: number; z: number; yaw: number; s: number }
function corners(p: Pose, long = 0, wide = 0) {
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw)
  return [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ].map(([u, v]) => {
    const along = (u * (p.s + long)) / 2,
      right = (v * (width + wide)) / 2
    return [p.x + along * c + right * s, p.z - along * s + right * c]
  })
}
const side = (a: number[], b: number[], p: number[]) =>
  (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
const inside = (poly: number[][], p: number[]) => {
  const signs = poly.map((a, i) => Math.sign(side(a, poly[(i + 1) % 4], p)))
  return signs.every((n) => n >= 0) || signs.every((n) => n <= 0)
}
function touching(a: Pose, b: Pose, long = 0, wide = 0) {
  const p = corners(a, long, wide),
    q = corners(b, long, wide)
  if (p.some((v) => inside(q, v)) || q.some((v) => inside(p, v))) return true
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const a0 = p[i],
        a1 = p[(i + 1) % 4],
        b0 = q[j],
        b1 = q[(j + 1) % 4]
      if (side(a0, a1, b0) * side(a0, a1, b1) < 0 && side(b0, b1, a0) * side(b0, b1, a1) < 0) return true
    }
  return false
}
const forward = (from: Pose, to: Pose) =>
  (to.x - from.x) * Math.cos(to.yaw) - (to.z - from.z) * Math.sin(to.yaw)
const buses = (items: Item[]) =>
  items.filter((it) => it.k === 19 && it.motion?.course && it.motion.fade >= 0.01)
function collisions(items: Item[]) {
  const line = buses(items),
    hit: string[] = []
  for (let i = 1; i < line.length; i++)
    for (let j = 0; j < i; j++)
      if (Math.cos(line[i].yaw - line[j].yaw) >= 0.5 && touching(line[i], line[j]))
        hit.push(line[i].id + ' in ' + line[j].id)
  return hit
}

// 1. The gap measure agrees with plain geometry, padded and unpadded.
{
  const bus = (x: number, z: number, yaw = 0): Pose & Item => ({ x, z, yaw, s: 12 }) as Pose & Item
  const near = (got: number, want: number) => assert(Math.abs(got - want) < 1e-9, `${got} is not ${want}`)
  near(clearance(bus(0, 0), bus(12.6, 0)), 0.6)
  near(clearance(bus(0, 0), bus(12.6, 0), space), 0)
  near(clearance(bus(0, 0), bus(-3, 3)), 0.46)
  near(clearance(bus(0, 0), bus(4, 3), space, lane - width), -0.6)
  near(clearance(bus(0, 0), bus(0, -7.5, Math.PI / 2)), 0.23)
  // Corner to flank at 45 degrees: neither centre line shows this gap.
  near(clearance(bus(0, 0), bus(0, 8, Math.PI / 4)), 8 - 1.27 - (6 + 1.27) * Math.SQRT1_2)
  let seed = 53,
    apart = 0
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * 2 - 1
  for (let i = 0; i < 4000; i++) {
    const a = bus(rand() * 3, rand() * 3, rand() * 4),
      b = bus(rand() * 14, rand() * 14, rand() * 4)
    for (const [long, wide] of [
      [0, 0],
      [space, lane - width],
    ]) {
      const gap = clearance(a, b, long, wide)
      if (Math.abs(gap) < 1e-6) continue
      assert.equal(gap < 0, touching(a, b, long, wide), `pair ${i}: ${gap}`)
      if (gap > 0) apart++
    }
  }
  assert(apart > 1500 && apart < 6500, 'one-sided sample: ' + apart)
  console.log('clearance: 6 fixed cases and 4000 random pairs agree at both paddings,', apart, 'apart')
}

function city() {
  const traffic = new Traffic(life, turns)
  const game = new Game()
  const stop = directory(traffic, game).find((s) => s.code === '10141')!
  traffic.select(stop.service.id, '10141', '123')
  return { traffic, game }
}
function pair(items: Item[]) {
  const rear = items.find((it) => it.id === local),
    front = items.find((it) => it.id === through)
  assert(rear?.motion && front?.motion, 'both Beach Stn buses must be streamed')
  return { rear, front }
}

// 2. Cold stream at 10379, as reviewed: (-3465, 150) at 341.6 s.
let held = 0
{
  // The timetables alone still collide here. Otherwise this proves nothing.
  const { traffic, game } = city()
  const clocks = [6116, 5862].map(
    (road) => traffic.street(road).objects.find((it) => it.id === 'car' + road + '/0')!,
  )
  for (const bus of clocks) advance(bus, 341.6, 0, game)
  const raw = Math.hypot(clocks[0].x - clocks[1].x, clocks[0].z - clocks[1].z)
  assert(raw < 1 && touching(clocks[0], clocks[1]), 'timetables no longer meet: ' + raw)
  const dwell = clocks[1].motion!.boarding!

  const scene = traffic.around(-3465, 150, 1.15, 341.6)
  const { rear, front } = pair(scene)
  for (const bus of [rear, front]) {
    assert.equal(bus.route + ' ' + bus.dest, '123 BEACH STN')
    assert.equal(bus.motion!.fade, 1)
  }
  assert.deepEqual(collisions(scene), [], 'buses overlap on a cold stream (is integrate.patch applied?)')
  // The bus at the berth keeps its timetable. The other queues behind it.
  assert.equal(front.motion!.wait, 0)
  assert.equal(front.motion!.boarding, dwell)
  const gap = forward(rear, front) - 12
  // Padded boxes meet corner first where the lane bends by 3.6 degrees.
  assert(gap > space - 0.05 && gap < space + 0.25, 'bumper gap ' + gap)
  assert(rear.motion!.wait > 5 && rear.motion!.boarding === undefined)
  held = rear.motion!.wait
  // Streaming the same instant again moves nobody.
  const again = pair(traffic.around(-3465, 150, 1.15, 341.6))
  assert.equal(again.rear.motion!.wait, held)
  console.log(
    'cold stream: clocks',
    raw.toFixed(2),
    'm apart; queued',
    gap.toFixed(2),
    'm behind, held',
    held.toFixed(2),
    'm of timetable',
  )
}

// 3. The same meeting first seen by a rescan.
{
  const { traffic, game } = city()
  const early = pair(traffic.around(-3465, 150, 1.15, 330))
  assert(Math.hypot(early.rear.x - early.front.x, early.rear.z - early.front.z) > 60)
  assert.equal(early.rear.motion!.wait, 0)
  const added = traffic.rescan(-3465, 150, 1.15, 341.6, game.taken)
  const { rear, front } = pair(added)
  assert.deepEqual(collisions(added), [], 'buses overlap after a rescan')
  assert(forward(rear, front) - 12 > space - 0.05 && front.motion!.wait === 0)
  console.log('rescan: queued', (forward(rear, front) - 12).toFixed(2), 'm behind')
}

// 4. Rolled at 20 Hz from the pavement, through 73 rescans. Both call at
// the berth in turn, bodies never touch and neither is seen to back up.
{
  const { traffic, game } = city()
  Object.assign(game, { x: -3455, z: 140, d: 1.15, onDeck: false, streetTime: 300, traffic })
  game.items = traffic.around(game.x, game.z, game.d, game.streetTime, game.taken)
  const before = new Map<string, Pose>()
  const called: string[] = []
  let scans = 0,
    next = traffic.nextTraffic,
    closest = Infinity,
    braked = 0
  for (let i = 0; i < 20 * 120; i++) {
    game.streetTime += 0.05
    game.moveActors(0.05)
    if (traffic.nextTraffic !== next) scans++
    next = traffic.nextTraffic
    assert.deepEqual(collisions(game.actors), [], 'at ' + game.streetTime)
    const line = buses(game.actors)
    for (const bus of line) {
      const was = before.get(bus.id)
      if (was) assert(forward(was, bus) > -0.001, `${bus.id} backed up at ${game.streetTime}`)
      before.set(bus.id, { x: bus.x, z: bus.z, yaw: bus.yaw, s: bus.s })
      if (bus.id !== local && bus.id !== through) continue
      const berthed = bus.motion!.boarding !== undefined && Math.hypot(bus.x + 3465.4, bus.z - 137.6) < 1
      if (berthed && called.at(-1) !== bus.id) called.push(bus.id)
    }
    for (const id of [...before.keys()]) if (!line.some((it) => it.id === id)) before.delete(id)
    const rear = game.actors.find((it) => it.id === local),
      front = game.actors.find((it) => it.id === through)
    // Past the berth the two courses part by a lane and one may overtake.
    if (!rear || !front || Math.hypot(rear.x + 3465.4, rear.z - 137.6) > 40) continue
    closest = Math.min(closest, Math.hypot(rear.x - front.x, rear.z - front.z))
    if (rear.motion!.crossGap !== undefined && rear.motion!.velocity < 0.5) braked++
  }
  assert(scans > 60, 'rescans: ' + scans)
  assert.deepEqual(called, [through, local])
  assert(closest > 12.5 && closest < 13.2, 'closest centres ' + closest)
  assert(braked > 10, 'the bus behind must also brake through give-way near the player')
  console.log(
    'rolled 120 s:',
    scans,
    'rescans, closest centres',
    closest.toFixed(2),
    'm, calls',
    called.join(' then '),
  )
}

// 5. Across the 22 m give-way limit. A decision made below it must not
// hold a bus above it, with the leader in place or gone.
for (const removed of [false, true]) {
  const { traffic, game } = city()
  Object.assign(game, { x: -3465, z: 150, d: 21.99, onDeck: false, streetTime: 341.6, traffic })
  game.items = traffic.around(game.x, game.z, game.d, game.streetTime, game.taken)
  const { rear, front } = pair(game.actors)
  const tick = () => {
    game.streetTime += 0.05
    game.moveActors(0.05)
    assert.deepEqual(collisions(game.actors.filter((it) => !game.taken.has(it.id))), [])
  }
  tick()
  // Give-way is holding the bus behind: the state that used to stick.
  assert(rear.motion!.crossGap !== undefined && rear.motion!.crossGap < 0.74)
  const stuck = { x: rear.x, z: rear.z, yaw: rear.yaw, s: 12 }
  game.d = 22
  tick()
  assert.equal(rear.motion!.crossGap, undefined)
  assert.equal(front.motion!.crossGap, undefined)
  if (removed) game.taken.add(front.id)
  const lost = rear.motion!.wait
  const travel: number[] = []
  for (let i = 1; i <= 200; i++) {
    tick()
    if (i === 60 || i === 200) travel.push(Math.hypot(rear.x - stuck.x, rear.z - stuck.z))
  }
  if (removed) {
    // Nothing ahead: it runs to the berth, dwells 3.6 s and leaves on time.
    assert.equal(rear.motion!.wait, lost)
    assert(Math.abs(travel[0] - 12.6) < 0.7 && travel[1] > 55, 'after 3 and 10 s: ' + travel)
  } else {
    // The leader finishes boarding, then both move off in a queue.
    assert(travel[0] > 5 && travel[1] > 25, 'after 3 and 10 s: ' + travel)
    assert(forward(rear, front) > 12 + space - 0.05)
  }
  console.log(
    removed ? 'd 21.99 to 22, leader removed:' : 'd 21.99 to 22, leader kept:',
    'moved',
    travel.map((n) => n.toFixed(1)).join(' and '),
    'm after 3 and 10 s',
  )
}
{
  // The latch by itself: a stale decision on a bus with a clear road.
  const { traffic, game } = city()
  Object.assign(game, { x: -3465, z: 150, d: 22, onDeck: false, streetTime: 341.6, traffic })
  game.items = traffic.around(game.x, game.z, game.d, game.streetTime, game.taken)
  const { front } = pair(game.actors)
  front.motion!.crossGap = 0
  for (let i = 0; i < 40; i++) {
    game.streetTime += 0.05
    game.moveActors(0.05)
  }
  assert.equal(front.motion!.wait, 0)
  assert.equal(front.motion!.crossGap, undefined)
}

// 6. Half an hour at each of six places, at street size and from above.
// Earlier drafts of the rule produced a 10 m pop at Bt Merah, a slow roll
// back at Tiong Bahru and a deadlock at the Delta junction.
const audits: [string, string, number, number, number, number][] = [
  ['123', 'Lower Delta 10379', -3455, 140, 1.15, 20],
  ['123', 'Lower Delta 10379', -3465, 150, 30, 20],
  ['123', 'Blk 18 10141', -2639, -99, 30, 20],
  ['123', 'Bt Merah 7409', -2330, 100, 30, 20],
  ['33', 'Bt Merah 7409', -2330, 100, 1.15, 60],
  ['33', 'Delta junction', -3430, -145, 30, 20],
  ['33', 'Tiong Bahru 5860', -3640, -284, 30, 20],
  // Away from the through services: 2888 touching steps here before.
  ['33', 'Orchard Central', -1798.75, -1775.9, 30, 20],
]
for (const [route, name, x, z, d, hz] of audits) {
  const traffic = new Traffic(life, turns)
  const game = new Game()
  const stop = directory(traffic, game).find((s) => s.code === '10141')!
  traffic.select(stop.service.id, '10141', route)
  Object.assign(game, { x, z, d, onDeck: false, streetTime: 0, traffic })
  game.items = traffic.around(x, z, d, 0, game.taken)
  const before = new Map<string, Pose>(),
    still = new Map<string, number>(),
    met = new Set<string>(),
    late = new Map<string, number>()
  let longest = 0
  const dt = 1 / hz,
    seconds = hz === 60 ? 600 : 1800
  for (let i = 0; i < seconds * hz; i++) {
    game.streetTime += dt
    game.moveActors(dt)
    const hit = collisions(game.actors)
    assert.deepEqual(hit, [], `${name} at ${game.streetTime}`)
    const line = buses(game.actors)
    for (const bus of line) {
      const was = before.get(bus.id)
      if (was) {
        const step = forward(was, bus)
        assert(step > -0.001, `${bus.id} backed up ${step} m at ${name}, ${game.streetTime}`)
        assert(step < bus.motion!.speed * dt * 1.6 + 0.05, `${bus.id} jumped ${step} m at ${name}`)
        const idle = step < 1e-4 && bus.motion!.boarding === undefined ? (still.get(bus.id) ?? 0) + dt : 0
        still.set(bus.id, idle)
        longest = Math.max(longest, idle)
      }
      before.set(bus.id, { x: bus.x, z: bus.z, yaw: bus.yaw, s: bus.s })
      met.add(bus.id)
      late.set(bus.id, bus.motion!.wait)
    }
    for (const id of [...before.keys()])
      if (!line.some((it) => it.id === id)) {
        before.delete(id)
        still.delete(id)
      }
  }
  // Above street size nothing yields to the player, so a bus only ever
  // stands for one 3.6 s dwell in front of it.
  if (d > 4.5) assert(longest < 3.7, `${name}: a bus stood ${longest} s`)
  const queued = [...late.values()].filter((n) => n > 5).length
  assert(queued > 0, name + ': no bus ever queued')
  console.log(
    `${route} ${name} d ${d} ${hz} Hz ${seconds} s:`,
    met.size,
    'buses,',
    queued,
    'queued, 0 touching, 0 backward, longest stand',
    longest.toFixed(1),
    's',
  )
}
console.log('double-bus: all checks passed')
