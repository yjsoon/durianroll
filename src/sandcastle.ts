import { Body, type P } from './coachwork'
import { cream, gold } from './art'

const { PI, sin, cos } = Math
const red = 0xff394d,
  coral = 0xff6749,
  teal = 0x05bac7,
  blue = 0x087699,
  navy = 0x193855
const sand = 0xe9a450,
  toast = 0xb46d3a,
  shade = 0x874327,
  light = 0xffce73,
  top = 0xffe29a

function finish(b: Body) {
  const geo = b.geo()
  geo.computeBoundingBox()
  const { min, max } = geo.boundingBox!
  const k = 1 / Math.max(max.x - min.x, max.z - min.z, max.y - min.y)
  return geo.translate(-(max.x + min.x) * 0.5, -min.y, -(max.z + min.z) * 0.5).scale(k, k, k)
}

function ring(x: number, y: number, z: number, r: number, n: number, depth = r) {
  return Array.from(
    { length: n },
    (_, i): P => [x - r * sin((i * 2 * PI) / n), y, z + depth * cos((i * 2 * PI) / n)],
  )
}

// Towers taper a little, like the pails used to mould them.
function turret(b: Body, x: number, z: number, r: number, y: number, main: boolean, far: boolean) {
  const n = far ? 6 : main ? 12 : 8
  const foot = ring(x, main ? 0.24 : 0.036, z, r * 1.16, n)
  const lip = ring(x, y, z, r, n)
  if (!far) {
    const neck = ring(x, y - 0.048, z, r * 0.9, n)
    b.connect(foot, neck, [sand, 0xf6b85f, sand, 0xe79d47])
    b.connect(neck, lip, light)
  } else b.connect(foot, lip, sand)
  b.face(light, ...lip.slice().reverse())
  if (far && !main) return
  const count = main && !far ? 6 : 4
  for (let j = 0; j < count; j++) {
    const t = (2 * PI * (j + 0.5)) / count
    const u = r * 0.74
    b.box(top, x + u * sin(t), y + 0.028, z + u * cos(t), r * 0.55, 0.061, r * 0.49, t)
  }
  if (far) return
  // Dark arrow slits just below the overhanging rim.
  for (let j = 0; j < n; j += main ? 3 : 4) {
    const a = (j * PI * 2) / n
    const p = (u: number, v: number): P => {
      const d = (0.9 + (0.26 * (0.032 + v)) / (y - 0.048 - (main ? 0.24 : 0.036))) * r + 0.002
      return [x + d * sin(a) + u * cos(a), y - 0.08 - v, z + d * cos(a) - u * sin(a)]
    }
    const w = main ? 0.022 : 0.014
    b.face(shade, p(-w, 0.07), p(w, 0.07), p(w, 0.018), p(0, 0), p(-w, 0.018))
  }
}

export function sandcastle(far = false) {
  const b = new Body()
  const n = far ? 8 : 12
  const base = ring(0, 0, 0, 0.5, n, 0.454),
    crest = ring(0, 0.079, 0, 0.441, n, 0.393)
  b.connect(base, crest, 0xd98742)
  b.face(toast, ...base)
  b.face(light, ...crest.slice().reverse())
  b.box(sand, 0, 0.182, 0, 0.606, 0.246, 0.495)
  for (const x of [-0.285, 0.285])
    for (const z of [-0.203, 0.203]) turret(b, x, z, 0.115, z > 0 ? 0.416 : 0.452, false, far)
  turret(b, 0, -0.034, 0.17, 0.624, true, far)
  // A dark arch on either side, with separate wedge stones over the gateway.
  for (const side of [-1, 1]) {
    const arch = (a: number, r: number, d = 0.249): P => [side * r * cos(a), 0.172 + r * sin(a), side * d]
    const span = far ? 4 : 7
    b.face(
      0x693121,
      [-0.088 * side, 0.071, 0.249 * side],
      [0.088 * side, 0.071, 0.249 * side],
      ...Array.from({ length: span + 1 }, (_, j) => arch((PI * j) / span, 0.088)),
    )
    if (far) continue
    for (let j = 0; j < span; j++) {
      const a = ((j + 0.05) * PI) / span,
        c = ((j + 0.95) * PI) / span
      const r = j === 3 ? 0.127 : 0.115
      b.face(
        j === 3 ? top : light,
        arch(a, 0.088, 0.252),
        arch(a, r, 0.252),
        arch(c, r, 0.252),
        arch(c, 0.088, 0.252),
      )
    }
    for (const s of [-1, 1]) b.box(light, 0.103 * s, 0.126, side * 0.246, 0.026, 0.095, 0.018)
    b.box(sand, 0, 0.079, side * 0.319, 0.179, 0.023, 0.115)
    b.box(top, 0, 0.092, side * 0.282, 0.166, 0.032, 0.066)
    for (let i = -1; i <= 1; i++) b.box(light, i * 0.119, 0.325, side * 0.221, 0.069, 0.052, 0.056)
  }
  b.tube([0, 0.61, -0.034], [0, 0.94, -0.034], 0.011, shade, far ? 4 : 6)
  // Red and white stripes follow the fold in the pennant.
  b.face(red, [0, 0.785, -0.032], [0.119, 0.79, 0.012], [0.119, 0.922, 0.012], [0, 0.913, -0.032])
  b.face(0xd61a3f, [0.119, 0.79, 0.012], [0.267, 0.824, -0.041], [0.119, 0.922, 0.012])
  if (!far) {
    for (const side of [-1, 1]) {
      const flag = (x: number, y: number): P => [
        x,
        y,
        0.012 + (x - 0.119) * (x > 0.119 ? -0.358 : 0.37) + side * 0.002,
      ]
      b.face(cream, flag(0.028, 0.792), flag(0.059, 0.795), flag(0.104, 0.92), flag(0.073, 0.917))
      b.face(cream, flag(0.119, 0.791), flag(0.153, 0.798), flag(0.19, 0.875), flag(0.155, 0.897))
    }
    b.tube([0, 0.913, -0.034], [0, 0.94, -0.034], 0.018, gold, 5, true)
    // A small pail and a spade still stuck in the ramp.
    const x = 0.194,
      z = 0.313
    const bottom = ring(x, 0.032, z, 0.059, 8),
      rim = ring(x, 0.17, z, 0.078, 8)
    b.connect(bottom, rim, teal)
    b.face(blue, ...bottom)
    b.face(blue, ...rim.slice().reverse())
    b.connect(ring(x, 0.147, z, 0.078, 8), ring(x, 0.17, z, 0.082, 8), cream)
    let last: P = [x - 0.076, 0.141, z]
    for (let i = 1; i <= 5; i++) {
      const t = (i * PI) / 5
      const p: P = [x - 0.077 * cos(t), 0.141 + 0.084 * sin(t), z + 0.028 * sin(t)]
      b.tube(last, p, 0.007, gold, 4)
      last = p
    }
    b.box(red, -0.196, 0.106, 0.328, 0.087, 0.123, 0.024, 0, 0.32)
    b.tube([-0.207, 0.143, 0.328], [-0.257, 0.289, 0.328], 0.013, teal, 5)
    b.box(red, -0.259, 0.292, 0.328, 0.088, 0.027, 0.035, 0, 0.32)
  }
  return finish(b)
}

export function parasol(far = false) {
  const b = new Body()
  const slices = far ? 2 : 3
  const count = slices * 12
  const rim = (i: number, d: number, y: number): P => {
    const a = (i * 2 * PI) / count
    return [d * sin(a), y, d * cos(a)]
  }
  const bow = (i: number) => sin(((i % slices) * PI) / slices)
  const edge = (i: number) => rim(i, 0.485 + 0.014 * bow(i), 0.722 - 0.006 * bow(i))
  const hem = (i: number) => rim(i, 0.489 + 0.009 * bow(i), 0.68 - 0.039 * bow(i))
  const fold = (i: number) => rim(i, 0.288, 0.873 + 0.01 * bow(i))
  const piping = (i: number) => rim(i, 0.49 + 0.009 * bow(i), 0.667 - 0.039 * bow(i))
  const stripes = [red, cream, teal, cream]
  for (let j = 0; j < count; j++) {
    const fabric = stripes[Math.floor(j / slices) % stripes.length]
    b.face(fabric, [0, 0.963, 0], fold(j), fold(j + 1))
    b.face(fabric, fold(j), edge(j), edge(j + 1), fold(j + 1))
    b.face(fabric, edge(j), hem(j), hem(j + 1), edge(j + 1))
    if (!far) {
      b.face(gold, hem(j), piping(j), piping(j + 1), hem(j + 1))
      if (j % slices === 0) {
        b.tube([0, 0.641, 0], rim(j, 0.392, 0.79), 0.0048, 0xe1ae65, 4)
        b.tube([0, 0.949, 0], rim(j, 0.285, 0.862), 0.0043, 0xf2c58e, 4)
        b.tube(rim(j, 0.285, 0.862), rim(j, 0.482, 0.717), 0.0043, 0xf2c58e, 4)
      }
    }
  }
  b.tube([0, 0, 0], [0, 0.966, 0], 0.015, 0xb06035, far ? 5 : 9)
  b.tube([0, 0.933, 0], [0, 0.99, 0], 0.029, gold, 6, true)
  if (!far) {
    b.tube([0, 0.272, 0], [0, 0.39, 0], 0.02, cream, 8)
    b.tube([0, 0.594, 0], [0, 0.677, 0], 0.026, navy, 8, true)
  }
  // A hemmed beach towel with a gold sun, sea stripes and tassels.
  b.box(teal, 0.195, 0.0155, 0, 0.331, 0.031, 0.802)
  for (const sign of [-1, 1]) {
    b.box(cream, 0.195, 0.032, sign * 0.326, 0.332, 0.006, 0.065)
    if (far) continue
    b.box(red, 0.195, 0.035, sign * 0.326, 0.333, 0.005, 0.036)
    b.box(cream, 0.195, 0.032, sign * 0.258, 0.332, 0.006, 0.018)
    for (let j = 0; j < 10; j++) {
      const x = 0.05 + 0.032 * j
      b.face(
        cream,
        [x, 0.022, 0.398 * sign],
        [x + 0.014, 0.022, 0.398 * sign],
        [x + 0.021, 0.014, sign * (j % 2 ? 0.428 : 0.421)],
        [x + 0.004, 0.012, sign * 0.426],
      )
    }
  }
  if (!far) {
    const sun = ring(0.195, 0.035, 0, 0.082, 12)
    b.face(gold, ...sun.slice().reverse())
    for (let j = 0; j < 12; j++) {
      const a = (j * PI) / 6
      b.face(
        cream,
        [0.195 - 0.093 * sin(a - 0.14), 0.035, 0.093 * cos(a - 0.14)],
        [0.195 - 0.133 * sin(a), 0.035, 0.133 * cos(a)],
        [0.195 - 0.093 * sin(a + 0.14), 0.035, 0.093 * cos(a + 0.14)],
      )
    }
    // The two straps of each slipper tuck through the toe of the sole.
    for (const sign of [-1, 1]) {
      const x = -0.162 + 0.055 * sign,
        z = 0.17 + 0.015 * sign
      const low = ring(x, 0, z, 0.046, 8, 0.092),
        high = ring(x, 0.018, z, 0.046, 8, 0.092)
      b.connect(low, high, cream)
      b.face(navy, ...high.slice().reverse())
      b.face(navy, ...low)
      for (const s of [-1, 1])
        b.tube([x + s * 0.04, 0.021, z + 0.007], [x, 0.045, z - 0.056], 0.007, coral, 4)
    }
  }
  return finish(b)
}
