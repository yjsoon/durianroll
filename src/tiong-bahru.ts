import { Art, cream, white } from './art'
import { Color } from 'three'
import { offsetLine, segDist, type Pt } from './geo'
import { edge, type Edge } from './passage-art'
import type { Passage } from './passages'
import type { GableNumber } from './block-plate'
import { chayYan } from './swarm/block-stories'

// Five-storey Singapore Improvement Trust flats. The 19 m Chay Yan pair
// exceed the usual walk-up cutoff. The arc of 78 spans a working passage.
// Use stable map keys even while the optional housing directory is loading.
export function streamlineBlock(id: number) {
  if (id === 57291) return 78
  if (id === 57244) return 79
  if (id === 57236) return 80
}
type Block = NonNullable<ReturnType<typeof streamlineBlock>>
const seafoam = 0x86b5a7,
  jade = 0x438475,
  glass = 0x315868

// Extrude a continuous profile around even the shortest surveyed edges.
// The upper surface and soffit turn with the balcony, without cracks where
// a run of tiny facets meets a long straight wall.
type Profile = [depth: number, rise: number, colour: number][]
const sill: Profile = [
  [0.74, 0, cream],
  [0.74, 0.16, cream],
  [0.52, 0.16, white],
  [0.52, 0.54, white],
  [0.59, 0.54, seafoam],
  [0.59, 0.63, jade],
  [0, 0.63, seafoam],
]
const coping: Profile = [
  [0.51, 0, cream],
  [0.51, 0.15, cream],
  [0.23, 0.15, white],
  [0.23, 0.49, white],
  [0.29, 0.49, seafoam],
  [0.29, 0.59, jade],
  [0, 0.59, seafoam],
  [0, 0, white],
]
function courses(a: Art, wall: Pt[], h: number, base: number, step: number) {
  const offset = offsetLine([wall[wall.length - 1], ...wall, wall[0]], 1)
  const tint = new Color()
  for (let i = 0; i < wall.length; i++) {
    const [x, z] = wall[i],
      [u, v] = wall[(i + 1) % wall.length],
      [p, q] = offset[i + 1],
      [r, s] = offset[i + 2]
    const w = Math.hypot(u - x, v - z)
    if (w < 0.001) continue
    function pair(d: number, y: number) {
      a.p.push(x + (p - x) * d, y, z + (q - z) * d, u + (r - u) * d, y, v + (s - v) * d)
    }
    function band(y: number, profile: Profile) {
      let depth = 0,
        rise = 0
      for (const [d, t, colour] of profile) {
        const k = a.p.length / 3
        pair(depth, y + rise)
        pair(d, y + t)
        const l = Math.hypot(d - depth, t - rise)
        tint.setHex(colour)
        for (let j = 0; j < 4; j++) {
          a.n.push(((z - v) * (t - rise)) / (w * l), (depth - d) / l, ((u - x) * (t - rise)) / (w * l))
          a.c.push(tint.r, tint.g, tint.b)
        }
        a.i.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
        depth = d
        rise = t
      }
    }
    for (let j = 0; j < 4; j++) band(base + j * step, sill)
    band(h, coping)
  }
}

// Choose one high number per block on a long exposed face. The anchors
// are illustrative points along the footprint, in metres in the game grid.
const gable: Record<Block, Pt> = {
  78: [-2841, 137],
  79: [-2825, 285.7],
  80: [-2736.75, 215.55],
}
const cafe: Pt = [-2873.33, 159.72] // Flock Café in shops.bin

// Keep the street elevation flush with the two ground-floor solids.
// Above the plinth, alternate casements and louvred entry bays. Centre
// the doors beneath the stair vents on the Chay Yan pair.
function street(e: Edge, h: number, index: number) {
  const { strip, w } = e
  strip(white, 0, 0.1, w, h - 0.1, 0.032)
  strip(0x5e8679, 0, 0, w, 1, 0.045)
  strip(0xbcd0b8, 0, 0.95, w, 0.09, 0.05)
  if (w < 1.85) return
  const main = w > 35
  const n = main ? (w > 43 ? 14 : 10) : w > 14 ? 5 : Math.max(1, Math.round(w / 3.54))
  const span = w / n
  for (let i = 0; i < n; i++) {
    const door = main
      ? Math.abs(i + 0.5 - n / 2) === n / 4
      : w > 14
        ? i === 2
        : w > 4 && (i + index) % 4 === 1
    const width = door ? 1.86 : span * 0.77,
      x = span * (i + 0.5) - width / 2,
      y = door ? 0.06 : 1.09
    strip(glass, x, y, width, 2.98 - y, 0.055)
    strip(0x93b7b8, x + 0.07, 2.55, width - 0.14, 0.34, 0.067)
    strip(cream, x, 2.45, width, 0.073, 0.078)
    if (door) {
      if (w > 14) {
        e.bar(cream, x - 0.34, 3.03, width + 0.68, 0.15, 0.66, 0.32)
        strip(seafoam, x - 0.27, 3.18, width + 0.54, 0.09, 0.52)
        for (const side of [x - 0.19, x + width + 0.02]) strip(cream, side, 0, 0.17, 3.03, 0.105)
      }
      strip(jade, x + 0.07, y, width - 0.14, 2.31, 0.069)
      for (let j = 0; j < 7; j++) strip(0x8bc4aa, x + 0.11, 1.37 + j * 0.14, width - 0.22, 0.075, 0.08)
      strip(glass, x + width / 2 - 0.027, y, 0.054, 2.33, 0.094)
      for (const t of [-0.12, 0.08]) strip(0xfcd18b, x + width / 2 + t, 0.88, 0.044, 0.22, 0.102)
    } else {
      strip((index + i) % 4 ? 0x648d9a : 0xd3ac79, x + 0.06, 1.17, width - 0.12, 1.19, 0.067)
      for (const s of [0.33, 0.67]) strip(cream, x + s * width, y, 0.063, 1.85, 0.089)
      strip(cream, x - 0.08, 1.057, width + 0.16, 0.1, 0.086)
      if ((i + index) % 3 === 1) {
        const side = x + (i % 2 ? 0 : width * 0.68)
        strip(jade, side, y + 0.09, width * 0.32, 1.22, 0.111)
        for (let j = 0; j < 6; j++)
          strip(seafoam, side + 0.03, 1.26 + j * 0.187, width * 0.32 - 0.06, 0.092, 0.126)
      }
    }
  }
}

// A vertical ventilation stack punctuates the long runs of balcony.
function stair(e: Edge, centre: number, base: number, step: number, w: number) {
  const { bar, strip } = e
  const x = centre - w / 2
  bar(0xf6ebd5, x, base, w, 4 * step + 0.76, 0.96, 0.43)
  bar(white, x - 0.15, base + 4 * step + 0.71, w + 0.3, 0.18, 1.22, 0.45)
  strip(glass, x + 0.45, base + 0.25, w - 0.9, 4 * step - 0.27, 0.919)
  for (let i = 0; i < 4; i++) {
    const y = base + i * step
    for (let j = 0; j < 7; j++) strip(white, x + 0.39, y + step * (0.11 + 0.115 * j), w - 0.78, 0.108, 0.936)
    strip(seafoam, x + 0.39, y + step - 0.19, w - 0.78, 0.24, 0.946)
  }
}

// Upper floors use the shared walk-up glazing. A few short rails, teal
// shutters and laundry break the repetition without a texture per building.
function balcony(e: Edge, x: number, y: number, seed: number) {
  const { strip, bar } = e
  const left = x - 1.68
  bar(cream, left, y + 0.94, 3.36, 0.078, 0.08, 0.56)
  for (let j = 0; j < 6; j++) strip(jade, left + 0.048 + j * 0.644, y + 0.6, 0.045, 0.36, 0.561)
  if (seed % 3) {
    const side = x + (seed % 2 ? -1.535 : 0.806)
    bar(jade, side, y + 0.79, 0.73, 1.47, 0.068, 0.126)
    for (let i = 0; i < 6; i++) strip(seafoam, side + 0.06, y + 0.93 + i * 0.205, 0.61, 0.103, 0.175)
  } else {
    const cotton = [0xec7548, 0xffca61, 0x51a7bd, 0x94c2bb, white]
    for (let i = 0; i < 3; i++)
      strip(
        cotton[(seed + i) % cotton.length],
        x - 1.31 + i * 0.87,
        y + (i === 1 ? 0.47 : 0.56),
        0.71,
        0.5,
        0.692,
      )
  }
}

export function streamlineTrim(
  a: Art,
  block: Block,
  wall: Pt[],
  h: number,
  x: number,
  z: number,
  passage?: Passage,
): GableNumber | undefined {
  const base = passage?.clearance ?? h / 5,
    step = (h - base) / 4
  // Follow the passable footprint only at ground level, so an entrance
  // can never acquire a wall when the upper floors bridge a through way.
  const ground = passage ? passage.parts.map((p) => p.wall.map(([u, v]): Pt => [u - x, v - z])) : [wall]
  for (const ring of ground) {
    for (let i = 0; i < ring.length; i++) {
      const from = ring[i],
        to = ring[(i + 1) % ring.length]
      const e = edge(a, ...from, ...to)
      if (passage) {
        if (segDist(cafe[0] - x, cafe[1] - z, from, to) < 0.5) continue
        // The long internal faces are party walls or the two reveals in
        // the covered way. Keep painted courses tight to the concrete.
        if (e.w > 20) {
          e.strip(jade, 0, 0, e.w, 0.89, 0.026)
          e.strip(seafoam, 0, 0.89, e.w, 0.094, 0.027)
          e.strip(seafoam, 0, base - 0.29, e.w, 0.11, 0.03)
          if (e.w > 23) {
            // Flush vents and lights leave room for the camera and cargo.
            for (let j = 1.8; j + 1.4 < e.w; j += 4.5) {
              e.strip(glass, j, 2.58, 1.26, 0.52, 0.022)
              for (const y of [2.74, 2.92]) e.strip(white, j, y, 1.26, 0.058, 0.038)
              e.strip(0xffecac, j + 0.12, 3.34, 1.02, 0.118, 0.041)
            }
          }
          continue
        }
      }
      street(e, base, i)
    }
  }
  courses(a, wall, h, base, step)
  let end: GableNumber | undefined
  for (let i = 0; i < wall.length; i++) {
    const from = wall[i],
      to = wall[(i + 1) % wall.length]
    const e = edge(a, ...from, ...to)
    const { w, s, c, yaw } = e
    if (block !== 78 && w > 35) {
      chayYan(a, e, block, h, base, step)
      for (const f of [0.25, 0.75]) stair(e, w * f, base, step, 2.65)
      for (let j = 0; j < 4; j++) {
        for (const f of [0.11, 0.36, 0.62, 0.89]) {
          const seed = i + block + j * 5 + Math.floor(f * 100)
          if (seed % 3 !== 1) balcony(e, w * f, base + j * step, seed)
        }
      }
    }
    if (block === 78 && w > 6 && w < 13) {
      const seed = block + i
      balcony(e, w * 0.46, base + (seed % 4) * step, seed)
    }
    const [gx, gz] = gable[block]
    if (segDist(gx - x, gz - z, from, to) < 0.5 && w > 5) {
      stair(e, w / 2, base, step, 4.2)
      end = {
        x: e.x + (c * w) / 2 + s * 0.98,
        y: h - step * 0.5,
        z: e.z - (s * w) / 2 + c * 0.98,
        yaw,
        width: 3.97,
        accent: jade,
      }
    }
  }
  return end
}
