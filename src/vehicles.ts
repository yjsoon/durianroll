/**
 * Tiny Singapore street vehicles. +X is the nose, Y=0 is the road and one
 * unit is the specified vehicle length. The coloured details are geometry
 * so all traffic of a given kind can use the same instanced draw call.
 */
import * as T from 'three'
import { sgBus, singleDeck, paints, carDimensions, passengerCar } from './fleet'
import { Art, cream, white, ink, gold, red, teal } from './art'

type P = [number, number, number]
type Face = (u: number, y: number, offset?: number) => P
type Section = [rear: number, front: number, y: number, halfWidth: number, bevel: number]
const { cos, hypot, PI, sin } = Math
const directions = [-1, 1]
const tyre = 0x18273a,
  shadow = 0x24394c,
  bright = 0xfff5a6,
  amber = 0xff9b18
const chrome = 0xd8ebec,
  steel = 0x849fb5,
  rubber = 0x344057,
  rim = 0xb4cbd8
const glass = 0x26587b,
  sky = 0x73bbd5,
  shine = 0xafeaf0,
  night = 0x142238,
  rose = 0xf33248
const front =
  (sign: number, x: number): Face =>
  (u, h, e = 0) => [sign * (x + e), h, -sign * u]
const side =
  (sign: number, z: number): Face =>
  (u, h, e = 0) => [u, h, sign * (z + e)]
function outline([l, r, y, w, d]: Section): P[] {
  return [
    [l + d, y, -w],
    [r - d, y, -w],
    [r, y, -w + d],
    [r, y, w - d],
    [r - d, y, w],
    [l + d, y, w],
    [l, y, w - d],
    [l, y, -w + d],
  ]
}

import { strokes, segments } from './stencil'
class Body extends Art {
  private color = new T.Color()
  private u = new T.Vector3()
  private v = new T.Vector3()
  private normal = new T.Vector3()

  face(color: number, ...points: P[]) {
    const index = this.p.length / 3
    this.normal.subVectors(this.u.fromArray(points[1]), this.v.fromArray(points[0]))
    this.u.fromArray(points[2]).sub(this.v)
    this.normal.cross(this.u).normalize()
    this.color.setHex(color)
    for (const p of points) {
      this.p.push(...p)
      this.c.push(this.color.r, this.color.g, this.color.b)
      this.n.push(this.normal.x, this.normal.y, this.normal.z)
    }
    for (let i = 1; i < points.length - 1; i++) this.i.push(index, index + i, index + i + 1)
  }
  rect(f: Face, color: number, x: number, y: number, w: number, h: number, e = 0) {
    this.face(
      color,
      f(x - w / 2, y - h / 2, e),
      f(x + w / 2, y - h / 2, e),
      f(x + w / 2, y + h / 2, e),
      f(x - w / 2, y + h / 2, e),
    )
  }
  stroke(f: Face, color: number, x: number, y: number, u: number, v: number, w: number, e = 0) {
    const d = w / (2 * hypot(u - x, v - y)),
      a = (u - x) * d,
      b = (v - y) * d
    this.face(color, f(x - b, y + a, e), f(x + b, y - a, e), f(u + b, v - a, e), f(u - b, v + a, e))
  }
  text(f: Face, col: number, text: string, x: number, y: number, width: number, h: number, e = 0.0005) {
    const step = width / text.length
    for (let i = 0; i < text.length; i++) {
      const left = x - width / 2 + (i + 0.18) * step
      for (const key of strokes[text[i].toUpperCase()] || '') {
        const [a, b, c, d] = segments[key]
        this.stroke(
          f,
          col,
          left + a * step * 0.64,
          y + (b - 0.5) * h,
          left + c * step * 0.64,
          y + (d - 0.5) * h,
          Math.min(0.2 * step, 0.135 * h),
          e,
        )
      }
    }
  }
  connect(a: P[], b: P[], color: number | number[]) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length
      this.face(typeof color === 'number' ? color : color[i % color.length], a[i], b[i], b[j], a[j])
    }
  }
  shell(bottom: Section, layers: [Section, number | number[]][], roof: number) {
    let low = outline(bottom)
    this.face(shadow, ...[...low].reverse())
    for (const [top, tint] of layers) {
      const next = outline(top)
      this.connect(low, next, tint)
      low = next
    }
    this.face(roof, ...low)
  }
  tube(a: P, b: P, r: number, color: number, n = 5, caps = false) {
    const axis = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()
    const dir = Math.abs(axis.y) < 0.94 ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0)
    const across = dir.cross(axis).normalize().multiplyScalar(r)
    const up = new T.Vector3().crossVectors(axis, across)
    const ring = (p: P) =>
      Array.from({ length: n }, (_, i): P => {
        const u = cos((2 * PI * i) / n),
          v = sin((2 * PI * i) / n)
        return [
          p[0] + u * across.x + v * up.x,
          p[1] + u * across.y + v * up.y,
          p[2] + u * across.z + v * up.z,
        ]
      })
    const low = ring(a),
      high = ring(b)
    this.connect(low, high, color)
    if (caps) {
      this.face(color, ...low.reverse())
      this.face(color, ...high)
    }
  }
}

// Ribbed alloy rims and deep sidewalls, with ground contact at the bottom vertex.
function wheel(b: Body, x: number, s: number, z: number, r: number, n = 12) {
  const f = side(s, z)
  const ring = (rad: number, e: number) =>
    Array.from({ length: n }, (_, i): P => {
      const a = (i * 2 * PI) / n
      return f(x + sin(a) * rad, r + cos(a) * rad, e)
    })
  const inner = ring(r, -r * 0.72),
    outer = ring(r, 0),
    lip = ring(r * 0.69, 0.004),
    hub = ring(r * 0.21, 0.007)
  b.connect(inner, outer, tyre)
  b.face(tyre, ...inner)
  b.connect(outer, lip, rubber)
  b.connect(lip, hub, [chrome, steel])
  b.face(shadow, ...hub)
  if (n === 12) {
    for (let i = 0; i < n; i += 2) {
      const a = ((i + 0.5) * 2 * PI) / n
      const p = (t: number, u: number) =>
        f(x + sin(a) * t * r + cos(a) * u * r, r + cos(a) * t * r - sin(a) * u * r, 0.008)
      b.face(tyre, p(0.59, -0.11), p(0.29, 0), p(0.59, 0.11))
    }
  }
}
function plate(b: Body, f: Face, value: string, y: number, w: number, rear = false) {
  const h = w * 0.245
  b.rect(f, tyre, 0, y, w * 1.06, h * 1.21, 0.0003)
  b.rect(f, rear ? 0xffd02f : white, 0, y, w, h, 0.00065)
  b.text(f, night, value, 0, y, w * 0.94, h * 0.68, 0.001)
}
function reflection(b: Body, f: Face, x: number, y: number, w: number, h: number, offset = 0.0005) {
  b.face(
    sky,
    f(x - w * 0.46, y + h * 0.44, offset),
    f(x + w * 0.14, y + h * 0.44, offset),
    f(x + w * 0.45, y - h * 0.44, offset),
    f(x - w * 0.19, y - h * 0.44, offset),
  )
  b.face(
    shine,
    f(x - w * 0.37, y + h * 0.44, offset * 1.3),
    f(x - w * 0.27, y + h * 0.44, offset * 1.3),
    f(x + w * 0.04, y - h * 0.44, offset * 1.3),
    f(x - w * 0.06, y - h * 0.44, offset * 1.3),
  )
}
function mirrors(b: Body, x: number, y: number, z: number, tint: number) {
  for (const s of directions) {
    b.tube([x, y - 0.009, s * (z - 0.026)], [x - 0.011, y, s * (z + 0.019)], 0.0055, ink, 4)
    b.box(tint, x - 0.013, y + 0.006, s * (z + 0.025), 0.023, 0.023, 0.044, -s * 0.14)
    b.box(chrome, x - 0.025, y + 0.007, s * (z + 0.026), 0.003, 0.015, 0.034, -s * 0.14)
  }
}

// The front and rear glass planes lean independently. A higher D-pillar
// gives the MPV its slab back. The two blue cabs have a fastback and a
// shorter, raised roof respectively. Ratios are relative to vehicle length.
function profile(k: number, trim: number) {
  const [width] = carDimensions(k)
  const shapes: Record<number, number[]> = {
    15: trim ? [4.5, -0.46, -0.292, 0.113, 0.323, 0.074] : [4.5, -0.432, -0.232, 0.118, 0.31, 0.074],
    16: [3.95, -0.462, -0.373, 0.122, 0.35, 0.084],
    54: [4.58, -0.333, -0.185, 0.094, 0.304, 0.071],
    55: [4.69, -0.485, -0.448, 0.18, 0.387, 0.072],
    56: [4.33, -0.455, -0.323, 0.104, 0.351, 0.081],
    57: [4.77, -0.36, -0.221, 0.052, 0.297, 0.071],
  }
  const [l, rear, topRear, topFront, high, r] = shapes[k]
  const [base, brightPaint, lower] = paints[k][trim] ?? paints[k][0]
  return { w: width / (l * 2), rear, topRear, topFront, high, r, base, brightPaint, lower }
}
function car(b: Body, k: number, trim: number) {
  const taxi = k === 15,
    mpv = k === 55,
    suv = k === 56,
    executive = k === 57
  const { w, r, high, rear, topRear, topFront, base, brightPaint, lower } = profile(k, trim)
  const roof = brightPaint
  b.shell(
    [-0.453, 0.467, 0.04, w - 0.029, 0.028],
    [
      [[-0.484, 0.485, 0.056, w - 0.009, 0.035], shadow],
      [[-0.49, 0.49, 0.078, w, 0.036], lower],
      [[-0.49, 0.49, 0.166, w, 0.036], base],
      [[-0.469, 0.461, 0.186, w - 0.01, 0.039], brightPaint],
      [[-0.422, 0.314, 0.199, w - 0.023, 0.028], base],
    ],
    brightPaint,
  )
  const shoulder = w - 0.022,
    top = w - (mpv ? 0.035 : 0.053)
  b.shell(
    [rear, 0.279, 0.195, shoulder, 0.022],
    [
      [
        [topRear, topFront, high, top, 0.024],
        [glass, base, glass, base, glass, base, glass, base],
      ],
      [[topRear + 0.019, topFront - 0.015, high + 0.011, top - 0.011, 0.025], roof],
    ],
    roof,
  )
  const windshield: Face = (u, y, e = 0) => [
    0.279 - ((y - 0.195) * (0.279 - topFront)) / (high - 0.195) + e,
    y,
    -u,
  ]
  const back: Face = (u, y, e = 0) => [rear + ((y - 0.195) * (topRear - rear)) / (high - 0.195) - e, y, u]
  for (const f of [windshield, back]) {
    const q = (u: number, t: number, e = 0.001) => f(u, 0.195 + (high - 0.195) * t, e)
    b.face(
      ink,
      q(-shoulder + 0.024, 0.02),
      q(shoulder - 0.024, 0.02),
      q(top - 0.023, 0.14),
      q(-top + 0.023, 0.14),
    )
    for (const s of directions) {
      // Seat silhouettes seen through the tinted glass.
      b.rect(f, shadow, s * 0.074, 0.195 + (high - 0.195) * 0.21, 0.067, 0.024, 0.0014)
      b.rect(f, ink, s * 0.074, 0.195 + (high - 0.195) * 0.35, 0.045, 0.023, 0.00145)
    }
    reflection(b, f, f === windshield ? -0.024 : 0.033, (high + 0.195) * 0.5, 0.166, high - 0.201, 0.002)
    b.stroke(f, night, -0.115, 0.207, 0.014, 0.22, 0.004, 0.0031)
    b.stroke(f, night, 0.017, 0.207, 0.12, 0.218, 0.004, 0.0031)
  }
  b.rect(windshield, ink, 0, high - 0.014, 0.039, 0.012, 0.0032)
  for (const s of directions) {
    const f = side(s, w)
    const g: Face = (u, y, e = 0) => [
      u,
      y,
      s * (shoulder - ((y - 0.195) * (shoulder - top)) / (high - 0.195) + e),
    ]
    const pillar = mpv ? -0.01 : taxi || executive || k === 54 ? -0.042 : -0.087
    b.stroke(g, night, rear + 0.021, 0.196, topRear + 0.023, high, 0.011, 0.001)
    b.stroke(g, night, 0.255, 0.196, topFront - 0.024, high, 0.009, 0.001)
    b.rect(g, night, pillar, (high + 0.195) * 0.5, 0.02, high - 0.195, 0.001)
    b.rect(g, chrome, (rear + 0.279) * 0.5, 0.198, 0.229 - rear, 0.006, 0.002)
    b.rect(g, ink, (topRear + topFront) * 0.5, high - 0.004, topFront - topRear - 0.04, 0.006, 0.002)
    for (const x of [pillar - 0.085, pillar + 0.112]) {
      b.rect(g, ink, x, 0.211, 0.053, 0.019, 0.001)
      b.rect(g, ink, x - 0.021, 0.23, 0.033, 0.026, 0.001)
      reflection(b, g, x + 0.025, (high + 0.195) * 0.5, 0.082, high - 0.209, 0.0022)
    }
    for (const x of [pillar - 0.19, pillar, 0.2]) b.rect(f, lower, x, 0.121, 0.003, 0.085, 0.0004)
    if (mpv || suv) {
      const post = mpv ? -0.269 : -0.221
      b.stroke(g, night, post, 0.196, post + (mpv ? 0 : 0.013), high, 0.019, 0.0016)
      b.rect(g, night, (post + topRear) * 0.5, high - 0.009, post - topRear, 0.015, 0.0016)
      if (mpv) {
        b.rect(f, shadow, -0.262, 0.14, 0.385, 0.012, 0.0011)
        b.rect(f, chrome, -0.267, 0.139, 0.366, 0.004, 0.0012)
        b.rect(f, night, -0.11, 0.165, 0.052, 0.009, 0.0013)
      }
    }
    b.rect(f, taxi ? gold : brightPaint, -0.036, 0.149, 0.61, taxi ? 0.011 : 0.003, 0.0007)
    if (taxi) {
      b.face(
        gold,
        f(-0.342, 0.132, 0.001),
        f(-0.455, 0.157, 0.001),
        f(-0.447, 0.165, 0.001),
        f(-0.254, 0.15, 0.001),
      )
      const door: Face = (u, y, e = 0) => f(s * u, y, e)
      b.text(door, white, 'COMFORT', 0.065 * s, 0.123, 0.171, 0.029, 0.0015)
      b.text(door, white, 'TAXI', 0.065 * s, 0.097, 0.109, 0.016, 0.0017)
      b.stroke(f, brightPaint, -0.444, 0.113, -0.222, 0.082, 0.011, 0.0014)
      b.rect(f, gold, -0.119, 0.144, 0.244, 0.006, 0.0018)
    } else if (executive) {
      b.rect(f, chrome, 0, 0.086, 0.405, 0.011, 0.0017)
    }
    for (const x of [pillar - 0.154, pillar + 0.041]) {
      b.rect(f, ink, x, 0.165, 0.046, 0.012, 0.0009)
      b.rect(f, chrome, x, 0.166, 0.038, 0.007, 0.0018)
    }
    for (const x of [-0.312, 0.308]) {
      for (let i = 0; i < 8; i++) {
        const edge = (a: number, radius: number) => f(x + cos(a) * radius, r + sin(a) * radius, 0.0018)
        const a = (i * PI) / 8,
          c = ((i + 1) * PI) / 8
        b.face(suv ? tyre : lower, edge(a, r), edge(c, r), edge(c, r + 0.01), edge(a, r + 0.01))
      }
      wheel(b, x, s, w + 0.006, r)
    }
    b.rect(f, chrome, 0, 0.075, 0.422, 0.008, 0.001)
    b.rect(f, brightPaint, 0, 0.159, 0.412, 0.003, 0.0011)
    b.rect(f, amber, 0.423, 0.144, 0.036, 0.012, 0.001)
    b.rect(f, rose, -0.426, 0.147, 0.044, taxi ? 0.027 : 0.052, 0.001)
    // Headlights wrap around the chamfered corners.
    const corner: Face = (u, y, e = 0) => [0.49 - u + e, y, s * (w - 0.036 + u + e)]
    b.rect(corner, white, 0.016, 0.143, 0.033, 0.028, 0.0004)
    b.rect(corner, amber, 0.031, 0.141, 0.006, 0.03, 0.001)
  }
  const nose = front(1, 0.49),
    tail = front(-1, 0.49)
  b.rect(nose, night, 0, 0.107, 0.215, 0.064, 0.0002)
  for (const y of [0.087, 0.096, 0.107, 0.119, 0.13]) b.rect(nose, steel, 0, y, 0.209, 0.0026, 0.0005)
  b.rect(nose, chrome, 0, 0.136, 0.25, 0.008, 0.0008)
  b.rect(nose, ink, 0, 0.142, 0.032, 0.023, 0.0011)
  b.rect(nose, chrome, 0, 0.143, 0.022, 0.013, 0.0013)
  b.rect(tail, chrome, 0, 0.139, 0.239, 0.007, 0.0005)
  for (const s of directions) {
    b.rect(nose, ink, s * 0.136, 0.142, 0.071, 0.035, 0.0005)
    b.rect(nose, white, s * 0.136, 0.143, 0.064, 0.026, 0.0011)
    b.rect(nose, bright, s * 0.132, 0.141, 0.032, 0.019, 0.0016)
    b.rect(nose, night, s * 0.138, 0.085, 0.048, 0.021, 0.0005)
    b.rect(nose, white, s * 0.138, 0.085, 0.038, 0.008, 0.001)
    b.rect(tail, 0x9d1737, s * 0.134, 0.139, 0.069, 0.046, 0.0006)
    b.rect(tail, 0xff5760, s * 0.134, 0.147, 0.062, 0.019, 0.0012)
    b.rect(tail, amber, s * 0.151, 0.129, 0.023, 0.014, 0.0013)
    b.rect(tail, white, s * 0.119, 0.129, 0.032, 0.014, 0.0013)
    b.rect(tail, rose, s * 0.126, 0.083, 0.049, 0.012, 0.001)
  }
  const plateNumber = taxi
    ? trim
      ? 'SHA3206U'
      : 'SHD8828K'
    : ['SNN2031H', 'SLR5632C', 'SNV9493G', 'SJD9355U', 'SKX1298T', 'SMP712K'][(trim + (k % 6)) % 6]
  if (executive || mpv) {
    b.rect(nose, chrome, 0, 0.11, 0.224, 0.092, 0.0016)
    b.rect(nose, night, 0, 0.11, 0.217, 0.084, 0.0019)
    for (let i = -4; i <= 4; i++) b.rect(nose, steel, i * 0.022, 0.111, 0.006, 0.073, 0.0022)
    b.rect(nose, chrome, 0, 0.12, 0.198, 0.004, 0.0025)
  }
  if (mpv) {
    for (const side of directions) {
      b.rect(tail, rose, side * 0.138, 0.148, 0.035, 0.074, 0.0021)
      b.rect(tail, white, side * 0.138, 0.151, 0.024, 0.019, 0.0024)
    }
  }
  if (taxi || suv) {
    b.rect(tail, rose, 0, 0.154, 0.24, 0.01, 0.0021)
    b.rect(tail, ink, 0, 0.147, 0.204, 0.009, 0.0024)
    b.rect(nose, night, 0, 0.15, 0.237, 0.015, 0.0014)
    b.rect(nose, chrome, 0, 0.144, 0.243, 0.003, 0.0019)
    for (const side of directions) {
      b.stroke(nose, white, side * 0.095, 0.138, side * 0.159, 0.153, 0.009, 0.002)
      b.stroke(tail, rose, side * 0.125, 0.145, side * 0.158, 0.104, 0.009, 0.0022)
    }
  }
  plate(b, nose, plateNumber, 0.105, 0.119)
  plate(b, tail, plateNumber, 0.107, 0.119, true)
  mirrors(b, 0.204, 0.209, w, base)
  if (taxi) {
    b.box(night, -0.003, high + 0.014, 0, 0.071, 0.009, 0.18)
    b.shell(
      [-0.035, 0.03, high + 0.017, 0.085, 0.004],
      [[[-0.029, 0.024, high + 0.057, 0.076, 0.005], night]],
      white,
    )
    const f: Face = (u, y, e = 0) => [0.03 - (y - high - 0.017) * 0.15 + e, y, -u]
    b.text(f, 0x65ff93, 'TAXI', 0, high + 0.037, 0.127, 0.027, 0.0013)
    for (const s of directions) b.box(white, -0.003, high + 0.034, 0.081 * s, 0.063, 0.033, 0.008)
    const rearSign: Face = (u, y, e = 0) => [-0.035 + (y - high - 0.017) * 0.15 - e, y, u]
    b.text(rearSign, 0x75ff8f, 'TAXI', 0, high + 0.037, 0.138, 0.029, 0.0008)
    b.rect(windshield, 0x5aff9f, 0.09, 0.224, 0.066, 0.012, 0.0035)
  } else if (k === 16 || suv || mpv) {
    b.box(base, topRear - 0.008, high + 0.004, 0, 0.074, 0.017, 0.332)
    b.box(rose, topRear - 0.046, high + 0.004, 0, 0.005, 0.006, 0.132)
    b.tube([-0.257, high + 0.011, 0], [-0.305, high + 0.066, 0], 0.004, ink)
    if (suv || mpv)
      for (const z of [-0.115, 0.115]) b.box(chrome, -0.089, high + 0.014, z, 0.417, 0.009, 0.012)
  } else {
    b.box(base, -0.408, 0.195, 0, 0.14, 0.016, 0.297)
    b.box(rose, -0.363, 0.21, 0, 0.006, 0.009, 0.093)
    b.box(ink, -0.02, high + 0.012, 0, 0.09, 0.003, 0.18)
  }
}

function doubleDecker(b: Body, route: string, dest: string) {
  const w = 0.106,
    lime = sgBus,
    shade = 0x6eaf0a,
    edge = 0xb7e934
  b.shell(
    [-0.482, 0.477, 0.014, w - 0.014, 0.012],
    [
      [[-0.495, 0.496, 0.031, w, 0.012], shade],
      [[-0.495, 0.496, 0.093, w, 0.012], lime],
      [[-0.495, 0.496, 0.185, w, 0.012], ink],
      [[-0.495, 0.496, 0.221, w, 0.012], lime],
      [[-0.495, 0.496, 0.322, w, 0.012], night],
      [[-0.487, 0.487, 0.342, w - 0.005, 0.014], edge],
      [[-0.477, 0.476, 0.35, w - 0.011, 0.014], lime],
    ],
    lime,
  )
  b.box(chrome, -0.203, 0.354, 0, 0.264, 0.015, 0.156)
  for (let i = 0; i < 7; i++)
    b.rect((u, y, e = 0) => [u, 0.362 + e, y], steel, -0.306 + 0.034 * i, 0, 0.009, 0.124, 0.0002)
  for (const s of directions) {
    const f = side(s, w)
    const letter: Face = (u, y, e = 0) => f(s * u, y, e)
    for (const x of [-0.358, -0.251, 0.275]) wheel(b, x, s, w + 0.002, 0.043, 10)
    for (const y of [0.139, 0.273]) {
      for (let i = 0; i < 10; i++) {
        const x = -0.422 + i * 0.093
        b.rect(f, glass, x, y, 0.088, 0.079, 0.00045)
        // Paired headrests and handrails behind the blue reflections.
        for (const dx of [-0.022, 0.018]) {
          b.rect(f, ink, x + dx, y - 0.028, 0.025, 0.021, 0.00085)
          b.rect(f, 0x367090, x + dx, y - 0.019, 0.024, 0.006, 0.0011)
        }
        if (i % 2 === 0) b.rect(f, 0x81a7a1, x - 0.032, y, 0.002, 0.073, 0.0012)
        if (i % 3 !== 1) reflection(b, f, x + 0.006, y, 0.053, 0.08, 0.0015)
      }
      b.rect(f, sky, 0, y + 0.037, 0.934, 0.002, 0.0012)
    }
    b.rect(f, shade, 0, 0.03, 0.939, 0.007, 0.0005)
    b.rect(f, edge, 0, 0.218, 0.94, 0.005, 0.0005)
    for (const x of [-0.438, -0.18, 0.21, 0.469]) b.rect(f, amber, x, 0.041, 0.012, 0.006, 0.001)
    for (let i = 0; i < 5; i++) b.rect(f, ink, -0.447, 0.052 + i * 0.007, 0.054, 0.003, 0.001)
    // Entrance and exit doors are on the left in Singapore.
    if (s === -1) {
      for (const x of [0.411, -0.087]) {
        b.rect(f, night, x, 0.107, 0.116, 0.164, 0.0023)
        for (const d of directions) {
          b.rect(f, glass, x + 0.027 * d, 0.111, 0.046, 0.144, 0.0026)
          b.stroke(f, sky, x + 0.027 * d - 0.016, 0.161, x + 0.027 * d + 0.016, 0.103, 0.009, 0.0028)
          b.rect(f, gold, x + 0.044 * d, 0.095, 0.0035, 0.122, 0.003)
          b.rect(f, amber, x + 0.027 * d, 0.074, 0.046, 0.006, 0.003)
        }
        b.rect(f, chrome, x, 0.025, 0.112, 0.005, 0.003)
      }
      b.rect(f, night, 0.203, 0.202, 0.135, 0.031, 0.0013)
      b.text(letter, gold, route + ' ' + dest, -0.203, 0.202, 0.118, 0.019, 0.0018)
    }
    b.text(letter, ink, 'SG', -0.07, 0.201, 0.038, 0.022, 0.0013)
    // A small red heart in the livery.
    for (const d of directions) {
      b.face(
        red,
        letter(-0.035, 0.189, 0.0014),
        letter(-0.035 + 0.014 * d, 0.205, 0.0014),
        letter(-0.035 + 0.008 * d, 0.213, 0.0014),
        letter(-0.035, 0.207, 0.0014),
      )
    }
    b.text(letter, ink, 'BUS', 0.021, 0.201, 0.073, 0.021, 0.0014)
    b.rect(f, edge, 0.08, 0.074, 0.273, 0.008, 0.0011)
    b.rect(f, white, 0.08, 0.049, 0.088, 0.025, 0.0011)
    b.text(letter, 0x17608e, 'SG', s * 0.08, 0.049, 0.067, 0.017, 0.0015)
    b.rect(f, teal, 0.12, 0.06, 0.191, 0.007, 0.0012)
    b.tube([0.453, 0.194, s * 0.102], [0.506, 0.194, s * 0.121], 0.003, ink, 4)
    b.tube([0.506, 0.194, s * 0.121], [0.506, 0.17, s * 0.121], 0.003, ink, 4)
    b.box(ink, 0.506, 0.159, s * 0.121, 0.009, 0.031, 0.015)
    b.box(chrome, 0.501, 0.159, s * 0.121, 0.001, 0.024, 0.011)
  }
  const nose = front(1, 0.496),
    tail = front(-1, 0.495)
  b.rect(nose, night, 0, 0.194, 0.19, 0.264, 0.00045)
  b.rect(nose, glass, 0, 0.272, 0.18, 0.087, 0.00085)
  b.rect(nose, glass, 0, 0.127, 0.18, 0.108, 0.00085)
  b.rect(nose, ink, 0, 0.083, 0.18, 0.019, 0.001)
  b.rect(nose, ink, -0.052, 0.104, 0.033, 0.035, 0.0012)
  b.rect(nose, gold, 0.042, 0.125, 0.003, 0.104, 0.0011)
  for (const s of directions) {
    b.rect(nose, ink, 0.055 * s, 0.244, 0.029, 0.027, 0.001)
    b.stroke(nose, steel, 0.019 * s, 0.093, 0.078 * s, 0.142, 0.002, 0.0028)
    b.rect(nose, night, 0.069 * s, 0.052, 0.044, 0.019, 0.0012)
    b.rect(nose, white, 0.065 * s, 0.052, 0.031, 0.012, 0.0015)
    b.rect(nose, amber, 0.086 * s, 0.052, 0.008, 0.012, 0.0016)
    b.rect(tail, rose, 0.084 * s, 0.078, 0.014, 0.074, 0.0011)
    b.rect(tail, amber, 0.084 * s, 0.075, 0.013, 0.012, 0.0016)
    b.rect(tail, white, 0.084 * s, 0.056, 0.013, 0.011, 0.0016)
  }
  reflection(b, nose, 0.014, 0.271, 0.106, 0.089, 0.0018)
  reflection(b, nose, -0.013, 0.131, 0.091, 0.101, 0.0018)
  b.text(nose, 0xffb424, route, -0.06, 0.203, 0.049, 0.029, 0.0015)
  const split = Array.from(dest.matchAll(/[ /]/g), (m) => m.index!).sort(
    (a, b) => Math.abs(a - dest.length * 0.5) - Math.abs(b - dest.length * 0.5),
  )[0]
  if (dest.length > 13 && split) {
    b.text(nose, 0xffb424, dest.slice(0, split), 0.027, 0.211, 0.102, 0.0127, 0.0015)
    b.text(nose, 0xffb424, dest.slice(split + 1), 0.027, 0.195, 0.102, 0.0127, 0.0015)
  } else b.text(nose, 0xffb424, dest, 0.027, 0.203, 0.1, 0.021, 0.0015)
  b.rect(nose, edge, 0, 0.068, 0.179, 0.007, 0.0014)
  b.rect(nose, chrome, 0, 0.062, 0.071, 0.003, 0.0017)
  b.rect(nose, steel, 0, 0.06, 0.014, 0.01, 0.002)
  b.rect(nose, ink, 0, 0.049, 0.105, 0.012, 0.0014)
  b.rect(tail, glass, 0, 0.271, 0.179, 0.085, 0.0012)
  reflection(b, tail, 0.022, 0.268, 0.092, 0.079, 0.0019)
  b.rect(tail, night, 0, 0.267, 0.05, 0.035, 0.0028)
  b.text(tail, 0xffaf2a, route, 0, 0.267, 0.041, 0.023, 0.0031)
  b.rect(tail, lime, 0, 0.151, 0.19, 0.12, 0.0013)
  for (let i = 0; i < 8; i++) b.rect(tail, ink, 0, 0.083 + 0.01 * i, 0.138, 0.005, 0.0018)
  plate(b, nose, 'SG5783D', 0.032, 0.046)
  plate(b, tail, 'SG5783D', 0.052, 0.046, true)
}

function deliveryVan(b: Body) {
  const w = 0.193,
    orange = 0xff8737,
    yellow = 0xfcca39
  b.shell(
    [-0.47, 0.475, 0.033, 0.17, 0.018],
    [
      [[-0.494, 0.491, 0.065, w, 0.026], ink],
      [[-0.494, 0.491, 0.185, w, 0.026], cream],
      [[-0.482, 0.437, 0.211, w - 0.003, 0.022], white],
      [[-0.482, 0.304, 0.395, w - 0.026, 0.023], cream],
      [[-0.468, 0.287, 0.415, w - 0.041, 0.034], white],
    ],
    white,
  )
  for (const z of [-0.118, -0.059, 0, 0.059, 0.118]) b.box(chrome, -0.096, 0.416, z, 0.64, 0.005, 0.009)
  for (const s of directions) {
    const f = side(s, w)
    const g: Face = (u, y, e = 0) => [u, y, s * (w - 0.003 - (0.023 * (y - 0.211)) / 0.184 + e)]
    for (const x of [-0.321, 0.309]) wheel(b, x, s, w + 0.005, 0.071)
    b.rect(f, orange, 0, 0.155, 0.927, 0.038, 0.0006)
    b.rect(f, yellow, 0, 0.181, 0.927, 0.008, 0.0009)
    b.rect(f, ink, -0.073, 0.091, 0.315, 0.011, 0.0008)
    b.rect(f, steel, 0.086, 0.134, 0.004, 0.094, 0.001)
    b.rect(f, shadow, 0.13, 0.173, 0.043, 0.013, 0.0015)
    b.rect(g, steel, 0.084, 0.3, 0.004, 0.17, 0.0005)
    b.face(
      ink,
      g(0.111, 0.217, 0.0006),
      g(0.411, 0.217, 0.0006),
      g(0.287, 0.375, 0.0006),
      g(0.111, 0.375, 0.0006),
    )
    b.face(
      glass,
      g(0.122, 0.226, 0.001),
      g(0.39, 0.226, 0.001),
      g(0.281, 0.364, 0.001),
      g(0.122, 0.364, 0.001),
    )
    b.rect(g, ink, 0.178, 0.257, 0.038, 0.051, 0.0013)
    b.rect(g, ink, 0.172, 0.291, 0.034, 0.031, 0.0013)
    b.stroke(g, shadow, 0.306, 0.229, 0.306, 0.337, 0.008, 0.0015)
    reflection(b, g, 0.227, 0.299, 0.119, 0.145, 0.0018)
    b.rect(g, 0xffedd0, -0.183, 0.299, 0.492, 0.151, 0.0005)
    b.rect(g, teal, -0.183, 0.299, 0.462, 0.117, 0.0008)
    // Fresh produce motif on both sides.
    for (let i = 0; i < 3; i++) {
      const x = -0.3 + i * 0.117
      const fruit = Array.from({ length: 10 }, (_, j) =>
        g(x + 0.041 * cos((j * PI) / 5), 0.286 + 0.038 * sin((j * PI) / 5), 0.0012),
      )
      b.face([orange, yellow, 0xfb5353][i], ...fruit)
      b.face(
        0xb6e65f,
        g(x, 0.319, 0.0016),
        g(x + 0.019, 0.341, 0.0016),
        g(x + 0.047, 0.344, 0.0016),
        g(x + 0.027, 0.323, 0.0016),
      )
      b.stroke(g, bright, x - 0.02, 0.304, x - 0.014, 0.31, 0.008, 0.0017)
    }
    b.rect(f, rose, -0.46, 0.14, 0.012, 0.079, 0.0006)
    for (const x of [-0.321, 0.309]) {
      for (let j = 0; j < 8; j++) {
        const at = (i: number, r: number) =>
          f(x + r * cos((i * PI) / 8), 0.071 + r * sin((i * PI) / 8), 0.001)
        b.face(steel, at(j, 0.071), at(j + 1, 0.071), at(j + 1, 0.078), at(j, 0.078))
      }
    }
  }
  mirrors(b, 0.347, 0.232, w, ink)
  const f: Face = (u, y, e = 0) => [0.437 - (0.133 * (y - 0.211)) / 0.184 + e, y, -u]
  b.rect(f, ink, 0, 0.299, 0.282, 0.158, 0.001)
  b.rect(f, glass, 0, 0.301, 0.269, 0.139, 0.0013)
  for (const s of directions) {
    b.rect(f, ink, 0.078 * s, 0.251, 0.057, 0.037, 0.0015)
    b.rect(f, ink, 0.078 * s, 0.278, 0.042, 0.031, 0.0017)
    b.stroke(f, night, -0.06 + s * 0.063, 0.242, 0.039 + s * 0.063, 0.267, 0.005, 0.0035)
  }
  reflection(b, f, 0.017, 0.301, 0.154, 0.135, 0.0021)
  const nose = front(1, 0.491),
    tail = front(-1, 0.494)
  b.rect(nose, night, 0, 0.127, 0.183, 0.067, 0.0006)
  for (let i = 0; i < 4; i++) b.rect(nose, steel, 0, 0.109 + 0.012 * i, 0.169, 0.003, 0.001)
  for (const s of directions) {
    b.rect(nose, chrome, s * 0.13, 0.138, 0.067, 0.051, 0.0004)
    b.rect(nose, bright, s * 0.125, 0.144, 0.054, 0.029, 0.0009)
    b.rect(nose, amber, s * 0.131, 0.123, 0.059, 0.009, 0.001)
    b.rect(tail, rose, s * 0.148, 0.131, 0.027, 0.101, 0.0007)
    b.rect(tail, white, s * 0.148, 0.119, 0.027, 0.018, 0.001)
    b.rect(tail, amber, s * 0.148, 0.162, 0.027, 0.019, 0.001)
    b.rect(tail, orange, s * 0.065, 0.155, 0.127, 0.038, 0.0006)
    const g = front(-1, 0.482)
    b.rect(g, ink, s * 0.069, 0.294, 0.121, 0.125, 0.0006)
    b.rect(g, glass, s * 0.069, 0.294, 0.11, 0.108, 0.001)
    reflection(b, g, s * 0.069, 0.294, 0.077, 0.104, 0.0015)
    b.rect(g, ink, s * 0.069, 0.373, 0.117, 0.008, 0.0005)
  }
  b.rect(front(-1, 0.482), steel, 0, 0.301, 0.006, 0.182, 0.0005)
  b.rect(tail, ink, 0, 0.173, 0.057, 0.014, 0.0012)
  plate(b, nose, 'GBK6129S', 0.084, 0.1)
  plate(b, tail, 'GBK6129S', 0.098, 0.1, true)
}

// Shared bike with step-through frame, wire grocery basket and rear wheel lock.
function bicycle(b: Body) {
  const yellow = 0xffbc12,
    shade = 0xec8520,
    y = 0.186,
    r = 0.186
  for (const s of directions) {
    const x = s * 0.314
    const point = (angle: number, r: number, z: number): P => [x + r * cos(angle), y + r * sin(angle), z]
    const ring = (radius: number, z: number) =>
      Array.from({ length: 20 }, (_, i) => point((i * PI) / 10, radius, z))
    const sections = [
      [r - 0.029, -0.008],
      [r - 0.022, -0.015],
      [r, -0.01],
      [r, 0.01],
      [r - 0.022, 0.015],
      [r - 0.029, 0.008],
    ]
    for (let i = 0; i < sections.length; i++) {
      const a = sections[i],
        c = sections[(i + 1) % sections.length]
      b.connect(ring(a[0], a[1]), ring(c[0], c[1]), [rim, rubber, tyre, rubber, rim, steel][i])
    }
    for (let i = 0; i < 8; i++)
      b.tube(point((i * PI) / 8, 0.16, 0), point((i * PI) / 8 + PI, 0.16, 0), 0.0023, steel, 3)
    b.tube([x, y, -0.031], [x, y, 0.031], 0.022, ink, 8, true)
    b.tube([x, y, -0.033], [x, y, 0.033], 0.011, chrome, 8, true)
    for (let i = 0; i < 8; i++) {
      const q = (t: number, z: number) => point((s > 0 ? 0.33 : 0.03) * PI + t * 0.086 * PI, 0.198, z)
      b.face(s > 0 ? yellow : ink, q(i, -0.022), q(i, 0.022), q(i + 1, 0.022), q(i + 1, -0.022))
    }
  }
  // Fork, stays, two sculpted frame tubes and the chain cover.
  for (const s of directions) {
    b.tube([0.314, y, 0.025 * s], [0.212, 0.353, 0.021 * s], 0.004, ink, 4)
    b.tube([-0.314, y, 0.025 * s], [-0.069, 0.171, 0.022 * s], 0.0095, yellow, 5)
    b.tube([-0.314, y, 0.025 * s], [-0.127, 0.374, 0.018 * s], 0.0095, yellow, 5)
    b.tube([0.314, y, 0.026 * s], [0.226, 0.407, 0.015 * s], 0.0115, yellow, 6)
    b.tube([-0.332, 0.387, s * 0.041], [-0.193, 0.387, s * 0.041], 0.008, ink, 4)
    b.tube([-0.321, 0.187, s * 0.031], [-0.332, 0.387, s * 0.041], 0.0053, ink, 4)
  }
  b.box(ink, -0.264, 0.384, 0, 0.156, 0.017, 0.074)
  b.box(red, -0.346, 0.385, 0, 0.013, 0.025, 0.045)
  b.tube([-0.071, 0.16, 0], [-0.14, 0.435, 0], 0.018, yellow, 7)
  b.tube([-0.12, 0.368, 0], [-0.155, 0.49, 0], 0.011, steel, 7)
  b.tube([-0.073, 0.174, 0], [0.23, 0.391, 0], 0.022, yellow, 7)
  b.tube([-0.101, 0.285, 0], [0.217, 0.424, 0], 0.015, shade, 6)
  b.tube([-0.057, 0.284, 0], [0.111, 0.363, 0], 0.016, yellow, 6)
  b.tube([0.231, 0.39, 0], [0.198, 0.497, 0], 0.022, yellow, 7, true)
  b.tube([0.2, 0.473, 0], [0.177, 0.57, 0], 0.011, chrome, 7)
  // Saddle and rear lock.
  b.shell(
    [-0.229, -0.092, 0.484, 0.039, 0.011],
    [
      [[-0.239, -0.077, 0.5, 0.05, 0.019], ink],
      [[-0.222, -0.085, 0.518, 0.041, 0.014], rubber],
    ],
    ink,
  )
  b.box(ink, -0.215, 0.339, 0, 0.059, 0.072, 0.073, 0, -0.42)
  b.box(teal, -0.215, 0.34, 0, 0.044, 0.042, 0.077, 0, -0.42)
  b.tube([-0.067, 0.171, -0.047], [-0.067, 0.171, 0.047], 0.049, ink, 10, true)
  b.tube([-0.067, 0.171, -0.052], [-0.067, 0.171, 0.052], 0.031, chrome, 10, true)
  b.tube([-0.318, 0.186, 0.036], [-0.068, 0.206, 0.036], 0.0145, ink, 5)
  b.tube([-0.318, 0.164, 0.036], [-0.068, 0.131, 0.036], 0.005, steel, 4)
  b.tube([-0.14, 0.19, 0], [-0.212, 0.004, 0.092], 0.006, ink, 5)
  for (const s of directions) {
    const end: P = [-0.067 + 0.06 * s, 0.171 + 0.042 * s, 0.066 * s]
    b.tube([-0.067, 0.171, 0.05 * s], end, 0.009, ink, 5)
    b.box(tyre, end[0], end[1], 0.083 * s, 0.047, 0.018, 0.05)
    b.box(amber, end[0], end[1], 0.109 * s, 0.031, 0.008, 0.003)
    b.tube([0.178, 0.562, 0], [0.207, 0.568, 0.067 * s], 0.009, chrome, 6)
    b.tube([0.207, 0.568, 0.067 * s], [0.16, 0.59, 0.123 * s], 0.008, chrome, 6)
    b.tube([0.169, 0.584, 0.112 * s], [0.138, 0.598, 0.172 * s], 0.013, ink, 7, true)
    b.tube([0.177, 0.585, 0.11 * s], [0.178, 0.582, 0.158 * s], 0.005, steel, 4)
    b.tube([0.167, 0.581, 0.13 * s], [0.19, 0.496, 0.092 * s], 0.003, ink, 3)
    b.tube([0.19, 0.496, 0.092 * s], [0.213, 0.467, 0], 0.003, ink, 3)
  }
  b.tube([0.174, 0.574, 0.098], [0.174, 0.597, 0.098], 0.015, gold, 8, true)
  b.box(ink, 0.251, 0.411, 0, 0.06, 0.043, 0.056)
  b.box(bright, 0.282, 0.411, 0, 0.006, 0.027, 0.046)
  // Flared basket with an open top and a small reflective badge.
  b.box(ink, 0.35, 0.415, 0, 0.167, 0.012, 0.148)
  for (const s of directions) {
    b.tube([0.253, 0.521, 0.101 * s], [0.449, 0.521, 0.101 * s], 0.0085, yellow, 5)
    b.tube([0.351 + s * 0.098, 0.521, -0.101], [0.351 + s * 0.098, 0.521, 0.101], 0.0085, yellow, 5)
    b.tube([0.265, 0.458, 0.086 * s], [0.438, 0.458, 0.086 * s], 0.004, ink, 4)
    b.tube([0.351 + s * 0.087, 0.458, -0.086], [0.351 + s * 0.087, 0.458, 0.086], 0.004, ink, 4)
    for (let i = -2; i <= 2; i++) {
      b.tube([0.351 + 0.037 * i, 0.418, 0.074 * s], [0.351 + 0.048 * i, 0.521, 0.101 * s], 0.004, ink, 4)
      b.tube([0.351 + 0.083 * s, 0.418, 0.036 * i], [0.351 + 0.098 * s, 0.521, 0.05 * i], 0.004, ink, 4)
    }
  }
  b.box(yellow, 0.446, 0.477, 0, 0.011, 0.05, 0.077)
  b.box(white, 0.453, 0.479, 0, 0.004, 0.021, 0.047)
}

// Two doors, one high bank of windows and a pair of axles. Keep the
// destination display and entrance in the same position on each bus so
// the queue of passengers can board either type on the kerb side.
function singleDecker(b: Body, route: string, dest: string) {
  const w = 0.106,
    edge = 0xb9e949
  b.shell(
    [-0.482, 0.475, 0.017, w - 0.006, 0.009],
    [
      [[-0.496, 0.496, 0.032, w, 0.012], 0x70ac15],
      [[-0.496, 0.496, 0.097, w, 0.012], sgBus],
      [[-0.496, 0.496, 0.202, w, 0.012], night],
      [[-0.491, 0.49, 0.242, w - 0.002, 0.012], sgBus],
      [[-0.485, 0.483, 0.252, w - 0.009, 0.011], edge],
    ],
    sgBus,
  )
  b.box(chrome, -0.176, 0.259, 0, 0.42, 0.018, 0.151)
  for (const side of directions) {
    b.box(steel, -0.14, 0.268, side * 0.036, 0.27, 0.003, 0.046)
    const f = (
      (s: number) =>
      (u: number, h: number, e = 0): P => [u, h, s * (w + e)]
    )(side)
    for (const x of [-0.236, 0.27]) wheel(b, x, side, w + 0.001, 0.043, 10)
    for (let i = 0; i < 9; i++) {
      const x = -0.423 + 0.098 * i
      b.rect(f, glass, x, 0.15, 0.091, 0.092, 0.0005)
      b.rect(f, ink, x, 0.176, 0.091, 0.004, 0.0008)
      b.rect(f, shadow, x - 0.016, 0.119, 0.042, 0.021, 0.0011)
      b.rect(f, 0x536779, x - 0.016, 0.134, 0.026, 0.009, 0.0014)
      if (i % 3 !== 1) reflection(b, f, x + 0.009, 0.153, 0.06, 0.078, 0.0015)
      b.rect(f, chrome, x - 0.045, 0.13, 0.0024, 0.045, 0.0015)
    }
    b.rect(f, night, 0.407, 0.149, 0.143, 0.106, 0.0012)
    b.rect(f, glass, 0.411, 0.149, 0.117, 0.093, 0.0018)
    b.rect(f, edge, 0, 0.084, 0.93, 0.005, 0.0011)
    const print: Face = (u, y, e = 0) => f(side * u, y, e)
    b.text(print, night, 'SG', -0.021, 0.217, 0.043, 0.021, 0.0036)
    for (const d of directions)
      b.face(
        red,
        print(0.016, 0.207, 0.0037),
        print(0.016 + d * 0.014, 0.221, 0.0037),
        print(0.016 + d * 0.008, 0.227, 0.0037),
        print(0.016, 0.223, 0.0037),
      )
    b.text(print, night, 'BUS', 0.075, 0.217, 0.071, 0.021, 0.0037)
    for (let i = 0; i < 8; i++) b.rect(f, ink, -0.398, 0.045 + i * 0.005, 0.132, 0.0025, 0.0011)
    b.rect(f, ink, 0.038, 0.054, 0.052, 0.041, 0.0008)
    b.rect(f, white, 0.038, 0.054, 0.04, 0.03, 0.001)
    b.rect(f, 0x004480, 0.038, 0.054, 0.034, 0.024, 0.0013)
    if (side < 0) {
      for (const x of [0.411, -0.072]) {
        b.rect(f, night, x, 0.118, 0.123, 0.193, 0.0023)
        for (const d of directions) {
          b.rect(f, glass, x + 0.028 * d, 0.129, 0.049, 0.143, 0.0026)
          b.rect(f, gold, x + 0.047 * d, 0.113, 0.003, 0.131, 0.0029)
          b.rect(f, amber, x + 0.027 * d, 0.087, 0.048, 0.005, 0.003)
          b.stroke(f, sky, x + 0.028 * d - 0.02, 0.171, x + 0.028 * d + 0.018, 0.117, 0.011, 0.0032)
        }
        b.rect(f, chrome, x, 0.028, 0.111, 0.007, 0.003)
      }
      b.rect(f, night, 0.226, 0.207, 0.135, 0.031, 0.0016)
      b.text(print, 0xffb924, route + ' ' + dest, -0.226, 0.207, 0.124, 0.019, 0.0021)
    }
    b.tube([0.448, 0.211, side * 0.095], [0.509, 0.201, side * 0.12], 0.003, ink)
    b.box(ink, 0.509, 0.18, side * 0.12, 0.011, 0.042, 0.015)
    for (const x of [-0.444, -0.357, 0.214, 0.451]) b.rect(f, amber, x, 0.041, 0.012, 0.006, 0.001)
  }
  const nose = front(1, 0.496),
    tail = front(-1, 0.496)
  b.rect(nose, night, 0, 0.14, 0.19, 0.163, 0.001)
  b.rect(nose, glass, 0, 0.133, 0.181, 0.104, 0.0014)
  b.rect(nose, shadow, 0.046, 0.103, 0.052, 0.04, 0.0016)
  b.rect(nose, chrome, 0, 0.084, 0.184, 0.003, 0.002)
  b.rect(nose, 0x181f2e, 0, 0.202, 0.187, 0.038, 0.0021)
  b.text(nose, 0xffb429, route, -0.059, 0.202, 0.055, 0.029, 0.0023)
  b.text(nose, 0xffb429, dest, 0.032, 0.202, 0.108, 0.02, 0.0023)
  reflection(b, nose, 0.025, 0.137, 0.097, 0.092, 0.0019)
  b.rect(tail, glass, 0, 0.155, 0.18, 0.087, 0.0014)
  b.rect(tail, night, 0, 0.172, 0.065, 0.039, 0.002)
  b.text(tail, 0xffae13, route, 0, 0.172, 0.05, 0.029, 0.0024)
  for (let i = 0; i < 6; i++) b.rect(tail, ink, -0.032, 0.044 + i * 0.009, 0.081, 0.004, 0.0013)
  for (const d of directions) {
    b.stroke(nose, night, d * 0.01, 0.097, d * 0.074, 0.139, 0.003, 0.0033)
    b.rect(nose, night, d * 0.067, 0.052, 0.048, 0.019, 0.001)
    b.rect(nose, white, d * 0.069, 0.053, 0.032, 0.011, 0.0013)
    b.rect(nose, amber, d * 0.085, 0.052, 0.007, 0.013, 0.0015)
    b.rect(tail, ink, d * 0.085, 0.082, 0.014, 0.064, 0.0012)
    b.rect(tail, rose, d * 0.085, 0.087, 0.01, 0.047, 0.0015)
  }
  b.rect(nose, chrome, 0, 0.063, 0.077, 0.004, 0.0013)
  plate(b, nose, 'SG1098A', 0.036, 0.047)
  plate(b, tail, 'SG1098A', 0.042, 0.047, true)
}

export function vehicle(k: number, route = '80', dest = 'SENGKANG', trim = 0): T.BufferGeometry {
  const b = new Body()
  if (k === 13) bicycle(b)
  else if (passengerCar(k)) car(b, k, trim)
  else if (k === 19) (singleDeck(route) ? singleDecker : doubleDecker)(b, route, dest)
  else if (k === 21) deliveryVan(b)
  else throw new RangeError('Unsupported vehicle kind ' + k)
  return b.geo()
}

// A distant model must keep its own paint, number of decks, tyres and taxi
// roof light. These low-poly profiles also keep the same visual proportions
// as the detailed model after it has shrunk into the landscape.
const simple = new Map<string, T.BufferGeometry>()
export function roadModel(k: number, trim = 0, far = false, single = false) {
  const key = k + '/' + trim + '/' + Number(far) + '/' + Number(single)
  const old = simple.get(key)
  if (old) return old
  if (!far) {
    const mesh = vehicle(k, single ? '33' : '80', single ? 'BEDOK' : 'SENGKANG', trim)
    simple.set(key, mesh)
    return mesh
  }
  const b = new Body()
  let w = 0.106,
    r = 0.043,
    axles = [-0.358, -0.251, 0.275]
  if (k === 19) {
    const h = single ? 0.252 : 0.35
    if (single) axles = [-0.236, 0.27]
    b.box(sgBus, 0, h * 0.5 + 0.009, 0, 0.993, h - 0.019, w * 2)
    for (const y of single ? [0.147] : [0.139, 0.273]) {
      b.box(night, 0, y, 0, 0.998, 0.099, w * 2 + 0.002)
      b.box(glass, 0, y, 0, 1, 0.083, w * 2 + 0.004)
      for (let j = -4; j <= 4; j++) b.box(night, j * 0.107, y, 0, 0.008, 0.094, w * 2 + 0.005)
    }
    b.box(sgBus, 0, h - 0.012, 0, 0.978, 0.023, w * 2)
    b.box(white, -0.2, h + 0.005, 0, 0.313, 0.011, 0.154)
    for (const x of [0.411, -0.087]) b.box(ink, x, 0.107, -0.107, 0.105, 0.15, 0.009)
    b.box(night, 0.5, 0.202, 0, 0.005, 0.032, 0.173)
    b.box(amber, 0.504, 0.202, 0.056, 0.004, 0.02, 0.04)
    b.box(amber, 0.504, 0.202, -0.029, 0.004, 0.006, 0.1)
  } else if (k === 21) {
    w = 0.193
    r = 0.071
    axles = [-0.321, 0.309]
    b.box(white, -0.09, 0.229, 0, 0.79, 0.365, 0.374)
    b.box(glass, 0.267, 0.285, 0, 0.211, 0.182, 0.33)
    b.box(white, 0.374, 0.112, 0, 0.239, 0.168, 0.379)
    b.box(0xff8737, 0, 0.157, 0, 0.93, 0.029, 0.39)
    b.box(teal, -0.196, 0.293, 0, 0.453, 0.099, 0.381)
  } else {
    const p = profile(k, trim)
    w = p.w
    r = p.r
    axles = [-0.312, 0.308]
    b.box(p.base, 0, 0.119, 0, 0.976, 0.152, w * 2)
    b.shell(
      [p.rear, 0.279, 0.193, w - 0.02, 0.012],
      [
        [[p.topRear, p.topFront, p.high, w - 0.046, 0.022], glass],
        [[p.topRear + 0.012, p.topFront - 0.014, p.high + 0.01, w - 0.052, 0.015], p.base],
      ],
      p.brightPaint,
    )
    b.box(night, -0.064, 0.242, 0, 0.015, 0.087, 2 * w - 0.057)
    if (k === 15) {
      b.box(night, 0, p.high + 0.027, 0, 0.061, 0.034, 0.144)
      b.box(0x67fd7b, 0, p.high + 0.027, 0, 0.065, 0.023, 0.108)
      b.box(gold, 0, 0.145, 0, 0.63, 0.011, w * 2 + 0.003)
      b.box(white, 0.062, 0.112, 0, 0.137, 0.019, w * 2 + 0.005)
    }
  }
  for (const sign of directions) {
    for (const x of axles) b.box(tyre, x, r, w * sign, r * 1.68, r * 1.83, r * 0.43)
    b.box(white, 0.498, k === 19 ? 0.051 : 0.14, w * 0.694 * sign, 0.015, 0.023, w * 0.306)
    b.box(rose, -0.498, k === 19 ? 0.068 : 0.14, w * 0.69 * sign, 0.015, 0.033, w * 0.318)
  }
  const geo = b.geo()
  simple.set(key, geo)
  return geo
}
