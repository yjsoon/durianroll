// Scratch-built miniatures for the Singapore Strait. The geometry belongs to
// a class of vessels. Length, breadth, height, course and tint vary per hull.
import * as T from 'three'
import { Batch } from './landmarks'
import { mat } from './art'
import { harbourTypes, type PortItem } from './harbour'
import { mulberry } from './geo'

type V = [number, number, number]
const cream = 0xfff8e2,
  white = 0xf5fcff,
  pilot = 0x153854,
  blue = 0x215b97,
  rust = 0xc13d2e,
  sea = 0x168c85,
  signal = 0xff791c,
  dark = 0x223548,
  gold = 0xffbd24,
  silver = 0xd8e2e8,
  fender = 0x142435,
  steel = 0x668796
const cargo = [
  0xc75339, 0xf7be43, 0x379e97, 0x447fa7, 0xb53e34, 0xe7ebe1, 0x2b688d, 0xf1954d, 0x9f3634, 0x35978d,
]
const hulls = [
  0x14355a, 0x225c83, 0x217468, 0x285376, 0x163955, 0x173649, 0x0e6c74, 0x132633, 0xffffff, 0x425964,
  0xe9f9ff, 0x175574,
]

/** A chined hull with fine ends at the waterline and a flared bow. */
function hull(b: Batch, l: number, w: number, y: number, paint: number, lod: number, flat = false) {
  function ring(v: number, k: number, t: number): V[] {
    const x = l * 0.5 * t,
      a = w * 0.5 * k
    return flat
      ? [
          [-x, v, -a],
          [x * 0.94, v, -a],
          [x, v, -a * 0.92],
          [x, v, a * 0.92],
          [x * 0.94, v, a],
          [-x, v, a],
        ]
      : [
          [-x * 0.98, v, -a * 0.68],
          [-x * 0.78, v, -a],
          [x * 0.63, v, -a],
          [x * 0.85, v, -a * 0.72],
          [x * 0.996, v, -a * 0.1],
          [x * 0.996, v, a * 0.1],
          [x * 0.85, v, a * 0.72],
          [x * 0.63, v, a],
          [-x * 0.78, v, a],
          [-x * 0.98, v, a * 0.68],
        ]
  }
  const top = ring(y, 1, 1)
  if (lod === 2) {
    b.skin(ring(-0.4, 0.9, 0.95), top, paint)
  } else {
    const boot = ring(y * 0.19, 0.966, 0.967)
    b.skin(ring(-0.8, 0.902, 0.947), boot, rust)
    const band = ring(y * 0.93, 1, 0.996)
    b.skin(boot, band, paint)
    b.skin(band, top, paint === white ? 0x07a1b6 : cream)
  }
  b.cap(top, paint === white ? white : 0x839e9e)
}
function windows(
  b: Batch,
  x: number,
  y: number,
  z: number,
  length: number,
  h: number,
  w: number,
  count: number,
  body = white,
) {
  b.box(x, y, z, length, h, w, body)
  b.box(x, y + h * 0.38, z, length + 0.05, h * 0.43, w + 0.075, pilot)
  for (let i = 1; i < count; i++)
    b.box(
      x - length * 0.5 + (i * length) / count,
      y + h * 0.38,
      z,
      Math.min((length / count) * 0.17, 0.48),
      h * 0.43,
      w + 0.14,
      body,
    )
}
function wheelhouse(b: Batch, x: number, y: number, l: number, w: number, h: number, lod: number) {
  b.box(x, y, 0, l * 0.87, h * 0.68, w * 0.61, cream)
  if (lod !== 2) {
    for (const f of [0.23, 0.43]) b.box(x, y + h * f, 0, l * 0.88, h * 0.097, w * 0.628, blue)
    b.box(x - l * 0.48, y + h * 0.14, 0, l * 0.25, h * 0.89, w * 0.26, signal)
    b.box(x - l * 0.48, y + h * 0.94, 0, l * 0.27, h * 0.095, w * 0.28, dark)
  }
  b.box(x, y + h * 0.65, 0, l, h * 0.28, w * 0.9, white)
  b.box(x, y + h * 0.74, 0, l * 1.02, h * 0.126, w * 0.92, pilot)
  if (lod === 2) return
  b.box(x, y + h * 0.93, 0, l * 1.08, h * 0.052, w * 0.98, white)
  b.box(x, y + h * 0.96, 0, l * 0.034, h * 0.26, w * 0.027, white)
  b.box(x, y + h * 1.12, 0, l * 0.05, h * 0.034, w * 0.46, white)
  if (lod !== 0) return
  for (let i = -3; i <= 3; i++) b.box(x, y + h * 0.71, i * w * 0.119, l * 1.04, h * 0.165, w * 0.015, white)
  for (let i = -2; i <= 2; i++) b.box(x + i * l * 0.19, y + h * 0.71, 0, l * 0.02, h * 0.17, w * 0.944, white)
  for (const side of [-1, 1]) {
    b.drum(x + l * 0.12, y + h * 0.96, side * w * 0.29, w * 0.033, h * 0.14, silver, 7)
    b.orb(x + l * 0.12, y + h * 1.098, side * w * 0.29, w * 0.048, w * 0.048, w * 0.048, white, 7, 3)
    b.box(x, y + h * 0.979, side * w * 0.455, l * 0.084, h * 0.067, w * 0.061, side < 0 ? rust : sea)
  }
}
function boxes(
  b: Batch,
  l: number,
  w: number,
  y: number,
  h: number,
  n: number,
  across: number,
  seed: number,
  lod: number,
) {
  const rnd = mulberry(seed)
  const length = l / n,
    width = w / across
  for (let i = 0; i < n; i++) {
    const x = length * (i - (n - 1) * 0.5),
      top = h * (rnd() < 0.7 ? 1 : 0.63)
    for (let j = 0; j < across; j++) {
      const z = width * (j - (across - 1) * 0.5)
      const rows = lod === 0 && width < 10 ? Math.min(5, Math.max(1, Math.round(top / 2.65))) : 1
      for (let k = 0; k < rows; k++) {
        const color = cargo[Math.floor(rnd() * cargo.length)]
        const base = y + (top * k) / rows,
          dy = top / rows
        b.box(x, base, z, length * 0.979, dy * 0.973, width * 0.96, color)
        if (lod === 0 && (j === 0 || j === across - 1)) {
          const face = z + (j === 0 ? -1 : 1) * width * 0.485
          b.box(x + length * 0.29, base + dy * 0.66, face, length * 0.17, dy * 0.16, 0.04, cream)
          for (let slot = -2; slot <= 2; slot++)
            b.box(x + slot * length * 0.18, base + dy * 0.071, face, length * 0.026, dy * 0.815, 0.12, color)
        }
      }
    }
  }
}
function freighter(b: Batch, i: number, l: number, w: number, h: number, lod: number) {
  const containers = i <= 1,
    bulk = i === 4
  const y = h * (containers ? 0.23 : 0.3)
  hull(b, l, w, y, hulls[i], lod)
  wheelhouse(b, -l * 0.322, y, l * 0.093, w, (h - y) * 0.814, lod)
  if (containers) {
    const n = lod === 0 ? (i === 0 ? 21 : 11) : lod === 1 ? (i === 0 ? 11 : 6) : 4
    const base = h * 0.4
    // Three to five stepped blocks read as the same ship on the chart.
    if (lod === 0) {
      const rnd = mulberry(301 + i)
      for (let k = 0; k < n; k++) {
        const x = l * (-0.253 + (0.637 * (k + 0.5)) / n),
          z = w * (k === n - 1 ? 0.33 : 0.428)
        const high = base * (k === n - 1 ? 0.58 : rnd() * 0.2 + 0.8)
        for (let s = -1; s <= 1; s++) {
          const tiers = s === 0 ? 1 : Math.floor(2 + h / 25)
          for (let j = 0; j < tiers; j++) {
            const col = cargo[Math.floor(rnd() * cargo.length)]
            const depth = s === 0 ? z * 1.4 : z * 0.29
            b.box(
              x,
              y + (j * high) / tiers,
              s * z * 0.848,
              (l * 0.623) / n,
              (high / tiers) * 0.98,
              depth,
              col,
            )
            if (s)
              b.box(
                x - (l * 0.11) / n,
                y + ((j + 0.59) * high) / tiers,
                s * z * 0.994,
                (l * 0.27) / n,
                (high / tiers) * 0.125,
                0.14,
                cream,
              )
          }
        }
        for (let j = -2; j <= 2; j++)
          b.box(
            x,
            y + high,
            j * 0.29 * z,
            (0.619 * l) / n,
            Math.min(2.51, h * 0.076),
            0.271 * z,
            cargo[Math.floor(rnd() * cargo.length)],
          )
      }
    } else {
      for (let j = 0; j < n; j++) {
        const x = l * (-0.25 + (0.628 * (j + 0.5)) / n)
        b.box(
          x,
          y,
          0,
          (l * 0.62) / n,
          base * (j === n - 1 ? 0.69 : j % 4 === 1 ? 0.88 : 1),
          w * (j === n - 1 ? 0.65 : 0.87),
          cargo[(j + 3 * i) % cargo.length],
        )
      }
    }
    b.box(-l * 0.421, y, 0, l * 0.081, h * 0.19, w * 0.71, signal)
  } else if (bulk) {
    for (let j = 0; j < (lod === 2 ? 3 : 6); j++) {
      const n = lod === 2 ? 3 : 6,
        x = l * (-0.24 + (0.606 * (j + 0.5)) / n)
      b.box(x, y, 0, (l * 0.57) / n, y * 0.28, w * 0.73, 0xc0af90)
      if (j % 2 === 1 && lod !== 2) {
        b.drum(x, y, w * 0.19, 1.7, 13, cream, 6)
        b.rod([x, 13 + y, w * 0.19], [x + 24, 16 + y, w * 0.19], 1.21, cream)
        b.rod([x, 19 + y, w * 0.19], [x + 23, 16 + y, w * 0.19], 0.33, dark)
      }
    }
  } else {
    b.box(l * 0.053, y, 0, l * 0.63, y * 0.047, w * 0.84, 0xb36548)
    if (lod === 2) b.box(l * 0.046, y * 1.06, 0, l * 0.63, y * 0.22, w * 0.12, cream)
    else {
      for (const s of [-1, 1]) {
        for (let j = 0; j < (lod === 0 ? 3 : 1); j++)
          b.rod(
            [-l * 0.258, y * 1.22, (0.051 + j * 0.06) * s * w],
            [l * 0.369, y * 1.22, (0.051 + j * 0.06) * s * w],
            w * 0.027,
            j === 2 ? gold : silver,
            6,
          )
        for (let j = 0; j < 6; j++) {
          const x = l * (j * 0.102 - 0.186)
          b.drum(x, y * 1.04, w * 0.278 * s, w * 0.065, y * 0.075, dark, 7)
          if (lod === 0) b.drum(x, y * 1.11, w * 0.278 * s, w * 0.05, y * 0.04, cream, 7)
        }
        b.box(l * 0.04, y * 1.14, s * w * 0.253, l * 0.07, h * 0.057, w * 0.265, cream)
      }
      for (let j = 0; j < 5; j++) b.box((j * 0.135 - 0.193) * l, y, 0, l * 0.009, h * 0.116, w * 0.468, steel)
    }
  }
  if (lod === 2) return
  b.box(l * 0.414, y, 0, l * 0.072, h * 0.049, w * 0.425, cream)
  b.drum(l * 0.427, y, 0, w * 0.013, h * 0.266, cream, 5)
  b.box(l * 0.427, y + h * 0.213, 0, w * 0.025, h * 0.012, w * 0.235, cream)
  if (lod === 0)
    for (const s of [-1, 1]) {
      for (let j = -12; j < 13; j++) b.box(j * l * 0.024, y, s * w * 0.48, 0.31, 1.08, 0.31, cream)
      b.box(0, y + 1, s * w * 0.48, l * 0.58, 0.162, 0.162, cream)
      for (let j = 0; j < 4; j++)
        b.box(l * 0.206 + j * 1.3, y * 0.4, s * w * 0.501, 0.7, y * 0.045, 0.19, cream)
      b.box(-l * 0.357, y + h * 0.22, s * w * 0.336, l * 0.058, h * 0.045, w * 0.07, signal)
    }
}

function ferry(b: Batch, l: number, w: number, h: number, lod: number) {
  const y = h * 0.235
  if (lod === 2) hull(b, l, w, y, white, lod)
  else
    for (const s of [-1, 1]) {
      // Two slim waterlines make the catamaran visible from the front.
      const z = w * 0.369 * s
      b.box(-l * 0.044, -0.3, z, l * 0.87, y + 0.3, w * 0.219, blue)
      b.rod([l * 0.37, y * 0.37, z], [l * 0.489, y * 0.97, z], w * 0.096, blue)
    }
  b.box(0, y * 0.83, 0, l * 0.9, y * 0.29, w, white)
  b.box(0, y * 0.93, 0, l * 0.89, y * 0.133, w * 1.013, signal)
  const decks = lod === 2 ? 1 : 2
  for (let j = 0; j < decks; j++) {
    const x = -j * l * 0.059,
      level = y * 1.099 + j * 2.33,
      len = l * (0.684 - j * 0.21),
      beam = w * (0.94 - j * 0.23)
    if (lod === 0) windows(b, x, level, 0, len, 2.32, beam, 12 - j * 5)
    else {
      b.box(x, level, 0, len, 2.32, beam, white)
      b.box(x, level + 0.7, 0, len + 0.1, 1.29, beam + 0.18, pilot)
    }
    b.box(x, level + 2.23, 0, len + 0.73, 0.21, beam + 0.63, blue)
  }
  if (lod === 2) return
  b.box(l * 0.193, 5.04, 0, l * 0.14, 2.06, w * 0.67, pilot)
  b.box(l * 0.19, 6.91, 0, l * 0.16, 0.33, w * 0.72, cream)
  b.rod([4, 7.22, 0], [3, h, 0], 0.134, white)
  b.box(3.2, h - 0.64, 0, 0.51, 0.26, 2.5, white)
  if (lod === 0) {
    // Boarding steps, a gated landing and the large aft cabin windows
    // are the first things visible when catching up with the fast ferry.
    b.box(-l * 0.342, 3.35, 0, 0.18, 1.36, w * 0.88, pilot)
    b.box(-l * 0.343, 2.89, 0, 0.19, 2.06, 1.4, cream)
    b.box(-l * 0.344, 3.51, 0, 0.2, 1.19, 1.12, blue)
    b.box(-l * 0.296, 5.85, 0, 0.14, 1.17, w * 0.68, pilot)
    b.box(-l * 0.453, 2.29, 0, 0.22, 0.46, w * 0.86, dark)
    for (const x of [-8.6, -5.2]) {
      b.box(x, 7.58, 0, 2.88, 0.46, 2.17, silver)
      for (const z of [-0.51, 0.51]) b.drum(x, 7.99, z, 0.47, 0.092, steel, 7)
    }
    b.orb(-1, 7.64, 0, 0.64, 0.81, 0.64, cream, 8, 4)
    for (const side of [-1, 1]) {
      for (let j = 0; j < 4; j++) b.box(-18.6 + j * 1.35, 2.86, side * 4.07, 0.089, 0.97, 0.089, white)
      b.box(-16.58, 3.81, side * 4.07, 4.17, 0.102, 0.104, white)
      b.box(-18.6, 3.81, side * 2.69, 0.1, 0.102, 2.77, white)
      b.box(-18.6, 2.86, side * 1.32, 0.1, 1.04, 0.11, white)
      b.box(-19.62, 1.77, side * 3.31, 1.36, 0.442, 1.83, dark)
      b.box(-16.31, 3.03, side * 4.13, 1.4, 0.59, 0.19, signal)
      b.box(7.3, 7.235, side * 2.88, 0.73, 0.26, 0.45, side < 0 ? redPaint : sea)
    }
  }
  for (const s of [-1, 1]) {
    b.box(-l * 0.254, 5.23, s * w * 0.377, 5.9, 0.68, 0.55, signal)
    if (lod === 0) {
      const v = s * w * 0.457
      for (let j = 0; j < 6; j++) b.box(l * 0.35 + j * 0.69, 2.76, v, 0.072, 0.87, 0.08, white)
      b.box(l * 0.388, 3.63, v, 3.71, 0.078, 0.08, white)
    }
  }
}
function tug(b: Batch, l: number, w: number, h: number, lod: number) {
  const d = h * 0.212
  hull(b, l, w, d, pilot, lod)
  b.box(l * 0.056, d, 0, l * 0.476, 3.45, w * 0.71, signal)
  if (lod === 2) {
    b.box(l * 0.132, d + 3.45, 0, l * 0.29, 3, w * 0.755, white)
    return
  }
  windows(b, l * 0.132, d + 3.45, 0, l * 0.29, 3, w * 0.755, 5)
  b.box(4, 9.35, 0, 9.77, 0.45, 8.42, signal)
  b.drum(3.63, 9.77, 0, 0.23, 4, cream, 6, 0.13)
  b.box(3.63, 13, 0, 0.41, 0.2, 3.62, white)
  for (const s of [-1, 1]) {
    b.drum(-5.9, 3, s * 3, 0.86, 5, signal, 7)
    b.drum(-5.9, 7.58, s * 3, 0.89, 1, fender, 7)
    b.box(-1, d * 0.77, s * 4.97, 21, 0.69, 0.33, fender)
    for (let j = 0; j < 6; j++) b.orb(-10 + 3.87 * j, d * 0.61, 4.9 * s, 0.94, 1.11, 0.46, fender, 6, 3)
  }
  b.box(-10, d + 1, 0, 1.94, 0.62, 6.37, dark)
  b.drum(-10, d, 0, 1.3, 3, redPaint, 8)
}
function liner(b: Batch, l: number, w: number, h: number, lod: number) {
  const y = h * 0.292
  hull(b, l, w, y, white, lod)
  b.box(-l * 0.03, y * 0.819, 0, l * 0.818, y * 0.32, w * 0.89, blue)
  const decks = lod === 2 ? 2 : lod === 1 ? 5 : 10
  for (let i = 0; i < decks; i++) {
    const level = y * 1.12 + (h * 0.51 * i) / decks,
      ht = (h * 0.51) / decks
    const len = l * (0.8 - 0.163 * (i / decks) ** 3)
    b.box(-l * 0.032, level, 0, len, ht, w * 0.934, white)
    b.box(-l * 0.032, level + 0.18 * ht, 0, len + 0.5, ht * 0.53, w * 0.944, pilot)
    if (lod === 0)
      for (let k = 0; k < 32; k++)
        b.box(-l * 0.032 + ((k - 15.5) * len) / 32, level, 0, 0.6, ht, w * 0.96, white)
  }
  b.box(l * 0.289, h * 0.783, 0, l * 0.07, h * 0.059, w * 1.05, white)
  b.box(l * 0.29, h * 0.802, 0, l * 0.072, h * 0.028, w * 1.059, pilot)
  for (const x of [-88, -27, 58]) {
    b.box(x, h * 0.833, 0, 31, h * 0.03, w * 0.65, cream)
    if (lod !== 2) b.orb(x, h * 0.861, 0, 8, 6, 8, white)
  }
  b.box(-67, h * 0.78, 0, 20, h * 0.19, 15, redPaint)
  b.box(-67, h * 0.96, 0, 20, h * 0.04, 15, dark)
  if (lod === 2) return
  for (const s of [-1, 1]) {
    for (let j = 0; j < 11; j++) {
      const x = -l * 0.322 + 20 * j
      b.box(x, y * 1.098, w * 0.483 * s, 15, 3.81, 4.81, signal)
      b.box(x, y * 1.242, w * 0.483 * s, 13, 1.81, 4.54, white)
    }
  }
  b.box(12, h * 0.833, 0, 41, 0.68, 19, 0x29cef6)
}
const redPaint = 0xdc4636
function makeShip(b: Batch, i: number, lod: number) {
  const { length: l, width: w, height: h } = harbourTypes[i]
  if (i === 7) return tug(b, l, w, h, lod)
  if (i === 8) return ferry(b, l, w, h, lod)
  if (i === 10) return liner(b, l, w, h, lod)
  if (i === 5) {
    hull(b, l, w, h * 0.49, blue, lod, true)
    b.box(-l * 0.02, h * 0.49, 0, l * 0.887, h * 0.368, w * 0.953, white)
    b.box(-l * 0.02, h * 0.53, 0, l * 0.891, h * 0.04, w * 0.966, signal)
    b.box(l * 0.296, h * 0.85, 0, l * 0.081, h * 0.117, w * 0.846, white)
    if (lod !== 2) {
      b.box(l * 0.296, h * 0.92, 0, l * 0.083, h * 0.028, w * 0.866, pilot)
      b.box(-l * 0.211, h * 0.85, 0, l * 0.098, h * 0.143, w * 0.24, signal)
      b.box(-l * 0.421, h * 0.049, w * 0.34, 28, 19, 4, steel, -0.54)
      if (lod === 0)
        for (let j = 0; j < 24; j++) b.box((j - 11.5) * 6, h * 0.77, 0, 3, 1.18, w * 0.962, pilot)
    }
  } else if (i === 9 || i === 11) {
    hull(b, l, w, h * (i === 9 ? 0.53 : 0.22), hulls[i], lod, i === 9)
    if (i === 9)
      boxes(b, l * 0.81, w * 0.82, h * 0.53, h * 0.47, lod === 2 ? 2 : 5, lod === 0 ? 3 : 1, 919, lod)
    else {
      wheelhouse(b, l * 0.231, h * 0.22, l * 0.206, w, h * 0.635, lod)
      for (const s of [-1, 1])
        b.box(-l * 0.142, h * 0.22, s * w * 0.451, l * 0.644, h * 0.103, w * 0.068, cream)
      for (let k = 0; k < 3; k++)
        b.box(-l * 0.315 + k * 8, h * 0.22, 0, 7.7, h * 0.139, w * 0.63, cargo[k + 1])
    }
  } else freighter(b, i, l, w, h, lod)
}

function gantry(b: Batch, idx: number, lod: number, raised: boolean) {
  const { length: l, width: w, height: h } = harbourTypes[idx]
  const quay = idx === 12,
    jetty = idx === 13,
    dock = idx === 14
  const color = dock ? redPaint : quay ? 0x12998e : jetty ? gold : 0xd58b37
  const lift = quay ? 53 : h * 0.77,
    span = quay ? 15 : jetty ? 6 : l * 0.434
  const beam = quay ? 3 : dock ? 4 : 1.7
  for (const z of [-w * 0.415, w * 0.415]) {
    for (const a of [-1, 1]) {
      const x = span * a
      b.box(x, 0, z, beam, lift + beam, beam, color)
      if (lod === 2) continue
      b.box(x, 0.25, z, beam * 1.24, beam * 1.14, beam * 2.2, dark)
      if (lod === 0)
        for (let k = -2; k <= 2; k++)
          b.box(x, 0, z + k * beam * 0.47, beam * 1.36, beam * 0.446, beam * 0.328, fender)
      if (lod === 0 || quay) b.rod([x, lift * 0.5, z], [x * 0.36, lift, z], beam * 0.331, color, 4)
    }
    b.box(0, beam * 1.45, z, span * 2, beam * 0.81, beam * 0.79, color)
    if (lod === 0) {
      b.box(0, lift * 0.467, z, 2 * span, beam * 0.601, beam * 0.784, color)
      b.rod([-span, lift * 0.47, z], [span, lift * 0.93, z], beam * 0.164, silver)
      b.rod([span, lift * 0.47, z], [-span, lift * 0.93, z], beam * 0.164, silver)
    }
  }
  for (const x of [-span, span]) {
    b.box(x, lift, 0, beam * 1.05, beam, w * 0.941, color)
    if (lod !== 2) {
      b.rod([x, lift * 0.74, -w * 0.415], [x, lift, 0], beam * 0.252, color)
      b.rod([x, lift * 0.74, w * 0.415], [x, lift, 0], beam * 0.252, color)
    }
  }
  if (quay || jetty) {
    const f = jetty ? 0.433 : 1,
      peak = jetty ? h : 87
    for (const side of [-1, 1]) {
      const z = w * 0.202 * side
      b.box(-10 * f, lift, z, 57 * f, 3 * f, beam * 0.784, color)
      const tip: V = raised ? [24, 118, z] : [77 * f, lift + 1, z]
      b.rod([18 * f, lift + 1, z], tip, beam * 0.66, cream)
      b.rod([14 * f, lift, z], [9 * f, peak, z], 1.62 * f, color)
      b.rod([-12 * f, lift, z], [9 * f, peak, z], 1.62 * f, color)
      b.rod([-37 * f, lift + 2, z], [9 * f, peak, z], 0.61 * f, steel)
      b.rod([9 * f, peak, z], tip, 0.52 * f, steel)
      if (lod !== 2) {
        b.rod([9 * f, peak, z], raised ? [21, 88, z] : [45 * f, lift + 2, z], 0.51 * f, steel)
        b.box(-10 * f, lift + beam * 0.81, z, 55 * f, 0.59 * f, beam * 0.892, white)
      }
    }
    b.box(9 * f, peak - beam, -0.05, beam, beam, w * 0.47, color)
    b.box(-27 * f, lift, 0, 14 * f, 7 * f, w * 0.529, silver)
    b.box(-28 * f, lift + 4 * f, 0, 11 * f, 1.4 * f, w * 0.537, blue)
    const liftX = raised ? 0.22 * span : jetty ? 17 : 43
    b.box(liftX, lift - 1, 0, 6 * f, 4 * f, w * 0.566, color)
    if (lod === 2) return
    b.box(liftX, lift - 3, 0, 2.8, 3, 4, white)
    b.box(liftX, lift - 2.65, 0, 2.91, 1.54, 4.29, pilot)
    for (const s of [-1, 1])
      b.rod([liftX, lift - 1, s * w * 0.2], [liftX, lift * 0.813, s * w * 0.2], 0.2, dark)
    b.box(liftX, lift * 0.813, 0, 3.1, 1.28, w * 0.462, gold)
    if (lod === 0) {
      for (const s of [-1, 1]) {
        b.box(-span, lift * 0.51, w * 0.412 * s, beam * 1.029, lift * 0.144, beam * 1.02, cream)
        if (s === 1) continue
        const end = raised ? 8 : 15
        for (let j = 0; j < end; j++) {
          const x = (-38 + j * 8) * f
          b.box(x, lift + beam * 0.45, 0, beam * 0.43, beam * 0.57, w * 0.453, cream)
        }
      }
    }
  } else {
    b.box(0, lift, 0, l, h * 0.119, w * 0.78, color)
    b.box(-span * 0.312, lift + h * 0.119, 0, l * 0.281, h * 0.111, w * 0.56, white)
    b.box(0, lift + h * 0.069, 0, l * 0.882, h * 0.018, w * 0.801, cream)
    if (lod === 2) return
    b.box(l * 0.37, lift, 0, beam, beam * 1.48, w * 0.987, white)
    b.box(l * 0.37, lift + beam * 0.24, 0, beam * 1.065, beam * 0.8, w * 0.99, blue)
    for (const x of [-l * 0.143, l * 0.143]) b.rod([x, lift, 0], [x, lift * 0.79, 0], beam * 0.101, steel)
    b.box(0, lift * 0.774, 0, l * 0.373, beam * 0.71, beam * 1.61, gold)
  }
}
function marker(b: Batch, i: number, lod: number) {
  const paint = i === 16 ? 0xe73926 : i === 17 ? 0x00ad73 : i === 20 ? 0xff7d1a : 0xffd623
  b.drum(0, -0.45, 0, 1.58, 1.34, paint, 8, 1.37)
  b.drum(0, 0.89, 0, 1.37, 0.72, i === 18 ? dark : paint, 8, 0.64)
  b.drum(0, 1.61, 0, 0.48, 2.61, paint, 7, 0.29)
  b.drum(0, 3.81, 0, 0.684, 0.27, i === 18 ? dark : cream, 7)
  if (i === 16) b.drum(0, 4.28, 0, 0.71, 1.38, paint, 8)
  if (i === 17) b.drum(0, 4.28, 0, 0.78, 1.48, paint, 8, 0.015)
  if (i === 18) for (let n = 0; n < 2; n++) b.drum(0, 4.28 + n * 0.871, 0, 0.65, 0.778, dark, 7, 0.02)
  if (i === 19)
    for (const s of [-1, 1]) b.rod([-0.67, 5.06 + s * 0.68, 0], [0.67, 5.06 - s * 0.68, 0], 0.208, paint)
  if (i === 20) b.orb(0, 5, 0, 0.71, 0.71, 0.71, cream)
  // Rub rail, reflective banding and the lantern's flanged black cap.
  b.drum(0, 0.33, 0, 1.53, 0.146, dark, 10, 1.5)
  b.drum(0, 2.94, 0, 0.42, 0.28, i === 18 ? dark : cream, 8, 0.4)
  b.drum(0, 3.64, 0, 0.62, 0.115, dark, 8)
  if (lod === 0) {
    for (let j = 0; j < 5; j++) b.box(0.51, 1.72 + j * 0.391, 0, 0.16, 0.079, 0.62, white)
    for (const side of [-1, 1]) {
      b.rod([0.52, 1.52, side * 0.296], [0.46, 3.76, side * 0.296], 0.042, silver)
      b.box(0, 1.02, side * 0.97, 0.39, 0.13, 0.24, steel)
    }
  }
}

// Distant chart symbols still use the actual model's length and heading.
// Keep the pale bridge, dark hull, broad bow and container colours with
// about a dozen triangles instead of hundreds of boxes.
function chart(b: Batch, i: number) {
  const { length: l, width: w, height: h } = harbourTypes[i]
  if (i === 21) {
    b.quad([-37, 11, -7], [-37, 11, 7], [37, 11, 7], [37, 11, -7], 0xcc6954)
    return
  }
  if (i >= 12 && i <= 15) {
    const y = h * 0.7,
      a = i === 12 ? 19 : 0
    b.box(a, y, 0, l, h * 0.16, w * 0.4, i === 14 ? rust : 0x08958c)
    for (const s of [-1, 1])
      b.quad(
        [s * l * 0.124 - 2, 0, 0],
        [s * l * 0.124 + 2, 0, 0],
        [s * l * 0.124 + 2, y, 0],
        [s * l * 0.124 - 2, y, 0],
        0x197e86,
      )
    return
  }
  const y = h * (i === 5 || i === 10 ? 0.82 : 0.42),
    u = l * 0.47,
    v = w * 0.57
  const top: V[] = [
    [-u, y, -v],
    [u * 0.641, y, -v],
    [u, y, 0],
    [u * 0.641, y, v],
    [-u, y, v],
  ]
  b.skin(
    top.map(([x, , z]) => [x, 0, z]),
    top,
    hulls[i],
  )
  b.cap(top, i < 2 ? rust : i === 5 || i === 10 ? white : steel)
  const x = l * (i === 11 || i === 10 ? 0.278 : -0.32)
  if (i !== 9)
    b.quad(
      [x - l * 0.071, y + 0.3, -v],
      [x - l * 0.071, y + 0.3, v],
      [x + l * 0.071, y + 0.3, v],
      [x + l * 0.071, y + 0.3, -v],
      white,
    )
}
const library = new Map<number, T.BufferGeometry>()
export function portGeometry(i: number, lod: number, raised = false, variant = 0) {
  const key = i * 100 + 10 * lod + (raised ? 9 : variant)
  const cached = library.get(key)
  if (cached) return cached
  const b = new Batch()
  if (lod === 3) chart(b, i)
  else if (i < 12) makeShip(b, i, lod)
  else if (i < 16) gantry(b, i, lod, raised)
  else if (i < 21) marker(b, i, lod)
  else if (lod === 2) {
    b.box(-16, 0, 0, 43, 13, 15, cargo[variant])
    b.box(21.5, 0, 0, 31, 10.4, 15, cargo[variant + 3])
  } else boxes(b, 75, 15, 0, 13, 6, lod === 0 ? 6 : 1, 321 + variant, lod)
  const geo = (b.build('').children[0] as T.Mesh).geometry
  library.set(key, geo)
  return geo
}
export function portModel(idx: number, actual?: PortItem) {
  const d = harbourTypes[idx]
  const m = new T.Mesh(
    portGeometry(idx, actual ? 1 : 0, actual?.raised, idx === 21 && actual ? actual.paint % 4 : 0),
    mat,
  )
  if (actual)
    m.scale
      .set(actual.length / d.length, actual.raised ? 1 : actual.height / d.height, actual.width / d.width)
      .multiplyScalar(1 / actual.s)
  return m
}
