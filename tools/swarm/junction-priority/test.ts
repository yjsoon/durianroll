// Buses give way to each other where their courses cross. The drawn
// streets in part 1 call the rule directly. The real streets in part 2
// need tools/swarm/junction-priority/integrate.patch, which makes the
// game call it, and stop with that message on a tree without it.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Game } from '../../../src/game'
import { Traffic } from '../../../src/traffic'
import { directory } from '../../../src/bus-stops'
import { advance } from '../../../src/motion'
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
    assert(Math.hypot(it.x, it.z) > 150, `${name}: ${it.id} is still at ${it.x.toFixed(0)}, ${it.z.toFixed(0)}`)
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
assert(
  ['game', 'traffic'].every((file) => readFileSync(`src/${file}.ts`, 'utf8').includes('swarm/junction-priority')),
  'the game does not call the rule yet: git apply tools/swarm/junction-priority/integrate.patch',
)
function open(x: number, z: number, d: number, route = '') {
  const traffic = new Traffic(life, turns)
  const game = new Game()
  if (route) traffic.select(directory(traffic, game).find((s) => s.code === '10141')!.service.id, '10141', route)
  Object.assign(game, { x, z, d, onDeck: false, streetTime: 0, traffic })
  game.items = traffic.around(x, z, d, 0, game.taken)
  return game
}
function tick(game: Game, dt: number) {
  game.streetTime += dt
  game.moveActors(dt)
}

// Park Street, as reported: with the fruit at (-710, 730) a service 400
// turns into the road a 106 is running down, 829 s in.
{
  const game = open(-710, 730, 1.15)
  const watch = watcher()
  const ids = ['car8491/0', 'car8183/0']
  const from = [0, 0],
    slowest = [Infinity, Infinity],
    was = [{ x: 0, z: 0 }, { x: 0, z: 0 }]
  let closest = Infinity,
    gave = [0, 0],
    lead = 0,
    called = false
  for (let i = 0; i < 20 * 845; i++) {
    tick(game, 0.05)
    watch.look(game.actors, 0.05, game.streetTime)
    if (game.streetTime < 822 || game.streetTime > 834.03) continue
    const pair = ids.map((id) => game.actors.find((it) => it.id === id)!)
    assert(pair[0]?.route === '400' && pair[1]?.route === '106', 'the 400 and the 106 must both be here')
    assert(!overlap(pair[0], pair[1]), 'the 400 is inside the 106 at ' + game.streetTime)
    closest = Math.min(closest, Math.hypot(pair[0].x - pair[1].x, pair[0].z - pair[1].z))
    pair.forEach((it, k) => {
      if (game.streetTime < 822.03) from[k] = it.motion!.wait
      else slowest[k] = Math.min(slowest[k], Math.hypot(it.x - was[k].x, it.z - was[k].z) / 0.05)
      Object.assign(was[k], { x: it.x, z: it.z })
    })
    gave = pair.map((it, k) => it.motion!.wait - from[k])
    called ||= pair[1].motion!.boarding !== undefined
    lead = (pair[1].x - pair[0].x) * Math.cos(pair[0].yaw) - (pair[1].z - pair[0].z) * Math.sin(pair[0].yaw)
  }
  // They still meet here. The 400, slower and still to turn, waits at
  // its corner and loses a few seconds. The 106 keeps its timetable and
  // makes its call at the stop round the corner, the 400 behind it.
  assert(closest < 12, 'the two buses no longer meet: ' + closest)
  assert(slowest[0] < 0.5 && gave[0] > 8 && gave[0] < 45, `the 400 slowed to ${slowest[0]} and gave ${gave[0]} m`)
  assert(gave[1] < 0.01 && called, `the 106 gave ${gave[1]} m and ${called ? 'called' : 'missed its call'}`)
  assert(lead > 10 && lead < 60, 'the 106 is ' + lead + ' m ahead of the 400')
  assert.deepEqual([watch.seen.pairs, watch.seen.back, watch.seen.jump], [0, 0, 0])
  console.log(
    `Park Street: the 400 lets the 106 by and is ${(gave[0] / 7.9).toFixed(1)} s later for it, centres never closer`,
    `than ${closest.toFixed(1)} m, the 106 ${lead.toFixed(1)} m ahead at its stop; 0 overlapping steps in 845 s`,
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

// The fruit parks inside the Delta junction at street size. Buses stop
// for it as before, and now the buses behind those stop too, where they
// used to drive through them. When it is no longer in the way (here it
// grows past the 4.5 m at which buses stop for it) all of them leave.
{
  const game = open(-3430, -145, 1.15, '123')
  const parked = watcher(),
    freed = watcher()
  const jammed = new Map<string, { x: number; z: number; run: number }>()
  for (let i = 1; i <= 20 * 360; i++) {
    tick(game, 0.05)
    ;(i > 20 * 300 ? freed : parked).look(game.actors, 0.05, game.streetTime)
    if (i === 20 * 300) {
      for (const it of buses(game.actors))
        if (Math.hypot(it.x + 3430, it.z + 145) < 40) jammed.set(it.id, { x: it.x, z: it.z, run: 0 })
      game.d = 5
    }
    for (const it of game.actors) {
      const at = jammed.get(it.id)
      if (!at) continue
      at.run += Math.hypot(it.x - at.x, it.z - at.z)
      Object.assign(at, { x: it.x, z: it.z })
    }
  }
  assert(parked.seen.stand > 200 && jammed.size >= 6, `${jammed.size} buses jammed, ${parked.seen.who}`)
  for (const { pairs, back, jump } of [parked.seen, freed.seen]) assert.deepEqual([pairs, back, jump], [0, 0, 0])
  const { stand, who } = freed.seen
  assert(stand < 6, `after the fruit let go, ${who} stood ${stand.toFixed(1)} s`)
  const least = Math.min(...[...jammed.values()].map((at) => at.run))
  assert(least > 100, 'a jammed bus only ran ' + least + ' m in the next minute')
  console.log(
    `fruit in the Delta junction: ${jammed.size} buses stand for up to ${parked.seen.stand.toFixed(0)} s with 0 overlapping`,
    `steps, then all leave: longest stand ${stand.toFixed(1)} s, least run ${least.toFixed(0)} m in a minute`,
  )
}
console.log('junction-priority: all checks passed')
