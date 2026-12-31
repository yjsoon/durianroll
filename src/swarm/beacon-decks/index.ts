import type { Vector3 } from 'three'

/** Blocks above this stay dark. HDB storeys, from the housing records. */
export const maxStoreys = 16
/** Both batches together, including the glow around each void-deck tube. */
export const maxQuads = 8_000
// The common slab height. Taller blocks carry more windows, so fewer of
// their homes are up.
const lowRise = 13
/** Fraction of a block's windows that are lit. */
export const share = (storeys: number) => (storeys > lowRise ? 0.18 : 0.36)

/** How far the eye may move, in metres, before facing() must be asked again. */
export const slack = 8

/**
 * Quads that an eye within `slack` of (x, y, z) could see from the front, by
 * index. Both renderers discard the back of a lit pane, so the rest draw
 * nothing. Takes four corners each, in the block's own coordinates.
 */
export function facing(p: number[], x: number, y: number, z: number, seen: number[] = []) {
  seen.length = 0
  for (let i = 0; i < p.length; i += 12) {
    const ax = p[i],
      ay = p[i + 1],
      az = p[i + 2]
    const ux = p[i + 3] - ax,
      uy = p[i + 4] - ay,
      uz = p[i + 5] - az
    const vx = p[i + 6] - ax,
      vy = p[i + 7] - ay,
      vz = p[i + 8] - az
    const nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx
    const ahead = (x - ax) * nx + (y - ay) * ny + (z - az) * nz
    // Compare the signed distance to -slack without normalising every pane.
    if (ahead >= 0 || ahead * ahead <= slack * slack * (nx * nx + ny * ny + nz * nz)) seen.push(i / 12)
  }
  return seen
}

/** Whether the eye has left the sphere that the last facing() answers for. */
export const strayed = (from: Vector3, eye: Vector3) => from.distanceToSquared(eye) > slack * slack
