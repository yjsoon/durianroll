import * as T from 'three'
import { segments, strokes } from './stencil'
import { Art, cream, gold } from './art'

export const keruing = 115,
  petai = 116,
  rhododendron = 117,
  taro = 118,
  trailMarker = 119,
  giantTaro = 129

export const giantTaroSpec = ['Giant taro', 1.28, 'New leaf, same ears!'] as const

export const flora = [
  ['Keruing fruit', 0.15, 'Helicopter incoming!'],
  ['Petai pod', 0.47, 'Sambal, anyone?'],
  ['Singapore rhododendron', 0.23, 'Pretty in pink!'],
  ['Elephant’s ear leaf', 0.78, 'Big enough for an umbrella!'],
  ['Forest marker', 1.42, 'Which way now?'],
] as const

// Everything from a fallen winged fruit to a direction board fits in one
// instance. Normalise to a metre, standing or lying flat as found on site.
type Pt = [number, number, number]
const stone = new T.IcosahedronGeometry(0.5)
const seed = new T.OctahedronGeometry(0.5)
const tint = new T.Color()
const u = new T.Vector3(),
  v = new T.Vector3()
function tri(a: Art, color: number, p: Pt, q: Pt, r: Pt) {
  const i = a.p.length / 3
  u.set(q[0] - p[0], q[1] - p[1], q[2] - p[2])
    .cross(v.set(r[0] - p[0], r[1] - p[1], r[2] - p[2]))
    .normalize()
  tint.set(color)
  a.p.push(...p, ...q, ...r)
  for (let j = 0; j < 3; j++) {
    a.n.push(u.x, u.y, u.z)
    a.c.push(tint.r, tint.g, tint.b)
  }
  a.i.push(i, i + 1, i + 2)
}
function vein(a: Art, p: Pt, q: Pt, width: number, color: number) {
  const dx = q[0] - p[0],
    dz = q[2] - p[2],
    f = width / Math.hypot(dx, dz)
  tri(
    a,
    color,
    [p[0] + dz * f, p[1] + 0.006, p[2] - dx * f],
    [p[0] - dz * f, p[1] + 0.006, p[2] + dx * f],
    [q[0], q[1] + 0.006, q[2]],
  )
}

// A dipterocarp nut with two long papery wings and three short sepals.
// Each wing folds and changes colour along its length.
function helicopter(a: Art, far: boolean) {
  const base: Pt = [0, 0.084, 0.42]
  a.add(far ? seed : stone, 0x804823, ...base, 0.174, 0.166, 0.16)
  for (const side of [-1, 1]) {
    const tip: Pt = [side * 0.316, 0.175, -0.5]
    const mid: Pt = [side * 0.216, 0.096, -0.174]
    const l: Pt = [mid[0] - 0.092, 0.064, mid[2] - 0.056 * side]
    const r: Pt = [mid[0] + 0.107, 0.115, mid[2] + 0.054 * side]
    if (far) {
      tri(a, 0xf89725, base, r, l)
      tri(a, 0xe45832, l, r, tip)
      continue
    }
    const top: Pt = [side * 0.316, 0.151, -0.401]
    const back: Pt = [side * 0.077, 0.084, 0.159]
    for (const d of [-1, 1]) {
      const edge = d < 0 ? l : r
      const lower: Pt = [back[0] + 0.063 * d, 0.045, back[2] + side * d * 0.031]
      const upper: Pt = [top[0] + 0.071 * d, 0.123, top[2] + side * d * 0.02]
      tri(a, 0xffb63c, base, lower, back)
      tri(a, 0xff8137, back, lower, edge)
      tri(a, d < 0 ? 0xec612b : 0xff8337, back, edge, mid)
      tri(a, 0xf4542d, mid, edge, upper)
      tri(a, 0xe94c30, mid, upper, top)
      tri(a, 0xc9362a, top, upper, tip)
    }
    vein(a, back, mid, 0.014, 0xffdb55)
    vein(a, mid, top, 0.012, 0xffc444)
  }
  if (!far)
    for (let i = 0; i < 3; i++) {
      const t = i * 2.094
      a.add(seed, 0xeda645, Math.sin(t) * 0.057, 0.13, 0.42 + Math.cos(t) * 0.05, 0.06, 0.067, 0.063)
    }
}

// Keep the ridge and the curved row of broad seed bulges readable in the
// distance. Use a lighter green along the rim.
function beans(a: Art, far: boolean) {
  const steps = far ? 7 : 14
  function point(i: number, side: number): Pt {
    const x = i / steps - 0.5
    return [
      x,
      0.036 + 0.085 * x * x + (side === 0 ? 0.017 : 0),
      0.11 - 0.77 * x * x + side * (i === 0 || i === steps ? 0.018 : 0.069),
    ]
  }
  for (let i = 0; i < steps; i++) {
    const p = point(i, 0),
      q = point(i + 1, 0)
    for (const side of [-1, 1]) {
      const l = point(i, side),
        r = point(i + 1, side),
        color = side < 0 ? 0x429a35 : 0x8bbd29
      tri(a, color, p, q, l)
      tri(a, color, l, q, r)
      if (!far) {
        const b: Pt = [l[0], l[1] - 0.021, l[2]],
          c: Pt = [r[0], r[1] - 0.021, r[2]]
        tri(a, 0x356628, b, c, l)
        tri(a, 0x356628, l, c, r)
        vein(a, l, r, 0.011, 0xbfe54a)
      }
    }
    if (i > 0 && i < steps - 1) {
      const [x, y, z] = point(i + 0.5, 0)
      a.add(
        far ? seed : stone,
        i % 2 ? 0xd2ee49 : 0xb7df27,
        x,
        y - 0.003,
        z,
        far ? 0.115 : 0.078,
        0.083,
        0.127,
        x * 0.55,
      )
    }
  }
  if (!far) a.box(0x85612a, -0.466, 0.056, -0.061, 0.089, 0.031, 0.036, -0.61)
}

// Five magenta petals and a spray of yellow anthers on each flower.
function blossoms(a: Art, far: boolean) {
  for (let i = 0; i < 6; i++) {
    const t = i * 1.047
    a.add(
      seed,
      i % 2 ? 0x71b13e : 0x166b48,
      0.298 * Math.sin(t),
      0.053,
      0.261 * Math.cos(t),
      0.229,
      0.095,
      0.463,
      t,
    )
  }
  if (!far) a.box(0x8f6035, 0, 0.034, 0.276, 0.037, 0.032, 0.455)
  for (let j = 0; j < 3; j++) {
    const x = j === 0 ? 0 : j === 1 ? -0.224 : 0.224,
      z = j === 0 ? 0.117 : -0.168,
      y = j === 0 ? 0.153 : 0.131
    for (let i = 0; i < 5; i++) {
      const t = i * 1.257 + j * 0.81
      a.add(
        far ? seed : stone,
        [0xff649e, 0xeb488b, 0xff74af, 0xe8388a, 0xff5bb9][i],
        x + Math.sin(t) * 0.134,
        y,
        z + Math.cos(t) * 0.134,
        0.207,
        0.082,
        0.245,
        t,
        0.1,
        -0.25,
      )
    }
    a.add(seed, 0xb92869, x, y + 0.007, z, 0.16, 0.115, 0.16)
    if (far) a.add(seed, 0xffca28, x, y + 0.068, z, 0.089)
    else
      for (let i = 0; i < 7; i++) {
        const t = i * 2.399
        a.add(
          seed,
          i % 2 ? 0xffcf2d : 0xffed58,
          x + 0.059 * Math.sin(t),
          y + 0.066 + 0.017 * Math.cos(t),
          z + 0.056 * Math.cos(t),
          0.045,
          0.089,
          0.043,
          t,
          -0.32,
          0.21,
        )
      }
  }
}

// Broad curling blades with a deep basal notch. The ribs travel along
// the folds rather than floating on a plane above them.
function elephantEar(a: Art, far: boolean, bladeOnly = false) {
  const centre: Pt = [0, 0.083, 0.236]
  const tip: Pt = [0.038, 0.048, -0.498]
  const spine: Pt[] = [centre, [0.008, 0.115, -0.038], [0.019, 0.099, -0.271], tip]
  for (const side of [-1, 1]) {
    const border: Pt[] = [
      [side * 0.067, 0.093, 0.398],
      [side * 0.165, 0.127, 0.483],
      [side * 0.276, 0.15, 0.465],
      [side * 0.387, 0.108, 0.348],
      [side * 0.414, 0.077, 0.179],
      [side * 0.385, 0.031, 0.032],
      [side * 0.341, 0.041, -0.108],
      [side * 0.226, 0.072, -0.255],
      [side * 0.123, 0.079, -0.366],
      tip,
    ]
    if (far) {
      if (bladeOnly) {
        for (const [u, v] of [
          [0, 2],
          [2, 4],
          [4, 6],
          [6, 9],
        ])
          tri(a, side < 0 ? 0x6fc73d : 0x229457, centre, border[u], border[v])
        continue
      }
      for (let i = 1; i < border.length; i++)
        tri(a, i % 3 ? 0x55b642 : 0x99d838, centre, border[i - 1], border[i])
      continue
    }
    const shades = side < 0 ? [0x6cbf37, 0x57ad3f, 0x8ecf3a] : [0x11835e, 0x109352, 0x36af43]
    for (let i = 1; i < border.length; i++) {
      const p = i < 6 ? 0 : i < 8 ? 1 : 2
      tri(a, shades[i % 3], spine[p], border[i - 1], border[i])
      if (i === 5 || i === 7) tri(a, shades[(i + 2) % 3], spine[p], spine[p + 1], border[i])
      if (i < 9) vein(a, spine[p], border[i], 0.009, 0xb7e255)
    }
  }
  if (!far) for (let i = 0; i < 3; i++) vein(a, spine[i], spine[i + 1], 0.019 - i * 0.005, 0xeafa84)
  if (!bladeOnly) a.add(seed, 0x9dc538, 0, 0.061, 0.366, 0.06, 0.072, 0.31, 0, 0, 0.2)
}

// Alocasia macrorrhizos. Reuse a detached leaf's folds and veins
// with its notched base centred at the tip of each upright petiole.
function alocasia(a: Art, far: boolean) {
  const leaf = new Art()
  elephantEar(leaf, far, true)
  const blade = leaf.geo().translate(0, -0.083, -0.236)
  const stalk = new T.CylinderGeometry(0.39, 0.61, 1, far ? 4 : 6, 1, true)
  const stems = [
    // azimuth, height, radial reach, leaf length and tilt
    [0.19, 0.773, 0.093, 0.464, 1.357],
    [2.57, 0.649, 0.149, 0.593, 0.839],
    [4.9, 0.623, 0.165, 0.558, 0.642],
    [0.94, 0.436, 0.239, 0.479, 0.527],
    [3.53, 0.394, 0.257, 0.49, 0.228],
    [5.85, 0.272, 0.255, 0.386, 0.165],
  ]
  for (const [i, [h, y, r, l, tilt]] of stems.entries()) {
    const x = -Math.sin(h) * r,
      z = -Math.cos(h) * r
    const tone = [0xf4ffab, 0xeaffea, 0xd3fff0, 0x97e5e8, 0xa2f5c0, 0x95fee8][i]
    a.add(
      stalk,
      i % 2 ? 0x80b92c : 0x6a9b26,
      x * 0.5,
      y * 0.5,
      z * 0.5,
      0.047,
      Math.hypot(r, y),
      0.047,
      h,
      0,
      -Math.atan2(r, y),
    )
    a.add(blade, tone, x, y, z, l, l, l, h, 0, tilt)
    if (!far) a.add(seed, 0xadde35, x, y, z, 0.06, 0.069, 0.06)
  }
}

export const markerPlate = { height: 0.351, halfText: 0.62, centre: 0, y: 1.126, depth: 0.081 }
function marker(a: Art, far: boolean) {
  a.box(0x6d4631, 0, 0.5, 0, 0.139, 1, 0.079)
  a.box(0x503d31, 0, 0.789, 0, 0.962, 0.292, 0.101)
  a.box(0x00604a, 0, 0.793, 0, 0.929, 0.255, 0.108)
  a.box(0xffc83b, 0, 0.977, 0, 0.168, 0.046, 0.096)
  a.box(0x463934, 0, 0.054, 0, 0.178, 0.108, 0.14)
  if (far) return
  a.box(0xb78650, 0, 0.934, 0, 0.986, 0.036, 0.123)
  a.box(0xb68246, 0, 0.635, 0, 0.986, 0.031, 0.123)
  a.box(0x296955, 0, 0.486, 0, 0.256, 0.227, 0.095)
  for (const side of [-1, 1]) {
    a.box(gold, 0, 0.499, side * 0.052, 0.135, 0.135, 0.015, 0, Math.PI / 4)
    for (const d of [-1, 1]) {
      a.add(seed, 0x146550, d * 0.026, 0.508, side * 0.063, 0.053, 0.092, 0.021, 0, -d * 0.71)
      a.add(seed, cream, d * 0.456, 0.792, side * 0.055, 0.011)
      a.box(0xb78650, d * 0.055, 0.234, side * 0.043, 0.012, 0.232, 0.012)
    }
  }
}

// The turntable shows an example from the 11 km circuit. StreetPlates
// paints the site-specific numbers or trail name on both faces in play.
function specimen(a: Art) {
  const label = '0/11 KM'
  for (const d of [-1, 1]) {
    for (let i = 0; i < label.length; i++) {
      for (const part of strokes[label[i]] ?? '') {
        const [x, y, u, v] = segments[part]
        const dx = (u - x) * 0.071,
          dy = (v - y) * 0.113
        const width = 0.009 / Math.hypot(dx, dy)
        const pt = (s: number, t: number, side: number): Pt => [
          d * ((i - 3) * 0.113 + (s - 0.5) * 0.071 + side * dy * width),
          0.793 + (t - 0.5) * 0.113 - side * dx * width,
          d * 0.056,
        ]
        tri(a, cream, pt(x, y, 1), pt(x, y, -1), pt(u, v, 1))
        tri(a, cream, pt(u, v, 1), pt(x, y, -1), pt(u, v, -1))
      }
    }
  }
}

export function forestModel(k: number, far = false, example = false) {
  const a = new Art()
  if (k === keruing) helicopter(a, far)
  else if (k === petai) beans(a, far)
  else if (k === rhododendron) blossoms(a, far)
  else if (k === taro) elephantEar(a, far)
  else if (k === giantTaro) alocasia(a, far)
  else {
    marker(a, far)
    if (example) specimen(a)
  }
  const g = a.geo()
  if (k !== trailMarker) {
    g.computeBoundingBox()
    const box = g.boundingBox!,
      mid = box.getCenter(new T.Vector3())
    const s = 1 / Math.max(...box.getSize(new T.Vector3()).toArray())
    g.translate(-mid.x, -box.min.y, -mid.z)
    g.scale(s, s, s)
  }
  return g
}
