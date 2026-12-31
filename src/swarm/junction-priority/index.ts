import type { Item } from '../../items'
import { advance, tau } from '../../motion'
import { clearance, lane, queueBuses, space, width } from '../double-bus'

type Player = Parameters<typeof advance>[3]
type Pose = { x: number; z: number; yaw: number; s: number }

// Two buses whose courses cross at a junction used to drive through each
// other: queueBuses only pairs buses heading within 60 degrees, and by the
// time a turning bus is that close to the other's heading it is already
// inside it. Each bus now looks along its own course, and where that
// crosses another bus's course one of the two waits outside the other's
// path. Like a queue, a wait is lateness on the bus's own timetable.
export const step = 1
export const ahead = 24
// Bring a bus to rest over this distance, as give-way does.
const brake = 6
const crawl = 0.15
const visible = 0.01
const reach = ahead * step + 8
const touch = 13.2 ** 2
const none = 127
// Standing buses are not measured again.
const still = 1e-6

type Bus = {
  it: Item
  // When it last took part, and where its timetable and its body were.
  time: number
  clock: number
  at: number
  // When it was first due at the junction it is in. Earlier goes first.
  due: number
  fresh: boolean
  // What it covered in the last step, in metres a second.
  pace: number
  idle: boolean
  held: boolean
  // Fraction of cruising speed left after yielding.
  throttle: number
  // Its body a step ago and every metre of course ahead of that.
  path: Pose[]
  count: number
  drawn: number
  // The buses it shared a junction with a step ago.
  met: Item[]
  busy: boolean
  // The first sample that touches a bus standing ahead, in any lane.
  jam: number
  claim: number
  stop: number
}
// Two buses whose courses touch. ab[k] is the nearest sample of b's
// course that sample k of a's course touches, and ba the reverse.
type Meeting = {
  a: Bus
  b: Bus
  ab: Int8Array
  ba: Int8Array
  aIn: boolean
  bIn: boolean
  // Where the two stood when this was worked out, and what it found.
  from: number
  to: number
  found: number
  live: boolean
}

const known = new WeakMap<Item, Bus>()
const line: Bus[] = []
const pool: Meeting[] = []
let near = 0

const clock = (it: Item, time: number) => it.motion!.offset + it.motion!.speed * time - it.motion!.wait
const place = (it: Item) => (it.motion!.phase * it.motion!.pace) / tau
const far = (a: Bus, b: Bus) => Math.abs(a.it.x - b.it.x) > reach || Math.abs(a.it.z - b.it.z) > reach

function draw(bus: Bus) {
  if (Math.abs(bus.drawn - bus.at) < still) return
  bus.drawn = bus.at
  const course = bus.it.motion!.course!
  bus.count = Math.max(0, Math.min(ahead, Math.floor((course.end - bus.at) / step)))
  for (let k = 0; k <= bus.count; k++)
    course.at(bus.at + k * step, (bus.path[k] ??= { x: 0, z: 0, yaw: 0, s: bus.it.s }))
}
// 0 if the two courses stay apart, 2 if they cross, 1 if they only run
// together. Headings from 45 to 140 degrees apart cross. Closer is a
// queue or a merge, which queueBuses settles. Wider is the oncoming lane.
function meet(m: Meeting, a: Bus, b: Bus) {
  if (m.a === a && m.b === b && Math.abs(m.from - a.at) < still && Math.abs(m.to - b.at) < still)
    return m.found
  draw(a)
  draw(b)
  m.a = a
  m.b = b
  m.from = a.at
  m.to = b.at
  m.ab.fill(none)
  m.ba.fill(none)
  m.aIn = m.bIn = false
  let found = 0
  for (let i = 0; i <= a.count; i++) {
    const p = a.path[i]
    for (let j = 0; j <= b.count; j++) {
      const q = b.path[j]
      if ((p.x - q.x) ** 2 + (p.z - q.z) ** 2 > touch) continue
      const turn = Math.cos(p.yaw - q.yaw)
      if (turn < -0.77 || clearance(p as Item, q as Item, space, lane - width) >= 0) continue
      found = Math.max(found, turn < 0.7 ? 2 : 1)
      if (j < m.ab[i]) m.ab[i] = j
      if (i < m.ba[j]) m.ba[j] = i
      if (!i && j) m.aIn = true
      if (!j && i) m.bIn = true
    }
  }
  return (m.found = found)
}
// The first sample past the body that touches the other bus's first
// `claim` samples.
function blocked(first: Int8Array, claim: number) {
  for (let k = 1; k <= ahead; k++) if (first[k] <= claim) return k
  return none
}
const meeting = (k: number) =>
  (pool[k] ??= {
    a: line[0],
    b: line[0],
    ab: new Int8Array(ahead + 1),
    ba: new Int8Array(ahead + 1),
    aIn: false,
    bIn: false,
    from: NaN,
    to: NaN,
    found: 0,
    live: false,
  })

function hold(actors: Item[], time: number, player: Player) {
  line.length = 0
  for (const it of actors) {
    if (it.k !== 19 || !it.motion?.course || player.taken?.has(it.id) || it.motion.fade < visible) continue
    let bus = known.get(it)
    if (!bus)
      known.set(
        it,
        (bus = {
          it,
          time: -Infinity,
          clock: 0,
          at: 0,
          due: Infinity,
          fresh: true,
          pace: 0,
          idle: false,
          held: false,
          throttle: 1,
          path: [],
          count: 0,
          drawn: NaN,
          met: [],
          busy: false,
          jam: none,
          claim: 0,
          stop: none,
        }),
      )
    const now = place(it)
    // A bus streaming in, or one starting its course again, is not on
    // screen yet and has no step to give back.
    bus.fresh = Math.abs(time - bus.time) > 0.11 || now < bus.at - step
    if (bus.fresh) {
      bus.at = now
      bus.clock = clock(it, time)
      bus.due = Infinity
      bus.pace = it.motion.speed
      bus.throttle = 1
      bus.idle = bus.held = false
      bus.met.length = 0
    }
    bus.busy = false
    bus.stop = bus.jam = none
    line.push(bus)
  }
  // So a newcomer makes way. It is put back along its timetable, unseen,
  // until it is out of a running bus's path and off every other body.
  for (const bus of line) {
    if (!bus.fresh) continue
    const m = bus.it.motion!
    for (const other of line) {
      if (other === bus || far(bus, other)) continue
      const pair = meeting(near)
      for (let n = 0; n < 2 * ahead && m.fade >= visible; n++) {
        if (meet(pair, bus, other) < 2 || (pair.ab[0] && (other.fresh || !pair.aIn))) break
        m.wait += step
        advance(bus.it, time, 0, player)
        bus.at = place(bus.it)
        bus.clock = clock(bus.it, time)
      }
    }
  }
  near = 0
  for (let i = 1; i < line.length; i++)
    for (let j = 0; j < i; j++) {
      const a = line[i],
        b = line[j]
      if (far(a, b) || a.it.motion!.fade < visible || b.it.motion!.fade < visible) continue
      // Two buses that have met stay paired while one is still turning
      // into the other's lane, so it is given room after its heading
      // has come round. Once they are in line they are a queue.
      const m = meeting(near++)
      const found = meet(m, a, b)
      if (found && b.idle) a.jam = Math.min(a.jam, blocked(m.ab, 0))
      if (found && a.idle) b.jam = Math.min(b.jam, blocked(m.ba, 0))
      const turning = Math.cos(a.path[0].yaw - b.path[0].yaw) < 0.94
      m.live = found > 1 || (found > 0 && turning && a.met.includes(b.it))
      if (m.live) a.busy = b.busy = true
    }
  for (const bus of line) {
    if (!bus.busy) bus.due = Infinity
    // A bus at a berth, or stopped by something other than this rule,
    // is going nowhere and reserves only the room for one step. Nobody
    // can drive through a standing bus, so nothing is reserved past one.
    const standing = bus.it.motion!.boarding !== undefined || (bus.idle && !bus.held)
    bus.claim = Math.min(standing ? 2 : ahead, bus.count, bus.jam - 1)
    bus.met.length = 0
  }
  for (let k = 0; k < near; k++) {
    const { a, b, ab, ba, aIn, bIn, live } = pool[k]
    if (!live) continue
    for (const [bus, first, inside] of [
      [a, ab, aIn],
      [b, ba, bIn],
    ] as const) {
      if (bus.due === Infinity) {
        let leave = ahead
        while (leave && first[leave] === none) leave--
        bus.due = time + (leave * step) / Math.max(bus.pace, 0.5)
      }
      // Keep the box clear. A bus that would be stopped by a standing
      // bus while still across the other's path does not enter it.
      if (inside || bus.jam === none || first[bus.jam - 1] === none) continue
      const enter = blocked(first, ahead)
      bus.stop = Math.min(bus.stop, enter)
      bus.claim = Math.min(bus.claim, enter - 1)
    }
  }
  for (let k = 0; k < near; k++) {
    const { a, b, ab, ba, aIn, bIn, live } = pool[k]
    if (!live) continue
    a.met.push(b.it)
    b.met.push(a.it)
    // A bus already in the other's path clears it first. Otherwise the
    // bus that was due first goes first, and keeps that place while it
    // waits, so two queues take turns.
    const aFirst = aIn !== bIn ? aIn : a.due !== b.due ? a.due < b.due : a.it.id < b.it.id
    const front = aFirst ? a : b,
      rear = aFirst ? b : a
    // Bodies already touching cannot be parted. The bus in front drives
    // out and the other stands.
    if (ab[0]) front.stop = Math.min(front.stop, blocked(aFirst ? ab : ba, 0))
    rear.stop = Math.min(rear.stop, blocked(aFirst ? ba : ab, front.claim))
  }
  for (const bus of line) {
    const m = bus.it.motion!
    const travel = place(bus.it) - bus.at
    // A rescan looks again at the same instant, with nothing to give back.
    if (time <= bus.time) continue
    bus.held = false
    // A fresh bus has no elapsed step (its old time can be -Infinity).
    if (travel <= 0 || (bus.stop === none && bus.throttle === 1)) continue
    const room = (bus.stop - 1) * step
    // The nearest blocked metre can flicker between 1 and 2 as the
    // crossing bus swings round. Brake immediately, then feed the power
    // back in over half a second rather than lurching out of a stand.
    const dt = time - bus.time
    bus.throttle = Math.min(1, bus.throttle + 2 * dt, room > 0 ? Math.max(crawl, room / brake) : 0)
    if (bus.stop === none && bus.throttle === 1) continue
    const allow = Math.min(room, dt * m.speed * bus.throttle)
    if (travel <= allow + 1e-6) continue
    bus.held = true
    m.wait += (clock(bus.it, time) - bus.clock) * (1 - allow / travel)
    advance(bus.it, time, 0, player)
  }
}

export function orderBuses(actors: Item[], time: number, player: Player) {
  hold(actors, time, player)
  queueBuses(actors, time, player)
  for (const bus of line) {
    const now = place(bus.it)
    if (time > bus.time && !bus.fresh) {
      bus.pace = (now - bus.at) / (time - bus.time)
      bus.idle = now - bus.at < 0.005
    }
    // A bus that was put back out of sight is a newcomer again next time.
    bus.time = bus.it.motion!.fade < visible ? -Infinity : time
    bus.clock = clock(bus.it, time)
    bus.at = now
  }
}
