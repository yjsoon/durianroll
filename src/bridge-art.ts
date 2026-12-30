/** Street models derived from each crossing's actual axis. The positions
 * and structural colour are baked into one buffer for the whole span.
 * Keep the walking surface just above the same clearance used by physics.
 * Design references are listed in /map/FOOTBRIDGES.txt. */
import { greenDeck } from './ecolink-art'
import * as T from 'three'
import { Batch } from './landmarks'
import { stencil } from './stencil'
import type { Overpass } from './footbridges'
import { clamp, type Pt } from './geo'
type V = [number, number, number]
const pearl = 0xf5f7ea,
  ivory = 0xf9efd2,
  grey = 0x9db7bc,
  blue = 0x316d88,
  steel = 0x557683,
  iron = 0x374249,
  dark = 0x233d50,
  teal = 0x217f86,
  amber = 0xf2aa36,
  red = 0xd7593e
const sides = [-1, 1]
const { PI, cos, sin, hypot, ceil } = Math
const tau = PI * 2

function frame(o: Overpass, b = new Batch()) {
  const { line, width, style } = o.design!
  const samples = [0],
    half = width / 2,
    h = o.clearance
  for (let i = 1; i < line.length; i++)
    samples.push(samples[i - 1] + hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]))
  const length = samples.at(-1)!
  function at(t: number): Pt {
    let i = 1
    const d = clamp(t, 0, 1) * length
    while (i < samples.length - 1 && samples[i] < d) i++
    const a = line[i - 1],
      q = line[i],
      f = (d - samples[i - 1]) / (samples[i] - samples[i - 1] || 1)
    return [a[0] + (q[0] - a[0]) * f - o.x, a[1] + (q[1] - a[1]) * f - o.z]
  }
  // Horizontal normal from a centred chord keeps the cross-section
  // continuous, even near the short segmented bends of the Helix.
  function pt(t: number, lateral: number, y: number): V {
    const [x, z] = at(t)
    if (!lateral) return [x, y + h, z]
    const [u, v] = at(t - 1.7 / length),
      [s, r] = at(t + 1.7 / length)
    const f = lateral / (hypot(s - u, r - v) || 1)
    return [x + (v - r) * f, h + y, z + (s - u) * f]
  }
  function sweep(n: number, fn: (i: number, a: number, c: number) => void) {
    for (let i = 0; i < n; i++) fn(i, i / n, (i + 1) / n)
  }
  function strip(n: number, u: number, y: number, v: number, z: number, colour: number) {
    sweep(n, (_, a, c) => b.quad(pt(a, u, y), pt(c, u, y), pt(c, v, z), pt(a, v, z), colour))
  }
  function rail(n: number, x: number, y: number, r: number, colour: number) {
    sweep(n, (_, a, c) => b.rod(pt(a, x, y), pt(c, x, y), r, colour, 4))
  }
  const tiers = ceil(length / 3.7)
  function deck(base: number, edge: number, paving: number, handrail: number) {
    const count = Math.max(tiers, line.length)
    strip(count, -half, 0, half, 0, base)
    strip(count, half, 0.51, -half, 0.51, paving)
    for (const side of sides) {
      const v = side * half
      strip(count, v, 0, v, 0.51, edge)
      if (!handrail) continue
      rail(count, v, 0.56, 0.064, steel)
      rail(count, v, 1.1, 0.041, handrail)
      rail(count, v, 1.64, 0.077, handrail)
      sweep(tiers * 2, (_, a) => b.rod(pt(a, v, 0.54), pt(a, v, 1.64), 0.047, handrail, 4))
    }
  }
  function supports() {
    for (const [x, z] of o.piers) {
      const u = x - o.x,
        v = z - o.z
      const water = style === 'helix' || style === 'jubilee' || style === 'cavenagh'
      if (water) {
        b.drum(u, 0, v, 0.79, h, grey, 9, 0.61)
        b.drum(u, h - 0.89, v, 0.61, 0.9, pearl, 10, 2.2)
        b.drum(u, 0, v, 1.25, 0.62, steel)
      } else {
        const tall = style === 'waves'
        b.box(u, 0, v, 1.12, h, 1.12, tall ? 0x8e8073 : 0xadb4ad)
        b.box(u, h - 0.8, v, 1.95, 0.86, 1.95, ivory)
        b.box(u, 0, v, 1.62, 0.42, 1.62, steel)
        if (tall)
          for (const side of sides)
            b.rod([u, h - 5.1, v], [u - side * 1.6, h, v + side * 2.3], 0.43, 0x827960, 5)
      }
    }
  }
  return { pt, b, half, length, strip, sweep, rail, deck, supports }
}
type Bridge = ReturnType<typeof frame>

function orchard({ pt, b, half, sweep }: Bridge) {
  // The glass tube between Orchard Road and Emerald Hill.
  const glass = [0x318396, 0x397c9d, 0x65aec6, 0x89c7dc, 0xaddfec]
  const tube = (t: number, j: number, r = 1) =>
    pt(t, cos((j * PI) / 9) * half * r, 2.7 + sin((j * PI) / 9) * 2.61 * r)
  sweep(14, (i, a, c) => {
    for (let j = 0; j < 18; j++) {
      const t = sin(((j + 0.5) * PI) / 9)
      const color =
        t < -0.65
          ? steel
          : t > 0.76
            ? pearl
            : glass[clamp(Math.floor((t + 0.66) * 3 + (i % 4 === 0 ? 0.53 : 0.04)), 0, 4)]
      const low = tube(a, j),
        high = tube(c, j),
        next = tube(c, j + 1)
      b.quad(low, high, next, tube(a, j + 1), color)
      b.rod(low, high, 0.038, j % 3 ? grey : pearl, 4)
      b.rod(low, tube(a, j + 1), i % 4 ? 0.066 : 0.12, pearl, 5)
    }
  })
  for (const s of sides) {
    const plaque = (x: number, y: number, q: number) => pt(0.5 + (x * s) / 33.6, s * (half + q), y + 2.7)
    b.quad(
      plaque(-6, -0.69, 0.16),
      plaque(6, -0.69, 0.16),
      plaque(6, 0.69, 0.16),
      plaque(-6, 0.69, 0.16),
      dark,
    )
    stencil(b, 'ORCHARDGATEWAY', (x, y) => plaque(x, y, 0.18), 10.82, 0.76, pearl)
  }
}

function stationLink({ pt, b, half, strip, deck, length, sweep }: Bridge) {
  deck(steel, pearl, 0xd9d4bd, 0)
  const n = ceil(length / 3.35)
  strip(n, -half, 4.1, half, 4.1, pearl)
  for (const s of sides) {
    const w = half * s
    strip(n, w, 0.51, w, 1.31, teal)
    strip(n, w, 3.76, w, 4.2, grey)
    sweep(n, (i, a, c) => {
      b.quad(pt(a, w, 1.31), pt(a, w, 3.76), pt(c, w, 3.76), pt(c, w, 1.31), i % 3 ? 0x7bbdc5 : 0x549dad)
      b.rod(pt(a, w, 0.5), pt(a, w, 4.09), 0.085, pearl, 4)
      if (i % 3 === 0) b.rod(pt(a, w, 0.61), pt(c, w, 3.88), 0.077, pearl, 4)
      if (i % 7 !== 3) return
      const label = (x: number, y: number, q: number) =>
        pt((a + c) / 2 + (x * s) / length, w + s * q, 2.53 + y)
      b.quad(
        label(-1.35, -0.54, 0.12),
        label(1.35, -0.54, 0.12),
        label(1.35, 0.54, 0.12),
        label(-1.35, 0.54, 0.12),
        dark,
      )
      stencil(b, 'J-WALK', (u, v) => label(u, v, 0.15), 2.21, 0.48, ivory)
    })
  }
}

function arch({ pt, b, half, sweep, deck }: Bridge, leaf: boolean) {
  deck(steel, pearl, 0xd3c5ac, leaf ? grey : steel)
  const roof = (t: number, l: number): V => {
    const m = 4 * t * (1 - t)
    return pt(t, leaf ? half - 7.42 * m + l : l, 1 + (leaf ? 13.98 : 10.26) * m)
  }
  const offsets = leaf ? [-0.57, 0.57] : [-half, half]
  for (const l of offsets)
    sweep(44, (i, a, c) => {
      b.rod(roof(a, l), roof(c, l), leaf ? 0.37 : 0.31, leaf ? pearl : red, 7)
      if (i % 2 === 0) {
        b.rod(roof(a, l), pt(a, Math.sign(l) * half, 0.55), 0.048, leaf ? ivory : red, 4)
        if (leaf) b.rod(roof(a, l), roof(c, -l), 0.089, pearl, 4)
        else if (l > 0) b.rod(roof(a, -l), roof(a, l), 0.102, red, 5)
      }
    })
}

function waves({ pt, b, half, sweep, rail, deck }: Bridge) {
  deck(0x5e5547, 0xaa6437, 0xd99043, 0x4f5453)
  const rib = (t: number, k: number) => {
    // Above-deck alcoves sit along one edge. Each timber louvre
    // tapers to the flat boardwalk, alternating with the next bay.
    const x = k / 8
    const arch = 0.5 - 0.5 * cos(t * 7 * tau)
    const span = Math.pow(arch, 1.4)
    const curve = sin(PI * x * 0.86)
    return pt(t, half * (0.98 - 1.56 * x) + 0.43 * sin(PI * x), 0.65 + span * curve * 4.26)
  }
  const timber = [0xa3562c, 0xca7a34, 0xd68645, 0xd89657, 0xbf6a33]
  for (let j = 0; j < 8; j++)
    sweep(98, (i, a, c) => {
      const d = rib(a, j),
        r = rib(c, j + 1)
      b.quad(d, rib(c, j), r, rib(a, j + 1), timber[(i + j) % 5])
      if (j % 2 === 0) b.rod(d, rib(c, j), 0.063, 0x633722, 4)
      if (i % 2 === 0) b.rod(d, rib(a, j + 1), 0.055, ivory, 4)
    })
  for (const x of sides) rail(72, half * x, 0.13, 0.115, 0x664134)
}

function helix({ pt, b, deck, sweep, half }: Bridge) {
  deck(blue, pearl, grey, 0x437796)
  const strand = (t: number, side: number, phase = 0): V => {
    const a = t * 8.4 * tau + phase + (side === 1 ? 0 : PI)
    const r = side === 1 ? 4.86 : 3.86
    return pt(0.073 + t * 0.849, cos(a) * r, 5.12 + sin(a) * r)
  }
  for (const side of sides)
    sweep(178, (i, a, c) => {
      const low = strand(a, side)
      b.rod(low, strand(c, side), side === 1 ? 0.194 : 0.138, side === 1 ? pearl : grey, 6)
      b.rod(low, strand(a, side, 0.72), 0.093, grey, 4)
      if (i % 2 === 0) {
        b.rod(low, strand(c, -side, PI + 0.48), 0.056, pearl, 4)
        b.rod(low, strand(a, -side, PI - 0.28), 0.072, grey, 4)
      }
      if (i % 3 === 0 && low[1] < pt(a, 0, 4.5)[1])
        b.rod(low, pt(0.073 + a * 0.849, Math.sign(cos(a * 8.4 * tau) * side) * half, 1.04), 0.071, grey, 4)
    })
  // Four viewing bays look across the basin. Small interrupted glazed
  // panels form the sheltered portion of the walk.
  for (const t of [0.215, 0.432, 0.638, 0.794]) {
    const [x, y, z] = pt(t, half + 0.77, 0.42)
    b.drum(x, y - 0.32, z, 3.15, 0.47, pearl, 10)
    b.drum(x, y + 0.1, z, 3.07, 0.95, 0x5096ad, 10)
    b.drum(x, y + 1.04, z, 3.14, 0.105, ivory, 10)
  }
  sweep(68, (i, t, c) => {
    if (i % 16 >= 12) return
    const a = 0.077 + t * 0.82,
      d = 0.077 + c * 0.82
    for (const side of sides) {
      b.quad(
        pt(a, 0, 6.83),
        pt(a, side * 2.56, 5.6),
        pt(d, side * 2.56, 5.6),
        pt(d, 0, 6.83),
        i % 2 ? 0x65b7c3 : 0x9dd9d8,
      )
      b.rod(pt(a, 0, 6.83), pt(a, side * 2.56, 5.6), 0.056, pearl, 4)
      if (i % 4 === 0) b.rod(pt(a, side * 2.56, 5.6), pt(a, side * 2.56, 0.56), 0.095, ivory, 4)
    }
  })
}
function truss({ pt, b, half, sweep, deck, length, rail }: Bridge) {
  deck(iron, 0x2c393e, 0x997557, 0x7f5b44)
  const n = Math.round(length / 5.6)
  for (const s of sides) {
    const w = half * s
    rail(n, w, 6.58, 0.206, iron)
    rail(n, w, 0.51, 0.24, iron)
    rail(n, 0.65 * s, 0.546, 0.065, 0x584239)
    sweep(n, (i, a, c) => {
      b.rod(pt(a, w, 0.41), pt(a, w, 6.68), 0.21, iron, 4)
      b.rod(pt(a, w, 0.62), pt(c, w, 6.55), 0.16, iron, 4)
      b.rod(pt(a, w, 6.55), pt(c, w, 0.62), 0.125, 0x596564, 4)
      b.rod(pt(a, w, 6.53), pt(c, -w, 6.53), 0.138, iron, 4)
      if (s === 1) b.rod(pt(a, w, 6.7), pt(a, -w, 6.7), 0.16, iron, 4)
      if (i % 2 === 0) b.rod(pt(a, w, 6.7), pt(a, w * 0.18, 6.7), 0.09, 0x91694a, 4)
    })
    b.rod(pt(1, w, 0.41), pt(1, w, 6.68), 0.21, iron, 4)
  }
  b.rod(pt(1, half, 6.68), pt(1, -half, 6.68), 0.176, iron, 4)
  sweep(n * 7, (_, a) => b.rod(pt(a, half * 0.89, 0.55), pt(a, -half * 0.89, 0.55), 0.095, 0x70442e, 4))
}

function suspension({ pt, b, half, sweep, deck }: Bridge) {
  deck(steel, pearl, 0xe2d5c4, 0x92c7c2)
  const green = 0x318479
  for (const t of [0.091, 0.909]) {
    for (const s of sides) {
      const x = half * s
      b.rod(pt(t, x, 0), pt(t, x, 9.51), 0.58, pearl, 8)
      for (const y of [1.2, 6.7, 8.8, 9.4]) b.rod(pt(t, x, y), pt(t, x, y + 0.32), 0.74, green, 8)
      b.rod(pt(t, x, 2.4), pt(t, x - 0.76 * s, 7.4), 0.104, pearl, 4)
      b.rod(pt(t, x, 4.36), pt(t, x * 0.42, 7.67), 0.18, pearl, 5)
      b.rod(pt(t, x, 9.21), pt(t === 0.091 ? 0 : 1, x, 0.58), 0.151, pearl, 6)
    }
    b.rod(pt(t, -half, 7.58), pt(t, half, 7.58), 0.56, green, 6)
    b.rod(pt(t, -half, 8.45), pt(t, half, 8.45), 0.195, pearl, 6)
    sweep(14, (_, a, c) =>
      b.rod(pt(t, half * (2 * a - 1), 7.68), pt(t, half * (2 * c - 1), 8.43), 0.098, pearl, 4),
    )
  }
  for (const s of sides) {
    const x = s * half
    const chain = (t: number) => pt(0.091 + 0.818 * t, x, 3.3 + 23.8 * (t - 0.5) ** 2)
    sweep(32, (i, a, c) => {
      b.rod(chain(a), chain(c), 0.14, pearl, 6)
      b.rod(chain(a), pt(0.091 + 0.818 * a, x, 0.51), 0.056, steel, 4)
      if (i % 2 === 1)
        b.rod(pt(a < 0.5 ? 0.091 : 0.909, x, 8.88), pt(0.091 + 0.818 * a, x, 0.54), 0.078, pearl, 5)
    })
  }
}

/** Overhead silhouettes reuse the same arc lengths and pitch as the
 * street models. Skip panel joints, lattice wires and individual uprights. */
export function distantSpan(o: Overpass, b: Batch) {
  const style = o.design!.style
  if (
    style === 'walk' ||
    style === 'shelter' ||
    style === 'jwalk' ||
    style === 'orchard' ||
    style === 'jubilee'
  )
    return
  const { half, sweep, pt } = frame(o, b)
  if (style === 'reserve') {
    for (const polygon of [o.points, ...(o.banks ?? [])]) {
      const p = (i: number): V => [
        polygon[i][0] - o.x,
        polygon === o.points || i < 2 ? o.clearance + 2.66 : 0,
        polygon[i][1] - o.z,
      ]
      // Deck triangles follow both concave flanks. The banks are quads.
      if (polygon === o.points) {
        for (let i = 0; i < polygon.length; i++) {
          const a = p(i),
            c = p((i + 1) % polygon.length)
          b.quad(a, c, [c[0], o.clearance, c[2]], [a[0], o.clearance, a[2]], 0x439659)
        }
      }
      const ring = polygon.map(([x, z]) => new T.Vector2(x - o.x, z - o.z))
      for (const [i, j, k] of T.ShapeUtils.triangulateShape(ring, [])) b.tri(p(i), p(j), p(k), 0x579b42)
    }
    return
  }
  if (style === 'waves') {
    const hump = (t: number) => 0.65 + 4.26 * (0.5 - 0.5 * cos(t * 7 * tau)) ** 1.4
    sweep(42, (_, a, c) =>
      b.quad(pt(a, half, 0.64), pt(a, 0, hump(a)), pt(c, 0, hump(c)), pt(c, half, 0.64), 0xd68645),
    )
    return
  }
  const n = style === 'helix' ? 50 : 12
  for (const s of sides) {
    const contour = (t: number, dh: number): V => {
      if (style === 'helix') {
        const a = t * 8.4 * tau + (s === 1 ? 0 : PI)
        return pt(0.073 + t * 0.849, cos(a) * 4.76, 5.1 + 4.76 * sin(a) + dh)
      }
      if (style === 'cavenagh') return pt(0.091 + 0.818 * t, half * s, 3.3 + 23.8 * (t - 0.5) ** 2 + dh)
      if (style === 'rail') return pt(t, half * s, 6.58 + dh)
      const arc = 4 * t * (1 - t)
      return style === 'alexandra'
        ? pt(t, half - 7.42 * arc + s * 0.57, 1 + 13.98 * arc + dh)
        : pt(t, s * half, 1 + 10.26 * arc + dh)
    }
    sweep(n, (i, a, c) => {
      const color = style === 'bedok' ? red : style === 'rail' ? iron : pearl
      b.quad(contour(a, -0.4), contour(a, 0.39), contour(c, 0.39), contour(c, -0.4), color)
      if (i % 3 === 0 && style !== 'helix') b.rod(contour(a, 0), pt(a, half * s, 0.54), 0.19, color, 3)
    })
  }
}

export function featuredSpan(o: Overpass): T.BufferGeometry | undefined {
  const style = o.design?.style
  if (!style || style === 'walk' || style === 'shelter') return
  if (style === 'reserve') return greenDeck(o)
  const m = frame(o)
  if (style === 'orchard') orchard(m)
  if (style === 'helix') helix(m)
  if (style === 'waves') waves(m)
  if (style === 'rail') truss(m)
  if (style === 'alexandra' || style === 'bedok') arch(m, style === 'alexandra')
  if (style === 'cavenagh') suspension(m)
  if (style === 'jwalk') stationLink(m)
  if (style === 'jubilee') {
    m.deck(grey, pearl, ivory, steel)
    for (const s of sides) m.rail(62, s * m.half, 1.69, 0.079, amber)
  }
  m.supports()
  return (m.b.build(o.name).children[0] as T.Mesh).geometry
}
