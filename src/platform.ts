/** Stop-local coordinates. Along (+X) follows the moving bus. Across
 * (+Z) points from the platform towards the doors. All dimensions in m.
 * Keep the board artwork, gameplay and passenger paths on this frame.
 */
export type ShelterLength = 0 | 6 | 9 | 12
export type Platform = [modules: ShelterLength, roof: string, poleX?: number, poleZ?: number]
export const defaultPlatform: Platform = [9, '']
export const poleHeight = 3.32
export const canopyTop = 3.48
export const ceiling = 2.92
export function postLocation(length: number) {
  return length ? Math.min(length * 0.5 - 0.66, 2.86) : 0
}
export function pillarPositions(length: number) {
  switch (length) {
    case 12:
      return [-5.93, -3, 0, 3, 5.93]
    case 9:
      return [-4.43, -1.5, 1.5, 4.43]
    case 6:
      return [-2.93, 0, 2.93]
    default:
      return []
  }
}
// Keep the boarding gate and the centre and rear exits free.
export function bollardPositions(length: number) {
  switch (length) {
    case 12:
      return [-5.84, -2.71, 0.54, 5.89]
    case 9:
      return [-3.11, 0.54]
    case 6:
      return [-2.75, 0.54]
    default:
      return []
  }
}
export function seat(length: number) {
  return [-length * 0.5 + 0.31, length * 0.5 - 3.18]
}

// Sightline in platform coordinates. The near end is wide enough to
// keep the spiky silhouette clear. At the lens it narrows to a point.
// Test steel, glazing and roof separately so a small player can roll
// *under* a twelve-metre shelter without losing the entire building.
export function obscuresStop(
  length: number,
  yaw: number,
  offsetX: number,
  offsetZ: number,
  height: number,
  boomX: number,
  boomZ: number,
  boomY: number,
  radius: number,
) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const x = c * offsetX - s * offsetZ,
    z = s * offsetX + c * offsetZ
  const dx = c * boomX - s * boomZ,
    dz = s * boomX + c * boomZ
  const extent = Math.min(1.9, radius)
  function blocks(u: number, v: number, w: number, d: number, lo: number, hi: number) {
    let first = 0.035,
      last = 1
    function within(start: number, slope: number) {
      const edge = start - extent - 0.021
      const rate = slope + extent
      if (Math.abs(rate) < 0.00001) return edge <= 0
      if (rate > 0) last = Math.min(last, -edge / rate)
      else first = Math.max(first, -edge / rate)
      return first <= last
    }
    return (
      within(x - u - w, dx) &&
      within(u - x - w, -dx) &&
      within(z - v - d, dz) &&
      within(v - z - d, -dz) &&
      within(lo - height, -boomY) &&
      within(height - hi, boomY)
    )
  }
  if (!length) return blocks(0, 0, 0.084, 0.417, 0, poleHeight)
  const half = length * 0.5
  if (!blocks(0, 0, half + 0.17, 1.38, 0, canopyTop)) return false
  if (
    blocks(0, 0, half + 0.17, 1.38, ceiling, canopyTop) ||
    blocks(0, -1.079, half, 0.09, 0, 1.31) ||
    blocks(0, -1.079, half, 0.07, 2.46, 2.81) ||
    blocks(half - 1.53, -0.942, 1.21, 0.11, 0.76, 2.79) ||
    blocks(postLocation(length), 0.955, 0.084, 0.417, 0, poleHeight)
  )
    return true
  const [l, r] = seat(length)
  if (blocks((l + r) / 2, -0.56, (r - l) / 2, 0.28, 0.31, 0.76)) return true
  for (const u of pillarPositions(length)) if (blocks(u, -1.079, 0.071, 0.086, 0, ceiling)) return true
  for (const u of bollardPositions(length)) if (blocks(u, 1.042, 0.08, 0.08, 0, 0.96)) return true
  return blocks(half, -0.457, 0.06, 0.79, 2.46, 2.88) || blocks(-half, -0.457, 0.06, 0.79, 2.46, 2.88)
}
