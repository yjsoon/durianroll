// Compare queueing alone and junction priority on drawn streets. Then
// exercise real streets with the game's own streaming and movement.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import { Matrix4, Vector3 } from 'three'
import { Actors, floorAt } from '../../../src/actors'
import { Game } from '../../../src/game'
import { Traffic } from '../../../src/traffic'
import { directory } from '../../../src/bus-stops'
import { advance, tau } from '../../../src/motion'
import type { Item } from '../../../src/items'
import { queueBuses, width } from '../../../src/swarm/double-bus'
import { orderBuses } from '../../../src/swarm/junction-priority'

// Do two bus bodies overlap? Project all eight corners on each of the
// four side directions. Nothing here is shared with the rule under test.
function corners(it: Item) {
  const c = Math.cos(it.yaw),
    s = Math.sin(it.yaw)
  return [-1, 1].flatMap((u) =>
    [-1, 1].map((v) => [
      it.x + u * it.s * 0.5 * c + v * width * 0.5 * s,
      it.z - u * it.s * 0.5 * s + v * width * 0.5 * c,
    ]),
  )
}
function overlap(a: Item, b: Item) {
  // Reject distant pairs before allocating the corner arrays. Even at
  // full steering lock neither body can span more than length + width.
  const span = (a.s + b.s) / 2 + width
  if (Math.abs(a.x - b.x) > span || Math.abs(a.z - b.z) > span) return false
  const p = corners(a),
    q = corners(b)
  for (const yaw of [a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2]) {
    const on = (v: number[]) => v[0] * Math.cos(yaw) - v[1] * Math.sin(yaw)
    const u = p.map(on),
      w = q.map(on)
    if (Math.max(...u) <= Math.min(...w) + 1e-6 || Math.max(...w) <= Math.min(...u) + 1e-6) return false
  }
  return true
}
const buses = (items: Item[]) =>
  items.filter((it) => it.k === 19 && it.motion?.course && it.motion.fade >= 0.01)

// Follow a set of buses step by step: bodies that overlap at any angle,
// backward steps, forward jumps and how long anything stands still.
function watcher() {
  const before = new Map<string, { x: number; z: number }>(),
    still = new Map<string, number>()
  const seen = { pairs: 0, back: 0, jump: 0, stand: 0, who: '', met: new Set<string>() }
  return {
    seen,
    look(items: Item[], dt: number, time: number) {
      const line = buses(items)
      for (let i = 1; i < line.length; i++)
        for (let j = 0; j < i; j++) if (overlap(line[i], line[j])) seen.pairs++
      for (const it of line) {
        const was = before.get(it.id)
        if (was) {
          const along = (it.x - was.x) * Math.cos(it.yaw) - (it.z - was.z) * Math.sin(it.yaw)
          if (along < -0.001) seen.back++
          if (along > it.motion!.speed * dt * 1.6 + 0.05) seen.jump++
          const idle = along < 1e-4 && it.motion!.boarding === undefined ? (still.get(it.id) ?? 0) + dt : 0
          still.set(it.id, idle)
          if (idle > seen.stand) {
            seen.stand = idle
            seen.who = `${it.id} at ${time.toFixed(1)} s`
          }
        }
        before.set(it.id, { x: it.x, z: it.z })
        seen.met.add(it.id)
      }
      for (const id of [...before.keys()])
        if (!line.some((it) => it.id === id)) {
          before.delete(id)
          still.delete(id)
        }
    },
  }
}

// 1. Full queues on drawn streets. Each bus follows a straight or arced
// course through a junction at the origin and reaches it at about 4 s.
type Point = [number, number]
function course(points: Point[]) {
  const d = [0]
  for (let i = 1; i < points.length; i++)
    d.push(d[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]))
  const centre = (f: number, out: { x: number; z: number }) => {
    let i = 1
    while (i < points.length - 1 && d[i] < f) i++
    const t = (f - d[i - 1]) / (d[i] - d[i - 1])
    out.x = points[i - 1][0] + (points[i][0] - points[i - 1][0]) * t
    out.z = points[i - 1][1] + (points[i][1] - points[i - 1][1]) * t
  }
  const a = { x: 0, z: 0 },
    b = { x: 0, z: 0 }
  return {
    start: 0,
    end: d.at(-1)!,
    at(f: number, out: { x: number; z: number; yaw: number }) {
      centre(f - 3, a)
      centre(f + 3, b)
      centre(f, out)
      out.yaw = Math.atan2(a.z - b.z, b.x - a.x)
    },
  }
}
let road = 0
function bus(id: string, points: Point[], at: number, halt?: number, dwell = 0) {
  const c = course(points)
  const motion = {
    path: { line: [], distance: [], length: c.end, offset: 0 },
    course: c,
    offset: at,
    speed: 10,
    pace: 1,
    wait: 0,
    phase: 0,
    fade: 1,
    velocity: 10,
    halts: [halt ?? c.end - 12],
    dwell: 10 * dwell,
    road: ++road,
  }
  return { id, k: 19, s: 12, x: 0, z: 0, yaw: 0, motion } as unknown as Item
}
const queue = (name: string, points: Point[], n: number, at = 110) =>
  Array.from({ length: n }, (_, i) => bus(name + i, points, at - i * 12.6))
const east: Point[] = [
    [-150, 0],
    [900, 0],
  ],
  north: Point[] = [
    [0, 150],
    [0, -900],
  ]
const bend: Point[] = Array.from({ length: 25 }, (_, i) => {
  const t = -Math.PI / 2 + (Math.PI / 2) * (i / 24)
  return [-12 + 12 * Math.cos(t), 14 + 12 * Math.sin(t)]
})
const scenes: Record<string, () => Item[]> = {
  // Two queues of four cross at right angles and arrive together.
  'two queues': () => [...queue('E', east, 4), ...queue('N', north, 4)],
  // The leading eastbound bus calls at a berth one length past the box
  // while three northbound buses come through, 3 s apart.
  'berth past the box': () => [
    bus('E0', east, 140, 166, 12),
    bus('E1', east, 110),
    bus('E2', east, 97.4),
    bus('N0', north, 100),
    bus('N1', north, 70),
    bus('N2', north, 40),
  ],
  // Four arms keeping left, three buses on each.
  'four arms': () => [
    ...queue('E', [[-150, 2], [900, 2]], 3, 105),
    ...queue('W', [[150, -2], [-900, -2]], 3, 105),
    ...queue('N', [[2, 150], [2, -900]], 3, 105),
    ...queue('S', [[-2, -150], [-2, 900]], 3, 105),
  ],
  // Four one-way streets round a 30 m block, so each queue stands
  // across the junction behind it: the shape that gridlocks.
  'round a block': () => [
    ...queue('A', [[-150, -15], [900, -15]], 3, 100),
    ...queue('B', [[15, -150], [15, 900]], 3, 100),
    ...queue('C', [[150, 15], [-900, 15]], 3, 100),
    ...queue('D', [[-15, 150], [-15, -900]], 3, 100),
  ],
  // Two buses turn right across an oncoming queue into a third street.
  'turning across': () => [
    ...queue('T', [[-150, 2], [-12, 2], ...bend, [0, 900]], 2, 118),
    ...queue('W', [[150, -2], [-900, -2]], 3, 118),
    ...queue('S', [[-2, -150], [-2, 900]], 2, 112),
  ],
}
const far = { x: 1e6, z: 1e6, d: 30, taken: new Set<string>() }
// At stream-in the eastbound bus is already across the other's lane.
// The second bus has no previous frame and cannot advance a full metre.
// A zero throttle times an infinite first step must never corrupt its clock.
{
  const crossing = bus('on crossing', east, 150)
  const joining = bus('cold', north, 141)
  const line = [crossing, joining]
  for (const it of line) advance(it, 0, 0, far)
  orderBuses(line, 0, far)
  assert.equal(joining.z, 9)
  assert.equal(joining.motion!.wait, 0)
  for (const it of line) advance(it, 0.05, 0.05, far)
  orderBuses(line, 0.05, far)
  assert.equal(joining.z, 9)
  assert.equal(crossing.x, 0.5)
}

function drive(make: () => Item[], rule: typeof orderBuses, each?: (items: Item[], time: number) => void) {
  const items = make()
  const watch = watcher()
  for (const it of items) advance(it, 0, 0, far)
  rule(items, 0, far)
  for (let i = 1; i <= 20 * 45; i++) {
    for (const it of items) advance(it, i / 20, 1 / 20, far)
    rule(items, i / 20, far)
    watch.look(items, 1 / 20, i / 20)
    each?.(items, i / 20)
  }
  return { items, ...watch.seen }
}
for (const [name, make] of Object.entries(scenes)) {
  // Queueing alone lets these buses drive through each other.
  const bare = drive(make, queueBuses)
  assert(bare.pairs > 50, `${name}: the scene no longer collides without the rule (${bare.pairs})`)
  const order: string[] = []
  let boarding = 0,
    nose = -Infinity
  const run = drive(make, orderBuses, (items) => {
    for (const it of items) {
      if (!order.includes(it.id) && Math.hypot(it.x, it.z) < 3) order.push(it.id)
      if (name !== 'berth past the box') continue
      if (it.id === 'E0' && it.motion!.boarding !== undefined) boarding++
      if (it.id === 'E1' && items.at(-1)!.z > -8) nose = Math.max(nose, it.x + 6)
    }
  })
  assert.equal(run.pairs, 0, `${name}: bodies overlap on ${run.pairs} steps`)
  assert.equal(run.back + run.jump, 0, `${name}: ${run.back} backward steps and ${run.jump} jumps`)
  // Every bus is through and well clear. A deadlock leaves one behind.
  const late = run.items.map((it) => it.motion!.wait / 10)
  for (const it of run.items)
    assert(
      Math.hypot(it.x, it.z) > 150,
      `${name}: ${it.id} is still at ${it.x.toFixed(0)}, ${it.z.toFixed(0)}`,
    )
  assert(run.stand < 8.5, `${name}: ${run.who} stood ${run.stand.toFixed(1)} s`)
  if (name === 'two queues') {
    // First come, first served: the queues take turns, one bus each.
    assert.deepEqual(order, ['E0', 'N0', 'E1', 'N1', 'E2', 'N2', 'E3', 'N3'])
  }
  if (name === 'berth past the box') {
    // Until the last northbound bus is through, the bus behind the berth
    // waits short of their lane and none of them slows. Then it closes
    // up, the call ends and it follows.
    assert(Math.abs(boarding / 20 - 12) < 0.2, 'the call at the berth lasted ' + boarding / 20)
    assert(nose < -width / 2, 'the queued bus stood in the box, nose at ' + nose)
    assert(Math.max(...late.slice(3)) < 0.05, 'crossing buses were held: ' + late)
    assert(bare.stand > 5 && bare.pairs > 80)
  }
  console.log(
    `${name}: ${run.items.length} buses, 0 overlapping steps (${bare.pairs} without the rule),`,
    `longest stand ${run.stand.toFixed(1)} s, latest ${Math.max(...late).toFixed(1)} s behind`,
  )
}

// 2. The streets. Each step is the game's own.
const read = (name: string) => JSON.parse(gunzipSync(readFileSync(`public/map/${name}.bin`)).toString())
const life = read('life'),
  turns = read('turns')
Object.assign(globalThis, { document: { createElement: () => createCanvas(8, 8) } })
function open(x: number, z: number, d: number, route = '') {
  const traffic = new Traffic(life, turns)
  const game = new Game()
  if (route)
    traffic.select(directory(traffic, game).find((s) => s.code === '10141')!.service.id, '10141', route)
  Object.assign(game, { x, z, d, onDeck: false, streetTime: 0, traffic })
  game.items = traffic.around(x, z, d, 0, game.taken)
  return game
}
function tick(game: Game, dt: number) {
  game.streetTime += dt
  game.moveActors(dt)
}

// Read back the instance transforms that the game sends to Three. Use a
// separate high sightline so the player never hides the bus under test.
function checkInstances(x: number, z: number) {
  const scene = new Actors(),
    viewer = new Game(),
    camera = new Vector3(x, 40, z),
    matrix = new Matrix4(),
    scale = new Vector3()
  Object.assign(viewer, { x, z, d: 30, onDeck: false })
  return (items: Item[]) => {
    viewer.actors = items
    scene.update(viewer, camera)
    const remaining = new Set(items)
    for (const mesh of scene.active)
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix)
        const e = matrix.elements
        const it = items.find((b) => Math.hypot(b.x - e[12], b.z - e[14]) < 0.001)
        assert(it && remaining.delete(it), 'missing or doubled bus pose')
        scale.setFromMatrixScale(matrix)
        assert(Math.hypot(scale.x - 12, scale.y - 12, scale.z - 12) < 1e-5, it.id + ' shrank')
        assert(Math.abs(e[13] - floorAt(it)) < 1e-5, it.id + ' sank')
        assert(Math.cos(Math.atan2(-e[2], e[0]) - it.yaw) > 0.999999, it.id + ' facing the wrong way')
        assert(Math.abs(mesh.instanceColor!.getX(i) - it.motion!.fade) < 1e-5, it.id + ' coverage')
      }
    assert.equal(remaining.size, 0, 'visible bus disappeared')
  }
}

// Park Street, as reported: with the fruit at (-710, 730) a service 400
// turns into the road a 106 is running down, 829 s in.
{
  const game = open(-710, 730, 1.15)
  const instances = checkInstances(game.x, game.z)
  const watch = watcher()
  const ids = ['car8491/0', 'car8183/0']
  const from = [0, 0],
    slowest = [Infinity, Infinity],
    was = [
      { x: 0, z: 0, yaw: 0 },
      { x: 0, z: 0, yaw: 0 },
    ]
  let closest = Infinity,
    turn = 0,
    velocity = Infinity,
    surge = 0,
    gave = [0, 0],
    lead = 0,
    called = false
  for (let i = 0; i < 20 * 845; i++) {
    tick(game, 0.05)
    watch.look(game.actors, 0.05, game.streetTime)
    if (i + 1 < 20 * 822 || i + 1 > 20 * 834) continue
    const pair = ids.map((id) => game.actors.find((it) => it.id === id)!)
    assert(pair[0]?.route === '400' && pair[1]?.route === '106', 'the 400 and the 106 must both be here')
    instances(pair)
    assert(!overlap(pair[0], pair[1]), 'the 400 is inside the 106 at ' + game.streetTime)
    closest = Math.min(closest, Math.hypot(pair[0].x - pair[1].x, pair[0].z - pair[1].z))
    pair.forEach((it, k) => {
      if (i + 1 === 20 * 822) from[k] = it.motion!.wait
      else {
        const delta = it.yaw - was[k].yaw
        const yaw = Math.atan2(Math.sin(delta), Math.cos(delta))
        assert(Math.abs(yaw) < 0.05, `${it.id} turned ${yaw.toFixed(3)} rad at ${game.streetTime.toFixed(2)}`)
        const speed = Math.hypot(it.x - was[k].x, it.z - was[k].z) / 0.05
        slowest[k] = Math.min(slowest[k], speed)
        if (!k) {
          turn += yaw
          surge = Math.max(surge, speed - velocity)
          velocity = speed
        }
      }
      assert.equal(it.motion!.fade, 1, it.id + ' faded while turning')
      Object.assign(was[k], { x: it.x, z: it.z, yaw: it.yaw })
    })
    gave = pair.map((it, k) => it.motion!.wait - from[k])
    called ||= pair[1].motion!.boarding !== undefined
    lead = (pair[1].x - pair[0].x) * Math.cos(pair[0].yaw) - (pair[1].z - pair[0].z) * Math.sin(pair[0].yaw)
  }
  // They still meet here. The 400, slower and still to turn, waits at
  // its corner and loses a few seconds. The 106 keeps its timetable and
  // makes its call at the stop round the corner, the 400 behind it.
  assert(closest < 12, 'the two buses no longer meet: ' + closest)
  assert(turn > 1, 'the 400 never turned')
  assert(surge < 1, 'the 400 jumped ' + surge.toFixed(2) + ' m/s in a frame leaving the queue')
  assert(
    slowest[0] < 0.5 && gave[0] > 8 && gave[0] < 45,
    `the 400 slowed to ${slowest[0]} and gave ${gave[0]} m`,
  )
  assert(gave[1] < 0.01 && called, `the 106 gave ${gave[1]} m and ${called ? 'called' : 'missed its call'}`)
  assert(lead > 10 && lead < 60, 'the 106 is ' + lead + ' m ahead of the 400')
  assert.deepEqual([watch.seen.pairs, watch.seen.back, watch.seen.jump], [0, 0, 0])
  console.log(
    `Park Street: the 400 lets the 106 by and is ${(gave[0] / 7.9).toFixed(1)} s later for it, centres never closer`,
    `than ${closest.toFixed(1)} m, the 106 ${lead.toFixed(1)} m ahead at its stop; peak surge ${surge.toFixed(2)} m/s`,
  )
}

// Half an hour at the junctions where bus courses cross, at street size
// and from above, with a through service or none.
const audits: [string, number, number, number, string, number, number][] = [
  ['Park Street', -710, 730, 30, '', 20, 1800],
  ['Park Street', -710, 730, 1.15, '', 60, 900],
  ['Delta junction', -3430, -145, 30, '123', 20, 1800],
  ['Delta junction', -3430, -145, 30, '33', 20, 1800],
  ['Tiong Bahru Road', -3640, -284, 30, '123', 20, 1800],
  ['Tiong Bahru Road', -3640, -284, 30, '33', 10, 1800],
  ['Street 7429', -1905, 649, 30, '', 20, 1800],
]
for (const [name, x, z, d, route, hz, seconds] of audits) {
  const game = open(x, z, d, route)
  const watch = watcher()
  const moved = new Map<string, number>(),
    last = new Map<string, { x: number; z: number }>()
  for (let i = 0; i < seconds * hz; i++) {
    tick(game, 1 / hz)
    watch.look(game.actors, 1 / hz, game.streetTime)
    for (const it of buses(game.actors)) {
      const p = last.get(it.id)
      if (p) moved.set(it.id, (moved.get(it.id) ?? 0) + Math.min(2, Math.hypot(it.x - p.x, it.z - p.z)))
      last.set(it.id, { x: it.x, z: it.z })
    }
  }
  const { pairs, back, jump, stand, who, met } = watch.seen
  assert.equal(pairs, 0, `${name}: bus bodies overlap on ${pairs} steps`)
  assert.equal(back + jump, 0, `${name}: ${back} backward steps, ${jump} jumps`)
  // From above nothing stops for the fruit, so a bus stands only for a
  // 3.6 s call or its turn at a junction, and the services keep running.
  if (d > 4.5) assert(stand < 6, `${name}: ${who} stood ${stand.toFixed(1)} s`)
  const running = [...moved.values()].filter((m) => m > 2000).length
  assert(running >= 3, `${name}: only ${running} buses kept running`)
  console.log(
    `${name} ${route || 'no service'} d ${d} ${hz} Hz ${seconds} s: ${met.size} buses, 0 overlapping,`,
    `0 backward, 0 jumps, longest stand ${stand.toFixed(1)} s, ${running} ran over 2 km`,
  )
}

// The player can physically block the box. Prove that each stationary
// bus would hit the fruit or another blocked body within 2.5 m if forced
// to go on. A timer overriding these waits would cause a real collision.
const along = (b: Item) => (b.motion!.phase * b.motion!.pace) / tau
function blockedByFruit(game: Game, line: Item[]) {
  const blocked = new Set<Item>()
  for (let i = 0; i < line.length; i++)
    for (const it of line) {
      if (blocked.has(it)) continue
      const ahead = { ...it }
      it.motion!.course!.at(along(it) + 2.5, ahead)
      const dx = game.x - ahead.x,
        dz = game.z - ahead.z
      const c = Math.cos(ahead.yaw),
        s = Math.sin(ahead.yaw)
      const front = Math.max(0, Math.abs(c * dx - s * dz) - it.s / 2)
      const side = Math.max(0, Math.abs(s * dx + c * dz) - width / 2)
      if (Math.hypot(front, side) < game.d / 2 || [...blocked].some((b) => overlap(ahead, b))) blocked.add(it)
    }
  assert.deepEqual(
    line.filter((b) => !blocked.has(b)).map((b) => b.id),
    [],
    'unexplained stationary bus',
  )
}

// Same jam twice. In one case the player drives clear with ordinary
// steering. In the other, growth turns off the drivers' courtesy stop.
for (const driveAway of [true, false]) {
  const x = -3430,
    z = -145,
    game = open(x, z, 1.15, '123')
  const instances = checkInstances(x, z)
  const parked = watcher(),
    freed = watcher()
  const jam = new Map<
    Item,
    { at: number; yaw: number; fade: number; run: number; delay: number; clear: number }
  >()
  for (let i = 1; i <= 20 * 300; i++) {
    tick(game, 0.05)
    parked.look(game.actors, 0.05, game.streetTime)
    if (i < 20 * 295) continue
    if (i === 20 * 295)
      for (const it of buses(game.actors))
        if (Math.hypot(it.x - x, it.z - z) < 40)
          jam.set(it, {
            at: along(it),
            yaw: it.yaw,
            fade: it.motion!.fade,
            run: 0,
            delay: Infinity,
            clear: Infinity,
          })
    instances([...jam.keys()])
    for (const [it, state] of jam) {
      assert(game.actors.includes(it), it.id + ' vanished from the queue')
      assert(Math.abs(along(it) - state.at) < 1e-5 && Math.abs(state.yaw - it.yaw) < 1e-5, it.id + ' crept')
      assert(Math.abs(it.motion!.fade - state.fade) < 1e-5, it.id + ' faded while waiting')
    }
  }
  assert(parked.seen.stand > 200 && jam.size === 7, `${jam.size} buses jammed, ${parked.seen.who}`)
  blockedByFruit(game, [...jam.keys()])
  game.yaw = -Math.PI / 2
  if (!driveAway) game.d = 5
  for (let i = 1; i <= 20 * 60; i++) {
    const dt = 0.05
    if (driveAway && i <= 20 * 7) game.step(dt, 0, i <= 20 * 6 ? 1 : 0)
    else tick(game, dt)
    freed.look(game.actors, dt, game.streetTime)
    for (const [it, state] of jam) {
      const where = along(it),
        route = it.motion!.course!
      // Only count travel along the mapped street. A course wrap takes
      // the bus hundreds of metres back to the start in one frame.
      const distance = where - state.at
      if (distance < -1) {
        if (!isFinite(state.clear)) {
          assert.equal(it.route, '123', 'only the 123 ends in this junction')
          assert(
            state.run > 10 && route.end - state.at < 1 && it.motion!.fade < 0.01,
            it.id + ' skipped ahead',
          )
        }
        state.clear = Math.min(state.clear, i * dt)
      } else {
        // Distant traffic ticks only on a 1.65 s rescan.
        if (!isFinite(state.clear)) assert(distance > -1e-5 && distance < 1.2, it.id + ' left the road')
        state.run += distance
      }
      if (state.run > 0.1) state.delay = Math.min(state.delay, i * dt)
      if (Math.hypot(it.x - x, it.z - z) > 45) state.clear = Math.min(state.clear, i * dt)
      if (!isFinite(state.clear)) assert(game.actors.includes(it), it.id + ' streamed out before leaving')
      state.at = where
    }
    if (i <= 20 * 10)
      instances([...jam.keys()].filter((b) => b.motion!.fade > 0.01 && Math.hypot(b.x - x, b.z - z) < 65))
  }
  if (driveAway) {
    assert(Math.abs(game.x - x + 14) < 1 && Math.abs(game.z - z) < 0.5, 'could not steer out of the queue')
    assert.equal(game.d, 1.15, 'the player grew instead of steering out')
  }
  for (const { pairs, back, jump } of [parked.seen, freed.seen])
    assert.deepEqual([pairs, back, jump], [0, 0, 0])
  const { stand, who } = freed.seen
  assert(stand < 6, `after the fruit let go, ${who} stood ${stand.toFixed(1)} s`)
  const states = [...jam.values()],
    delay = Math.max(...states.map((at) => at.delay)),
    clear = Math.max(...states.map((at) => at.clear)),
    least = Math.min(...states.map((at) => at.run))
  assert(delay < 5 && clear < 15, `slow restart: ${delay}s to move, ${clear}s to clear`)
  assert(least > 100, 'a jammed bus only ran ' + least + ' m in the next minute')
  console.log(
    `Delta ${driveAway ? 'drive' : 'growth'}: all ${jam.size} move within ${delay.toFixed(2)} s,`,
    `clear within ${clear.toFixed(2)} s, least travel ${least.toFixed(0)} m in a minute`,
  )
}
console.log('junction-priority: all checks passed')
