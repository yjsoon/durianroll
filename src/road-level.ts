import { clamp, lerp, smooth } from './geo'
import type { Carriageway, RoadPoint, Choice } from './expressways'
import type { Game } from './game'

// Approximate the vertical profile from the bridge/tunnel tags. The source
// fixes plan position and portals but doesn't give a surveyed deck height.
export type Structure = { start: number; end: number; y: number; tunnel: boolean }
// Keep the asphalt clear of the 95 mm ground-layer kerb strips.
// Some kerb lines belong to the road overhead at a flyover.
export const onRamp = 0.128
const profileCache = new WeakMap<Carriageway, Structure[]>()
export function structures(road: Carriageway) {
  const saved = profileCache.get(road)
  if (saved) return saved
  const out: Structure[] = []
  for (const s of road.sections) {
    const y =
      s.grade < 0
        ? -12.5
        : s.name === 'Benjamin Sheares Bridge' || (road.name === 'Sheares Avenue' && s.grade > 0)
          ? 20
          : s.name === 'Benjamin Sheares Flyover'
            ? 10
            : s.grade * 7
    if (!y) continue
    const last = out.at(-1)
    if (last && last.y === y && Math.abs(last.end - s.start) < 0.05) last.end = s.end
    else out.push({ start: s.start, end: s.end, y, tunnel: s.grade < 0 })
  }
  // Continuations at the join between AYE/MCE/KPE share the same level.
  const first = out[0],
    last = out.at(-1)
  const incoming = road.link?.from
  const outgoing = road.merge
  const before = incoming ? incoming.road.span(incoming.at) : road.prev?.segment.at(-1)
  const after = outgoing ? outgoing.road.span(outgoing.at) : road.next?.segment[0]
  if (first?.start === 0 && before && Math.sign(before.grade) === Math.sign(road.segment[0].grade))
    first.start = -500
  if (last?.end === road.length && after && Math.sign(after.grade) === Math.sign(road.segment.at(-1)!.grade))
    last.end += 500
  profileCache.set(road, out)
  return out
}
export function portalDistance(road: Carriageway, at: number) {
  let d = -Infinity
  for (const s of structures(road)) if (s.tunnel) d = Math.max(d, Math.min(at - s.start, s.end - at))
  return d
}
// Joined tunnel codes share one profile, including mouths where a
// short ramp merges at the exact MCE / KPE boundary.
function tunnelDepth(road: Carriageway, at: number, depth: number) {
  if (road.link) return depth
  for (const f of road.forks) {
    if (f.branch || !f.other.link || f.other.span(f.offset).grade >= 0) continue
    const length = portalDistance(f.other, f.offset)
    if (length >= 260) continue
    const ceiling = Math.max(4, (length - 32) * 0.055)
    depth = Math.min(depth, lerp(ceiling, 12.5, smooth(42, 256, Math.abs(f.at - at))))
  }
  return depth
}
// Hold a level crown over every running lane. On the short approach at
// Lower Delta the steepest cubic would exceed a 16% slope. Use a linear
// grade with eased entry and exit there.
function rise(d: number, space: number) {
  const len = Math.min(84, space - 14)
  if (len >= 74) return smooth(0, len, d)
  const f = clamp(d / Math.max(1, len), 0, 1)
  const t = Math.min(f, 1 - f)
  const shoulder = 0.117
  const fraction = (t < shoulder ? (t * t) / (2 * shoulder) : t - shoulder * 0.5) / (1 - shoulder)
  return f < 0.5 ? fraction : 1 - fraction
}
export function level(road: Carriageway, at: number, lateral = 0): number {
  if (road.arterial) {
    // Only the graded segment is part of this alignment. Join the local
    // surface at either end. Short river spans get a low crown and never
    // rise as steeply as a full-size flyover. Keep portals level.
    const crown = road.data.crown
    if (crown) {
      const first = crown[0] * 0.1,
        last = crown[1] * 0.1
      return (
        onRamp + 7.25 * Math.min(rise(at - 1, first - 1), rise(road.length - at - 1, road.length - last - 1))
      )
    }
    const gap = Math.min(at, road.length - at)
    const name = road.data.crossing || road.name
    const tunnel = road.segment[0].grade < 0
    const bridge = name.endsWith('Bridge')
    const lift = tunnel ? -9 : bridge ? 4.2 : road.length > 1600 ? 11 : 7
    const apron = tunnel ? 16 : 2
    const ramp = Math.min(184, Math.max(1, road.length / 2 - apron))
    const height = Math.min(Math.abs(lift), ramp * (bridge ? 0.047 : 0.085))
    return onRamp + Math.sign(lift) * height * smooth(apron, apron + ramp, gap)
  }
  let y = 0
  let mouth = -Infinity
  for (const s of structures(road)) {
    const dist = Math.min(at - s.start, s.end - at)
    if (s.tunnel) mouth = Math.max(mouth, dist)
    else {
      const ramp = Math.max(115, s.y * 13.2)
      // At a three-level interchange a short top span (e.g. the
      // Lentor Avenue turn) crosses two elevated carriageways. The
      // climb has to finish before the higher layer tag begins.
      if (
        road.link &&
        s.y >= 14 &&
        s.end - s.start < 100 &&
        road.span(s.start - 1).grade === 1 &&
        road.span(s.end + 1).grade === 1
      ) {
        y = Math.max(y, s.y * smooth(-ramp - 18, -18, dist))
        continue
      }
      if (dist < -ramp) continue
      y = Math.max(y, s.y * smooth(-ramp * 0.62, ramp * 0.38, dist))
    }
  }
  // Keep a short, level vestibule so the far side of a portal remains in
  // the same coordinate frame as the rest of the surface map.
  // Blend each free end back into the street network. Joined sections
  // retain their common height across the change of expressway code.
  const hasBefore = road.prev || road.link?.from
  const hasAfter = road.next || road.merge
  if (!hasBefore || !road.segment[0].grade) y *= smooth(2, !hasBefore ? 145 : 31, at)
  if (!hasAfter || !road.segment.at(-1)!.grade) y *= smooth(2, !hasAfter ? 145 : 31, road.length - at)
  y *= 1 - smooth(-135, -6, mouth)
  if (mouth > 0) {
    // Some slip roads surface in under 100 m. A single fixed tunnel depth
    // would make those exits unreasonably steep. Ease the parent towards
    // the surface on both sides, without changing the mapped portal.
    let depth = tunnelDepth(road, at, 12.5)
    if (road.prev && at < 256) depth = tunnelDepth(road.prev, road.prev.length + at, depth)
    if (road.next && road.length - at < 256) depth = tunnelDepth(road.next, at - road.length, depth)
    y -= depth * smooth(82, 292, mouth)
  }
  // Ramps can diverge from the middle of a flyover or tunnel. Match
  // the parent surface exactly at both ends, then follow the ramp tags.
  const link = road.link
  if (link) {
    const bound = road.length * (link.from && link.into ? 0.49 : 0.94)
    const direction = link.from && at < bound ? 1 : -1
    const join = direction > 0 ? link.from : link.into
    const d = direction > 0 ? at : road.length - at
    if (join && d < Math.min(320, bound)) {
      const shared = road.forks.find((f) => f.branch && f.direction === direction)
      if (direction < 0 && join.road.arterial) {
        // Project each wheel track onto the destination centreline.
        // At a sharp turn this changes the crossfall as well as the
        // incline. Otherwise one edge of the ramp ends in a step.
        const blend = Math.min(bound, 108)
        if (d >= blend) return onRamp + y
        const p = road.point(Math.max(at, road.length - 32), lateral)
        const q = join.road.point(join.at)
        const along = (p.x - q.x) * Math.sin(q.yaw) - (p.z - q.z) * Math.cos(q.yaw)
        const target = level(join.road, join.at + along) - onRamp
        const hold = Math.min(18, join.road.width(join.at) + 7)
        return onRamp + lerp(target, y, smooth(hold, blend, d))
      }
      const main = shared?.other ?? join.road
      const start = shared?.offset ?? join.at
      // Leave space to climb out of short tunnel exits by the mapped portal.
      const bore = main.span(start).grade < 0
      const opening = bore ? portalDistance(road, direction > 0 ? 0 : road.length) : Infinity
      const max = Math.min(bound, bore ? Math.max(24, opening - 29) : 320)
      const hold = Math.min(max * (bore ? 0.23 : 0.42), shared ? Math.min(102, shared.hold + 9) : 0)
      const blend = Math.min(max, hold + (bore ? 176 : 164))
      if (d < blend) {
        const parent = level(main, start + direction * (shared ? (bore ? Math.min(d, hold) : d) : 0)) - onRamp
        y = lerp(parent, y, smooth(hold, blend, d))
      }
    }
  }
  return onRamp + y
}
export function stacked(road: Carriageway) {
  // Lane tags can include turn lanes, and OSM uses a single centre
  // line for stacked decks. Give close, vertically separating bores
  // independent linings instead of cutting walls through one another.
  return road.forks.some(
    (f) =>
      f.branch &&
      road.span(f.at).grade < 0 &&
      portalDistance(road, f.at) < 210 &&
      f.hold > portalDistance(road, f.at) * 0.31,
  )
}
// Each bit means that a barrier on that side would be inside the
// neighbouring lane. At the shared nose the ramp can lie entirely
// inside the parent carriageway. Keep both edges clear in that case.
export function openEdges(road: Carriageway, at: number) {
  let mask = 0
  // At an intersection clear both sides at the mouth. An adjoining
  // road can meet the flyover at a right angle on either approach.
  if (road.arterial) {
    for (const entrance of road.approaches)
      if (Math.abs(at - entrance.at) < entrance.road.width(entrance.road.length) + 3.75) return 3
  } else if (road.merge?.road.arterial && road.length - at < road.merge.road.width(road.merge.at) + 3.75)
    return 3
  for (const f of road.forks) {
    const d = (at - f.at) * f.direction
    if (d < 0 || d > f.length + 1) continue
    if (stacked(f.branch ? road : f.other)) continue
    const u = f.offset + d * f.direction
    const height = Math.abs(level(road, at) - level(f.other, u))
    if (height > 1) continue
    const a = road.point(at),
      b = f.other.point(u)
    const gap = Math.hypot(a.x - b.x, a.z - b.z)
    const own = road.width(at),
      other = f.other.width(u)
    // Exactly one outer edge must enclose the shared section. Close
    // both inner walls once there is room for a physical divider.
    if (gap > own + other + 0.72) continue
    if (f.branch && gap + own < other - 0.35) return 3
    if (!f.branch && gap + other <= own + 0.35) continue
    mask |= f.side < 0 ? 1 : 2
  }
  return mask
}
export const pitchAt = (r: Carriageway, at: number, lateral = 0) =>
  Math.atan((level(r, at + 3, lateral) - level(r, at - 3, lateral)) / 6)
// Survey tiles cover the ground and can put a second railing through
// a rising deck. Only suppress objects inside the road's actual width,
// at a height where the model intersects the running surface.
export function inRoad(
  road: Carriageway,
  x: number,
  z: number,
  from: number,
  radius: number,
  height: number,
) {
  const min = Math.max(0, from - radius - 4),
    max = Math.min(road.length, from + radius + 4)
  const p = road.line
  for (let i = road.index(min); i <= road.index(max); i++) {
    const dx = p[i * 2 + 2] - p[i * 2],
      dz = p[i * 2 + 3] - p[i * 2 + 1]
    const u = x - p[i * 2],
      v = z - p[i * 2 + 1],
      len = road.distance[i + 1] - road.distance[i]
    const f = clamp((dx * u + dz * v) / (len * len), 0, 1)
    const at = road.distance[i] + len * f
    if (Math.hypot(u - dx * f, v - dz * f) < road.width(at, i) - 0.16 && level(road, at) < height + 0.3)
      return true
  }
  return false
}
export function separated(point: RoadPoint) {
  return point.road.span(point.at).grade !== 0 || Math.abs(level(point.road, point.at) - onRamp) > 0.19
}
export function continuation(road: Carriageway, at: number, exit?: Choice) {
  if (exit) {
    // Four forks coincide with a change of expressway name. Allow
    // selection on the approach rather than requiring a frame-perfect tap.
    const fork = exit.on === road.id ? exit.from : road.length
    if (at >= fork) return { road: exit.road, at: exit.at + at - fork }
  }
  if (at > road.length && road.merge) return { road: road.merge.road, at: road.merge.at + at - road.length }
  if (at > road.length && road.next) return { road: road.next, at: at - road.length }
  if (at < 0 && road.prev) return { road: road.prev, at: road.prev.length + at }
  return { road, at }
}
// A durian can roll into a tunnel wider than one may start there. A saved roll
// returns to the carriageway it was on.
export function joinRoad(g: Game, id?: number, at?: number, saved = false) {
  const express = g.express
  g.carriage = undefined
  g.cruise = false
  g.turnOff = undefined
  if (!express || g.sea || g.indoors || g.d > 6.3) return false
  const found = express.nearest(
    g.x,
    g.z,
    17,
    (r, s) =>
      id !== undefined
        ? r.id === id && (at === undefined || Math.abs(at - s) < 22)
        : r.arterial
          ? Math.min(s, r.length - s) < 4.5 &&
            Math.abs(level(r, s) - onRamp) < 0.25 &&
            Math.cos(g.yaw - r.point(s).yaw) > 0.57
          : r.span(s).grade === 0 && level(r, s) < 0.45,
    id !== undefined,
  )
  if (!found || Math.abs(found.lateral) > found.road.width(found.at) + 0.62) return false
  if (found.road.span(found.at).grade < 0 && g.d > 4.6 && !saved) return false
  const p = found.road.point(found.at)
  if (Math.hypot(g.x - p.x, g.z - p.z) > found.road.width(found.at) + 1.6) return false
  g.carriage = found
  return true
}
export function upcoming(g: Game) {
  const p = g.carriage
  if (!p || !g.cruise) return
  const next = p.road.exits.find((e) => e.at > p.at || (p.at === 0 && e.at === 0))
  if (next) return next
  const first = p.road.next?.exits[0]
  if (first?.at === 0) return { ...first, at: p.road.length }
}
export function takeExit(g: Game) {
  const exit = upcoming(g)
  if (!exit?.choice) return
  g.turnOff = exit.choice === g.turnOff ? undefined : exit.choice
}
export function cruiseControl(g: Game) {
  g.turnOff = undefined
  if (g.cruise) {
    g.cruise = false
    g.vx = g.vz = 0
    return
  }
  if (!g.carriage || g.d > 3.9 || g.trial || g.spotting || g.won) return
  g.cruise = true
  g.cruiseSpeed = 0
  g.moving = true
  g.yaw = g.carriage.road.point(g.carriage.at).yaw
}
export function drive(g: Game, side: number, boost: boolean, dt: number) {
  const pos = g.carriage!
  const section = pos.road.span(pos.at)
  const posted = (section.speed || 80) / 3.6
  let targetSpeed = posted * (boost ? 1.24 : 0.92)
  const arrival = pos.road.merge
  if (arrival?.road.arterial) {
    const left = pos.road.length - pos.at
    if (left < 49) {
      const turn = Math.cos(arrival.road.point(arrival.at).yaw - pos.road.point(pos.road.length).yaw)
      if (turn < 0.75) targetSpeed = lerp(4.5, targetSpeed, smooth(6, 49, left))
    }
  }
  g.cruiseSpeed = lerp(g.cruiseSpeed, targetSpeed, 1 - Math.exp(-2.35 * dt))
  // Follow the car ahead around a bend instead of driving through
  // the tailgate. Steering into a free adjacent lane releases the cap.
  if (pos.road.link || pos.road.width(pos.at) < 6 || Math.abs(pos.lateral) + g.d / 2 > 1.15) {
    for (const car of g.actors) {
      const motion = car.motion!,
        h = motion.highway
      if (
        !h ||
        h.route !== pos.road ||
        h.at <= pos.at ||
        h.at > pos.at + 50 ||
        motion.fade < 0.28 ||
        g.taken.has(car.id)
      )
        continue
      if (Math.abs((motion.lateral ?? 0) - pos.lateral) > g.d * 0.5 + (car.k === 19 ? 1.45 : 1.08)) continue
      const space = h.at - pos.at - car.s * 0.52 - g.d * 0.5
      const speed = motion.velocity ?? 0
      const cap = Math.min(
        Math.max(0, space - 0.4) / dt,
        Math.max(0, speed + (space - 2.25 - speed * 0.47) * 1.5),
      )
      g.cruiseSpeed = Math.min(g.cruiseSpeed, cap)
    }
  }
  const travelled = g.cruiseSpeed * dt
  const selected = g.turnOff
  const next = continuation(pos.road, pos.at + travelled, selected)
  if (next.road !== pos.road) {
    g.turnOff = undefined
    if (selected && next.road === selected.road)
      g.message((selected.ref ? 'Exit ' + selected.ref + ' · ' : '') + selected.name)
    else g.message(next.road.link?.label ?? next.road.code + ' · ' + next.road.to)
  }
  if (next.at > next.road.length) {
    g.x = next.road.line.at(-2)!
    g.z = next.road.line.at(-1)!
    g.cruise = false
    g.carriage = undefined
    g.vx = g.vz = 0
    g.message((pos.road.link?.label ?? 'End of ' + pos.road.code) + ' · Free steering')
    return
  }
  const limit = Math.max(0, next.road.width(next.at) - g.d * 0.5 - 0.12)
  const steering = side === 0 ? pos.lateral * Math.exp(-dt * 2.55) : pos.lateral + side * dt * 5.5
  const s = arrival?.road.arterial ? steering * smooth(1, 12, pos.road.length - pos.at) : steering
  const offset = clamp(s, -limit, limit)
  g.carriage = { ...next, lateral: offset }
  const p = next.road.point(next.at, offset)
  g.vx = (p.x - g.x) / dt
  g.vz = (p.z - g.z) / dt
  g.x = p.x
  g.z = p.z
  const ahead = continuation(next.road, next.at + 9, g.turnOff)
  const target = ahead.road.point(ahead.at).yaw
  const diff = target - g.yaw
  g.yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * 8))
}
// Walking onto a surface road is allowed. Moving under a bridge never
// snaps the player up to its deck. Follow the same alignment at crossings.
export function roadContact(g: Game) {
  const ex = g.express,
    old = g.carriage
  if (!ex || g.indoors || g.sea || g.d > 6.3) {
    g.carriage = undefined
    g.cruise = false
    g.turnOff = undefined
    return
  }
  if (!old) {
    joinRoad(g)
    return
  }
  const live = ex.nearest(
    g.x,
    g.z,
    17,
    (r, at) =>
      (r === old.road && Math.abs(old.at - at) < 24) ||
      (r === old.road.next && old.at > old.road.length - 15 && at < 20) ||
      (r === old.road.prev && old.at < 15 && at > r.length - 20) ||
      (old.road.merge?.road === r &&
        old.at > old.road.length - 15 &&
        Math.abs(old.road.merge.at - at) < 21) ||
      (old.road.link?.from?.road === r && old.at < 15 && Math.abs(old.road.link.from.at - at) < 21),
    !!old.road.link || !!old.road.merge?.road.link,
  )
  if (!live) {
    g.carriage = undefined
    g.cruise = false
    g.turnOff = undefined
    return
  }
  const p = live.road.point(live.at)
  const past = (g.x - p.x) * Math.sin(p.yaw) - (g.z - p.z) * Math.cos(p.yaw)
  if (Math.abs(past) > 1.5) {
    g.carriage = undefined
    g.cruise = false
    g.turnOff = undefined
    return
  }
  const sep = separated(live)
  const extent = live.road.width(live.at)
  const limit = extent + 0.56 - g.d * 0.49
  if (!sep && Math.abs(live.lateral) > extent + 0.65 && !g.cruise) {
    g.carriage = undefined
    return
  }
  if ((sep || g.cruise) && Math.abs(live.lateral) > limit) {
    const sign = Math.sign(live.lateral)
    const dx = Math.cos(p.yaw) * sign,
      dz = Math.sin(p.yaw) * sign
    const shift = Math.abs(live.lateral) - limit
    g.x -= dx * shift
    g.z -= dz * shift
    const impact = Math.max(0, dx * g.vx + dz * g.vz)
    g.vx -= dx * impact
    g.vz -= dz * impact
    live.lateral = sign * limit
  }
  g.carriage = live
}
