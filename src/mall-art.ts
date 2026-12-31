// Model each site in metres, relative to the centre in sky.bin. World
// colliders, the collection and cargo all use the same upper sections.
import * as T from 'three'
import { Art, cream, gem, gold, ink, polygon, white } from './art'
import { centroid, inPoly, type Pt } from './geo'
import { Batch } from './landmarks'
import { malls, type Mall } from './malls'
import { edge, lowerFloor, type Edge } from './passage-art'
import type { Passage } from './passages'
import { MallArt } from './mall-letters'
import { addOrchardLights } from './swarm/orchard-lights'

const steel = 0x96b1bd,
  dark = 0x17354a
type V = [number, number, number]
function frame(e: Edge) {
  return (x: number, y: number, z: number): V => [e.x + e.c * x + e.s * z, y, e.z - e.s * x + e.c * z]
}
function boundary(a: Art, m: Mall, points: Pt[]) {
  return points.map(([u, v], i) => {
    const [r, t] = points[(i + 1) % points.length]
    return edge(a, u - m.x, v - m.z, r - m.x, t - m.z)
  })
}
function lid(a: Art, m: Mall, points: Pt[], height: number, tone: number) {
  const g = polygon(points.flatMap(([x, z]) => [x - m.x, z - m.z]))
  a.add(g, tone, 0, height, 0)
  g.dispose()
}
function sapling(a: Art, e: Edge, at: number, y: number, size: number) {
  const [x, , z] = frame(e)(at, y, -2)
  a.box(0x805433, x, y + size * 0.46, z, 0.21, size, 0.21)
  a.add(gem, 0x548f39, x, y + size, z, size * 1.3, size * 0.92, size)
  a.add(gem, 0x9bc83d, x - 0.16, y + size * 1.35, z, size * 0.78, size * 0.56, size * 0.76)
}

// Recessed ground floor behind bright blades. A measured passage already
// supplies its own walls, shop windows and columns, so leave the opening free.
function lobby(e: Edge, m: Mall, low: number, far: boolean) {
  const { w, strip, bar } = e
  if (w < 0.18) return
  if (!low) {
    strip(m.glass, 0, 0, w, 4.4, 0.037)
    strip(dark, 0, 0, w, 0.28, 0.054)
    strip(steel, 0, 3.39, w, 0.15, 0.061)
    if (!far && w > 2.8) {
      const n = Math.ceil(w / 3.22),
        step = w / n
      for (let j = 0; j < n; j++) {
        const u = j * step
        strip(j % 4 === 0 ? 0xe8bd79 : 0x4d8b9c, u + 0.14, 0.32, step - 0.3, 2.99, 0.055)
        strip(j % 4 === 0 ? 0xfbda9e : 0x74babc, u + 0.14, 1.11, step - 0.3, 0.22, 0.064)
        strip(0x34536a, u, 0, 0.122, 3.46, 0.09)
        if (j % 3 === 0) bar(cream, u, 0, 0.33, 4.32, 0.48, 0.06)
      }
    }
  }
  const y = Math.max(low + 0.04, 4.1)
  bar(dark, 0, y, w, 0.24, 1.37, 0.41)
  bar(m.accent, 0, y + 0.21, w, 0.19, 1.58, 0.4)
  if (!far) bar(white, 0, y + 0.052, w, 0.055, 1.62, 0.4)
}

function panels(e: Edge, m: Mall, y: number, top: number, far: boolean) {
  const { strip, w, bar } = e,
    height = top - y
  if (height < 0.4 || w < 0.48) return
  const rows = Math.max(1, Math.round(height / 4.3)),
    step = height / rows
  if (far) {
    strip(m.glass, 0, y + 0.19 * height, w, 0.56 * height, 0.075)
    strip(m.accent, 0, y + 0.12 * height, w, 0.067 * height, 0.08)
    return
  }
  const n = Math.ceil(w / 3.35),
    pitch = w / n
  for (let k = 0; k < rows; k++) {
    strip(m.glass, 0, y + k * step + 0.09 * step, w, step * 0.74, 0.052)
    strip(k % 2 ? 0x618e9f : 0x517f93, 0, y + k * step + 0.38 * step, w, step * 0.43, 0.06)
    strip(0xa8c7c8, 0, y + k * step + 0.48 * step, w, 0.09, 0.069)
    if (w > 2.5) bar(m.accent, 0, y + (k + 0.86) * step, w, 0.17, 0.41, 0.052)
  }
  for (let j = 1; j < n; j++) {
    const u = j * pitch
    strip(j % 4 ? steel : m.wall, u - 0.08, y, 0.19, height, 0.082)
    if (j % 4 === 0) bar(m.wall, u - 0.2, y, 0.4, height, 0.47, 0.112)
  }
}

// Triangles folded out from the wall catch different bands of sun. The
// relief is a shallow diamond on a darker carrier between two pale rims.
function facets(b: Batch, e: Edge, y: number, h: number, far: boolean, blue = false) {
  const { w } = e,
    point = frame(e)
  if (w < 0.65) return
  const rows = far ? 2 : Math.max(2, Math.round(h / 3.35)),
    n = Math.max(1, Math.round(w / (far ? 7.6 : 4.52)))
  const dy = h / rows,
    dx = w / n
  const hues = blue
    ? [0xb9f0f9, 0x4388c0, 0x1661af, 0x429bca, 0x94d3fc]
    : [0xfffcee, 0xd9dcd8, 0xa7b4bd, 0xcbd7dc, 0xe3ece3]
  for (let row = 0; row < rows; row++) {
    for (let j = 0; j < n; j++) {
      const u = j * dx,
        v = y + row * dy
      const corners = [
        point(u, v, 0.16),
        point(u + dx, v, 0.16),
        point(u + dx, v + dy, 0.16),
        point(u, v + dy, 0.16),
      ]
      const peak = point(u + dx * (row % 2 ? 0.64 : 0.36), v + dy * 0.49, 0.42 + ((row + j) % 4) * 0.14)
      for (let k = 0; k < 4; k++)
        b.tri(corners[k], corners[(k + 1) % 4], peak, hues[[2, 1, 0, (row + j) % 2 ? 3 : 4][k]])
      if (!far && !blue && (row + 2 * j) % 4 === 2) {
        b.tri(
          point(u + dx * 0.08, v + 0.12, 0.3),
          point(u + dx * 0.23, v + 0.12, 0.3),
          point(u + dx * 0.11, v + 0.35, 0.31),
          0x506773,
        )
      }
    }
  }
}
function bugis(a: Art, b: Batch, e: Edge, j: number, m: Mall, far: boolean) {
  const { strip, w, bar } = e,
    top = m.podium
  const back = j >= 6 && j <= 8
  strip(dark, 0, 4, w, top - 4, 0.035)
  if (back) {
    for (let k = 0; k < 4; k++) {
      strip(k % 2 ? 0xff6427 : 0xf56a14, 0, 4.52 + k * 4.8, w, 4.41, 0.12)
      strip(0xfc9131, 0, 5.41 + k * 4.8, w, 0.66, 0.16)
    }
    if (!far) for (let q = 0.7; q < w; q += 1.35) strip(0xd23d21, q, 4.51, 0.15, top - 4.56, 0.18)
    return
  }
  const base = j === 11 ? 9.28 : 7.82
  facets(b, e, base, top - base, far)
  strip(0x22728b, 0, 4.63, w, base - 4.88, 0.1)
  if (!far && w > 1) for (let q = 0.45; q < w; q += 1.67) bar(steel, q, 4.58, 0.075, base - 4.58, 0.14, 0.13)
  bar(white, 0, base - 0.14, w, 0.24, 0.94, 0.38)
  bar(white, 0, top - 0.23, w, 0.31, 0.76, 0.28)
  if (!far && w > 5) {
    bar(0x6ea143, 0, top + 0.06, w, 0.52, 1.22, -1.15)
    for (let k = 2; k < w - 1.9; k += 6.5) sapling(a, e, k, top, 0.94 + (k % 3) * 0.44)
  }
}
function shophouses(a: Art, b: Batch, e: Edge, m: Mall, j: number, far: boolean) {
  const { w, strip, bar } = e,
    h = m.podium
  const n = Math.max(1, Math.round(w / 6.45)),
    step = w / n
  for (let q = 0; q < n; q++) {
    const x = q * step,
      paint = [0xf5b898, 0xadddc7, 0xf9dc95, 0xf5dac2, 0xb8d8e1, 0xf9c583][(q + j) % 6]
    strip(paint, x, 4.48, step, h - 4.48, 0.061)
    if (step < 1.34) continue
    bar(cream, x, 4.4, 0.26, h - 4.4, 0.34, 0.18)
    for (let row = 0; row < 2; row++) {
      const y = 4.68 + (row * (h - 4.7)) / 2,
        pane = (h - 4.7) * 0.37
      const count = far ? 1 : Math.max(1, Math.round(step / 2)),
        span = (step - 0.5) / count
      for (let k = 0; k < count; k++) {
        const u = x + 0.25 + k * span
        strip(white, u + span * 0.075, y + 0.11, span * 0.85, pane, 0.112)
        strip(m.glass, u + span * 0.15, y + 0.28, span * 0.7, pane - 0.33, 0.152)
        if (!far) {
          strip(cream, u + span * 0.46, y + 0.26, 0.094, pane - 0.3, 0.176)
          for (let d = 0; d < 5; d++)
            strip(0x538578, u + span * 0.16, y + 0.43 + d * 0.35, span * 0.66, 0.17, 0.171)
          bar(cream, u + span * 0.06, y + 0.02, span * 0.89, 0.105, 0.4, 0.215)
        }
      }
    }
    if (step > 3.2 && !far) {
      const p = frame(e)
      b.tri(p(x, h, 0.28), p(x + step, h, 0.28), p(x + step / 2, h + 1.33, 0.28), cream)
      b.tri(p(x + 0.53, h, 0.32), p(x + step - 0.53, h, 0.32), p(x + step / 2, h + 0.86, 0.32), paint)
      a.add(gem, 0xffaa2b, ...p(x + step * 0.5, 3.42, 1.01), 0.53, 0.66, 0.53)
    }
  }
  bar(cream, 0, h - 0.35, w, 0.36, 0.99, 0.26)
  bar(0xcf6743, 0, h - 0.07, w, 0.18, 1.01, 0.26)
}
function tangs(a: Art, b: Batch, e: Edge, j: number, m: Mall, far: boolean) {
  const { w, bar, strip } = e
  const p = frame(e)
  if (w < 1.1) return
  const n = Math.max(1, Math.round(w / 5.4)),
    span = w / n
  for (let k = 0; k < 3; k++) {
    const h = 5 + k * 5.42
    strip(0x354b46, 0, h, w, 3.7, 0.095)
    for (let t = 0; t < n; t++) {
      const x = t * span
      bar(0xbd3826, x, h, 0.42, 4.31, 0.63, 0.33)
      strip(0xc5a261, x, h + 3.02, span, 0.122, 0.16)
      if (!far) {
        strip(0xb39150, x + span * 0.48, h, 0.122, 3.16, 0.18)
        bar(gold, x - 0.1, h + 3.3, 0.62, 0.28, 0.66, 0.34)
      }
    }
    bar(0x195d46, 0, h + 3.75, w, 0.36, 1.82, 0.56)
    bar(0x2f8e56, 0, h + 4.1, w, 0.34, 1.45, 0.52)
    bar(0xf0c564, 0, h + 3.74, w, 0.09, 1.97, 0.51)
  }
  if (w < 5.6) return
  const spanN = Math.max(1, Math.round(w / 19)),
    pitch = w / spanN
  for (let k = 0; k < spanN; k++) {
    const x = k * pitch
    const lo: V[] = [
      p(x, 22.82, -0.61),
      p(x, 22.69, 2.55),
      p(x + pitch * 0.5, 21.45, 2.62),
      p(x + pitch, 22.69, 2.55),
      p(x + pitch, 22.82, -0.61),
    ]
    const hi: V[] = [
      p(x + 0.28, 24.12, -0.64),
      p(x + 0.28, 24.11, 0.38),
      p(x + pitch * 0.5, 23.94, 0.55),
      p(x + pitch - 0.28, 24.11, 0.38),
      p(x + pitch - 0.28, 24.12, -0.64),
    ]
    for (let n = 1; n < lo.length; n++) {
      b.quad(lo[n - 1], lo[n], hi[n], hi[n - 1], n % 2 ? 0x146748 : 0x31844b)
      b.rod(lo[n - 1], lo[n], 0.134, 0xd4a553)
    }
    if (!far)
      for (let u = 0.35; u < pitch - 0.2; u += 0.66) {
        const t = Math.abs((2 * u) / pitch - 1)
        b.rod(p(x + u, 21.55 + t * 1.24, 2.69), p(x + u, 24.01, 0.55), 0.042, 0x56ad67)
      }
    if (j === 15 || j === 13) {
      const xz = p(x + pitch * 0.5, 24, -6.0)
      const r = Math.min(8.04, pitch * 0.45)
      b.drum(xz[0], 23.89, xz[2], r, 3.7, 0x258555, 8, r * 0.24, e.yaw)
      b.drum(xz[0], 27.56, xz[2], r * 0.32, 1.53, 0x154d46, 8, 0)
      a.add(gem, gold, xz[0], 29.2, xz[2], 0.48, 0.91, 0.48)
    }
  }
}
function garden(e: Edge, a: Art, y: number, far: boolean) {
  const { w, bar } = e
  if (w < 3.5) return
  bar(0x315649, 0.02, y - 0.85, w - 0.04, 0.39, 1.54, 0.43)
  bar(0x699b39, 0.13, y - 0.42, w - 0.26, 0.53, 1.18, 0.46)
  if (!far)
    for (let k = 1; k < w - 1; k += 2.7)
      a.add(gem, k % 5 > 2 ? 0x8ac446 : 0x4d932e, ...frame(e)(k, y - 0.04, 0.8), 2.36, 1.28, 1.14)
}
function stairs(e: Edge, b: Batch, y: number, dx: number, h: number, x: number) {
  // Exterior escalator in a pale casing with dark glass sides.
  const p = frame(e)
  for (const [from, to, tone] of [
    [0, 0.83, white],
    [0.83, 1.51, 0x81c5d4],
    [1.51, 1.74, ink],
  ]) {
    b.quad(
      p(x, y + from, 1.72),
      p(x + dx, y + from + h, 1.72),
      p(x + dx, y + to + h, 1.72),
      p(x, y + to, 1.72),
      tone,
    )
  }
  b.quad(p(x, y, 0.09), p(x + dx, y + h, 0.09), p(x + dx, y + h, 1.72), p(x, y, 1.72), steel)
  for (const t of [0.18, 0.82]) e.bar(steel, x + t * dx - 0.26, y - 0.52 + t * h, 0.52, 0.61, 1.88, 0.92)
}
function stone(e: Edge, m: Mall, far: boolean) {
  const { strip, bar, w } = e
  if (w < 0.5) return
  const n = Math.ceil(w / 5.4),
    step = w / n
  for (let k = 0; k < n; k++) {
    const x = step * k
    strip(k % 2 ? 0xaa523f : 0xb8624c, x, 4.56, step, 14.32, 0.056)
    if (step < 1.85) continue
    bar(0xd5855e, x, 4.45, 0.36, 14.43, 0.54, 0.23)
    strip(0x512d2b, x + 0.5, 4.53, step - 0.88, 5.54, 0.11)
    if (!far) {
      strip(0xd5885d, x + step * 0.5, 4.6, 0.14, 5.5, 0.136)
      strip(0x8e4537, x, 14.9, step, 0.17, 0.142)
      strip(0x8e4537, x, 16.61, step, 0.084, 0.152)
    }
    e.bar(m.wall, x, 18.9, step * 0.8, 1.25, 0.98, -0.22)
  }
  for (const h of [10.08, 13.16, 18.51]) bar(m.accent, 0, h, w, 0.174, 0.93, 0.24)
}

function special(a: Art, b: Batch, e: Edge, j: number, m: Mall, far: boolean) {
  const { strip, w, bar } = e,
    h = m.podium,
    id = m.index
  const p = frame(e)
  if (w < 1.1) return
  switch (id) {
    case 60540: {
      const n = Math.ceil(w / 5.15),
        pitch = w / n
      for (let i = 0; i < n; i++) {
        const u = i * pitch
        strip([0x0164be, 0x175994, 0x458ec7, 0x216796][i % 4], u, 4.7, pitch, h - 4.7, 0.164)
        bar(0x8acded, u, 4.64, 0.12, h - 4.64, 0.44, 0.31)
        if (!far)
          for (let row = 0; row < 3; row++) {
            const y = 4.74 + row * 5.68
            const z = 0.43 + ((i + row) % 3) * 0.245
            b.quad(
              p(u, y, 0.22),
              p(u + pitch, y, z),
              p(u + pitch, y + 5.45, 0.22),
              p(u, y + 5.45, z),
              (i + row) % 2 ? 0x58a2d6 : 0x3081cf,
            )
            b.rod(p(u, y + 0.02, 0.88), p(u + pitch, y + 0.02, 0.88), 0.081, 0xd9f7f1)
            b.rod(p(u, y + 0.02, 0.91), p(u + pitch, y + 5.48, 0.91), 0.033, 0x85b7f1)
          }
      }
      if (j === 10) {
        bar(0x173fa1, w * 0.27, 4.67, w * 0.46, h - 4.61, 0.46, 1.17)
        for (let n = 0; n < 9; n++) bar(0x3970c5, w * (0.27 + 0.056 * n), 4.72, 0.35, h - 4.72, 0.21, 1.46)
        stairs(e, b, 4.7, w * 0.25, 8.5, 1.5)
      }
      break
    }
    case 60537:
      for (let y = 6; y < h - 1; y += 3.1) {
        bar(0xf7e2b6, 0, y, w, 1.26, 0.86, 0.41)
        bar(0xc89b59, 0, y, w, 0.107, 0.94, 0.41)
      }
      if (j === 1)
        for (const k of [0.31, 0.68]) {
          const [x, , z] = p(w * k, 0, 0.25)
          a.cyl(0x996832, x, 14.3, z, 3.26, 19.6)
          a.cyl(gold, x, 15.3, z, 3.4, 3.3)
          a.cyl(0x472e26, x, 15.9, z, 3.43, 1.53)
          a.add(gem, 0xffc63e, x, h + 0.14, z, 3.25, 1.57, 3.25)
        }
      break
    case 60538:
      if (w > 4)
        for (let k = 0.42; k < w; k += 1.48)
          bar(k % 4 > 2 ? 0xf9faf0 : 0xcdd6dd, k, 4.82, 0.4, h - 4.82, 0.73, 0.456)
      break
    case 64267:
      if (w > 6) {
        for (let k = 0.5; k < w - 2; k += 4.18) {
          bar((k + j) % 2 < 1 ? 0xd2e1de : 0xa4bfbc, k, 13.4, 1.05, h - 13.5, 0.63, 0.39)
          if (!far) bar(m.accent, k + 0.12, 17.23, 0.27, 10.24, 0.18, 0.73)
        }
      }
      break
    case 64260:
      if (w > 10) for (let y = 14.1; y < h; y += 12.2) garden(e, a, y, far)
      if (j === 18) {
        stairs(e, b, 4.95, 29.7, 14.6, 1.1)
        stairs(e, b, 19.45, 32.2, 15.7, 31.2)
        bar(0x315740, w - 17.3, 14.1, 13.36, h - 14.13, 1.22, 0.65)
        for (let k = 0; k < 6; k++) garden(e, a, 16.1 + 4.81 * k, far)
      }
      break
    case 64279:
    case 64396:
      if (w > 2.5)
        for (let k = 0.35; k < w; k += 2.4) {
          bar(k % 5 < 2 ? 0xd2e5e5 : 0xacc1c2, k, 4.8, 0.56, h - 5, 0.49, 0.17)
        }
      break
    case 67276: {
      const n = Math.max(1, Math.ceil(w / 2))
      for (let k = 0; k < n; k++) {
        const x = (k * w) / n,
          u = ((k + 1) * w) / n
        for (let y = 6.2; y < h - 1; y += 2.65) {
          const wave = (v: number) => Math.sin((v + e.x * 0.64 + e.z * 0.7) * 0.21 + y * 0.1) * 0.65
          const low = y + wave(x),
            high = y + wave(u)
          b.quad(
            p(x, low, 0.68),
            p(u, high, 0.68),
            p(u, high + 1.58, 0.68),
            p(x, low + 1.58, 0.68),
            y > 17 ? 0xa0cedf : white,
          )
          b.quad(p(x, low, 0.74), p(u, high, 0.74), p(u, high + 0.14, 0.74), p(x, low + 0.14, 0.74), m.accent)
        }
      }
      break
    }
    case 102630: {
      const n = Math.max(1, Math.round(w / 13)),
        dx = w / n
      for (let i = 0; i < n; i++) {
        const x = dx * i,
          high = h + Math.min(4.9, dx * 0.31)
        const mid = p(x + dx * 0.5, high, 1.43)
        b.tri(p(x, h - 2, 1.4), p(x + dx, h - 2, 1.4), mid, m.wall)
        for (const c of [x, x + dx]) {
          b.quad(p(c, h - 2, 1.52), mid, p(x + dx * 0.5, high, -4.2), p(c, h - 2, -4.24), 0x765044)
          b.rod(p(c, h - 2, 1.65), mid, 0.22, m.accent)
          b.rod(p(c, h - 2.3, 1.58), p(x + dx * 0.5, high - 0.48, 1.58), 0.08, cream)
        }
      }
      break
    }
    case 15989:
    case 15977:
    case 87551:
    case 57079:
      garden(e, a, h - 0.34, far)
      if (w > 6) garden(e, a, h * 0.55, far)
      break
    case 77633:
      if (w > 3) for (let j = 1; j < w; j += 5) bar(cream, j, 4.61, 0.52, h - 4.6, 0.75, 0.52)
      break
    case 105775:
      if (w > 2.5) for (let k = 0.14; k < w; k += 2.34) bar(cream, k, 9.8, 0.21, h - 9.8, 0.58, 0.31)
      break
    case 53023:
    case 121673:
    case 101640:
      if (w > 5)
        for (let k = 0; k < w - 1.8; k += 2)
          bar(k % 6 === 0 ? m.accent : 0xebe7d4, k, 9.18, 1.64, h - 9.37, 0.78, 0.26)
      break
    case 56854:
      if (w > 13)
        for (let k = 1; k < w - 7; k += 8.66) {
          strip(ink, k, 8.8, 8.06, 11.78, 0.31)
          strip(k % 2 < 1 ? 0xd05b42 : 0x217088, k + 0.21, 9.02, 7.55, 11.3, 0.339)
          b.quad(
            p(k + 1, 9.16, 0.397),
            p(k + 7.56, 11.3, 0.397),
            p(k + 7.56, 20, 0.397),
            p(k + 5.5, 19.93, 0.397),
            k % 2 < 1 ? 0xffc435 : 0x6ddce3,
          )
          a.add(gem, cream, ...p(k + 3, 13.9, 0.475), 3.52, 3.94, 0.08)
        }
      break
    case 9755:
    case 24815:
    case 34546:
    case 74411:
      if (w > 2.1) for (let k = 0.1; k < w; k += 4.84) bar(m.wall, k, 4.5, 0.55, h - 4.55, 0.62, 0.31)
      break
  }
}

// Placement uses surveyed wall indices. The narrow roof at Bugis Street
// has a sign above the eave so its sign doesn't cut through the market.
const markers: Record<number, number[]> = {
  74091: [3, 7],
  74112: [13],
  74137: [18],
  74109: [0],
  56854: [5, 9],
  60539: [15, 13],
  60537: [1],
  60540: [10],
  60677: [44, 22],
  60538: [22, 7],
  64267: [1, 3],
  64279: [9, 4],
  64396: [1],
  64260: [18],
  67276: [2, 3],
  74411: [12],
  77633: [61, 55],
  57079: [47],
  53023: [3, 13],
  34546: [8, 12],
  105775: [5],
  24815: [28],
  15989: [10],
  15977: [16, 6],
  9755: [49, 50, 51],
  102630: [21],
  121673: [15],
  87551: [20],
  101640: [14],
}
function lettering(a: MallArt, m: Mall, e: Edge, j: number) {
  const { w, bar } = e,
    i = m.index
  const market = i === 74109,
    plus = i === 74091,
    sky = i === 60540
  const title =
    i === 56854 && j === 9
      ? 'LIDO'
      : i === 60677 && j === 22
        ? 'TAKASHIMAYA'
        : i === 67276 && j === 3
          ? 'THE ATRIUM'
          : m.sign
  const width = Math.min(w * 0.88, title.length * (plus ? 2.98 : sky ? 2.52 : 1.97))
  const h = Math.min(plus ? 4.96 : sky ? 4.32 : 3.44, (width / title.length) * 1.68)
  const y = market
    ? m.podium + h * 0.5
    : plus && j !== 7
      ? 11.93
      : sky
        ? 11.66
        : Math.min(m.podium - 1 - h * 0.5, i === 60677 ? 11.6 : 7.4)
  const mid = w * (i === 53023 && j === 3 ? 0.82 : i === 64260 ? 0.72 : 0.5)
  const bg =
    market || i === 64267 || (i === 60677 && j === 22)
      ? 0xd52731
      : plus
        ? 0x29343b
        : sky
          ? 0x102e6b
          : i === 60539
            ? 0x851f24
            : i === 60677
              ? 0x6d3029
              : i === 60538
                ? 0x333538
                : m.glass
  const lip = i === 60540 || i === 64260 ? 1.94 : 1.28
  bar(bg, mid - width * 0.5 - 0.24, y - h * 0.5 - 0.13, width + 0.48, h + 0.26, 0.45, lip - 0.28)
  bar(
    plus ? 0xff7416 : m.accent,
    mid - width * 0.5 - 0.23,
    y - h * 0.5 - 0.21,
    width + 0.46,
    0.12,
    0.58,
    lip - 0.24,
  )
  a.plate(e, title, mid, y, width, h, lip + 0.03)
  if (plus && j === 3) {
    const [x, , z] = frame(e)(w * 0.5, y, 0.25)
    a.add(gem, 0xf85021, x, y + 3.13, z, 1.12, 1.12, 1.12)
  }
}
function upper(a: Art, b: Batch, m: Mall, t: Mall['sections'][number], far: boolean) {
  const { index: i } = m,
    { points, low, height: top } = t,
    h = top - low
  const ruddy = i === 60677,
    stamford = t.key === 'w172364975',
    yellow = i === 60539,
    orange = i === 74091,
    residential = i === 9755 || i === 24815 || i === 60537
  const wall = ruddy
    ? 0xa75343
    : stamford || residential
      ? cream
      : yellow
        ? 0xf0c177
        : orange
          ? 0xff6b23
          : m.wall
  const deep = ruddy ? 0x392830 : orange ? 0x802f22 : yellow ? 0x3f4441 : m.glass
  const edges = boundary(a, m, points)
  lid(a, m, points, top, ruddy ? 0xd88b63 : orange ? 0xe96321 : yellow ? 0x22705a : 0xdedacd)
  const n = Math.max(1, Math.round(h / (stamford ? 3.13 : 3.58))),
    step = h / n
  for (const e of edges) {
    const { w, strip, bar } = e
    strip(wall, 0, low, w, h)
    if (w < 0.32 || h < 0.45) continue
    if (orange) {
      for (let k = 0; k < 5; k++) strip(k % 2 ? 0xff9951 : 0xdb4d1c, 0, low + 0.57 + k * 1.71, w, 0.46, 0.07)
      if (!far) for (let k = 0; k < w; k += 0.67) strip(0xffa337, k, low, 0.11, h, 0.11)
      continue
    }
    if (far) {
      if (h > 6.6) {
        const count = Math.min(5, Math.ceil(n * 0.56))
        for (let k = 0; k < count; k++)
          strip(deep, 0, low + ((k + 0.12) * h) / count, w, (0.61 * h) / count, 0.116)
      }
      continue
    }
    if (h > 4.5) {
      for (let k = 0; k < n; k++) {
        const u = low + step * k
        strip(deep, 0, u + 0.19 * step, w, step * 0.64, 0.083)
        if (stamford) {
          strip(0xbcab8b, 0, u + 0.26 * step, w, 0.13 * step, 0.103)
          bar(cream, 0, u + 0.025, w, 0.26, 0.95, 0.23)
        }
        if (yellow || residential) strip(0x74acb8, 0, u + 0.52 * step, w, step * 0.28, 0.102)
      }
      if (!stamford)
        for (let k = 0.15; k < w; k += ruddy ? 2.41 : 3.78) {
          strip(wall, k - 0.12, low, ruddy ? 0.51 : 0.34, h, 0.15)
          if (residential) strip(0xe9bb8f, k + 0.042, low, 0.09, h, 0.17)
        }
    }
    if (w > 1.08) bar(wall, 0, top - 0.41, w, 0.41, 0.64)
  }
  if (yellow) {
    const [x, z] = centroid(points)
    b.drum(x - m.x, top - 1, z - m.z, 20.3, 1, 0x185541, 8, 18)
    b.drum(x - m.x, top - 0.01, z - m.z, 7.43, 0.82, 0x478061, 8)
  } else if (!orange && h > 5.3) {
    const [x, z] = centroid(points)
    if (inPoly(x, z, points)) {
      const longest = edges.reduce((best, e) => (best.w > e.w ? best : e))
      const span = Math.min(8.5, longest.w * 0.37)
      a.box(steel, x - m.x, top + 0.24, z - m.z, span, 0.54, span * 0.6, longest.yaw)
      if (!far && span > 2)
        a.box(cream, x - m.x, top + 0.57, z - m.z, span * 1.05, 0.18, span * 0.62, longest.yaw)
    }
  }
}

function entrance(a: MallArt, m: Mall) {
  // The centre bay bows towards Orchard Road. Mount the sign in front
  // of its outermost stone pier, entirely above the plaza.
  const [u, v] = m.points[28],
    [r, t] = m.points[38]
  const e = edge(a, u - m.x, v - m.z, r - m.x, t - m.z)
  const w = e.w
  const front = 4.96
  e.bar(0x6c362e, 0, 8.61, w, 5.43, 1.13, front - 0.64)
  for (const y of [8.49, 13.93]) e.bar(0xf1c482, 0, y, w, 0.18, 1.42, front - 0.58)
  a.plate(e, 'NGEE ANN CITY', w * 0.5, 11.23, w * 0.94, 4.83, front)
  e.bar(0x98473b, 0, 13.75, w, 0.26, front, front / 2)
  for (const post of [0.45, w - 0.45]) e.bar(0xbf6f45, post - 0.38, 4.5, 0.83, 10.21, front, front / 2)
}
function distant(e: Edge, m: Mall, j: number, b: Batch) {
  const { w, strip } = e,
    y = m.podium,
    i = m.index
  if (i === 74109) {
    strip(0xee3c25, 0, 4.98, w, 0.91, 0.125)
    return
  }
  const stone = i === 60677
  strip(m.glass, 0, 0, w, Math.min(y * 0.32, 5.45), 0.08)
  strip(m.accent, 0, Math.min(y * 0.32, 5.45), w, 0.58, 0.112)
  if (i === 74091) {
    if (j >= 6 && j <= 8) strip(0xfa682b, 0, 5.36, w, y - 5.36, 0.126)
    else if (w > 2) facets(b, e, 6, y - 6, true)
    return
  }
  if (i === 60539) {
    strip(0x135840, 0, y - 3, w, 3.33, 0.28)
    if (w > 5) for (let k = 0; k < 2; k++) strip(0x836134, 0, 8 + k * 6, w, 2.5, 0.16)
    return
  }
  if (stone) {
    strip(0xc77b55, 0, 10.11, w, 0.82, 0.16)
    strip(0x99543c, 0, y - 2, w, 1.36, 0.11)
    return
  }
  if (y > 9) {
    strip(m.glass, 0, y * 0.54, w, y * 0.24, 0.08)
    if (i === 64260 || i === 87551 || i === 15977 || i === 15989) strip(0x80ad41, 0, y * 0.78, w, 1.64, 0.11)
  }
}
function artwork(m: Mall, far: boolean, lower: number) {
  const a = new MallArt(),
    b = new Batch(),
    id = m.index,
    h = m.podium
  lid(a, m, m.points, h, id === 74109 ? 0xa83b2b : m.roof)
  if (lower) lid(a, m, m.points, lower, 0xede4cd)
  for (const [j, e] of boundary(a, m, m.points).entries()) {
    const w = e.w
    e.strip(m.wall, 0, lower, w, h - lower)
    if (w < 0.15) continue
    if (far) {
      distant(e, m, j, b)
      continue
    }
    if (id === 74109) {
      e.bar(0xcd3126, 0, 5.35, w, 0.48, 0.64)
      if (!far && w > 4)
        for (let k = 1; k < w; k += 2.58)
          a.add(gem, k % 5 < 2 ? 0xffd34e : 0xe83c25, ...frame(e)(k, 5.16, 0.04), 0.53, 0.56, 0.52)
    } else {
      lobby(e, m, lower, far)
      if (id === 74091) bugis(a, b, e, j, m, far)
      else if (id === 74112 || id === 74137) shophouses(a, b, e, m, j, far)
      else if (id === 60539) tangs(a, b, e, j, m, far)
      else if (id === 60677) stone(e, m, far)
      else {
        panels(e, m, Math.max(4.5, lower + 0.45), h, far)
        special(a, b, e, j, m, far)
      }
    }
    if (!far && markers[id]?.includes(j)) lettering(a, m, e, j)
    if (!far && w > 2) e.bar(id === 60677 ? 0xcf7654 : white, 0, h - 0.12, w, 0.23, 0.43)
  }
  if (id === 60677 && !far) entrance(a, m)
  for (const level of m.sections) upper(a, b, m, level, far)
  if (id === 74112 || id === 74137) {
    const main = boundary(a, m, m.points)[id === 74112 ? 13 : 18]
    const p = frame(main)
    for (let j = 0; j < 2; j++) {
      const step = main.w / 16,
        v = -(9 + j * 7)
      for (let k = 0; k < 14; k++) {
        const x = step * (k + 1),
          u = x + step
        b.quad(
          p(x, h, v - 3),
          p(u, h, v - 3),
          p(u, h + 2.7, v),
          p(x, h + 2.7, v),
          k % 3 ? 0x7ab5c3 : 0xb3dbda,
        )
        b.quad(p(x, h, v + 3), p(x, h + 2.7, v), p(u, h + 2.7, v), p(u, h, v + 3), 0x90d5df)
        b.rod(p(x, h, v + 3), p(x, h + 2.7, v), 0.129, cream)
        b.rod(p(x, h, v - 3), p(x, h + 2.7, v), 0.129, cream)
      }
    }
  }
  if (!far || [74091, 74137, 74112, 60539].includes(id)) {
    const model = b.build(m.name).children[0] as T.Mesh
    if (model.geometry.attributes.position.count) a.add(model.geometry, 0xffffff, 0, 0, 0)
    model.geometry.dispose()
  }
  return a
}

/** Street facades have a mutable index buffer for cutting the piers in
 * front of the camera. Keep it separate from shared souvenir buffers. */
export function mallFacade(m: Mall, passage?: Passage) {
  const group = new T.Group()
  const building = artwork(m, false, passage?.clearance ?? 0)
  const view = passage && lowerFloor(group, building, passage, m.x, m.z, m.wall, 0, m.points, true)
  addOrchardLights(group, m.index, [m.x, m.z], m.points, passage)
  const mesh = building.mesh()
  group.add(mesh)
  if (view) group.userData.revealPiers = view.reveal.bind(view, mesh.geometry)
  group.position.set(m.x, 0, m.z)
  group.name = m.name
  return group
}
const models = new Map<number, T.Mesh>()
export function mallModel(index: number, far = false) {
  const key = far ? -index : index
  let mesh = models.get(key)
  if (!mesh) {
    const m = malls.get(index)!
    const lower = index === 74109 ? 5.2 : 0
    const a = artwork(m, far, lower)
    if (lower) for (const [x, z] of m.points) a.box(steel, x - m.x, lower * 0.5, z - m.z, 0.26, lower, 0.26)
    mesh = a.mesh(!far)
    mesh.name = m.name
    models.set(key, mesh)
  }
  return mesh.clone()
}
