import { Art, cream, white, gold } from './art'
import { inPoly, type Pt } from './geo'
import type { Passage } from './passages'

// Local bus coordinates. Orient tile joints, canopy lights and guidance
// strips along the kerb at covered bus bays. Keep the lights over the
// walk and to either side of the traffic envelope.
type Apron = [x: number, z: number, yaw: number, start: number, end: number, kerb: number, depth: number]
const courts: Record<string, Apron[]> = {
  w589568938: [[-18868.047, -7573.011, 1.098763, -23, 24, 1.89, 5.24]],
  w589568940: [
    [-17573.237, -7012.848, -0.121915, -16, 16, 1.66, 4.21],
    [-17559.231, -6995.372, 3.030935, -16, 16, 2.14, 4.38],
  ],
  w187888615: [[437.167, 2033.087, -3.101614, -13, 17, 2.26, 4.86]],
  w172769199: [[-1522.149, 469.862, 2.095415, -16, 21, 2.43, 3.07]],
}
const fiveFootWays = new Set([
  'w172769199',
  'w172769215',
  'w172769234',
  'w172769260',
  'w172769296',
  'w172769074',
  'w172769126',
  'w172769171',
])
export function bayWalls(id: string) {
  if (fiveFootWays.has(id)) return 'retail'
  return courts[id] ? (id === 'w187888615' ? 'terminal' : 'works') : ''
}
export function coveredBay(a: Art, plan: Passage, x: number, z: number, footprint: Pt[]) {
  const list = courts[plan.source]
  if (!list) return
  const cruise = plan.source === 'w187888615'
  const arcade = fiveFootWays.has(plan.source)
  const h = plan.clearance
  for (const [px, pz, yaw, lo, hi, kerb, d] of list) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    const X = (u: number, v: number) => px + c * u - s * v
    const Z = (u: number, v: number) => pz - s * u - c * v
    const floor = (t: number, u: number, v: number, w: number, b: number, y = 0.054) => {
      a.ground(t, X(u, v) - x, y, Z(u, v) - z, w, b, yaw)
    }
    const bar = (t: number, u: number, y: number, v: number, w: number, b: number, l: number) => {
      a.box(t, X(u, v) - x, y, Z(u, v) - z, w, b, l, yaw)
    }
    const l = hi - lo,
      m = (hi + lo) * 0.5
    floor(0x887f73, m, kerb + d * 0.5, l, d, 0.049)
    // Parallel scoring lines with a tactile route. All less than 8 cm
    // high so the pavement meets the existing survey and shelter bases.
    floor(cruise ? 0xcbc6b5 : arcade ? 0xd7bba0 : 0xbfc5ba, m, kerb + d * 0.5, l, d)
    floor(0xf0e7d0, m, kerb + 0.098, l, 0.19, 0.063)
    floor(0xa59b8c, m, kerb + 0.24, l, 0.064, 0.062)
    floor(0x908f87, m, kerb + d - 0.35, l, 0.13, 0.061)
    for (let u = lo; u < hi - 0.2; u += 1.05) {
      floor(0x97998f, u, kerb + d * 0.5, 0.018, d - 0.013, 0.057)
      floor(0xefba39, u + 0.51, kerb + 0.68, 1.046, 0.305, 0.066)
      for (let j = 0; j < 5; j++) floor(0xffdf69, u + 0.51, kerb + 0.567 + j * 0.056, 1.002, 0.024, 0.069)
    }
    if (!arcade) {
      // Fill the covered roadway where generic turf shows through.
      const width = cruise ? 4.48 : kerb + 5.18
      const across = kerb - width * 0.5
      floor(0x767d82, m, across, l, width, 0.019)
      for (const off of [0.108, 0.311]) floor(gold, m, kerb - off, l, 0.099, 0.032)
      for (let u = lo + 2; u < hi - 1.9; u += 6)
        floor(white, u, kerb - (cruise ? 4.25 : 3.63), 3.1, 0.09, 0.031)
    }
    const ok = (u: number, v: number) => {
      const q = X(u, v),
        r = Z(u, v)
      return inPoly(q, r, footprint) && !plan.parts.some(({ wall }) => inPoly(q, r, wall))
    }
    for (let u = lo + 1.34; u < hi; u += 3.02) {
      for (const v of arcade ? [kerb + 1.8] : [kerb + 1.71, -1.875]) {
        if (!ok(u - 0.88, v) || !ok(u + 0.88, v)) continue
        bar(0x829399, u, h - 0.038, v, 1.777, 0.086, 0.324)
        bar(0xfffbd0, u, h - 0.096, v, 1.603, 0.041, 0.207)
        for (const side of [-1, 1]) bar(cream, u + side * 0.844, h - 0.084, v, 0.094, 0.07, 0.334)
      }
      if (arcade) continue
      for (let v = kerb + d - 0.51; v > kerb - 7; v -= 0.92) {
        if (ok(u, v)) bar(0x8c9b9b, u, h - 0.02, v, 0.118, 0.052, 0.926)
      }
      for (const v of [kerb + 2.49, kerb - 4.118]) {
        if (ok(u - 1.51, v) && ok(u + 1.51, v))
          bar(cruise ? 0x577479 : 0xbd5741, u, h - 0.086, v, 3.022, 0.111, 0.088)
      }
    }
  }
}
