import type { CbdTower } from './cbd'
import { cbdWings } from './cbd-plans'
import type { Pt } from './geo'
import { centroid, dist, lerp } from './geo'
import {
  Tower,
  bronze,
  cream,
  dark,
  white,
  ice,
  zinc,
  steel,
  blue,
  clockwise,
  line,
  move,
  ellipse,
  edge,
  frame,
  inset,
  rect,
  type Band,
} from './cbd-mesh'

const { PI, cos, sin } = Math
const degree = PI / 180
const longSide = (r: Pt[], k: number) => edge(r[k], r[(k + 1) % r.length])
const wingAt = (b: Tower, n = 0) => clockwise(cbdWings(b.site.index)![n].points)
const roofGreen = 0x63a234
const vermilion = 0xea3f25

/** UOB's two octagonal towers. Square stone bays give way to four corner
 * piers. Each crown has an open arch and a warm, recessed name panel. */
function uob(b: Tower) {
  const { center: c, h } = b,
    first = h > 200,
    w = first ? 43.2 : 36
  const yaw = 0.094,
    p = frame(c, yaw)
  const base = b.ring
  const lo = h * 0.68,
    mid = h * 0.8,
    top = h * 0.91
  b.lobby(base, 9, 'uob')
  const chamfer = rect(c, w * 0.95, w * 0.95, yaw, 0.289 * w)
  b.block(base, 9, lo, 'limestone', white, first ? 42 : 24)
  b.block(chamfer, lo, mid, 'limestone', cream, first ? 8 : 5)
  const high = rect(c, w * 0.88, w * 0.88, yaw, 0.32 * w)
  b.block(high, mid, top, 'limestone', white, first ? 7 : 4)
  if (!b.far) {
    for (let i = 0; i < 8; i++) {
      const { along, dx, dz } = longSide(base, i)
      for (const t of [0.04, 0.96]) {
        const point = along(t, 0.18)
        b.fin(point, point, 9, lo, dx * 0.67, dz * 0.67, white)
      }
    }
    b.stripe(base, lo - 3.4, 1.6, cream)
    b.stripe(chamfer, mid - 2.4, 1.2, white)
  }
  const centre = rect(c, w * 0.42, w * 0.42, yaw, 1)
  b.block(centre, top, h - 2, blue, ice)
  for (let j = 0; j < 4; j++) {
    const a = yaw + (j * PI) / 2
    const at = frame(c, a)
    const q = (x: number, y: number, z: number): [number, number, number] => {
      const [u, v] = at(x, z)
      return [u, y, v]
    }
    const s = w * 0.43,
      r = w * 0.156
    const cap = h - 1
    const baseY = top + (cap - top) * 0.25
    const panels = b.far ? 4 : 9
    const arch = (t: number) =>
      q(-Math.cos(t * PI) * r, baseY + Math.sin(t * PI) * (cap - baseY) * 0.66, -w * 0.33)
    for (let i = 0; i < panels; i++) {
      const f = i / panels,
        g = (i + 1) / panels
      const left = arch(f),
        right = arch(g)
      b.quad(right, left, [left[0], cap, left[2]], [right[0], cap, right[2]], white)
    }
    for (const sign of [-1, 1]) {
      b.box(at(sign * w * 0.207, -w * 0.28), w * 0.104, w * 0.1, top, h - 0.6, cream, white, a)
      b.box(at(sign * w * 0.22, -w * 0.192), w * 0.113, w * 0.09, top, h, white, cream, a)
    }
    b.box(at(0, -w * 0.29), s + w * 0.06, w * 0.085, h - 1.5, h, white, cream, a)
    const start = at(-s * 0.5, -w * 0.33),
      end = at(s * 0.5, -w * 0.33)
    b.plaque(start, end, top + (baseY - top) * 0.52, 'uob', w * 0.332, first ? 5 : 3.43, 0.68)
  }
  b.block(rect(p(0, 0), w * 0.45, w * 0.45, yaw, 1), h - 2, h - 0.3, steel, cream)
}

/** OCBC's exposed cores and the three projecting trays. They cast real
 * shadows across the recessed mechanical floors in the late sun. */
function ocbc(b: Tower) {
  const { base, h } = b,
    angle = 27 * degree
  b.lobby(base, 22.5, 'ocbc', 'mall', -0.6)
  const center: Pt = [-743.22, -29.34],
    at = frame(center, angle)
  b.box(center, 40, 20, 22.5, h, 0xb6aca0, cream, angle)
  for (const side of [-1, 1]) {
    const core = at(21 * side, 0)
    b.block(ellipse(core, 21.8, 22, b.far ? 8 : 16), 12.7, h, 0xe5ddc8, cream)
    if (!b.far) {
      b.block(ellipse(core, 18, 18, 16), h - 1, h - 0.18, steel, ice)
      b.box(at(21 * side, -10.7), 2, 1, 22.5, h - 0.8, cream, white, angle)
    }
  }
  const plate = rect(center, 36.5, 32, angle)
  for (const [lo, hi, n] of [
    [22.5, 76, 15],
    [85, 136, 14],
    [142, 188, 13],
  ]) {
    b.block(plate, lo, hi, 'concrete', cream, n)
    if (!b.far) {
      for (const s of [-1, 1]) {
        b.box(at(0, 16 * s), 36, 0.8, hi - 1, hi, cream, cream, angle)
        for (const end of [-1, 1]) b.box(at(18.25 * end, 13 * s), 1.2, 6, lo, hi, cream, cream, angle)
      }
      b.cap(plate, lo, steel, true)
    }
  }
  const sign = rect(center, 37.4, 23.1, angle)
  b.block(sign, 188, h, cream, cream)
  b.word(sign, angle, 193, 'ocbc', 26, 6.4)
  b.word(sign, angle + PI, 193, 'ocbc', 26, 6.4)
  b.block(wingAt(b), 22.5, 56, 'steel', 'service')
}

/** Contrasting halves of Raffles Place, cut along the measured diagonal. */
function raffles(b: Tower, first: boolean) {
  const { h } = b
  const taller: Pt[] = first
    ? [
        [-564.8, 14.9],
        [-523.5, 18.5],
        [-569, 55.5],
      ]
    : [
        [-564.3, 9.2],
        [-568.6, 52],
        [-614.4, 47.4],
      ]
  const shorter: Pt[] = first
    ? [
        [-569, 55.5],
        [-537.1, 30.2],
        [-538.9, 58],
      ]
    : [
        [-610, 4.6],
        [-564.3, 9.2],
        [-614.4, 47.4],
      ]
  const base = first ? 26 : 8
  const low = first ? 215 : 179
  b.lobby(b.base, base, 'one', 'mall')
  for (const [ring, roof] of [
    [clockwise(taller), h],
    [clockwise(shorter), low],
  ] as const) {
    const tint = first ? white : 0x486790
    const top = roof - (first ? 7 : 1.9)
    const section = first ? 'ivory' : 'electric'
    b.block(ring, base, top, section, tint, Math.round((top - base) / (first ? 4.2 : 5)))
    b.block(ring, top, roof, tint, first ? 'silver' : 'service')
    if (!b.far) {
      for (let j = 0; j < ring.length; j++) {
        const { along, dx, dz, span } = longSide(ring, j)
        const n = first ? 2 : 5
        for (let k = 0; k <= n; k++) {
          if (first && k === 1) continue
          const pos = along(lerp(0.045, 0.955, k / n), 0.27)
          const w = first ? span * 0.046 : 0.36
          b.fin(pos, pos, base, top, w * dx, w * dz, tint)
        }
      }
      for (let y = base + 39; y < top - 8; y += first ? 51 : 27) b.stripe(ring, y, first ? 3.6 : 1.2, tint)
    }
    if (!first && roof === h) {
      b.word(ring, 1.577, h - 8, 'one', 35, 5, 0.6)
      b.word(ring, PI * 1.54, h - 8, 'one', 39, 5, 0.6)
    }
  }
  if (first) b.word(taller, 0.1, h - 3.45, 'one', 32, 5.8, 0.24)
}

/** The octagonal plan narrows in steps. At the top the diagonal faces
 * are the long sides, at the foot they are the short ones. */
function republic(b: Tower) {
  const c: Pt = [-565.5, 222],
    r = -0.025,
    level = [43, 83, 181, 251, 264, 275]
  b.lobby(b.base, level[0], 'republic', 'marble', 1.6)
  for (let i = 0; i < 5; i++) {
    const width = i === 4 ? 43 : 46
    const oct = rect(c, width, width, r, [5, 9.4, 14.3, 18.5, 18.7][i])
    b.block(oct, level[i], level[i + 1], (j) => (j % 2 === 0 ? 'granite' : 'blue'), bronze)
    if (!b.far) {
      for (const j of [1, 3, 5, 7]) {
        const { span, along, dx, dz } = longSide(oct, j)
        for (const f of [0.04, 0.96]) {
          const p = along(f, 0.18)
          b.fin(p, p, level[i], level[i + 1], dx * 0.67, dz * 0.67, bronze)
        }
        if (i === 2 && span > 11)
          b.plaque(oct[j], oct[(j + 1) % 8], level[i] + 5, 'republic', span * 0.72, 2.8, 0.18)
      }
    }
  }
  for (let j = 0; j < 3; j++) {
    const s = 38 - j * 5.4
    b.block(
      rect(c, s, s, r, s * 0.394),
      275 + (5 * j) / 3,
      275 + (5 * (j + 1)) / 3,
      j % 2 ? bronze : zinc,
      cream,
    )
  }
}

function guoco(b: Tower) {
  const { ring, base, h } = b
  b.lobby(base, 30, 'guoco', 'mall', 0.16)
  const yaw = -0.108,
    center: Pt = [-1147.4, 881]
  const at = frame(center, yaw)
  const lower = rect(center, 61.2, 52.45, yaw),
    upper = rect(at(0, -13), 61.2, 25.6, yaw)
  b.block(lower, 30, 178, 'ice', ice, 36)
  b.block(inset(lower, 0.971), 178, 181, dark, steel)
  b.cap(upper, 181, steel, true)
  b.block(upper, 181, h - 12, 'electric', ice, 23)
  b.block(upper, h - 12, h, 'silver', 'silver', 3)
  b.block(wingAt(b), 30, 100, 'black', 'service')
  b.word(wingAt(b), PI, 94, 'sofitel', 25, 5)
  b.word(ring, PI, 165, 'guoco', 38, 7, 0.8)
  for (const side of [-1, 1]) {
    const r = at(30.32 * side, -13)
    b.box(r, 1.18, 25.9, 178, h, ice, white, yaw)
    const p = at(30.36 * side, 13)
    b.box(p, 1.3, 25.6, 30, 178, 0xc5d9de, ice, yaw)
    if (!b.far) {
      for (let i = 0; i < 3; i++)
        b.box(at((29.1 - 4 * i) * side, -0.2), 2.3, 1.3, 181, h - (4 + i * 3), dark, zinc, yaw)
      b.box(at(16 * side, 0.26), 1, 1.5, 181, h - 42, ice, white, yaw)
    }
  }
  const green = rect(at(0, 13), 54, 15, yaw)
  b.block(green, 181, 182, roofGreen, roofGreen)
  b.garden(green, 182)
  if (!b.far) b.garden(rect([-1200, 896], 36, 10, yaw), 30.1, 2.15)
}

function oasia(b: Tower) {
  const c = b.center,
    a = 0.165
  const form = (s: number) => rect(c, s, s, a, Math.min(7, s * 0.21))
  const outside = b.far ? form(45) : b.ring
  const core = form(23)
  const soffit = b.far ? 0 : b.site.arcade!.clearance
  if (!b.far) b.driveway('oasia', 'mall', 0.165, vermilion)
  b.block(core, soffit, 165, 'black', steel, 26)
  const slab = form(42)
  for (const [y0, y1, n] of [
    [soffit, 23, 4],
    [41, 73, 7],
    [92, 123, 7],
    [142, 161, 5],
  ]) {
    b.block(outside, y0, y1, 'lattice', vermilion, n * 3)
    if (y1 !== 161) {
      b.block(slab, y1, y1 + 1.2, roofGreen, roofGreen)
      b.garden(inset(slab, 0.91), y1 + 1.2, b.far ? 3 : 4.4)
      b.cap(outside, y1 + (y1 === 23 ? 18 : 19), dark, true)
    }
  }
  for (const sign of [-1, 1]) {
    for (const end of [-1, 1]) {
      const pos = frame(c, a)(sign * 15.6, end * 15.6)
      const r = rect(pos, 12.2, 12.2, a, b.far ? 0 : 3.6)
      b.block(r, soffit, 163, 'lattice', vermilion)
      const patch = rect(pos, 12.8, 12.9, a, 3.6)
      if (!b.far)
        for (let i = 0; i < 5; i++) {
          const lo = 4 + 151 * b.random()
          b.walls(patch, patch, lo, Math.min(lo + 5 + b.random() * 19, 161), 'leaves')
        }
    }
  }
  const n = b.far ? 8 : 20
  const start = ellipse(c, 44, 44, n)
  let prev = start,
    y = 161
  for (const [w, hi] of [
    [39, 175],
    [31, 186],
    [18, b.h],
  ]) {
    const next = ellipse(c, w, w, n)
    b.walls(prev, next, y, hi, 'lattice')
    b.walls(prev.slice().reverse(), next.slice().reverse(), y, hi, 0xa2391f)
    y = hi
    prev = next
  }
  if (!b.far) b.garden(ellipse(c, 34, 34, 8), 163, 4.1)
  // Climbing plants pour down the exposed screens beside each garden.
  for (let i = 0; i < outside.length; i++) {
    const { span, along, dx, dz } = longSide(outside, i)
    const count = Math.max(1, Math.round(span / (b.far ? 6.8 : 2.4)))
    for (const [lo, hi] of [
      [soffit, 23],
      [41, 73],
      [92, 123],
      [142, 161],
    ]) {
      for (let j = 0; j < count; j++) {
        const t = (j + 0.5) / count
        const depth = b.random()
        if (depth < 0.21 || (span > 12 && Math.abs(t - 0.5) < 0.19)) continue
        const p = along(t, 0.23),
          q = along(t + 0.024, 0.43)
        const w = (0.54 * span) / count
        b.fin(
          p,
          q,
          hi - (hi - lo) * depth,
          hi,
          dx * w,
          dz * w,
          depth < 0.45 ? 0x52913b : depth < 0.7 ? 0x74ab3c : 0x396f2a,
        )
      }
    }
  }
  b.word(rect(c, 45, 45, a), PI, 18, 'oasia', 23, 5.2, 0.9)
  b.word(rect(c, 45, 45, a), 0, 67, 'oasia', 26, 6, 0.9)
}

/** Vertical aluminium fins swing out to frame the Green Oasis. */
function spring(b: Tower) {
  const r = b.ring,
    at = b.center,
    podium = b.plaza
  b.lobby(b.base, podium, 'spring', 'black', 1.52)
  const cavity = inset(r, 0.68, at),
    lower = inset(r, 0.975, at),
    top = inset(r, 0.94, at)
  b.block(lower, podium, 88, 'silver', dark, 13)
  b.block(cavity, 88, 123, 'black', zinc, 6)
  b.block(lower, 123, 268, 'silver', steel, 31)
  b.cap(lower, 123, dark, true)
  const upper = r.map(([x, z]) => 269 + Math.min(11, (x + 698) * 0.19 + (z - 118) * 0.04))
  const scale = 11 / (Math.max(...upper) - 269)
  const roof = upper.map((y) => 269 + (y - 269) * scale)
  b.walls(lower, top, 268, roof, 'silver', 2)
  b.cap(top, roof, 'planted')
  b.block(inset(r, 0.56), 269, 272, 'leaves', roofGreen)
  for (const y of [88, 101, 112]) {
    const balcony = inset(r, y === 88 ? 0.98 : 0.85)
    b.block(balcony, y, y + 1.86, cream, roofGreen)
    b.garden(inset(balcony, 0.938), y + 1.99, b.far ? 2.8 : 3.2, 5)
  }
  b.garden(inset(r, 0.45), 271.95, 3, 4.3)
  if (!b.far) b.garden(inset(b.base, 0.94), podium, 1.62, 6)
  for (let i = 0; i < r.length; i++) {
    const { span, dx, dz, along } = longSide(r, i)
    const n = Math.max(4, Math.round(span / (b.far ? 6 : 2.27)))
    const edgeWidth = b.far ? 0.88 : 0.52
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n
      const fan = Math.sin(PI * t * 2)
      const cf = t - fan * 0.137
      const high = along(t, -0.12),
        p = along(t - fan * 0.092, 0.7),
        q = along(cf, 1)
      const stick = (a: Pt, c: Pt, y: number, z: number) =>
        b.fin(a, c, y, z, edgeWidth * dx, edgeWidth * dz, white)
      stick(high, p, 74, 90)
      stick(p, q, 90, 104)
      stick(q, p, 104, 118)
      stick(p, high, 118, 140)
      if (!b.far) {
        stick(along(t - fan * 0.059, 0.48), high, podium, 48)
        const end = along(t - fan * 0.028, -0.15)
        stick(high, end, 239, 266)
      }
    }
  }
  b.word(lower, 1.55, 253, 'jp', 34, 7.4, 1.01)
}

function capGreen(b: Tower) {
  const r = b.ring
  b.lobby(b.base, b.plaza, 'green', 'mall', 1.3)
  const roof = inset(r, 0.95)
  b.block(roof, b.plaza, 214, 'garden', roofGreen, 36)
  const signs = [72, 138, 206]
  for (const y of signs) {
    b.stripe(r, y, 3.7, 0x4d9833, 1.003)
    b.garden(inset(r, 0.96), y + 3.62, 2, 6.2)
    b.stripe(r, y - 0.85, 1.2, ice)
  }
  if (!b.far) {
    for (let i = 0; i < r.length; i++) {
      const { span, along, dx, dz } = longSide(r, i)
      const n = Math.max(3, Math.floor(span / 4))
      for (let j = 0; j < n; j++) {
        const p = along((j + 0.5) / n, 0.06)
        b.fin(p, p, 30, 222, dx * 0.35, dz * 0.35, ice)
        if (j % 4 !== 2) continue
        for (let k = 0; k < 3; k++) {
          const y = 35 + 57 * k + 8 * b.random()
          b.fin(
            along((j + 0.5) / n, -0.3),
            along((j + 0.6) / n, -0.3),
            y,
            y + 25,
            dx * 1.8,
            dz * 1.8,
            0x5d963f,
          )
        }
      }
    }
  }
  b.stripe(r, 213, 1.9, white, 1.006)
  b.stripe(r, 221, 1.2, ice)
  b.garden(inset(r, 0.74), 214.2, 4.1)
  const centre: Pt = [-659.5, 352]
  b.block(ellipse(centre, 11, 11, 10), 214, 224, 0xa73224, 0x741f23)
  // Six funnel petals open alternately to red and white.
  for (let j = 0; j < 6; j++) {
    const a = (j * PI) / 3 + 0.25
    const c = j % 2 === 0 ? 0xea3030 : 0xffffff
    type V = [number, number, number]
    const pt = (t: number, u: number): V => {
      const [x, z] = move(centre, 5 + t * t * 11, a + u * (0.47 + 0.101 * t))
      return [x, 222 + t * (j % 2 ? 17 : 20) - 3 * u * u * t, z]
    }
    const levels = b.far ? 2 : 4,
      steps = b.far ? 2 : 6
    for (let i = 0; i < steps; i++)
      for (let k = 0; k < levels; k++) {
        const u = (i * 2) / steps - 1,
          v = ((i + 1) * 2) / steps - 1,
          lo = k / levels,
          hi = (k + 1) / levels
        const p = pt(lo, u),
          q = pt(lo, v),
          r = pt(hi, v),
          s = pt(hi, u)
        b.quad(p, q, r, s, c)
        b.quad(q, p, s, r, j % 2 ? 0xffead5 : 0xd71c21)
      }
  }
}

function capital(b: Tower) {
  const c: Pt = [-934, 818],
    a = 31.7 * degree,
    at = frame(c, a)
  b.lobby(b.base, b.plaza, 'capital', 'marble', -1.3)
  const shaft = rect(c, 59.2, 41.8, a, 1.8)
  b.block(shaft, b.plaza, 229, 'granite', zinc, 42)
  for (const s of [-1, 1]) {
    const strip = rect(at(0, 21.4 * s), 20.4, 2.5, a)
    b.block(strip, 30, 229, 'electric', blue)
    for (const z of [-8, 8]) {
      const p = rect(at(z, 21 * s), 4.5, 3, a)
      b.block(p, 30, 191, 'black', bronze)
    }
    for (const y of [75, 145, 191]) b.box(at(0, 22 * s), 26, 4.9, y, y + 4.1, 0x915c46, cream, a)
    if (!b.far) {
      b.box(at(0, 21.8 * s), 4.9, 3.8, 55, 164, 'ice', steel, a)
      const e = at(s * 29.7, 0)
      b.box(e, 1.7, 13, 30, 184, 'electric', blue, a)
    }
  }
  b.stripe(shaft, 187.8, 3.7, bronze)
  b.block(rect(c, 46.8, 30.3, a), 229, 245, 'granite', cream)
  b.block(rect(c, 41.6, 27.1, a), 245, b.h, 'electric', 'service')
  b.word(shaft, -0.96, 222, 'cap', 26, 4.8, 0.8)
}

function shenton(b: Tower) {
  const r = b.ring,
    h = b.h
  const skin: Band = (_, a) => (Math.cos(a - 1) > 0.05 ? 'amber' : 'electric')
  b.lobby(r, 6.5, 'shenton', 'mall')
  b.block(r, 6.5, h * 0.927, skin, bronze, Math.round(h / 4.32))
  b.block(inset(r, 0.75), h * 0.927, h - 3, 'black', 'service', 3)
  for (const k of b.far ? [0.57, 0.917] : [0.41, 0.57, 0.83, 0.917]) b.stripe(r, h * k, 1.1, 0xf7ca72, 1.055)
  for (let i = 0; i < r.length; i++) {
    const { dx, dz, along, span, dir } = longSide(r, i)
    if (span < 4) continue
    const tint = Math.cos(dir - 1) > 0.05 ? 0xffc752 : ice
    const count = b.far ? 2 : Math.ceil(span / 3.5)
    for (let j = 0; j < count; j++) {
      const p = along(j / count, 0.19),
        q = along((j + 1) / count, 0.19)
      b.fin(p, p, h * 0.927, h, dx * 0.36, dz * 0.36, tint)
      if (!b.far) b.fin(p, q, h * 0.927, h, dx * 0.19, dz * 0.19, tint)
    }
  }
  b.stripe(r, h - 1.4, 1.4, 0xd6a04a, 1.035)
  if (!b.far) {
    for (let j = 0; j < 2; j++) {
      const a = rect(b.center, 1.9, 1.9)
      b.block(inset(a, j + 1), h * 0.91, h - 2, 'black', cream)
    }
  }
}

function asiaSquare(b: Tower) {
  const r = b.ring
  b.lobby(r, 10, 'square')
  const main = b.site.index === 71482,
    c = b.center,
    a = 32.1 * degree
  const at = frame(c, a)
  // OSM has all nine roof bays per tower. Keep their surveyed level
  // differences, then scale each group to its published overall height.
  const pieces = main
    ? [195, 193, 221, 221, 200, 193, 185, 215, 207]
    : [216, 173, 173, 225, 183, 183, 228, 216, 216]
  const n = b.h / (main ? 221 : 228)
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      const h = pieces[i + j * 3] * n
      const p = at((i - 1) * 21.5, (j - 1) * 18.6)
      const piece = rect(p, 21.39, 18.49, a)
      b.block(piece, 10, h - 11, (i + j) % 2 === 0 ? 'citi' : 'ice', 0x345268)
      b.block(piece, h - 11, h, main ? 'steel' : 'marine', (i + j) % 2 ? 'silver' : ice, 2)
      if ((main ? i === 2 : i === 0) && !j) b.word(piece, a, h - 5.5, main ? 'citi' : 'westin', 18, 8.2)
      if (i === 2 && (main ? !j : j === 2))
        b.word(piece, a + PI / 2, h - 5.5, main ? 'citi' : 'mizuho', 16, 8.1)
      if (i === 0 && j === 2) b.word(piece, a + PI, h - 5.5, main ? 'citi' : 'westin', 18, 8.1)
    }
}

/** Two planes of curtain wall divided by an inset glazed spine. */
function frasers(b: Tower) {
  const r = b.ring,
    c = b.center,
    a = 30.6 * degree,
    at = frame(c, a)
  b.lobby(b.base, b.plaza, 'fraser', 'mall', -1)
  const west = frame([-980.4, 662], 0.45)
  for (let j = 0; j < 3; j++) {
    const plinth = j ? rect(west(j * 1.92 - 3, 0), 20.3 - j * 3.5, 25 - j * 3, 0.45, 1) : wingAt(b)
    b.block(plinth, b.plaza + 3 * j, b.plaza + 3 * j + 3, 'mall', roofGreen, 1)
    if (!b.far) b.garden(inset(plinth, 0.95), b.plaza + 3 * j + 3, 1.8)
  }
  const slot = rect(c, 13.2, 54, a)
  b.block(slot, 11, b.h - 9, 'garden', roofGreen)
  for (const side of [-1, 1]) {
    const pane = rect(at(13.5 * side, 0), 22.1, 57.7, a)
    b.block(pane, 11, b.h - 8, 'ice', steel, 37)
    b.block(pane, b.h - 8, b.h, 'black', 'service', 2)
    if (!b.far) {
      for (const j of [0, 1, 2, 3]) {
        const { span, along, dx, dz } = longSide(pane, j)
        const n = Math.floor(span / 4.1)
        for (let i = 0; i <= n; i++) {
          const p = along(0.01 + (0.98 * i) / n, 0.13)
          b.fin(p, p, 11, b.h, dx * 0.29, dz * 0.29, ice)
        }
      }
      b.stripe(pane, 154, 1.6, ice)
      b.stripe(pane, 211, 1.9, ice)
    }
  }
  b.word(r, 1.9, b.h - 7, 'fraser', 34, 6.8, 0.85)
  b.word(r, -1, b.h - 7, 'fraser', 34, 6.8, 0.85)
}

/** The map dates this site to construction. Preserve the interim height,
 * including a stylised tower crane, instead of anticipating 305 m. */
function skywaters(b: Tower) {
  const q = b.ring,
    a = 0.72,
    c = b.center
  b.lobby(b.base, b.plaza, 'site', 'mall', -0.7)
  for (const { height: h, points } of cbdWings(b.site.index)!) {
    const wing = clockwise(points)
    b.block(wing, b.plaza, h - 6, 'citi', zinc)
    b.block(inset(wing, 0.98), h - 6, h, 'garden', cream, 1)
  }
  b.block(q, b.plaza, 87, 'marine', cream)
  b.block(q, 87, 107, 'garden', zinc)
  const core = rect(c, 14, 41, a)
  b.block(core, 107, 126, 0xa9957d, cream)
  for (let i = 0; i < 4; i++) b.block(q, 107 + i * 4.3, 107.75 + i * 4.3, cream, zinc)
  if (!b.far)
    for (let i = 0; i < 4; i++) {
      const { along, span } = longSide(q, i)
      const n = Math.floor(span / 5)
      for (let j = 0; j < n; j++) b.box(along(j / n, -0.72), 1.2, 1.2, 107, 122, cream, white, a)
    }
  const golden = 0xffae17
  const mast: Pt = [-994, 1029],
    yaw = 0.29,
    at = frame(mast, yaw)
  b.box(mast, 3, 3, 118, 155, golden, cream, yaw)
  b.box(at(8, 0), 69, 2.4, 144, 146, golden, golden, yaw)
  b.box(at(-21.4, 0), 7, 2.65, 141, 145, steel, cream, yaw)
  b.box(at(2.7, 0), 3.1, 2.7, 141, 145, blue, cream, yaw)
  b.box(at(35, 0), 0.45, 0.45, 122, 144, dark, blue, yaw)
  b.box(at(35, 0), 1.95, 1.43, 121, 123, golden, cream, yaw)
  for (const x of [-19, 12, 34]) {
    const p = at(x, 0)
    for (const s of [-1, 1]) b.fin(p, mast, 146, 154, 0.66 * cos(yaw) * s, 0.66 * sin(yaw) * s, dark)
  }
  if (!b.far)
    for (let j = 0; j < 5; j++) {
      const a = at(-1.4, -1.6),
        c = at(1.4, -1.6)
      b.fin(a, c, 121 + j * 4.3, 125.3 + j * 4.3, 0.43 * cos(yaw), 0.43 * sin(yaw), bronze)
    }
}

/** The diagonal on Maybank Tower narrows towards the river end of the
 * crown. Each blue window ribbon wraps around into pale stone. */
function maybank(b: Tower) {
  const { h, plaza } = b
  b.lobby(b.base, plaza, 'may', 'marble', 1.15)
  const lower = b.ring
  const roof = clockwise([
    [-405.6, -114],
    [-389, -80],
    [-379, -85],
    [-376.5, -109.3],
    [-395, -119],
  ])
  const mid = lower.map((p, i) => line(p, roof[i], 0.35))
  const body = lower.map((p, i) => line(p, roof[i], 0.88))
  b.cap(lower, plaza, steel, true)
  b.walls(lower, mid, plaza, 85, 'cobalt', 13)
  b.walls(mid, body, 85, 155, 'cobalt', 14)
  b.walls(body, roof, 155, h, (_, a) => (cos(a - 1.28) > 0.1 ? cream : steel))
  b.cap(roof, b.h, 'silver')
  b.word(roof, 1.5, 161, 'may', 24, 6.2, 0.98)
  b.word(roof, -1.2, 161, 'may', 25, 6, 0.68)
  if (!b.far) {
    for (let i = 0; i < lower.length; i++) {
      const { dx, dz } = longSide(lower, i)
      const p = line(b.center, lower[i], 1.014),
        q = line(b.center, roof[i], 1.035)
      b.fin(p, q, plaza, 155, dx * 0.53, dz * 0.53, dark)
    }
  }
}

function bankOfChina(b: Tower) {
  const { plaza, ring: r, h, center: c } = b
  b.lobby(b.base, plaza, 'boc', 'marble', 0.84)
  // The 1953 riverfront building and its 1990s neighbour share an address.
  const old = wingAt(b)
  b.block(old, plaza, 60, 'ivory', cream)
  b.stripe(old, 58.5, 2.5, white)
  b.word(old, 2.7, 53, 'boc', 20, 4.2)
  b.block(r, plaza, h - 12, 'silver', cream)
  const cap = rect(c, 21.2, 21.8, -0.45, 2.4)
  b.cap(cap, h - 12, steel, true)
  b.block(cap, h - 12, h, white, 'silver')
  b.word(cap, 1.6, h - 7, 'boc', 19, 5, 0.86)
  b.word(cap, -1, h - 7, 'boc', 19, 5, 0.86)
  for (let i = 0; i < r.length; i++) {
    const { along, dx, dz, span } = longSide(r, i)
    const n = b.far ? 1 : Math.max(1, Math.floor(span / 3.85))
    for (let j = 0; j < n; j++) {
      const p = along((j + 0.52) / n, 0.13)
      b.fin(p, p, plaza, h - 12, dx * ((span / n) * 0.245), dz * ((span / n) * 0.245), white)
    }
  }
}

function myp(b: Tower) {
  const { h, plaza, ring: r } = b
  b.lobby(b.base, plaza, 'myp', 'mall', 1.66)
  const fold: Band = (_, a) => (cos(a - 1.56) > 0.47 ? 'jade' : cos(a + 0.46) > 0.86 ? 'garden' : 'marine')
  b.block(r, plaza, h - 7, fold, blue, 28)
  const chamfer = inset(r, 0.975)
  b.block(chamfer, h - 7, h, 'garden', 'planted')
  b.word(r, 1.66, h - 5, 'myp', 19, 6, 0.55)
  b.word(r, 0.03, h - 5, 'myp', 19, 6, 0.55)
  for (let i = 0; i < r.length; i++) {
    const { span, along, dx, dz } = longSide(r, i)
    if (span < 8) continue
    const p = along(0.043, 0.2)
    b.fin(p, p, plaza, h - 0.8, dx * 1.16, dz * 1.16, 0x85d4bb)
    if (!b.far) {
      const n = Math.round(span / 3.1)
      for (let j = 1; j <= n; j++) {
        const q = along((j - 0.5) / n, 0.16)
        b.fin(q, q, plaza, h - 8, dx * 0.14, dz * 0.14, 0x8acdb5)
      }
    }
  }
}

function sixBattery(b: Tower) {
  const { plaza, h, ring: r } = b
  b.lobby(b.base, plaza, 'six', 'mall', 1.18)
  const garden = wingAt(b)
  b.block(garden, plaza, 18, 'copper', roofGreen)
  if (!b.far) b.garden(inset(garden, 0.87), 18, 2.7)
  const long: Band = (j) => ([0, 3].includes(j) ? 'dusk' : 'copper')
  b.block(r, plaza, h - 6, long, 0x936457, 39)
  b.block(r, h - 6, h, 0x724a3e, 'service')
  b.word(r, 1.58, h - 9, 'cap', 27, 6.5, 0.64)
  b.word(r, -1.57, h - 9, 'cap', 27, 6.5, 0.64)
  for (let i = 0; i < r.length; i++) {
    const { span, along, dx, dz } = longSide(r, i)
    for (const t of [0.024, 0.976]) {
      const p = along(t, 0.18)
      b.fin(p, p, plaza, h, dx * 0.54, dz * 0.54, bronze)
    }
    if (!b.far && span > 25)
      for (let j = 0; j < 5; j++) {
        const p = along(0.14 + j * 0.18, 0.21)
        b.fin(p, p, plaza, h - 13, dx * 0.24, dz * 0.24, 0x7c5354)
      }
  }
  if (!b.far) for (let i = 0; i < 8; i++) b.stripe(r, 24 + i * 17.7, 0.93, 0x815040)
}

/** Recent recladding kept the square plate and added an outer veil. */
function singLand(b: Tower) {
  const r = rect(b.center, 40, 39.8, -0.664, 1.85)
  b.lobby(r, 8, 'land', 'marble', 0.912)
  b.block(r, 8, 194, 'ice', steel, 45)
  b.stripe(r, 126, 4.7, ice)
  const crown = rect(b.center, 39.3, 39.3, -0.664, 2.45)
  const hi = crown.map(([, z]) => b.h - (z - 6) * 0.11)
  hi[hi.indexOf(Math.max(...hi))] = b.h
  b.walls(r, crown, 194, hi, 'silver', 3)
  b.cap(crown, hi, 'silver')
  b.word(r, 1.76, 196, 'land', 30, 6.5, 0.75)
  b.word(r, -1.18, 196, 'land', 30, 6.5, 0.75)
  for (let i = 0; i < r.length; i += 2) {
    const { along, dx, dz } = longSide(r, i)
    for (const t of [0, 1]) {
      const p = along(t, 0.2)
      b.fin(p, p, 8, 195, dx * 0.68, dz * 0.68, ice)
    }
    if (!b.far)
      for (let j = 0; j < 8; j++) {
        const p = along((j + 0.5) / 8, 0.16)
        b.fin(p, p, 9, 191, dx * 0.18, dz * 0.18, 0x9dc8d3)
      }
  }
}

function rafflesQuay(b: Tower) {
  const t = b.site.index === 74463,
    h = b.h,
    r = b.ring
  b.lobby(r, 10.3, 'quay', 'mall', 1.9)
  const skin: Band = (_, dir) => (cos(dir - 1.13) > 0.66 ? 'marine' : t ? 'jade' : 'garden')
  b.block(r, 10.3, h - 4.5, skin, zinc, t ? 48 : 27)
  const cap = inset(r, 0.992)
  b.block(cap, h - 4.5, h, blue, 'service')
  for (let i = 0; i < r.length; i++) {
    const { along, span, dx, dz } = longSide(r, i)
    if (span < 10) continue
    for (const t of [0.017, 0.983]) {
      const p = along(t, 0.18)
      b.fin(p, p, 10.3, h, dx * 0.46, dz * 0.46, 0x9fb7b9)
    }
    if (!b.far)
      for (let j = 0; j < 4; j++) {
        const p = along((j + 0.5) * 0.25, 0.1)
        b.fin(p, p, 10.3, h - 14.33, dx * 0.31, dz * 0.31, 0x355367)
      }
  }
  if (t) {
    b.word(r, 1.13, h - 8.5, 'db', 30.4, 7.6, 0.62)
    b.word(r, -1.68, h - 8.5, 'db', 33, 7.6, 0.64)
    if (!b.far) for (const y of [85, 163]) b.stripe(r, y, 2.21, 0x395558)
  } else {
    b.word(r, 1.54, h - 8, 'quay', 35, 5, 0.54)
    b.stripe(r, 79, 2.7, steel)
  }
}

/** Broad terraced face on Raffles Place, a curved glass edge on the bay,
 * and a taper above the upper setback. */
function oceanFinancial(b: Tower) {
  const r = b.ring
  b.lobby(b.base, b.plaza, 'ofc', 'mall')
  const podium = wingAt(b)
  b.block(podium, b.plaza, 23, 'mall', roofGreen)
  if (!b.far) b.garden(inset(podium, 0.88), 23, 2.6, 5)
  b.block(r, b.plaza, 119, 'reef', ice, 21)
  const upper = clockwise([
    [-450, 195],
    [-464, 200],
    [-475, 206],
    [-479, 210],
    [-462, 242],
    [-448, 235],
    [-434, 226],
    [-420, 214],
    [-410, 202],
    [-406, 196],
    [-411, 188],
    [-424, 189],
    [-442, 192],
  ])
  const middle = inset(r, 0.975, [-429, 206])
  b.block(middle, 119, 195, 'reef', ice, 13)
  const shoulder = inset(upper, 0.985)
  b.cap(shoulder, 195, steel, true)
  b.block(shoulder, 195, 223, 'reef', ice, 5)
  const cap = inset(upper, 0.84, [-411, 194])
  const top = cap.map(([x, z]) => b.h - Math.max(0, (-x - 414) * 0.07 + (z - 192) * 0.08))
  top[top.indexOf(Math.max(...top))] = b.h
  b.walls(shoulder, cap, 223, top, 'ice', 4)
  b.cap(cap, top, 'solar')
  if (!b.far) {
    for (let i = 0; i < r.length; i++) {
      const { span, along, dx, dz } = longSide(r, i)
      const n = Math.max(1, Math.round(span / 5))
      for (let j = 0; j < n; j++) {
        const p = along((j + 0.5) / n, 0.12)
        b.fin(p, p, b.plaza, 119, 0.14 * dx, 0.14 * dz, ice)
      }
    }
    b.stripe(shoulder, 220, 1.12, ice)
    b.stripe(middle, 191.5, 1.3, ice)
    b.word(r, -1.13, 109, 'ofc', 38, 4.2, 0.31)
  }
  b.stripe(r, 112, 1.68, white)
  b.stripe(middle, 174, 2.12, white)
}

function ntuc(b: Tower) {
  const { h, ring: r } = b
  b.lobby(r, 9.5, 'ab', 'marble', 1.43)
  b.block(r, 9.5, h - 16, (_, dir) => (cos(dir - 1.43) > 0.36 ? 'black' : 'marine'), steel, 28)
  const a = 0.57,
    at = frame([-370, 300], a)
  const first = rect(at(18.4, -3), 21.7, 41.5, a)
  const second = rect(at(-21.5, 1), 21.3, 32, a)
  b.block(first, h - 16, h, 'black', 'service', 3)
  b.block(second, h - 16, h - 5, 'garden', 'planted', 2)
  b.word(first, 1.7, h - 7, 'ntuc', 19, 6, 0.58)
  b.word(second, -1.22, h - 12, 'ntuc', 19, 6, 0.58)
  for (let j = 0; j < r.length; j++) {
    const { span, along, dir, dx, dz } = longSide(r, j)
    if (span < 25) continue
    const height = cos(dir - 2.16) > 0.65 ? h - 14 : h - 16
    for (let k = 0; k < 2; k++) {
      const p = along(0.025 + 0.95 * k, 0.25)
      b.fin(p, p, 9.5, height, dx * 0.57, dz * 0.57, ice)
    }
    const line = along(0.5, 0.19)
    b.box(line, span * 0.53, 1.1, 54, 72, 0x1c384a, steel, dir)
    for (let k = 0; k < 4; k++) {
      const p = along(0.232 + (0.536 * k) / 3, 0.81)
      b.fin(p, p, 54, 72, dx * 0.47, dz * 0.47, cream)
    }
    if (!b.far) {
      for (let k = 0; k < 10; k++) {
        const p = along((k + 0.5) / 10, 0.16)
        b.fin(p, p, 9.5, height, dx * 0.22, dz * 0.22, steel)
      }
    }
  }
}

/** Each sail has its own curved plan and high point. The narrow tips face
 * the water and leave a distinct notch between the two buildings. */
function sail(b: Tower) {
  const { ring: r, h } = b,
    main = h === 245
  const tip: Pt = main ? [-312.9, 429.6] : [-321.7, 457.3]
  const d = r.map((p) => dist(tip, p)),
    max = Math.max(...d)
  const top = d.map((u) => h - (main ? 39 : 28) * Math.pow(u / max, 0.68))
  const shoulder = top.map((v) => v - 13.6)
  b.lobby(r, 7.6, 'sail', 'mall', 1.6)
  const accent: Band = (i, angle) => (cos(angle - 1.6) > 0.29 ? 'sail' : i % 3 ? 'ice' : 'silver')
  b.walls(r, r, 7.6, h * 0.72, accent, main ? 50 : 43)
  b.walls(r, r, h * 0.72, shoulder, accent, main ? 12 : 10)
  const cap = inset(r, 0.975)
  b.walls(r, cap, shoulder, top, 'silver', 4)
  b.cap(cap, top, ice)
  const tipIndex = d.indexOf(0)
  b.box(tip, 1.37, 1.38, 7.6, h, white, ice)
  for (let j = 0; j < r.length; j++) {
    const { span, along, dx, dz } = longSide(r, j)
    if (span < 5.2) continue
    const start = top[j],
      end = top[(j + 1) % top.length]
    const n = b.far ? 1 : Math.max(1, Math.round(span / 4.8))
    for (let k = 0; k < n; k++) {
      const pos = along(k / n, 0.11)
      const width = j === tipIndex ? 0.53 : 0.29
      b.fin(pos, pos, 7.6, lerp(start, end, k / n) - 0.84, dx * width, dz * width, ice)
    }
  }
  if (!b.far) {
    for (const frac of [0.19, 0.34, 0.61, 0.779]) b.stripe(r, h * frac, 1.24, 0x96b3c2, 1.014)
    const j = main ? 6 : 4
    const { along, dx, dz } = longSide(r, j)
    const p = along(0.3, 0.48)
    b.fin(p, p, 13, top[j] - 9, dx * 1.35, dz * 1.35, 0x324f6b)
  }
}

/** Ex-Hitachi Tower. Horizontal white rails run around the rounded end. */
function collyer(b: Tower) {
  const { ring: r, h, plaza } = b
  b.lobby(b.base, plaza, 'collyer', 'mall', 1.86)
  const wing = wingAt(b)
  b.block(wing, plaza, 70, 'steel', zinc)
  b.block(r, plaza, 158, 'blue', 0x68899c, 33)
  const roof = inset(r, 0.955)
  b.block(roof, 158, 166, 'black', ice)
  for (const hi of b.far ? [57, 139] : [57, 97, 139, 157, 164]) b.stripe(r, hi, 1.54, white, 1.038)
  const mast: Pt = [-384.5, 104]
  b.block(ellipse(mast, 9.1, 9.1, 8), 166, 168, steel, ice)
  b.box(mast, 0.76, 0.76, 168, h, steel, cream)
  b.box(mast, 1.89, 1.89, h - 2, h - 0.7, cream, steel)
  if (!b.far) {
    for (let j = 0; j < r.length; j++) {
      const { span, dx, dz, along } = longSide(r, j)
      if (span < 8) continue
      const p = along(0.09, 0.26)
      b.fin(p, p, plaza, 164, dx * 0.42, dz * 0.42, white)
      for (let i = 0; i < 31; i++) {
        const y = 20 + i * 4.3
        b.box(along(0.22, 0.24), span * 0.66, 0.47, y, y + 0.67, ice, ice, Math.atan2(dz, dx))
      }
    }
  }
  b.word(r, 1.61, 153, 'collyer', 18, 3.4, 0.86)
}

function oue(b: Tower) {
  const { ring: r, h } = b
  b.lobby(r, 12.8, 'oue', 'mall')
  b.block(r, 12.8, h - 12, 'dusk', dark, 15)
  b.block(inset(r, 0.66), h - 12, h - 2, 'black', steel)
  const roof = inset(r, 0.984)
  b.block(roof, h - 1.7, h, dark, 'service')
  b.cap(roof, h - 1.7, steel, true)
  for (let j = 0; j < r.length; j++) {
    const { span, along } = longSide(r, j)
    const n = Math.ceil(span / (b.far ? 16 : 7.3))
    for (let k = 0; k < n; k++) b.box(along(k / n, -0.68), 0.81, 0.81, h - 12, h - 1.7, steel, ice)
  }
  b.word(r, 1.7, h - 9, 'oue', 17, 7.3, 0.61)
  b.word(r, -1.32, h - 9, 'oue', 17, 7.3, 0.61)
  if (!b.far) {
    b.garden(inset(r, 0.88), h - 12, 1.9)
    for (let j = 0; j < 12; j++) b.stripe(r, 18 + 5.37 * j, 0.67, 0x526681, 1.005)
  }
}

/** Glass blue prisms by the bay. The profiles stay legible from the
 * SkyPark, while each office address gets a different nameplate. */
function mbfcOne(b: Tower) {
  const { ring: r, h } = b
  b.lobby(r, 10, 'mbfc', 'marble', 0.75)
  const p = frame([-199, 533], 0.35)
  b.block(r, 10, 149, 'blue', steel, 31)
  const terrace = inset(r, 0.952)
  b.block(terrace, 149, 152, 0x17354e, steel)
  b.word(r, 0.48, 150, 'brewery', 16, 2.8, 0.33)
  for (const i of [0, 2, 4]) {
    const { along, span } = longSide(r, i)
    const n = b.far ? 1 : Math.floor(span / 8)
    for (let j = 0; j < n; j++) b.shrub(along((j + 0.5) / n, -0.41), 149, 2.4, 2.8, 0x66a937)
  }
  const crown = [p(-16, -26), p(26, -26), p(26, 17), p(10, 27), p(-16, 27)]
  b.block(crown, 152, 166, 'electric', blue, 3)
  const top = [173, h, 181, 173, 172]
  b.walls(crown, crown, 166, top, 'blue', 3)
  b.cap(crown, top, 'service')
  b.plaque(crown[0], crown[1], 171, 'sc', 34, 7.6, 0.53, 0.54)
  b.plaque(crown[1], crown[2], 177, 'sc', 32, 8.3, 0.53, 0.49)
  if (!b.far) {
    const wing = [p(-24, -22), p(-17, -22), p(-17, 28), p(-24, 28)]
    b.block(wing, 152, 160, 'black', zinc)
    b.stripe(r, 103, 1.99, 0x476a91)
    b.stripe(r, 147, 1.81, zinc)
    for (let i = 0; i < r.length; i++) {
      const { along, dx, dz } = longSide(r, i)
      const q = along(0.02, 0.16)
      b.fin(q, q, 10, 149, 0.51 * dx, 0.51 * dz, 0x1f426b)
    }
  }
}

function mbfcTwo(b: Tower) {
  const { ring: r, h } = b
  b.lobby(r, 11.3, 'mbfc', 'mall', 0.56)
  b.block(r, 11.3, h - 14, (j) => (j % 2 === 0 ? 'electric' : 'blue'), 0x537db3, 47)
  b.block(inset(r, 0.988), h - 14, h, 'blue', 'service', 3)
  for (let i = 0; i < 4; i++) {
    const { along, span, dx, dz } = longSide(r, i)
    for (const t of [0.02, 0.98]) {
      const p = along(t, 0.22)
      b.fin(p, p, 11.3, h, dx * 0.71, dz * 0.71, 0x203862)
    }
    if (!b.far)
      for (let j = 0; j < 7; j++) {
        const p = along((j + 0.5) / 7, 0.15)
        b.fin(p, p, 11.3, h - 12, dx * 0.21, dz * 0.21, 0x50689d)
      }
    if (span > 42) b.plaque(r[i], r[(i + 1) % 4], h - 8, 'hsbc', 24.4, 8.8, 0.3)
  }
  for (const y of [94, 165, 228]) b.stripe(r, y, 2.04, 0x1d3158)
}

function mbfcThree(b: Tower) {
  const { h, ring: r } = b
  b.lobby(r, 10, 'mbfc', 'mall', 0.82)
  // Four interlocking prisms from MBFC 3's mapped parts.
  const panels = [
    [
      clockwise([
        [-162, 659],
        [-140, 662],
        [-137, 644],
        [-160, 641],
      ]),
      218,
      'electric',
    ],
    [
      clockwise([
        [-181, 678],
        [-184, 696],
        [-145, 701],
        [-140, 662],
        [-162, 659],
        [-165, 680],
      ]),
      238,
      'blue',
    ],
    [
      clockwise([
        [-183, 690],
        [-181, 678],
        [-198, 676],
        [-200, 688],
      ]),
      218,
      'dusk',
    ],
    [
      clockwise([
        [-206, 675],
        [-165, 680],
        [-160, 641],
        [-200, 636],
      ]),
      h,
      'blue',
    ],
  ] as const
  for (const [ring, y, skin] of panels) {
    b.block(ring, 10, y - 11.8, skin, 0x7e9ec1, 44)
    b.block(ring, y - 11.8, y, 'electric', 'service', 2)
    b.stripe(ring, y - 1.2, 1.2, 0x446188)
    if (!b.far) {
      for (let j = 0; j < ring.length; j++) {
        const { along, dx, dz } = longSide(ring, j)
        const p = along(0.025, 0.21)
        b.fin(p, p, 10, y, dx * 0.45, dz * 0.45, 0x243966)
      }
      for (const frac of [0.34, 0.54, 0.81]) b.stripe(ring, frac * y, 1.66, 0x3c5989)
    }
  }
  b.word(panels[3][0], 0.134, h - 7.2, 'dbs', 24, 8.3, 0.67)
  b.word(panels[1][0], 1.74, h - 8.2, 'dbs', 25, 8.5, 0.67)
  b.word(panels[1][0], -2.85, h - 8.2, 'dbs', 20, 8.3, 0.67)
}

function marinaHomes(b: Tower) {
  const { ring: r, h, center: c } = b,
    home = b.site.index === 74495
  b.lobby(r, 7.2, home ? 'beds' : 'suites', 'mall', 1.26)
  const skin: Band = (_, a) => (cos(a - 1.52) > 0.61 ? (home ? 'electric' : 'ice') : home ? 'sail' : 'black')
  const slab = inset(r, 0.98)
  b.block(slab, 7.2, 202, skin, 0x2a4d64, home ? 60 : 62)
  const t = r.map(([x, z]) => h - (home ? (z - 566) * 0.29 : (-x - 398) * 0.46))
  t[t.indexOf(Math.max(...t))] = h
  b.walls(slab, r, 202, t, home ? 'ice' : 'electric', 5)
  b.cap(r, t, 'service')
  const n = b.far ? 4 : home ? 20 : 22
  for (let j = 0; j < r.length; j++) {
    const { span, along, dir, dx, dz } = longSide(r, j)
    if (span < 10) continue
    const p = along(0.04, 0.11)
    b.fin(p, p, 7.2, t[j], dx * 0.48, dz * 0.48, home ? ice : 0x778daf)
    if (cos(dir - 1.43) < 0.17) continue
    const fraction = home ? 0.76 : 0.87
    const v = along(0.5, 0.18),
      x = span * dx * fraction * 0.5,
      z = span * dz * fraction * 0.5
    for (let k = 0; k < n; k++) {
      const y = 16.3 + k * (181 / n)
      b.fin(v, v, y, y + (b.far ? 1.83 : 0.96), x, z, ice)
    }
  }
  if (!b.far) {
    const deck = rect(c, 11.8, 11.4, 0.26)
    b.block(deck, 202, 213, dark, zinc)
    b.stripe(r, 80, 2.38, home ? steel : zinc)
    b.stripe(r, 153, 2.11, home ? steel : zinc)
  }
}

/** The two office blocks face one another over the Green Heart. Flatten
 * tiny recesses at the podium. Preserve the curved terraces facing inward. */
function marinaOne(b: Tower) {
  const a = 0.555
  const base = clockwise([
    [-383, 925],
    [-366, 896],
    [-366, 892],
    [-376, 863],
    [-376, 855],
    [-356, 819],
    [-308, 805],
    [-292, 779],
    [-341, 749],
    [-353, 760],
    [-372, 756],
    [-440, 864],
    [-434, 870],
    [-445, 881],
    [-432, 895],
  ])
  b.lobby(base, 11, 'marina', 'mall', 0.46)
  b.block(inset(base, 0.989), 11, 31.4, 'black', roofGreen)
  for (const body of [b.ring, wingAt(b)]) {
    const c = centroid(body)
    b.block(body, 31.4, 185, 'garden', roofGreen, 29)
    b.block(inset(body, 0.943), 185, 207, 'black', zinc, 3)
    const crown = inset(body, 0.748)
    b.block(crown, 207, 215, 'marine', 0x739492)
    b.box(c, 1.86, 1.86, 215, b.h, steel, ice, a)
    b.word(body, 1.1, 177, 'marina', 29, 6.8, 0.75)
    for (let i = 0; i < body.length; i++) {
      const { along, span, dx, dz } = longSide(body, i)
      const n = b.far ? 1 : Math.max(1, Math.round(span / 5.6))
      for (let j = 0; j < n; j++) {
        const p = along((j + 0.5) / n, 0.26)
        b.fin(p, p, 31.4, 183, dx * 0.32, dz * 0.32, 0x9cab96)
      }
    }
    const levels = b.far ? 2 : 5
    for (let i = 0; i < levels; i++) b.stripe(body, 55 + (i * 106) / levels, 1.16, 0xb39570)
    if (!b.far) {
      b.garden(inset(body, 0.952), 185, 3, 7.4)
      b.roofUnits(crown, 215, a, 17)
    }
  }
  const c: Pt = [-385, 823]
  for (let i = 0; i < 3; i++) {
    const radius = 30 - 6 * i
    const ring = ellipse(c, radius * 0.61, radius, 12, a)
    b.block(ring, 31.4 + 2.4 * i, 33.8 + 2.4 * i, 0xb08667, roofGreen)
    b.garden(inset(ring, 0.94), 33.8 + 2.4 * i, 3 + i, 5.6)
  }
}

function ioi(b: Tower) {
  const { ring: r, h, plaza } = b
  const east = wingAt(b)
  b.lobby(b.base, plaza, 'ioi', 'mall', 0.77)
  const park = rect([-496, 567], 122, 17, 0.571, 3)
  b.block(park, plaza, plaza + 1.6, zinc, roofGreen)
  b.garden(inset(park, 0.95), plaza + 1.64, 4.1, 6)
  b.block(east, plaza, 79, 'marine', 'planted', 10)
  b.stripe(east, 77, 2.3, 0x9aab96)
  if (!b.far) b.garden(inset(east, 0.91), 79, 3.4, 7)
  b.block(r, plaza, 116, 'jade', roofGreen, 18)
  b.block(inset(r, 0.82), 116, 124, 'black', zinc)
  b.block(r, 124, h - 13, 'marine', roofGreen, 25)
  b.cap(r, 124, steel, true)
  const upper = inset(r, 0.96)
  b.block(upper, h - 13, h, 'ice', 'service', 2)
  b.word(upper, 1.23, h - 6, 'ioi', 26, 9.4, 1.25)
  b.word(upper, -1.48, h - 6, 'ioi', 26, 9.4, 1.25)
  b.garden(inset(r, 0.933), 116, 3.22, 5.6)
  for (let j = 0; j < r.length; j++) {
    const { span, along, dx, dz } = longSide(r, j)
    if (span < 12) continue
    for (const t of [0.03, 0.97]) {
      const p = along(t, 0.13)
      b.fin(p, p, plaza, h - 13, 0.78 * dx, 0.78 * dz, 0x9dc2c7)
    }
  }
}
/** Two recessed terraces interrupt the bank of horizontal sunshades.
 * The east end of the podium opens out under a branching glass canopy. */
function keppel(b: Tower) {
  const { ring: r, plaza, h } = b
  b.lobby(b.base, plaza, 'keppel', 'mall', 1.75)
  b.block(r, plaza, 29, 'silver', roofGreen, 3)
  for (const [y, top, levels] of [
    [29, 101, 11],
    [101, 191, 14],
  ]) {
    b.block(inset(r, 0.754), y, y + 11, 'amber', steel, 2)
    b.garden(inset(r, 0.94), y, 2.6, 8.4)
    b.cap(r, y + 11, ice, true)
    b.block(r, y + 11, top, 'citi', steel, levels)
    if (!b.far) {
      const step = (top - y - 11) / levels
      for (let i = 0; i < levels; i += 2) b.stripe(r, y + 11 + i * step, 0.49, ice, 1.025)
    }
  }
  const pitch = r.map(([x, z]) => h - 0.146 * (-1530 - x) + 0.084 * (1195 - z))
  const rise = h - Math.max(...pitch)
  b.block(
    r,
    191,
    pitch.map((y) => y + rise),
    'ice',
    'solar',
    2,
  )
  b.word(r, 1.98, 195.4, 'keppel', 26, 6.7, 0.44)
  b.word(r, -1.15, 195.4, 'keppel', 26, 6.7, 0.44)
  const canopy = clockwise([
    [-1531, 1150],
    [-1462, 1164],
    [-1475, 1192],
    [-1548, 1193],
  ])
  b.block(canopy, 22.7, 24.1, ice, 0x83d4d8)
  if (!b.far) {
    for (let i = 1; i < 11; i++) {
      const t = i / 11
      const a = line(canopy[0], canopy[1], t),
        q = line(canopy[3], canopy[2], t)
      b.quad(
        [a[0] - 0.25, 24.22, a[1]],
        [q[0] - 0.25, 24.22, q[1]],
        [q[0] + 0.25, 24.22, q[1]],
        [a[0] + 0.25, 24.22, a[1]],
        ice,
      )
    }
  }
  b.cap(canopy, 22.7, 0x99c3c6, true)
  for (const x of [-1528, -1507, -1485]) {
    b.box([x, 1177], 1.16, 1.16, plaza, 17, white)
    for (const d of [-1, 1]) b.fin([x, 1177], [x + 9 * d, 1177], 16.9, 22.75, 0.83, 0, white)
  }
}

/** The Anson Road proposal narrows to three wings above a broad terrace.
 * The setbacks follow the mapped building parts at 73.5, 115.5 and 162 m. */
function newport(b: Tower) {
  const { plaza, h, ring: r } = b
  b.lobby(b.base, plaza, 'newport', 'mall', 2.12)
  const upper = clockwise([
    [-1400, 1296],
    [-1409, 1294],
    [-1414, 1319],
    [-1405, 1321],
    [-1404, 1319],
    [-1400, 1323],
    [-1402, 1325],
    [-1396, 1331],
    [-1367, 1300],
    [-1374, 1294],
    [-1376, 1297],
    [-1379, 1295],
    [-1379, 1293],
    [-1372, 1293],
    [-1373, 1284],
    [-1398, 1285],
    [-1397, 1294],
    [-1395, 1294],
    [-1400, 1300],
  ])
  const skin: Band = (_, a) => (cos(a - 2.2) > 0.75 ? 'sail' : 'electric')
  b.block(r, plaza, 73.5, skin, roofGreen, 11)
  for (const [y, hi] of [
    [73.5, 115.5],
    [115.5, 162],
  ]) {
    b.block(inset(r, 0.8), y, y + 5, 'black', steel, 1)
    if (!b.far) b.garden(inset(r, 0.95), y, 1.65, 8)
    b.cap(r, y + 5, steel, true)
    b.block(r, y + 5, hi, skin, roofGreen, 11)
  }
  b.block(upper, 162, h - 0.6, 'ice', 'planted', 13)
  b.box([-1385, 1313], 29.3, 6.2, h - 0.6, h, white, 0x3fd8e6, -0.82)
  if (!b.far) {
    b.box([-1355, 1305], 33, 12, plaza, plaza + 0.6, bronze, roofGreen, -0.19)
    for (let i = 0; i < 6; i++) b.shrub([-1369 + 5.6 * i, 1306 - 1.1 * i], plaza + 0.6, 4.4, 6, 0x85ae3b)
    for (let j = 0; j < r.length; j++) {
      const { along, span, dx, dz } = longSide(r, j)
      if (span < 10) continue
      for (let t = 0.09; t < 0.99; t += 0.21) {
        const p = along(t, 0.19)
        b.fin(p, p, plaza, 162, dx * 0.42, dz * 0.42, 0xe1b888)
      }
    }
  }
  b.word(r, 2.35, 157, 'newport', 31, 5.1, 0.64)
}

/** The paired SGX towers and their shared, three-storey glass gallery.
 * Use an original ribbon of warm and cool tiles for the long art wall. */
function exchange(b: Tower) {
  const { base, h, plaza } = b
  b.lobby(base, plaza, 'sgx', 'mall', 2.124)
  for (const r of [b.ring, wingAt(b)]) {
    b.block(r, plaza, 172, 'silver', 'silver', 34)
    b.block(inset(r, 0.82), 172, h - 5, 'black', 'service', 2)
    b.block(inset(r, 0.67), h - 5, h, 'ice', 'solar', 1)
    b.word(r, 2.123, 163, 'sgx', 10, 5, 0.55)
    if (b.far) continue
    b.stripe(r, 170, 1.95, ice)
    for (let j = 0; j < r.length; j++) {
      const { span, dir, along, dx, dz } = longSide(r, j)
      if (span < 8 || cos(dir - 2.123) < 0.68) continue
      const n = Math.round(span / 2.8)
      for (let i = 0; i < n; i++) {
        const p = along((i + 0.33) / n, 0.18)
        b.fin(p, p, plaza, 158.3, 0.38 * dz, -0.38 * dx, ice)
      }
    }
  }
  if (b.far) return
  const wall = base
    .map((p, i) => edge(p, base[(i + 1) % base.length]))
    .sort((a, b) => cos(b.dir - 2.123) - cos(a.dir - 2.123))[0]
  const { span, dir, along } = wall
  const mural = [0xe57433, 0xa33738, 0xebbe43, 0x92355a, 0x2c8794, 0x325490, 0x7eb6c1, 0x175c83]
  for (let i = 0; i < 48; i++) {
    const point = (j: number, y: number): [number, number, number] => {
      const [x, z] = along(0.5 + ((j - 24) * 2.5) / span, 0.12)
      return [x, y, z]
    }
    const k = Math.floor(3.5 + 3.4 * sin(i * 0.39))
    b.triangle(point(i, 7.84), point(i + 1, 10.76), point(i + 1, 7.84), mural[k])
    b.triangle(point(i, 7.84), point(i, 10.76), point(i + 1, 10.76), mural[(k + 1 + (i % 4)) % 8])
  }
  b.box(along(0.5, 0.36), span - 0.75, 1.27, 7.42, 7.76, zinc, white, dir)
  for (let i = 1; i < 28; i++) {
    if (Math.abs(i - 14) < 2) continue
    b.box(along(i / 28, 0.16), 0.53, 0.44, 0, 7.42, ice, ice, dir)
    if (i % 3) continue
    b.box(along((i + 0.5) / 28, 0.5), 3.94, 0.91, 0, 0.61, steel, dark, dir)
    for (const j of [0.31, 0.5, 0.69])
      b.shrub(along((i + j) / 28, 0.5), 0.61, 1.48, 1.12 + b.random() * 0.49, j === 0.5 ? 0x5f9226 : 0x88b93c)
  }
}
function shentonHouse(b: Tower) {
  const { ring: r, plaza, base, h } = b
  b.lobby(base, 6, 'shouse', 'marble', -1.02)
  b.block(base, 6, plaza, 'granite', 'service', 2)
  b.block(r, plaza, h - 3, 'concrete', 'silver', 22)
  b.block(inset(r, 0.68), h - 3, h, 0xe1bc8e, 'service')
  b.word(r, -1.02, h - 6, 'shouse', 28, 3)
  if (b.far) return
  for (const y of [6, 9.75, 13.5]) b.stripe(base, y, 0.53, 0xffdda6)
  for (let j = 0; j < r.length; j++) {
    const { span, along, dir } = longSide(r, j)
    if (span < 9) continue
    const n = Math.ceil(span / 4.4)
    for (let k = 0; k < n; k++)
      b.box(along((k + 0.5) / n, 0.15), 0.63, 0.74, plaza, h - 8, k % 3 ? 0xffdfa9 : 0xd28d59, cream, dir)
  }
}
/** The high residential slab at number 5 shares its podium with UIC.
 * Project the hexagonal sun shades as folded fins along the two long faces. */
function fiveShenton(b: Tower) {
  const { ring: r, base, plaza, h } = b
  const uic = wingAt(b)
  b.lobby(base, 7.3, 'vfive', 'mall', -1.02)
  b.block(base, 7.3, plaza, 'jade', 'planted', 5)
  b.block(uic, plaza, 120, 'garden', 'solar', 23)
  b.block(inset(uic, 0.82), 120, 123, 'black', 'service')
  b.block(r, plaza, 228, 'sail', 'planted', 54)
  b.block(inset(r, 0.81), 228, h, 'silver', 'solar', 2)
  b.word(r, -1.015, 222, 'vfive', 16, 3.3)
  if (b.far) return
  b.stripe(base, 19, 1.2, cream)
  for (const y of [75, 132, 193]) {
    b.stripe(r, y, 2.6, dark)
    b.stripe(r, y - 0.7, 0.73, ice, 1.053)
  }
  const slabs = r.map((p, i) => edge(p, r[(i + 1) % r.length])).sort((a, b) => b.span - a.span)
  for (const { along, span, dx, dz } of slabs.slice(0, 2)) {
    const n = Math.round(span / 8)
    for (let k = 0; k < n; k++) {
      let from = along(k / n, 0.19)
      for (let j = 0; j < 26; j++) {
        const y = plaza + 7.61 * j
        const to = along((k + ((k + j) % 2 ? 0.63 : 0)) / n, 1.06)
        b.fin(from, to, y, y + 7.61, dx * 0.49, dz * 0.49, j % 4 === 0 ? cream : white)
        from = to
      }
    }
  }
  for (const y of [56, 89, 118]) b.stripe(uic, y, 1.1, ice)
  const pool = rect([-751, 844], 19, 6, -1.02, 1)
  b.block(pool, plaza, plaza + 0.4, cream, 0x48cdd7)
}
function downtown(b: Tower) {
  const { base, ring: r, plaza, h } = b
  const two = wingAt(b)
  b.lobby(base, 7.4, 'oue', 'mall', 2.12)
  b.block(base, 7.4, plaza, 'copper', 'planted', 7)
  b.block(two, plaza, 146, 'granite', 'service', 29)
  b.block(inset(two, 0.73), 146, 150, bronze, 'solar')
  b.block(r, plaza, 183, 'granite', 'silver', 37)
  b.block(inset(r, 0.65), 183, h, 'black', 'service', 4)
  b.word(r, 2.12, 176, 'oue', 12, 5)
  for (const y of [80, 123, 166]) b.stripe(r, y, 4, dark, 1.09)
  if (b.far) return
  for (const tower of [r, two]) {
    for (let j = 0; j < tower.length; j++) {
      const { along, dir, span } = longSide(tower, j)
      const n = Math.round(span / 7.3)
      for (let k = 0; k < n; k++)
        b.box(along((k + 0.25) / n, 0.36), 1.73, 1.08, plaza, tower === r ? 171 : 146, 0xc0997e, cream, dir)
    }
  }
  for (const y of [7, 16, 25, 37]) b.stripe(base, y, 1.48, 0xe0b782)
}
function robinson(b: Tower) {
  const { ring: r, h } = b
  const corner = b.site.index === 71393
  const point = b.site.index === 71397
  const skin = corner ? 'black' : point ? 'jade' : 'blue'
  const trim = corner ? 0x8eaa92 : point ? 0x79787d : 0xbdc4c5
  const sign = corner ? 'afro' : 'robin'
  b.lobby(r, 8, sign, 'mall', -1.02)
  b.block(r, 8, h - 4, skin, 'silver', corner ? 15 : point ? 20 : 19)
  b.block(inset(r, corner ? 0.75 : 0.93), h - 4, h, trim, 'solar')
  b.word(r, -1.02, h - 2, sign, 15, 2.2, 0.36)
  if (b.far) return
  for (let j = 0; j < r.length; j++) {
    const { span, dir, along } = longSide(r, j)
    if (span < 8) continue
    const n = Math.ceil(span / (corner ? 4.4 : point ? 8 : 5.6))
    for (let i = 0; i < n; i++)
      b.box(along((i + 0.5) / n, 0.18), point ? 1.9 : 0.52, 0.7, 8, h - 4, trim, white, dir)
  }
  if (corner) b.garden(inset(r, 1.005), 8, 0.98, 4.6)
  else for (const y of point ? [28, 47, 66] : [10, h - 6]) b.stripe(r, y, 1.5, trim)
}

const recipes: Record<number, (b: Tower) => void> = {
  71393: robinson,
  71397: robinson,
  71403: robinson,
  71404: downtown,
  71484: fiveShenton,
  71488: shentonHouse,
  71394: exchange,
  70764: uob,
  71018: uob,
  70766: ocbc,
  71088: (b) => raffles(b, true),
  71375: (b) => raffles(b, false),
  71092: republic,
  71373: capGreen,
  71383: spring,
  71396: capital,
  68360: guoco,
  68359: oasia,
  71480: shenton,
  71481: shenton,
  71482: asiaSquare,
  71483: asiaSquare,
  71489: frasers,
  71501: skywaters,
  74438: maybank,
  74439: bankOfChina,
  74440: myp,
  74441: sixBattery,
  74451: singLand,
  74463: rafflesQuay,
  74464: oceanFinancial,
  74465: rafflesQuay,
  74466: ntuc,
  74476: sail,
  74477: sail,
  74481: collyer,
  74486: oue,
  74492: mbfcOne,
  74493: mbfcThree,
  74494: mbfcTwo,
  74495: marinaHomes,
  74500: marinaHomes,
  74501: marinaOne,
  74514: ioi,
  68415: keppel,
  68416: newport,
}
export function makeTower(site: CbdTower, far: boolean) {
  const shape = new Tower(site, far)
  recipes[site.index](shape)
  return shape.finish()
}
