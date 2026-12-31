import { Art, gem, ink, pipe, cream } from './art'
import { mulberry } from './geo'
import { rainCanopy } from './park-canopy'
import * as T from 'three'

/** An old tree, with flaring buttresses, branch forks and a two-sided
 * plaque. All of these are interpreted shapes. The register is a list of
 * locations and species and doesn't give surveyed crown geometry. */
export function oldTree(simple = false) {
  const a = new Art(),
    r = mulberry(216)
  const bark = 0x805535
  const arm = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    w: number,
    colour: number,
  ) => {
    const length = Math.hypot(bx - ax, bz - az, by - ay)
    const h = Math.atan2(bx - ax, bz - az)
    a.add(
      pipe,
      colour,
      (ax + bx) * 0.5,
      (ay + by) * 0.5,
      (az + bz) * 0.5,
      w,
      length + w * 0.35,
      w,
      h,
      0,
      Math.acos((by - ay) / length),
    )
  }
  a.add(new T.CylinderGeometry(0.018, 0.038, 0.405, simple ? 7 : 12), bark, 0, 0.2025, 0)
  const leaves = [0x347a41, 0x629e30, 0x509336, 0x76b33c, 0x8abf40, 0x427f32]
  const n = simple ? 6 : 11
  for (let i = 0; i < n; i++) {
    const ang = i * 2.39996,
      c = Math.cos(ang),
      s = Math.sin(ang)
    const h = 0.217 + 0.3 * r(),
      u = (0.08 + r() * 0.054) * c,
      v = (0.08 + r() * 0.054) * s
    if (!simple) {
      arm(0.025 * c, 0.129, 0.025 * s, 0.086 * c, 0.009, 0.086 * s, 0.0175, i % 3 ? 0x916947 : 0x644733)
      arm(0, 0.25, 0, u, h, v, 0.021, bark)
      arm(u, h, v, 0.24 * c, 0.62, 0.24 * s, 0.0138, 0x896744)
      arm(u, h, v, 0.18 * c - 0.083 * s, 0.59, 0.18 * s + 0.083 * c, 0.012, bark)
      arm(0.014 * c, 0.034, 0.014 * s, 0.018 * c, 0.318, 0.018 * s, 0.014, i % 3 ? 0x956645 : 0x724524)
    }
    const x = 0.268 * c,
      z = 0.268 * s,
      y = 0.594 + r() * 0.114
    a.add(gem, leaves[i % 3], x, y, z, 0.45, 0.31 + r() * 0.1, 0.38, ang)
    if (simple) continue
    a.add(gem, leaves[2 + (i % 3)], x * 0.9, y + 0.112, z * 0.9, 0.375, 0.263, 0.378, ang + 0.5)
    for (let j = 0; j < 3; j++) {
      const off = (j - 1) * 0.129
      a.add(
        gem,
        leaves[Math.floor(r() * 6)],
        x * 1.36 - s * off,
        y + 0.02 + r() * 0.069,
        z * 1.36 + c * off,
        0.232,
        0.19,
        0.193,
        ang,
      )
    }
  }
  a.add(gem, 0x72aa36, 0, 0.814, 0, 0.62, 0.392, 0.59)
  if (!simple) {
    a.add(gem, 0x8fbe38, -0.058, 0.91, 0.042, 0.36, 0.177, 0.395, 1)
    plaque(a)
  }
  const g = a.geo()
  g.computeBoundingBox()
  const max = g.boundingBox!.max
  g.scale(1, 1 / max.y, 1)
  g.computeBoundingBox()
  return g
}

function plaque(a: Art) {
  // Plaque and tiny embossed leaf. The text is shown on the map.
  a.box(ink, 0, 0.027, 0.074, 0.004, 0.054, 0.004)
  a.box(cream, 0, 0.052, 0.074, 0.041, 0.027, 0.004)
  a.box(0x1d7044, 0, 0.052, 0.0763, 0.039, 0.025, 0.001)
  a.add(gem, 0xb7e354, -0.011, 0.053, 0.0771, 0.009, 0.014, 0.002, 0, -0.55)
  for (const j of [-1, 0, 1])
    a.box(cream, 0.006, 0.052 + j * 0.004, 0.07725, j === 1 ? 0.018 : 0.014, 0.00165, 0.0005)
}

const rains: T.BufferGeometry[] = []
export function oldRainTree(simple = false) {
  const i = Number(simple)
  if (rains[i]) return rains[i]
  const tree = rainCanopy(216, simple ? 1 : 2, 0.5, simple)
  if (simple) return (rains[i] = tree)
  const a = new Art()
  a.add(tree, 0xffffff, 0, 0, 0)
  plaque(a)
  return (rains[i] = a.geo())
}
