import lap from './centreline.json'

// Measured on the smoothed OSM line. See public/map/LAP.txt for the two
// timing marks, landmarks, projection, attribution and rebuild instructions.
export const { length, startFinish, finish, turns, pitEntry, pitExit, pit } = lap
const path = lap.path
const count = path.length

/** Metres from the grid, in either direction. Yaw runs clockwise from north.
 * Forward = [sin(yaw), -cos(yaw)], right = [cos(yaw), sin(yaw)]. */
export function at(s: number): { x: number; z: number; yaw: number } {
  const u = ((s % length) / length) * count
  const i = Math.floor(u)
  const t = u - i
  const j = (i + count) % count
  const a = path[(j + count - 1) % count]
  const b = path[j]
  const c = path[(j + 1) % count]
  const d = path[(j + 2) % count]

  // Uniform periodic cubic B-spline on the prefiltered knots. Analytic
  // tangents avoid lookahead bias and give a continuous turn rate at knots.
  const v = 1 - t
  const wa = v * v * v / 6
  const wd = t * t * t / 6
  const wb = 2 / 3 - t * t + 3 * wd
  const wc = 2 / 3 - v * v + 3 * wa
  const x = a[0] * wa + b[0] * wb + c[0] * wc + d[0] * wd
  const z = a[1] * wa + b[1] * wb + c[1] * wc + d[1] * wd
  const m = v * v
  const n = 1 + 2 * t * v
  const p = t * t
  const dx = m * (b[0] - a[0]) + n * (c[0] - b[0]) + p * (d[0] - c[0])
  const dz = m * (b[1] - a[1]) + n * (c[1] - b[1]) + p * (d[1] - c[1])
  return { x, z, yaw: Math.atan2(dx, -dz) }
}
