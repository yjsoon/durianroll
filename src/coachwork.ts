// Shared coloured panels. +X points forwards. Front and side helpers map
// flat lettering coordinates to a panel at a fixed distance from the origin.
import * as T from 'three'
import { Art, white } from './art'
import { strokes, segments } from './stencil'
export type P = [number, number, number]
export type Face = (u: number, y: number, offset?: number) => P
export type Section = [rear: number, front: number, y: number, halfWidth: number, bevel: number]
const { cos, hypot, PI, sin } = Math
const tyre = 0x18273a,
  shadow = 0x24394c
const chrome = 0xd8ebec,
  steel = 0x849fb5,
  rubber = 0x344057
const sky = 0x73bbd5,
  shine = 0xafeaf0,
  night = 0x142238
export const front =
  (sign: number, x: number): Face =>
  (u, h, e = 0) => [sign * (x + e), h, -sign * u]
export const side =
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

export class Body extends Art {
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
export function wheel(b: Body, x: number, s: number, z: number, r: number, n = 12) {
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
export function plate(b: Body, f: Face, value: string, y: number, w: number, rear = false) {
  const h = w * 0.245
  b.rect(f, tyre, 0, y, w * 1.06, h * 1.21, 0.0003)
  b.rect(f, rear ? 0xffd02f : white, 0, y, w, h, 0.00065)
  b.text(f, night, value, 0, y, w * 0.94, h * 0.68, 0.001)
}
export function reflection(b: Body, f: Face, x: number, y: number, w: number, h: number, offset = 0.0005) {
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
