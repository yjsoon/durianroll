import { sandCrab } from './sand-crab'
import { moveLunch } from './swarm/lunch-rush'
import { isDog, pawTravel } from './swarm/paw-steps/gait'
import { counterClock } from './swarm/shop-chope'
import { isBird, macaque, mynah, pigeon, walkerHeight } from './neighbours'
import { axlePosition } from './steering'
import { flushCooldown, flutter, hopHeight } from './swarm/flush'
import type { Pavements } from './pavements'
import { lightLimit } from './wayfinding'
import { clamp, smooth } from './geo'
import type { Motion, Item, Path } from './items'

export const tau = 2 * Math.PI
type Point = { x: number; z: number }
export function pathFor(points: Point[], offset = 0): Path {
  const line: number[] = [],
    distance: number[] = [0]
  let length = 0
  for (let j = 0; j < points.length; j++) {
    const { x, z } = points[j]
    if (j) {
      length += Math.hypot(x - points[j - 1].x, z - points[j - 1].z)
      distance.push(length)
    }
    line.push(x, z)
  }
  return { line, distance, length, offset }
}
export function position(p: Path, at: number, out: Point & { yaw: number }, lateral = p.offset) {
  let a = 1,
    b = p.distance.length - 1
  while (a < b) {
    const i = (a + b) >>> 1
    if (at <= p.distance[i]) b = i
    else a = i + 1
  }
  const j = a * 2,
    x = p.line[j - 2],
    z = p.line[j - 1]
  const len = p.distance[a] - p.distance[a - 1] || 0.000001
  const dx = (p.line[j] - x) / len,
    dz = (p.line[j + 1] - z) / len,
    t = clamp(at - p.distance[a - 1], 0, len)
  out.x = x + dx * t - dz * lateral
  out.z = z + dz * t + dx * lateral
  out.yaw = Math.atan2(-dz, dx)
}
export function motor(path: Path, speed: number, offset: number, pace = 1, turn = false): Motion {
  return { path, speed, offset, pace, turn, wait: 0, phase: 0, fade: 1, velocity: speed }
}
export function patrol(
  id: string,
  a: Point,
  b: Point,
  style: number,
  speed: number,
  offset: number,
  indoor: boolean,
): Item {
  const s = walkerHeight(style),
    stride = s * ([1, 4].includes(style) ? 0.81 : style === 2 ? 0.42 : 0.61)
  const motion = motor(pathFor([a, b]), speed, offset, stride, true)
  motion.walk = style
  return { ...a, id, k: -4, s, yaw: 0, r: 0.232, name: 'Pedestrian', motion, indoor }
}
// Use a continuously differentiable walking clock instead of a timer
// attached to a tile. A paused animal is still in place when we return.
// The first and last 0.32 s of a walking burst are acceleration ramps.
function walkingClock(t: number, cycle: number, run: number) {
  const round = Math.floor(t / cycle),
    u = t - cycle * round
  const ramp = 0.32,
    duration = run - ramp
  const travel =
    u >= run
      ? duration
      : u < ramp
        ? (u * u) / (2 * ramp)
        : u > duration
          ? duration - (run - u) ** 2 / (2 * ramp)
          : u - ramp * 0.5
  return round * duration + travel
}

export function advance(
  it: Item,
  t: number,
  dt: number,
  player: { x: number; z: number; d: number; vx?: number; vz?: number; taken?: Set<string>; pavements?: Pavements },
) {
  const m = it.motion!,
    p = m.path,
    len = p.length
  if (m.lunch) return moveLunch(it, t, player)
  if (m.turn) {
    // Each animal alternates short bursts with looking around. Small
    // birds flush along the same clear corridor if approached by a
    // tiny durian. The time-based clock catches up during the landing.
    if (it.indoor && it.k === -4) t = counterClock(m, t)
    const forage = m.foraging ?? (it.k === macaque ? m.offset % 5 : undefined)
    const bird = isBird(it.k)
    let distance = m.speed * t,
      idle = 0
    if (forage !== undefined) {
      const cycle = (bird ? 3.66 : 6.17) + forage * 0.19
      const run = cycle * (bird ? 0.59 : it.k === macaque ? 0.63 : 0.7)
      const u = (t + forage) % cycle
      idle = smooth(run - 0.32, run, u) * (1 - smooth(cycle - 0.24, cycle, u))
      distance = m.speed * walkingClock(t + forage, cycle, run)
      if (bird) {
        const flier = it.k === pigeon || it.k === mynah
        if (
          dt > 0 &&
          (m.flight === undefined || t - m.flight > flushCooldown) &&
          player.d + 1e-7 < it.s * 4 &&
          Math.hypot(player.x - it.x, player.z - it.z) < (flier ? 1.74 : 1.29) + player.d * 0.55
        )
          m.flight = t
        // Read the hop after a possible takeoff. A new full flight must
        // not inherit the shorter duration of a bird's old hop.
        const hop = flutter(it, t, dt, player)
        const duration = hop?.duration ?? (flier ? 0.88 : 0.51)
        const since = t - (m.flight ?? -100)
        const flying = since >= 0 && since < duration
        if (!hop && m.flight !== undefined && since >= 0 && since < flushCooldown) {
          // Slow fliers can cover less than 1.36 m during the cooldown.
          // Land no farther than the seeded patrol can reach by its end,
          // or resuming the walk would pull the bird backwards in one frame.
          const start = m.speed * walkingClock(m.flight + forage, cycle, run)
          const end = m.speed * walkingClock(m.flight + flushCooldown + forage, cycle, run)
          const escape = start + Math.min(flier ? 1.36 : 0.86, end - start) * smooth(0, duration, since)
          if (escape > distance) {
            // Ease into the peck and release the head turn before walking.
            const rest = smooth(0, m.speed * 0.22, escape - distance)
            idle = smooth(duration, duration + 0.22, since) * (idle + (1 - idle) * rest)
            distance = escape
          }
        }
        if (flying) {
          const f = since / duration
          it.lift = hop ? hopHeight(hop, since) : (flier ? 0.79 : 0.244) * 4 * f * (1 - f)
        } else it.lift = 0
        m.peck = idle * (0.5 + 0.5 * Math.cos((u - run) * 8.8 + m.offset * 2.212))
      }
    }
    // A smooth deceleration and turn at either end of a footpath.
    const phase = (m.offset + distance) % (2 * len)
    const going = phase < len,
      along = going ? phase : len * 2 - phase
    const easing = Math.min(m.passLeft ? 0.83 : 0.49, len * 0.22),
      edge = Math.min(along, len - along)
    const corner = clamp(edge / easing, 0, 1)
    const angle = (1 - corner) * Math.PI * 0.5
    const arc = m.passLeft ? 1 - corner - (2 / Math.PI) * Math.sin(angle) : 0.5 * (1 - corner) ** 2
    const f = along + (along < len * 0.5 ? 1 : -1) * easing * arc
    // Keep left and blend across during the turn. A dog and its walker
    // remain side by side with fixed offsets in the shared path frame.
    const lane = m.passLeft ? (going ? -1 : 1) * m.passLeft * Math.cos(angle) : p.offset
    position(p, f, it, lane + Math.sin(t * 0.94 + m.offset) * (forage === undefined ? 0.055 : 0.029))
    const curving = m.passLeft ? (along < len * 0.5 ? angle : -angle) : (1 - corner) * angle
    it.yaw += (going ? 0 : Math.PI) + (going ? 1 : -1) * curving
    // A dog's legs follow the ground it covers, not the patrol clock.
    const walked = m.offset + distance
    m.phase = ((isDog(it.k) ? pawTravel(walked, len, easing, f, going, corner, it.s * 0.2) : walked) * tau) / m.pace
    m.velocity = m.speed * corner * (1 - idle)
    if (idle > 0) {
      it.yaw += idle * Math.sin(t * 3.26 + m.offset) * (bird ? 0.26 : 0.41)
      m.phase += idle * 0.2 * Math.cos(t * 4.1)
    }
    // A crab changes direction without turning its body. Keep the
    // phase and gradual stops of the foraging clock on both passes.
    if (it.k === sandCrab)
      it.yaw = Math.atan2(p.line[1] - p.line[3], p.line[2] - p.line[0]) + 0.06 * Math.sin(t * 3.26 + m.offset)
    if (bird && it.lift) m.phase = (t - m.flight!) * tau * 3
    if (it.k === -4 && it.s * 4 <= player.d + 1e-7) m.fade = 1
    else if (it.k === -4) {
      const radius = player.d * 0.6 + 0.62,
        dx = it.x - player.x,
        dz = it.z - player.z,
        l = Math.hypot(dx, dz)
      if (l < radius && l > 1e-5) {
        const repel = Math.min(0.72, radius - l) / l
        if (m.passLeft || it.id.startsWith('walk/')) {
          // Room for the shoulders is checked in the converter. Do not
          // move a yielding pedestrian out into a traffic lane.
          const u = (p.line[2] - p.line[0]) / len,
            v = (p.line[3] - p.line[1]) / len
          const forward = (u * dx + v * dz) * repel,
            side = (u * dz - v * dx) * repel
          const heading = it.yaw
          position(p, clamp(f + forward, 0.24, len - 0.24), it, clamp(lane + side, -0.42, 0.42))
          it.yaw = heading
        } else {
          it.x += dx * repel
          it.z += dz * repel
        }
      }
      m.fade = clamp((l + 0.9 - player.d * 0.52) / 0.52, 0, 1)
    }
    return
  }
  // Vehicles are driven along directed centreline geometry. Queue for the
  // player and use a smooth braking zone at stops. Only local traffic ticks.
  // Keep red queues through the 15.4 m signal pickup. At street height
  // the durian can hold up a car, afterwards let it roll over the lane.
  const courteous = player.d < 4.5
  if (
    dt &&
    (courteous ||
      m.crossGap !== undefined ||
      (it.k !== 19 && player.d < 22 && Math.abs(player.x - it.x) < 113 && Math.abs(player.z - it.z) < 113)) &&
    (m.fade > 0.1 || m.headway !== undefined || m.crossGap !== undefined)
  ) {
    const c = Math.cos(it.yaw),
      s = Math.sin(it.yaw),
      dx = player.x - it.x,
      dz = player.z - it.z,
      forward = c * dx - s * dz,
      lateral = Math.abs(s * dx + c * dz)
    const gap = forward - it.s * 0.49 - player.d * 0.57
    const yieldToPlayer = courteous && forward > 0 && lateral < 0.47 * player.d + (it.k === 19 ? 1.41 : 1.04)
    const limit =
      it.k !== 19 && player.taken
        ? lightLimit(it.x, it.z, it.yaw, t, it.s, player.taken, player.pavements?.junctions.cells)
        : 1
    const follow = m.headway === undefined ? 1 : clamp((m.headway - 1.45) / 9.5, 0, 1)
    const rate = Math.min(
      limit,
      m.crossGap === undefined ? 1 : clamp((m.crossGap - 0.74) / 5.25, 0, 1),
      follow,
      yieldToPlayer ? clamp(gap * 0.32, 0, 1) : 1,
    )
    m.velocity += (m.speed * rate - m.velocity) * (1 - Math.exp(-dt * (rate < 1 ? 13 : 3.5)))
    if (m.headway !== undefined) m.velocity = Math.min(m.velocity, Math.max(0, m.headway - 1.05) / dt)
    m.wait += dt * (m.speed - m.velocity)
  }
  const dwell = m.dwell || 0
  const start = m.course?.start ?? 0
  const end = m.course?.end ?? len
  const cycle = end - start + dwell * (m.halts?.length || 0)
  let f = (m.offset + m.speed * t - m.wait - start) % cycle
  if (f < 0) f += cycle
  // Use elapsed route phase, including dwell time. A bus stopping at
  // the start or end of a streamed segment must remain visible.
  const phase = f
  f += start
  m.boarding = undefined
  if (m.halts)
    for (const stop of m.halts) {
      const delta = f - stop
      if (delta > dwell) f -= dwell
      else if (delta > 0) {
        f = stop
        m.boarding = delta / dwell
        break
      }
      const gap = f - stop,
        range = Math.min(11, (stop - start) * 0.48, (end - stop) * 0.48)
      if (range > 0 && Math.abs(gap) < range) {
        const u = Math.abs(gap) / range
        f = stop + gap * u * (2 - u)
        break
      }
      if (f < stop) break
    }
  if (m.course) {
    m.course.at(f, it)
    m.phase = (f * tau) / m.pace
    // The service enters from beyond its local approach. Only a clipped
    // terminus has an endpoint in sight of its own platform.
    const a = Math.min(21, Math.max(0.25, (m.halts![0] - start) * 0.55))
    const b = Math.min(21, Math.max(0.25, (end - m.halts!.at(-1)!) * 0.55))
    m.fade = m.boarding !== undefined ? 1 : smooth(0, a, f - start) * smooth(0, b, end - f)
    return
  }
  const { lateral, steer } = laneAt(m, it.k, f)
  axlePosition(p, f, it, lateral, it.k === 19 ? 5.4 : 3.05)
  if (steer) it.yaw -= Math.atan(steer)
  m.fade = visibility(m, len, phase, cycle)
  m.phase = (f * tau) / m.pace
}
export function laneAt(m: Motion, kind: number, f: number) {
  const p = m.path
  let lateral = m.lateral ?? p.offset,
    steer = 0
  // The mapped median changes width near Tiong Bahru Market. Follow
  // the lane between the painted divider and the median past the pair
  // of stops. Lateral distances here refer to the original centreline.
  if (m.road === 5862) {
    if (kind !== 19)
      lateral +=
        1.24 * smooth(215, 258, f) * (1 - smooth(432, 498, f)) +
        0.58 * smooth(323, 342, f) * (1 - smooth(358, 371, f))
    else lateral += 1.2 * smooth(188, 262, f) * (1 - smooth(306, 345, f))
  } else if (m.road === 5859) {
    if (kind === 19) lateral += 2.15 * smooth(44, 92, f) * (1 - smooth(308, 366, f))
    else lateral += 1.89 * smooth(44, 93, f) * (1 - smooth(267, 347, f))
  }
  if (m.bays)
    for (const [at, goal, id] of m.bays) {
      const delta = f - at,
        distance = Math.abs(delta)
      if (distance > 57) continue
      if (id === '10141') {
        // Enter the Blk 18 pocket from the left of the traffic island.
        const q = clamp((31.4 - distance) / 19, 0, 1)
        if (distance < 31.4) {
          lateral = -2.26 - 6.94 * q * q * (3 - 2 * q)
          steer = (6.94 * 6 * q * (1 - q) * Math.sign(delta)) / 19
        } else {
          const u = clamp((55 - distance) / 23.6, 0, 1)
          steer = ((lateral + 2.26) * 6 * u * (1 - u) * Math.sign(delta)) / 23.6
          lateral += (-2.26 - lateral) * u * u * (3 - 2 * u)
        }
        break
      }
      const run = id === '03509' ? 27 : clamp(16 + Math.abs(goal - lateral) * 2.33, 18, 43)
      const q = clamp((run + (id === '03509' ? 13 : 8) - distance) / run, 0, 1)
      if (q <= 0) continue
      steer = ((lateral - goal) * 6 * q * (1 - q) * Math.sign(delta)) / run
      lateral += (goal - lateral) * q * q * (3 - 2 * q)
      break
    }
  return { lateral, steer }
}
function visibility(m: Motion, len: number, phase: number, cycle: number) {
  // At a streamed road end, fade off on the approach to the junction.
  // Stop arrivals have a protected interval on either side of boarding.
  const edge = Math.min(12, len * 0.14)
  const margin = Math.min(8, len * 0.072)
  const entry = m.halts?.length ? Math.min(margin, m.halts[0] * 0.13) : margin
  const exit = m.halts?.length ? Math.min(margin, (len - m.halts[m.halts.length - 1]) * 0.13) : margin
  const nearEnd = m.halts?.length ? Math.max(0, len - m.halts[m.halts.length - 1]) : len
  const on = (phase - entry) / Math.max(0.1, Math.min(edge, (m.halts?.[0] ?? len) * 0.4))
  const off = (cycle - phase - exit) / Math.max(0.1, Math.min(edge, nearEnd * 0.4))
  return m.closed || m.boarding !== undefined ? 1 : clamp(Math.min(on, off), 0, 1)
}
