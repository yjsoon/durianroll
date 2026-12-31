import type { Item } from '../../items'
import { advance, tau } from '../../motion'

type Player = Parameters<typeof advance>[3]

// Every bus runs on its own clock, and a through service crawls down a
// lane that the next street's faster local bus also uses. Left alone the
// two clocks put both bodies in the same place. A bus now queues by
// falling behind its own timetable. One rule places a cold stream, a
// rescan and every simulated step, at any player size or distance.
export const width = 2.54
// Bumper gap in a queue, inside the 0.74 m at which give-way stops a bus.
export const space = 0.6
// Courses this close side to side are one lane, however each was mapped.
export const lane = 3.6
const visible = 0.01
const reach = 16
const line: Item[] = []
const agreed: Item[] = []
// When each bus last took part, and its timetable position then.
const seen = new WeakMap<Item, [time: number, clock: number]>()
const none: [number, number] = [-Infinity, 0]

// Signed gap between two bus bodies from their four separating axes,
// optionally lengthened and widened. Negative means they intersect.
export function clearance(a: Item, b: Item, long = 0, wide = 0) {
  const turn = a.yaw - b.yaw
  const c = Math.abs(Math.cos(turn)),
    s = Math.abs(Math.sin(turn))
  const dx = b.x - a.x,
    dz = b.z - a.z
  const la = (a.s + long) * 0.5,
    lb = (b.s + long) * 0.5,
    w = (width + wide) * 0.5
  const ua = Math.cos(a.yaw),
    va = Math.sin(a.yaw),
    ub = Math.cos(b.yaw),
    vb = Math.sin(b.yaw)
  return Math.max(
    Math.abs(ua * dx - va * dz) - la - lb * c - w * s,
    Math.abs(va * dx + ua * dz) - w - lb * s - w * c,
    Math.abs(ub * dx - vb * dz) - lb - la * c - w * s,
    Math.abs(vb * dx + ub * dz) - w - la * s - w * c,
  )
}

// Metres of timetable since the course start, counting each dwell.
// Giving all of it back parks the bus unseen at its own entrance.
function run(it: Item, time: number) {
  const m = it.motion!,
    course = m.course!
  const cycle = course.end - course.start + (m.dwell || 0) * (m.halts?.length || 0)
  const f = (m.offset + m.speed * time - m.wait - course.start) % cycle
  return f < 0 ? f + cycle : f
}
function clock(it: Item, time: number) {
  const m = it.motion!
  return m.offset + m.speed * time - m.wait
}
function free(it: Item, other: Item, wait: number, time: number, player: Player) {
  const m = it.motion!
  m.wait = wait
  advance(it, time, 0, player)
  return m.fade < visible || clearance(it, other, space, lane - width) >= 0
}
// Least extra lateness, up to a limit, that clears one bus of another.
// A dwell or the slow approach to a berth absorbs metres of clock before
// the body moves, so widen the search before halving it.
function delay(it: Item, other: Item, limit: number, time: number, player: Player) {
  const base = it.motion!.wait
  let lo = 0,
    hi = Math.min(limit, 1)
  while (!free(it, other, base + hi, time, player)) {
    if (hi >= limit) {
      free(it, other, base, time, player)
      return Infinity
    }
    lo = hi
    hi = Math.min(limit, hi * 2)
  }
  while (hi - lo > 0.01) {
    const mid = (lo + hi) * 0.5
    if (free(it, other, base + mid, time, player)) hi = mid
    else lo = mid
  }
  free(it, other, base + hi, time, player)
  return hi
}
function leads(a: Item, b: Item) {
  const yaw = b.yaw + 0.5 * Math.atan2(Math.sin(a.yaw - b.yaw), Math.cos(a.yaw - b.yaw))
  return (a.x - b.x) * Math.cos(yaw) - (a.z - b.z) * Math.sin(yaw) > 0
}
function arriving(it: Item) {
  const m = it.motion!,
    course = m.course!
  const f = (m.phase * m.pace) / tau
  return m.fade < 1 && f - course.start < course.end - f
}
function shift(it: Item, by: number, time: number, player: Player) {
  it.motion!.wait += by
  advance(it, time, 0, player)
}
// Would one bus run clear of the other if that one stood still? Follow
// its course a metre at a time until it has left, tail swing included.
function clears(mover: Item, standing: Item, time: number, player: Player) {
  let ahead = 0,
    clear = true
  while (true) {
    if (clearance(mover, standing, space) < 0) clear = false
    const gone = Math.abs(mover.x - standing.x) > reach || Math.abs(mover.z - standing.z) > reach
    if (!clear || gone || ahead === 24) break
    shift(mover, -1, time, player)
    ahead++
  }
  shift(mover, ahead, time, player)
  return clear
}

export function queueBuses(actors: Item[], time: number, player: Player) {
  line.length = agreed.length = 0
  for (const it of actors)
    if (it.k === 19 && it.motion?.course && !player.taken?.has(it.id)) line.push(it)
  const shared = lane - width
  // A delayed bus can land on the one behind it, so look again.
  for (let pass = 0, moved = line.length > 1; moved && pass < 4; pass++) {
    moved = false
    for (let i = 1; i < line.length; i++)
      for (let j = 0; j < i; j++) {
        const a = line[i],
          b = line[j]
        if (a.motion!.fade < visible || b.motion!.fade < visible) continue
        if (Math.abs(a.x - b.x) > reach || Math.abs(a.z - b.z) > reach) continue
        if (Math.cos(a.yaw - b.yaw) < 0.5 || clearance(a, b, space, shared) >= 0) continue
        let settled = false
        for (let k = 0; k < agreed.length; k += 2) settled ||= agreed[k] === a && agreed[k + 1] === b
        if (settled) continue
        const front = leads(a, b) ? a : b,
          rear = front === a ? b : a
        // A bus streaming in is not on screen yet and can be put anywhere
        // behind. One already running may only wait where it was a step
        // ago. It is never seen to roll back.
        const [onRear, wasRear] = seen.get(rear) ?? none,
          [onFront, wasFront] = seen.get(front) ?? none
        const oldRear = Math.abs(time - onRear) < 0.11,
          oldFront = Math.abs(time - onFront) < 0.11
        const slackRear = oldRear ? Math.max(0, clock(rear, time) - wasRear) : run(rear, time),
          slackFront = oldFront ? Math.max(0, clock(front, time) - wasFront) : run(front, time)
        moved = true
        // In front, a newcomer or a bus still appearing at its own
        // entrance makes way. It waits there unseen.
        if (
          oldRear && !oldFront
            ? delay(front, rear, slackFront, time, player) < Infinity
            : oldRear === oldFront &&
              arriving(front) &&
              !arriving(rear) &&
              delay(front, rear, slackFront, time, player) < Infinity
        )
          continue
        // Otherwise the bus behind waits, which settles any queue.
        const held = delay(rear, front, slackRear, time, player)
        const straight = !oldRear || Math.cos(a.yaw - b.yaw) > 0.97
        if (held < Infinity && (straight || clears(front, rear, time, player))) continue
        if (held < Infinity) shift(rear, -held, time, player)
        // That is not enough where lanes merge with the buses side by
        // side, or the bus in front is turning across. The bus behind
        // stands if the other can then pull clear. If not, the one
        // cutting across stands and it goes first.
        agreed.push(a, b)
        shift(rear, slackRear, time, player)
        if (clears(front, rear, time, player)) continue
        shift(rear, -slackRear, time, player)
        shift(front, slackFront, time, player)
        if (clears(rear, front, time, player)) continue
        // Neither way works when a turning bus sweeps one already beside
        // it. The bus behind stands. Nothing on screen is ever moved back.
        shift(front, -slackFront, time, player)
        shift(rear, slackRear, time, player)
      }
  }
  for (const it of line) {
    const mark = seen.get(it)
    if (mark) {
      mark[0] = time
      mark[1] = clock(it, time)
    } else seen.set(it, [time, clock(it, time)])
  }
}
