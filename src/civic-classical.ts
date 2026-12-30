import type { Batch } from './landmarks'
import { letters } from './civic-city'
import {
  type V,
  cos,
  sin,
  PI,
  tau,
  sides,
  run,
  facade,
  roof,
  columns,
  steps,
  porcelain,
  limestone,
  ivory,
  marble,
  slate,
  tile,
  terracotta,
  sea,
  teal,
  ink,
  gold,
  vermilion,
} from './civic-kit'

const patina = 0x75b4a4,
  stone = 0xe5dbc2,
  shadow = 0xb5aea0
type Face = ReturnType<typeof facade>

// Ribbed, oxidised copper dome with an ornamental cupola.
function dome(b: Batch, x: number, y: number, z: number, r: number, h: number, count: number) {
  function point(i: number, k: number): V {
    const a = (tau * i) / count,
      theta = (k * PI) / 10
    return [x + r * cos(theta) * cos(a), y + h * sin(theta), z + r * cos(theta) * sin(a)]
  }
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 4; k++) {
      b.quad(point(i, k), point(i, k + 1), point(i + 1, k + 1), point(i + 1, k), patina)
      if (i % 2 === 0) b.rod(point(i, k), point(i, k + 1), r * 0.021, 0xa8ddbf, 3)
    }
    b.tri(point(i, 4), [x, y + h, z], point(i + 1, 4), patina)
  }
}

function windowRows(f: Face, n: number, span: number, rows: number[], w: number, h: number) {
  run(n, 0, span, (u) => {
    for (const y of rows) {
      f.panel(u, y, w, h, sea, 0.037)
      f.panel(u, y, w * 0.13, h, ivory, 0.087)
      f.panel(u, y - 0.25, w * 1.15, 0.25, limestone, 0.114)
    }
  })
}

function flag(b: Batch, x: number, y: number, z: number) {
  b.drum(x, y, z, 0.069, 4.8, porcelain, 5)
  const q = (s: number, t: number): V => [
    x + s * 2.3,
    y + 4.64 - t * 1.38 - 0.18 * sin(s * PI),
    z + 0.33 * sin(s * tau),
  ]
  for (let i = 0; i < 8; i++)
    for (const j of [0, 0.5]) {
      b.quad(
        q(i / 8, j),
        q(i / 8, j + 0.5),
        q((i + 1) / 8, j + 0.5),
        q((i + 1) / 8, j),
        j ? porcelain : vermilion,
      )
    }
  const mark = (s: number, t: number): V => {
    const [u, v, w] = q(s, t)
    return [u, v, w + 0.038]
  }
  function crescent(t: number, k: number): V {
    return mark(0.199 - 0.074 * cos(t) + 0.047 * k * cos(t), 0.237 + 0.149 * sin(t))
  }
  for (let i = 0; i < 8; i++) {
    const t = PI * (i / 8 - 0.5),
      u = t + PI / 8
    if (i > 0) b.tri(crescent(t, 0), crescent(t, 1), crescent(u, 1), porcelain)
    if (i < 7) b.tri(crescent(t, 0), crescent(u, 1), crescent(u, 0), porcelain)
  }
  for (let i = 0; i < 5; i++) {
    const a = (i * tau) / 5
    const s = 0.228 + 0.057 * sin(a),
      t = 0.245 - 0.095 * cos(a)
    b.tri(mark(s - 0.016, t + 0.022), mark(s + 0.016, t + 0.022), mark(s, t - 0.027), porcelain)
  }
}

export function victoria(b: Batch) {
  // Twin auditoria with a central bridge and four-faced clock.
  b.box(0, 0, 0, 20.82, 15.2, 45.37, marble)
  roof(b, 0, 15.2, 0, 21.06, 1.88, 45.66, tile)
  for (const s of sides) {
    const x = 20.77 * s
    b.box(x, 0, -0.5, 22.26, 17.43, 47.59, stone)
    b.box(x, 17.43, -0.5, 22.76, 0.54, 48.04, porcelain)
    b.box(x + 0.96 * s, 0, -27.54, 18.4, 16.66, 6.61, stone)
    b.box(x + 0.96 * s, 16.66, -27.54, 18.87, 0.51, 7.01, porcelain)
    b.box(x, 0, 26.94, 15.88, 6.61, 7.81, stone)
    b.box(x, 6.61, 26.94, 16.32, 0.47, 8.03, porcelain)
    b.box(x, 17.44, 26.94, 16.32, 0.51, 8.03, porcelain)
    roof(b, x, 17.97, 3.44, 16.51, 4.56, 54.89, terracotta, 0)
    const portico = facade(b, x, 30.91)
    portico.pediment(0, 17.97, 16.78, 4.53, 0.24, marble)
    portico.disc(0, 19.53, 0.87, limestone, 0.28)
    portico.disc(0, 19.53, 0.51, porcelain, 0.32)
    run(3, 0, 14.66, (u, i) => {
      portico.arch(u, 0.25, 3.39, 5.11, porcelain, 0.072)
      portico.arch(u, 0.25, 2.96, 4.82, slate, 0.123)
      portico.panel(u, 2.94, 3.01, 0.19, marble, 0.177)
      portico.panel(u, 7.09, 4.59, 9.98, ink, -7.32)
      portico.panel(u, 8.94, 2.77, 5.78, [0xdda737, 0x25838f, 0xe05c4f][i], -7.21)
      portico.disc(u, 13.17, 0.49, porcelain, -7.1, 7)
    })
    columns(b, x, 30.29, 7.08, 4, 18.96, 10.36, 0.51)
    portico.slab(0, 17.17, 16.75, 0.44, 0.62, limestone)
    const face = facade(b, x, 23.39)
    for (const u of [-9.44, 9.44]) {
      face.arch(u, 0.38, 2.22, 4.9, slate)
      face.panel(u, 7.68, 2.31, 5.75, sea)
      face.disc(u, 15.68, 0.84, porcelain)
      face.disc(u, 15.68, 0.62, shadow, 0.06)
    }
    for (const [u, v, w, d] of [
      [34.54 * s, 19.63, 5.9, 8.95],
      [32.94 * s, -18.78, 5.09, 11.45],
    ]) {
      b.box(u, 0, v, w, 15.88, d, stone)
      b.box(u, 15.88, v, w + 0.34, 0.42, d + 0.43, porcelain)
      const outer = facade(b, u + s * (w / 2 + 0.05), v, (-s * PI) / 2)
      windowRows(outer, 3, d, [1.51, 7.58, 11.6], 1.73, 2.73)
    }
    const side = facade(b, 31.99 * s, 1, (-s * PI) / 2)
    windowRows(side, 8, 27.81, [1.51, 7.58, 11.6], 1.89, 2.72)
    side.slab(0, 6.02, 35.94, 0.41, 0.69, porcelain)
    run(8, 0, 27.81, (u) => side.slab(u + 1.61, 6.47, 0.44, 10.76, 0.38, marble))
    const end = facade(b, x + 0.96 * s, -30.91, PI)
    windowRows(end, 5, 16.85, [1.55, 6.81, 11.82], 1.81, 3.19)
  }
  const front = facade(b, 0, 22.78)
  front.arch(0, 0.17, 4.81, 5.78, stone)
  front.arch(0, 0.17, 4.04, 5.4, ink, 0.055)
  front.slab(0, 6.11, 20.63, 0.63, 0.91, porcelain, 0.23)
  for (const s of sides) {
    front.arch(6.48 * s, 0.14, 2.61, 5.02, sea, 0.078)
    front.slab(6.48 * s, 3.37, 2.78, 0.24, 0.56, limestone, 0.12)
    front.panel(6.48 * s, 7.61, 1.87, 5.68, ink, 0.12)
    front.disc(6.48 * s, 14.34, 0.61, porcelain, 0.11)
  }
  const z = 18.95
  b.box(0, 6.74, z, 8.17, 12.22, 8.29, marble)
  b.box(0, 18.96, z, 7.14, 20.54, 7.17, porcelain)
  b.box(0, 18.41, z, 8.49, 0.58, 8.58, porcelain)
  b.box(0, 39.5, z, 8.7, 0.64, 8.7, porcelain)
  const f = facade(b, 0, 23.15)
  f.panel(0, 8.21, 4.19, 6.13, limestone, 0.067)
  run(3, 0, 3.88, (u) => f.panel(u, 8.61, 0.87, 5.49, sea, 0.094))
  f.arch(0, 15.38, 7.06, 4.02, limestone, 0.055)
  f.arch(0, 15.56, 6.08, 3.2, marble, 0.104)
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2,
      g = facade(b, -3.608 * sin(a), z + 3.609 * cos(a), a)
    g.panel(0, 26.03, 0.58, 2.43, slate)
    g.disc(0, 36.52, 2.39, limestone, 0.039, 20)
    g.disc(0, 36.52, 2.09, ink, 0.079, 20)
    g.disc(0, 36.52, 1.825, porcelain, 0.127, 20)
    for (let j = 0; j < 12; j++) {
      const t = (j * tau) / 12
      g.line(1.42 * cos(t), 36.52 + 1.42 * sin(t), 1.72 * cos(t), 36.52 + 1.72 * sin(t), 0.18, ink, 0.169)
    }
    g.line(0, 36.52, -0.98, 37.05, 0.25, ink, 0.178)
    g.line(0, 36.52, 1.19, 37.24, 0.198, ink, 0.178)
    g.disc(0, 36.52, 0.198, ink, 0.21, 9)
  }
  b.drum(0, 40.14, z, 3.24, 4.86, slate, 12)
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12
    b.drum(3.65 * cos(a), 40.12, z + 3.65 * sin(a), 0.29, 5.08, porcelain, 6)
  }
  b.drum(0, 45.2, z, 4.32, 0.53, porcelain, 12)
  b.drum(0, 45.73, z, 3.86, 1.22, limestone, 12, 3.63)
  dome(b, 0, 46.95, z, 3.63, 4.63, 16)
  b.drum(0, 51.47, z, 0.59, 0.38, limestone, 8)
  b.drum(0, 51.85, z, 0.44, 0.6, gold, 7, 0.72)
  b.drum(0, 52.45, z, 0.36, 1.55, gold, 7, 0.03)
  flag(b, -20.77, 22.48, 27.31)
}

// Former Supreme Court and former City Hall retain independent roof
// profiles beneath the shared aluminium veil added for the gallery.
export function gallery(b: Batch, far = false) {
  const x = -64.71,
    z = 20.07
  b.box(-65.18, 0, -0.98, 79.29, 19.82, 63.04, stone)
  b.box(-65.18, 19.82, -0.98, 79.71, 0.49, 63.52, porcelain)
  b.box(x, 0, 31.09, 30.25, 4.24, 6.98, limestone)
  b.box(x, 4.24, 31.09, 30.82, 0.65, 7.11, porcelain)
  b.box(x, 20.11, 31.09, 30.54, 1.12, 7.14, porcelain)
  const f = facade(b, x, 34.68)
  f.pediment(0, 21.24, 31.18, 5.49, 0.082, limestone, porcelain)
  // Shallow relief and the allegorical figures in the tympanum.
  if (!far)
    run(9, 0, 18, (u, i) => {
      const h = 2.81 - 0.49 * Math.abs(4 - i)
      f.arch(u, 21.33, 1.24, h, shadow, 0.126, 4)
      f.disc(u, 21.36 + h, 0.36, porcelain, 0.18, 6)
    })
  run(5, 0, 28.36, (u) => f.panel(u, 0.05, 3.18, 4.11, slate, 0.11))
  if (!far) columns(b, x, 33.56, 4.89, 6, 33.52, 15.23, 0.817)
  else run(6, x, 33.5, (u) => b.box(u, 4.89, 33.56, 1.61, 15.24, 1.61, porcelain))
  const inner = facade(b, x, 30.61)
  run(5, 0, 26.87, (u) => inner.panel(u, 5.41, 3.12, 12.83, sea, 0.03))
  for (const s of sides) {
    const u = x + s * 26.81
    roof(b, u, 20.31, 19.38, 22.89, 2.63, 21.12, tile, 4.08)
    const front = facade(b, u, 30.59)
    front.slab(0, 4.14, 21.34, 0.59, 1.54, porcelain, 0.55)
    front.slab(0, 15.8, 21.34, 0.59, 1.36, porcelain, 0.46)
    if (far) {
      run(5, 0, 18.27, (a) => front.panel(a, 5.73, 2.41, 8.58, sea))
      continue
    }
    run(5, 0, 18.27, (a) => {
      front.arch(a, 0.33, 1.83, 3.11, slate)
      front.arch(a, 5.79, 1.75, 4.59, sea)
      front.panel(a, 11.44, 1.75, 2.93, slate)
      front.panel(a, 17.08, 1.42, 1.74, sea)
    })
    columns(b, u, 31.23, 4.73, 6, 21.05, 11.07, 0.453)
  }
  b.drum(x, 20.31, z, 10.83, 2.11, porcelain, 20)
  b.drum(x, 22.42, z, 8.93, 5.92, stone, 20)
  if (!far)
    for (let i = 0; i < 16; i++) {
      const a = (tau * i) / 16,
        g = facade(b, x - 9 * sin(a), z + 9 * cos(a), a)
      g.arch(0, 23.29, 1.33, 3.21, shadow, 0.058, 4)
      g.arch(0, 23.46, 0.97, 2.91, slate, 0.104, 4)
      b.drum(...g.p(1.53, 22.41, -0.21), 0.238, 5.87, porcelain, 5)
    }
  b.drum(x, 28.28, z, 9.62, 0.53, porcelain, 20)
  b.drum(x, 28.81, z, 9.08, 0.56, limestone, 20, 8.69)
  dome(b, x, 29.37, z, 8.75, 8.93, far ? 10 : 20)
  b.drum(x, 38.09, z, 1.58, 0.36, limestone, 10)
  b.drum(x, 38.44, z, 1.08, 1.47, teal, 8)
  b.drum(x, 39.9, z, 1.37, 0.92, patina, 10, 0.53)
  b.drum(x, 40.8, z, 0.27, 1.2, gold, 6, 0.025)
  // City Hall. Full row of eighteen columns, behind the old parade steps.
  b.box(39.89, 0, -5.99, 129.25, 20.39, 51.7, marble)
  b.box(39.89, 0, 23.87, 129.25, 4.82, 8.46, stone)
  b.box(39.89, 4.82, 23.87, 129.8, 0.48, 8.88, porcelain)
  b.box(39.89, 19.31, 23.87, 129.8, 1.49, 8.88, limestone)
  b.box(39.89, 20.8, 23.87, 130.02, 0.38, 9.09, porcelain)
  if (!far) columns(b, 39.89, 26.58, 5.3, 18, 108.58, 14.01, 1.017)
  else run(18, 39.89, 108.58, (u) => b.box(u, 5.3, 26.58, 2, 14, 2, porcelain))
  const hall = facade(b, 39.89, 19.93)
  run(17, 0, 102.52, (u) => {
    hall.panel(u, 5.81, 2.81, 11.91, 0x648594)
    hall.panel(u, 12.03, 2.88, 0.49, marble, 0.087)
  })
  for (const u of [-19.33, 99.22]) {
    b.box(u, 4.83, 24.24, 10.51, 15.61, 10.23, marble)
    b.box(u, 20.44, 24.24, 10.84, 1.88, 10.53, limestone)
    const end = facade(b, u, 29.43)
    end.panel(0, 5.51, 3, 10.78, slate)
    end.slab(0, 16.69, 3.8, 0.46, 0.53, porcelain)
  }
  const plinth = facade(b, 39.89, 28.14)
  run(21, 0, 125.4, (u) => plinth.panel(u, 1.17, 2.77, 2.52, slate))
  steps(b, 39.89, 28.22, 23.07, 5.28, 4.65, far ? 3 : 10)
  if (!far) flag(b, 39.89, 21.18, 27.15)
  // Visible side and back elevations, green roof terraces and skylights.
  const back = facade(b, 0, -32.69, PI)
  if (!far) windowRows(back, 46, 202, [1.54, 7.1, 14.04], 2.18, 3.69)
  back.slab(0, 5.19, 207, 0.52, 1.8, porcelain, -0.27)
  for (const s of sides) {
    const side = facade(b, s === 1 ? 104.59 : -104.9, -5.4, s === 1 ? -PI * 0.5 : PI * 0.5)
    if (!far) windowRows(side, 11, 50.9, [1.45, 6.79, 13.41], 2.26, 3.62)
    side.slab(0, 5.11, 52, 0.56, 0.85, porcelain)
  }
  for (const u of [-61, 36]) {
    const d = u < 0 ? 68 : 103
    b.box(u, 20.43, -12, d, 0.77, 19.98, teal)
    b.box(u, 21.2, -12, d - 0.77, 0.15, 19.2, 0x8acbd1)
    if (!far) run(12, u, d, (x) => b.box(x, 21.35, -12, 0.29, 0.12, 19.56, porcelain))
  }
  if (!far)
    for (const d of sides)
      for (const u of [-23.25, 26.63, 81.32]) {
        const v = d > 0 ? 6.12 : -24.03
        b.rod([u, 20.36, v], [u - 3.31, 23.81, v], 0.31, stone, 5)
        b.rod([u, 20.36, v], [u + 3.49, 23.81, v], 0.31, stone, 5)
      }
  b.box(36.67, 23.63, 5.13, 128.65, 0.46, 10.34, 0xc4ad6a)
  b.box(36.67, 23.63, -24.03, 128.65, 0.46, 9.31, 0xc4ad6a)
  b.box(36.67, 23.76, -9.7, 128.65, 0.25, 19.17, 0x98bdc3)
  for (const u of [-22.3, 95.64]) b.box(u, 23.79, -9.67, 10.92, 0.36, 20.54, 0xd8bd7a)
  if (!far) run(19, 36.67, 128.65, (u) => b.box(u, 24.02, -9.42, 0.28, 0.061, 38.67, 0xeee1c1))
}

export function station(b: Batch) {
  // Cutaway of the Keppel Road terminus, with long passenger platforms
  // and the high barrel vault over the central ticket hall.
  const stationWall = 0xf7e3bd,
    roofMetal = 0x82a4ae
  for (const s of sides) {
    const x = s === 1 ? 21.39 : -20.23
    b.box(x, 0, 31.11, 13.51, 10.61, 41.78, stationWall)
    b.box(x, 10.61, 31.11, 13.82, 0.67, 42.17, porcelain)
    roof(b, x, 11.28, 31.11, 13.82, 2.26, 42.17, tile, 3.68)
    const f = facade(b, x, 52.03)
    f.arch(0, 0.19, 4.17, 5.11, sea)
    f.arch(0, 6.14, 3.67, 3.67, slate)
    const g = facade(b, x + s * 6.83, 31.11, (-s * PI) / 2)
    windowRows(g, 10, 40.59, [1.21, 6.3], 2.33, 3.34)
    g.slab(0, 5.42, 41.83, 0.63, 0.83, porcelain)
    const u = s === 1 ? 23.93 : -23.12,
      v = s === 1 ? -15.67 : -29.87,
      length = s === 1 ? 47.79 : 74.12
    b.box(u, 0, v, 14.37, 0.64, length, stone)
    b.box(s > 0 ? 22.4 : -21.3, 0, 8.15, 10.65, 5.81, 4.13, stationWall)
    b.box(u, 4.11, v, 14.69, 0.63, length, ivory)
    roof(b, u, 4.74, v, 14.79, 1.46, length, terracotta, 1.21)
    run(s === 1 ? 7 : 11, v, length, (z) => {
      for (const d of sides) b.box(u + d * 5.14, 0.64, z, 0.41, 3.47, 0.48, limestone)
      b.box(u, 3.79, z, 12.33, 0.32, 0.39, porcelain)
    })
  }
  b.box(0.21, 0, 31.15, 28.32, 13.85, 41.81, stationWall)
  b.box(0.21, 0, 13.87, 28.47, 7.61, 7.54, marble)
  b.box(0.21, 10.61, 31.15, 28.89, 0.59, 42.37, porcelain)
  const vault = (i: number, z: number): V => [
    0.21 + 14.36 * cos((i * PI) / 16),
    13.85 + 11.12 * sin((i * PI) / 16),
    z,
  ]
  for (let i = 0; i < 16; i++) {
    b.quad(vault(i, 17.38), vault(i + 1, 17.38), vault(i + 1, 45.89), vault(i, 45.89), roofMetal)
    for (const z of [17.38, 45.89]) {
      b.tri([0.21, 13.85, z], vault(i, z), vault(i + 1, z), stationWall)
      b.rod(vault(i, z), vault(i + 1, z), 0.26, 0x617984)
    }
  }
  for (const z of [23.1, 28.8, 34.49, 40.21])
    for (let i = 0; i < 16; i++) {
      b.rod(vault(i, z), vault(i + 1, z), 0.083, 0xbcd3cf, 3)
    }
  for (const s of sides) {
    const f = facade(b, 0.21, s > 0 ? 45.93 : 17.34, s > 0 ? 0 : PI)
    run(5, 0, 16, (u) => f.arch(u, 14.52, 1.57, 7.45 - 0.09 * u * u, sea))
  }
  // Three front portals and four carved allegories of Malaya’s industries.
  const x = 0.21
  b.box(x, 9.18, 57.67, 31.92, 0.46, 12.52, porcelain)
  b.box(x, 0, 54.1, 30, 9.18, 4.72, stationWall)
  b.box(x, 9.64, 57.67, 31.88, 0.27, 12.44, 0xe7bc88)
  const front = facade(b, x, 63.97)
  run(3, 0, 25.11, (u) => {
    front.arch(u, 0.21, 6.9, 8.19, ivory)
    front.arch(u, 0.21, 5.91, 7.54, ink, 0.051)
    front.panel(u, 1.44, 5.63, 3.54, sea, 0.079)
    for (let i = -2; i <= 2; i++) front.panel(u + 1.09 * i, 1.49, 0.12, 3.49, marble, 0.102)
    for (const d of sides) {
      front.slab(u + 3.47 * d, 0, 1.06, 9.68, 7.91, stationWall, -3.67)
      front.slab(u + 3.47 * d, 4.92, 1.25, 0.44, 7.97, porcelain, -3.67)
      front.slab(u + 3.47 * d, 0, 1.24, 0.45, 7.95, limestone, -3.67)
    }
    for (let j = 0; j < 8; j++) {
      const point = (k: number, r: number): V =>
        front.p(u + r * cos((k * PI) / 8), 4.91 + r * sin((k * PI) / 8), 0.19)
      b.quad(point(j, 2.86), point(j, 3.24), point(j + 1, 3.24), point(j + 1, 2.86), porcelain)
    }
  })
  run(4, 0, 33.48, (u, i) => {
    const x = u + 0.21
    b.box(x, 0, 64.06, 1.41, 10.97, 1.49, stationWall)
    b.box(x, 3.87, 64.91, 1.53, 0.63, 1.09, limestone)
    b.drum(x, 4.5, 64.97, 0.62, 2.43, marble, 7, 0.47)
    b.orb(x, 7.11, 64.97, 0.65, 0.79, 0.46, porcelain, 7, 3)
    b.orb(x, 8.05, 64.97, 0.41, 0.55, 0.43, stone, 7, 3)
    b.rod([x - 0.44, 7.4, 64.9], [x - 0.66, 6.27, 65.16], 0.16, porcelain, 5)
    b.rod([x + 0.44, 7.4, 64.9], [x + 0.71, 6.87, 65.31], 0.16, porcelain, 5)
    letters(front, 'FMSR'[i], u, 9.44, 1.39, 1.14, ink, 0.91)
  })
}
