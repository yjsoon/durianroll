import type { Path } from './items'
type Pose = { x: number; z: number; yaw: number }

// A wheelbase-wide moving average, integrated exactly over the road
// polyline. The derivative is the chord joining the two virtual axles.
// Unlike interpolating Euler angles this also works across +/- pi and
// gives the same pose after a trip, a slow frame or a replay seek.
export function axlePosition(p: Path, f: number, out: Pose, lateral: number, radius: number) {
  const { line, distance } = p
  const from = f - radius,
    to = f + radius
  let first = 1,
    lastEdge = distance.length - 1
  while (first < lastEdge && distance[first] <= 0) first++
  while (lastEdge > first && distance[lastEdge] <= distance[lastEdge - 1]) lastEdge--
  let a = first,
    b = lastEdge
  while (a < b) {
    const i = (a + b) >>> 1
    if (from <= distance[i]) b = i
    else a = i + 1
  }
  let x = 0,
    z = 0,
    dx = 0,
    dz = 0
  let last = from
  for (; a <= lastEdge; a++) {
    const len = distance[a] - distance[a - 1]
    if (len < 1e-7) continue
    const end = a === lastEdge ? to : Math.min(to, distance[a])
    const span = end - last
    const j = 2 * a
    const u = line[j - 2],
      v = line[j - 1]
    const sx = (line[j] - u) / len,
      sz = (line[j + 1] - v) / len
    const mid = last + span * 0.5 - distance[a - 1]
    x += span * (u + sx * mid)
    z += span * (v + sz * mid)
    dx += span * sx
    dz += span * sz
    if (end >= to) break
    last = end
  }
  const mul = lateral / (Math.sqrt(dx * dx + dz * dz) || 1)
  out.x = x / (radius * 2) - dz * mul
  out.z = z / (radius * 2) + dx * mul
  out.yaw = Math.atan2(-dz, dx)
}
