import { clamp, lerp, smooth } from './geo'
import type { Carriageway, RoadPoint } from './expressways'
import type { Game } from './game'

// Approximate the vertical profile from the bridge/tunnel tags. The source
// fixes plan position and portals but doesn't give a surveyed deck height.
export type Structure = { start: number; end: number; y: number; tunnel: boolean }
export const onRamp = 0.075
const profileCache = new WeakMap<Carriageway, Structure[]>()
export function structures(road: Carriageway) {
  const saved = profileCache.get(road)
  if (saved) return saved
  const out: Structure[] = []
  for (const s of road.sections) {
    const y =
      s.grade < 0
        ? -12.5
        : s.name === 'Benjamin Sheares Bridge'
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
  if (first?.start === 0 && road.prev?.segment.at(-1)?.grade === road.segment[0].grade) first.start = -500
  if (last?.end === road.length && road.next?.segment[0].grade === road.segment.at(-1)?.grade) last.end += 500
  profileCache.set(road, out)
  return out
}
export function portalDistance(road: Carriageway, at: number) {
  let d = -Infinity
  for (const s of structures(road)) if (s.tunnel) d = Math.max(d, Math.min(at - s.start, s.end - at))
  return d
}
export function level(road: Carriageway, at: number) {
  let y = 0
  let mouth = -Infinity
  for (const s of structures(road)) {
    const dist = Math.min(at - s.start, s.end - at)
    if (s.tunnel) mouth = Math.max(mouth, dist)
    else {
      const ramp = Math.max(115, s.y * 13.2)
      if (dist < -ramp) continue
      y = Math.max(y, s.y * smooth(-ramp * 0.62, ramp * 0.38, dist))
    }
  }
  // Keep a short, level vestibule so the far side of a portal remains in
  // the same coordinate frame as the rest of the surface map.
  // Blend each free end back into the street network. Joined sections
  // retain their common height across the change of expressway code.
  if (!road.prev || !road.segment[0].grade)
    y *= smooth(2, !road.prev ? (road.code === 'ECP' ? 238 : 145) : 31, at)
  if (!road.next || !road.segment.at(-1)!.grade)
    y *= smooth(2, !road.next ? (road.code === 'ECP' ? 238 : 145) : 31, road.length - at)
  y *= 1 - smooth(-135, -6, mouth)
  y -= 12.5 * smooth(82, 292, mouth)
  return onRamp + y
}
export const pitchAt = (r: Carriageway, at: number) => Math.atan((level(r, at + 3) - level(r, at - 3)) / 6)
export function separated(point: RoadPoint) {
  return point.road.span(point.at).grade !== 0 || Math.abs(level(point.road, point.at) - onRamp) > 0.19
}
export function continuation(road: Carriageway, at: number) {
  if (at > road.length && road.next) return { road: road.next, at: at - road.length }
  if (at < 0 && road.prev) return { road: road.prev, at: road.prev.length + at }
  return { road, at }
}
export function joinRoad(g: Game, id?: number, at?: number) {
  const express = g.express
  g.carriage = undefined
  g.cruise = false
  if (!express || g.sea || g.indoors || g.d > 6.3) return false
  const found = express.nearest(g.x, g.z, 17, (r, s) =>
    id !== undefined
      ? r.id === id && (at === undefined || Math.abs(at - s) < 22)
      : r.span(s).grade === 0 && level(r, s) < 0.45,
  )
  if (!found || Math.abs(found.lateral) > found.road.width(found.at) + 0.62) return false
  if (found.road.span(found.at).grade < 0 && g.d > 4.6) return false
  const p = found.road.point(found.at)
  if (Math.hypot(g.x - p.x, g.z - p.z) > found.road.width(found.at) + 1.6) return false
  g.carriage = found
  return true
}
export function cruiseControl(g: Game) {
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
  g.cruiseSpeed = lerp(g.cruiseSpeed, posted * (boost ? 1.24 : 0.92), 1 - Math.exp(-2.35 * dt))
  const travelled = g.cruiseSpeed * dt
  const next = continuation(pos.road, pos.at + travelled)
  if (next.at > next.road.length) {
    g.x = next.road.line.at(-2)!
    g.z = next.road.line.at(-1)!
    g.cruise = false
    g.carriage = undefined
    g.vx = g.vz = 0
    g.message('End of ' + pos.road.code + ' · Free steering')
    return
  }
  const limit = Math.max(0, next.road.width(next.at) - g.d * 0.5 - 0.12)
  const s = side === 0 ? pos.lateral * Math.exp(-dt * 2.55) : pos.lateral + side * dt * 5.5
  const offset = clamp(s, -limit, limit)
  g.carriage = { ...next, lateral: offset }
  const p = next.road.point(next.at, offset)
  g.vx = (p.x - g.x) / dt
  g.vz = (p.z - g.z) / dt
  g.x = p.x
  g.z = p.z
  const ahead = continuation(next.road, next.at + 9)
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
      (r === old.road.prev && old.at < 15 && at > r.length - 20),
  )
  if (!live) {
    g.carriage = undefined
    g.cruise = false
    return
  }
  const p = live.road.point(live.at)
  const past = (g.x - p.x) * Math.sin(p.yaw) - (g.z - p.z) * Math.cos(p.yaw)
  if (Math.abs(past) > 1.5) {
    g.carriage = undefined
    g.cruise = false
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
