import { ShapeUtils, Vector2 } from 'three'
import type { Pt } from './geo'
import type { Batch } from './landmarks'
import {
  type V,
  sin,
  cos,
  PI,
  sides,
  run,
  facade,
  roof,
  porcelain,
  marble,
  limestone,
  brick,
  tile,
  ivory,
  slate,
  sea,
  ink,
  gold,
  oxblood,
} from './civic-kit'

// Central Fire Station, Hill Street. Both wings have arched engine bays,
// horizontal white masonry courses and a parapet topped with small finials.
export function fire(b: Batch) {
  const oldBrick = 0xb64133,
    shutter = 0xd6372a,
    greenRoof = 0x487978
  function wing(x: number, z: number, w: number, d: number, h: number) {
    b.box(x, 0, z, w, h, d, oldBrick)
    b.box(x, h - 0.32, z, w + 0.35, 0.41, d + 0.32, porcelain)
    roof(b, x, h + 0.09, z, w + 0.13, 1.73, d + 0.13, tile, 2.75)
  }
  wing(-12.67, -10.14, 11.22, 54.44, 11.42)
  wing(3.34, -30.82, 20.71, 11.71, 11.42)
  wing(-0.33, 22.81, 27.66, 17.23, 11.8)
  wing(27.4, 20.77, 28.55, 11.57, 10.73)
  for (const s of sides) {
    const f = facade(b, -12.67 + s * 5.66, -10.14, s > 0 ? -PI / 2 : PI / 2)
    for (const y of [1, 5.55, 6.1, 9.66, 10.45]) f.panel(0, y, 54.44, 0.33, ivory)
    run(14, 0, 52.4, (u) => {
      for (const y of [1.5, 6.75]) {
        f.panel(u, y, 2.18, 2.79, porcelain, 0.08)
        f.panel(u, y + 0.14, 1.89, 2.47, ink, 0.1)
        f.panel(u, y + 0.14, 0.16, 2.47, limestone, 0.126)
      }
    })
  }
  // Keep the vehicle shutters as individual red arches with fan-shaped trim.
  for (const [x, z, n, h] of [
    [-0.33, 31.48, 7, 11.83],
    [27.34, 26.61, 6, 10.82],
  ]) {
    const w = n === 7 ? 27.7 : 28.26,
      step = w / n,
      front = facade(b, x, z)
    for (const y of [1.78, 2.44, 3.21, 5.27, 6.38, h - 1.65, h - 1.12])
      front.panel(0, y, w, 0.28, porcelain, 0.04)
    front.slab(0, 4.96, w + 0.45, 0.49, 0.73, porcelain, 0.12)
    front.slab(0, h - 0.14, w + 0.52, 0.39, 0.81, porcelain, 0.21)
    front.slab(0, h - 0.62, w + 0.32, 0.3, 0.64, limestone, 0.16)
    run(n, 0, w, (u, i) => {
      const gate = step * 0.691,
        y = 4.47 - gate / 2
      front.arch(u, 0.04, gate, 4.43, oxblood, 0.09)
      front.arch(u, 0.16, gate - 0.34, 4.17, i === 0 && n === 7 ? ink : shutter, 0.13)
      front.panel(u, 1.56, 0.127, 2.2, oxblood, 0.179)
      for (let j = 0; j < 9; j++) {
        const a = (j * PI) / 9,
          c = a + PI * 0.08
        const p = (t: number, r: number) => front.p(u + r * cos(t), y + r * sin(t), 0.144)
        b.quad(p(a, gate * 0.49), p(a, gate * 0.637), p(c, gate * 0.637), p(c, gate * 0.49), porcelain)
      }
      run(4, u, gate - 0.45, (v) => {
        for (const t of [1.92, 2.57]) front.panel(v, t, 0.38, 0.49, 0x8db3ad, 0.16)
      })
      front.panel(u, 6.25, step * 0.79, 2.97, marble, 0.085)
      run(3, u, step * 0.72, (v) => front.panel(v, 6.74, step * 0.179, 1.99, ink, 0.11))
      front.slab(u - step * 0.49, 5.34, 0.33, h - 5.33, 0.54, brick, 0.17)
      for (let j = 0; j < 5; j++)
        front.slab(u - step * 0.49, 5.81 + j * 0.97, 0.42, 0.223, 0.57, porcelain, 0.17)
      front.slab(u - step * 0.49, h, 0.42, 0.79, 0.58, porcelain, 0.2)
      b.drum(...front.p(u - step * 0.49, h + 0.79, 0.19), 0.26, 0.61, porcelain, 4, 0.027)
    })
  }
  // The central pediment and pair of domed cupolas.
  const front = facade(b, -0.33, 31.52)
  front.slab(0, 10.65, 12.6, 4.45, 4.5, oldBrick, -1.27)
  for (let i = 0; i < 4; i++) front.slab(0, 11.34 + i * 0.91, 12.77, 0.29, 4.72, porcelain, -1.23)
  front.slab(0, 5.41, 4.87, 9.9, 2.36, limestone, 0.74)
  for (const d of sides) {
    front.slab(d * 2.16, 5.45, 0.55, 9.99, 1, porcelain, 1.62)
    front.arch(d * 4.29, 11.69, 2.7, 3.26, ivory, 1.2)
    front.arch(d * 4.29, 11.85, 2.4, 2.77, ink, 1.24)
    const x = -0.33 + d * 4.35
    b.box(x, 15.09, 29.32, 3.59, 0.48, 4.19, porcelain)
    b.box(x, 15.58, 29.32, 1.77, 2.25, 1.77, ink)
    for (const u of sides)
      for (const v of sides) b.drum(x + u * 1.29, 15.4, 29.32 + v * 1.22, 0.24, 2.42, porcelain, 6)
    b.box(x, 17.76, 29.32, 3.45, 0.44, 3.7, porcelain)
    b.orb(x, 18.12, 29.32, 1.48, 1.02, 1.48, greenRoof, 10, 4)
    b.drum(x, 19, 29.32, 0.088, 1.09, gold, 6, 0.039)
  }
  for (const y of [7.01, 11.68]) {
    front.arch(0, y, 2.96, 2.64, porcelain, 1.94)
    front.arch(0, y + 0.14, 2.65, 2.31, ink, 1.978)
    for (const u of [-0.61, 0, 0.61]) front.panel(u, y + 0.14, 0.14, 2.04, marble, 2.006)
  }
  front.pediment(0, 15.21, 6.77, 1.94, 2.07)
  front.disc(0, 15.93, 0.42, oldBrick, 2.19)
  front.disc(0, 15.93, 0.26, gold, 2.21)
  // Lookout tower on the left return. The old watch room has views in all directions.
  const x = -12.72,
    z = 10.66
  b.box(x, 10.72, z, 6.72, 15.62, 6.72, brick)
  for (let j = 0; j < 9; j++) b.box(x, 13 + j * 1.4, z, 6.81, 0.41, 6.81, porcelain)
  b.box(x, 26.34, z, 7.62, 0.78, 7.62, porcelain)
  b.box(x, 27.12, z, 6.63, 2.64, 6.63, ivory)
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2,
      f = facade(b, x - 3.43 * sin(a), z + 3.43 * cos(a), a)
    f.panel(0, 19.79, 1.05, 3.68, ink)
    f.arch(0, 27.16, 2.73, 2.45, ink)
    f.panel(0, 27.16, 0.17, 2.33, marble, 0.044)
  }
  b.box(x, 29.76, z, 7.47, 0.44, 7.47, porcelain)
  roof(b, x, 30.2, z, 7.5, 2.3, 7.5, greenRoof, 3.69)
  b.drum(x, 32.43, z, 0.68, 0.69, marble, 8)
  b.drum(x, 33.12, z, 0.87, 0.92, greenRoof, 8, 0.04)
}

const outer: Pt[] = [
  [54.1, -0.8],
  [51.4, -0.8],
  [51.4, -2.8],
  [4.4, -2.9],
  [4.5, -7.6],
  [-7.1, -7.7],
  [-7.1, -1.1],
  [-35.9, -1.2],
  [-36, -51.2],
  [-48.4, -51.2],
  [-48.2, 13.6],
  [-40.7, 20.8],
  [-41.5, 21.6],
  [-22.6, 41.8],
  [-21.5, 40.8],
  [-14.4, 48.5],
  [54.1, 48.8],
]
const court: Pt[] = [
  [-9, 35.6],
  [-33, 10.8],
  [-7.7, 10.8],
]
export function hillStreet(b: Batch, far = false) {
  // Preserve the triangular courtyard and the angled portico at the junction.
  const v = (p: Pt[], h: number): V[] => p.map(([u, w]) => [u, h, w])
  const floor = v([...outer, ...court], 0),
    top = v([...outer, ...court], 27)
  const vector = ([x, y]: Pt) => new Vector2(x, y)
  b.skin(v(outer, 0), v(outer, 27), marble)
  b.skin(v(court, 0), v(court, 27), limestone)
  for (const [i, j, k] of ShapeUtils.triangulateShape(outer.map(vector), [court.map(vector)])) {
    b.tri(top[i], top[j], top[k], 0xa6b6be)
    b.tri(floor[k], floor[j], floor[i], limestone)
  }
  // 154 bays, six levels, three additional windows in the entrance. Colours
  // wrap around each main frontage in blocks of three adjacent shutters.
  const colors = [0x6a45a6, 0x2253c0, 0x168ead, 0x16af7c, 0xf2b413, 0xeb7326, 0xdc3931, 0xe97625, 0x18ae75]
  const bays = [0, 0, 16, 0, 4, 0, 9, 17, 4, 24, 3, 0, 9, 0, 3, 24, 17, 8, 8, 8]
  for (const ring of [outer, court])
    for (let i = 0; i < ring.length; i++) {
      const [x, z] = ring[i],
        [u, v] = ring[(i + 1) % ring.length]
      const w = Math.hypot(u - x, v - z)
      const f = facade(b, (x + u) / 2, (z + v) / 2, Math.atan2(v - z, u - x))
      const n = bays[(ring === court ? outer.length : 0) + i],
        isMain = ring === outer && [9, 12, 15].includes(i)
      const first = i === 9 ? 8 : i === 12 ? 2 : i === 15 ? 0 : i % 6
      f.slab(0, 26.46, w + 0.26, 0.57, 0.84, porcelain)
      if (!n) continue
      if (isMain) {
        f.slab(0, 8.4, w, 0.45, 0.77, limestone)
        f.slab(0, 8.85, w, 0.44, 0.98, porcelain)
        f.slab(0, 21.74, w, 0.54, 1.53, porcelain)
      }
      if (far) {
        // Group three windows into a single band at city scale.
        run(Math.ceil(n / 3), 0, w, (u, j) => {
          for (let row = 0; row < 6; row++)
            f.panel(u, 0.84 + 4.3 * row, (0.89 * w) / Math.ceil(n / 3), 2.83, colors[(first + j) % 9], 0.072)
        })
        continue
      }
      run(n, 0, w, (a, j) => {
        const hue = colors[(first + Math.floor(j / 3)) % 9]
        for (let row = 0; row < 6; row++) {
          const y = 0.84 + 4.3 * row,
            d = (w / n) * 0.69
          if (isMain && row === 5) f.arch(a, y, d, 2.99, hue, 0.065, 5)
          else f.panel(a, y, d, 2.66, hue, 0.065)
          f.panel(a, y, d * 0.21, 2.66, ink, 0.12)
          if (isMain) {
            f.panel(a, y + 2.11, d, 0.146, ivory, 0.144)
            if (row === 2 || row === 4) f.panel(a, y - 0.33, d * 1.13, 0.24, limestone, 0.157)
          }
        }
        if (isMain && j % 3 === 0) {
          f.slab(a - w / (2 * n), 9.29, 0.41, 12.47, 0.71, porcelain, 0.12)
          if ((j / 3) % 2 === 0) f.slab(a + w / n, 17.24, (w / n) * 2.91, 0.42, 1.96, porcelain, 0.77)
        }
      })
      if (i === 12 && ring === outer) {
        f.slab(0, 0, 14.5, 8.56, 1.09, limestone, 0.39)
        for (const d of [-1, 0, 1]) {
          f.arch(d * 3.72, 0, 2.63, 4.44, slate, 1.01)
          f.panel(d * 3.72, 5.03, 2.41, 2.47, 0xb13735, 1.03)
          f.panel(d * 3.72, 5.03, 0.19, 2.47, ink, 1.09)
        }
        for (const d of [-1.5, -0.5, 0.5, 1.5]) f.slab(d * 3.72, 0, 0.67, 8.77, 0.79, porcelain, 1.26)
        f.pediment(0, 8.96, 14.36, 2.81, 1.73)
      }
    }
  run(4, 20, 52, (x) => {
    b.box(x, 27, 17, 7.55, 1.17, 11.67, limestone)
    b.box(x, 28.17, 17, 7, 0.08, 10, sea)
  })
}
