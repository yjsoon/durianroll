import type { Batch } from './landmarks'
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
  steps,
  porcelain,
  limestone,
  ivory,
  marble,
  slate,
  tile,
  terracotta,
  brick,
  sea,
  teal,
  ink,
  gold,
  vermilion,
  oxblood,
} from './civic-kit'

function lantern(b: Batch, x: number, y: number, z: number, r: number) {
  b.drum(x, y - r * 1.1, z, 0.48 * r, 2.18 * r, gold, 8)
  b.orb(x, y, z, r, 0.98 * r, r, vermilion, 9, 4)
  b.rod([x, y - r, z], [x, y - r * 1.72, z], r * 0.14, gold)
}

function palm(b: Batch, x: number, z: number, y = 0) {
  b.drum(x, y, z, 0.24, 0.42, terracotta, 8, 0.3)
  b.drum(x, y + 0.42, z, 0.32, 0.076, oxblood, 8)
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8,
      h = 0.73 + 0.14 * (i % 3)
    const v = (u: number, h: number, d = 0): V => [
      x + u * cos(a) + d * sin(a),
      y + h,
      z + u * sin(a) - d * cos(a),
    ]
    const mid = v(0.15, h + 0.26)
    b.rod(v(0, 0.49), mid, 0.017, 0x466642)
    for (const d of sides) {
      const p = v(0.41, h + 0.2, d * 0.14)
      b.tri(mid, p, v(0.7, h - 0.12), d > 0 ? 0x4ba14d : 0x6fb343)
    }
  }
}

// Ho Lim Keng Temple. The shallow flat roof, upper cantilever and pink
// balcony distinguish this Outram Hill temple from a traditional tiled hall.
export function hoLimKeng(b: Batch) {
  const rose = 0xf69c8d,
    shell = 0xffdcc8,
    claret = 0xae342c
  b.box(0.1, 0, -1.09, 11.96, 0.86, 4.96, limestone)
  for (const d of sides) b.box(0.1 + d * 3.73, 0, 1.91, 4.45, 0.86, 1.06, limestone)
  b.box(0.1, 0.86, -1.1, 11.6, 3.2, 4.86, shell)
  b.box(0.1, 4.06, -0.73, 11.62, 3.09, 5.58, shell)
  b.box(0.1, 7.15, -0.73, 11.83, 0.128, 5.82, claret)
  b.box(0.1, 7.278, -0.73, 11.57, 0.07, 5.54, marble)
  const front = facade(b, 0.1, 1.35)
  steps(b, 0.1, 1.37, 3, 0.86, 1.05, 5)
  for (const d of sides) {
    front.panel(3.16 * d, 1.55, 2.12, 1.64, ink)
    front.panel(3.16 * d, 1.65, 1.9, 1.28, 0x9baaa3, 0.02)
    for (let j = 0; j < 7; j++) front.panel(3.16 * d, 1.7 + j * 0.17, 1.97, 0.054, ink, 0.03)
    front.panel(1.1 * d, 0.86, 0.25, 2.67, claret, 0.02)
    front.panel(3.1 * d, 0.86, 4, 0.29, rose)
    lantern(b, 0.1 + 1.53 * d, 3.34, 1.98, 0.254)
    palm(b, 0.1 + d * 4.19, 1.99, 0.86)
    b.box(0.1 + d * 4.92, 4.05, 1.785, 1.77, 0.94, 1.22, rose)
    b.box(0.1 + d * 4.92, 4.99, 1.785, 1.82, 0.064, 1.28, claret)
    b.box(0.1 + d * 4.92, 4.08, 1.95, 1.95, 0.079, 1.2, claret)
  }
  front.panel(0, 0.86, 1.93, 2.47, oxblood)
  front.panel(0, 0.86, 1.62, 2.39, ink, 0.016)
  front.slab(0, 3.31, 2.37, 0.49, 0.09, claret, 0.12)
  run(3, 0, 1.45, (x) => front.disc(x, 3.55, 0.123, gold, 0.178, 6))
  front.slab(0, 3.82, 5.9, 0.094, 1.17, claret, 0.555)
  const upper = facade(b, 0.1, 2.08)
  run(5, 0, 7.5, (x) => {
    upper.panel(x, 4.39, 0.83, 1.63, claret)
    upper.panel(x, 4.5, 0.69, 1.43, sea, 0.017)
    upper.panel(x, 4.5, 0.055, 1.43, ivory, 0.03)
    upper.slab(x + 0.49, 4.36, 0.071, 1.72, 0.39, marble, 0.14)
    upper.slab(x - 0.49, 4.36, 0.071, 1.72, 0.39, rose, 0.14)
  })
  upper.slab(0, 6.08, 8.18, 0.14, 0.49, claret, 0.14)
  upper.slab(0, 6.22, 8.24, 0.075, 0.49, marble, 0.14)
  for (const d of sides) {
    const side = facade(b, 0.1 + d * 5.92, -0.7, -PI * 0.5 * d)
    side.panel(0, 1.12, 1.82, 2.28, claret)
    side.panel(0, 1.15, 1.57, 2.19, oxblood, 0.025)
    side.panel(0, 4.69, 1.12, 1.39, ink)
    side.slab(0, 6.15, 1.56, 0.12, 0.38, rose, 0.1)
    // A pair of swallowtail roof corners, and a pair of dragons facing a pearl.
    const p = (x: number, y: number, z: number): V => [0.1 + d * x, y, z]
    const tail = [
      p(0, 7.36, 0.13),
      p(3.27, 7.38, 0.13),
      p(4.24, 7.51, 0.13),
      p(4.97, 7.82, 0.13),
      p(5.64, 8.42, 0.13),
    ]
    for (let i = 1; i < tail.length; i++) {
      const u = tail[i - 1],
        v = tail[i]
      b.quad(u, v, [v[0], 7.3, v[2]], [u[0], 7.3, u[2]], rose)
      b.rod(u, v, 0.068, claret, 5)
    }
    const path = [
      p(4.13, 7.59, 0.112),
      p(3.18, 7.92, 0.112),
      p(2.82, 7.59, 0.112),
      p(2.31, 7.62, 0.112),
      p(1.73, 8.24, 0.112),
      p(1.04, 8.43, 0.112),
    ]
    for (let i = 1; i < path.length; i++) {
      const [x, y, z] = path[i]
      b.rod(path[i - 1], path[i], 0.127, i % 2 ? teal : 0x58a669, 6)
      b.tri(path[i - 1], path[i], [x + d * 0.33, y + 0.41, z], gold)
    }
    b.orb(0.1 + d * 0.98, 8.42, 0.11, 0.28, 0.227, 0.17, gold, 6, 3)
    b.orb(0.1 + d * 0.94, 8.48, 0.26, 0.05, 0.06, 0.04, ink, 5, 3)
    b.rod(p(0.97, 8.58, 0.11), p(1.27, 8.89, 0.11), 0.052, claret)
  }
  b.drum(0.1, 7.32, 0.11, 0.106, 0.79, gold, 8)
  b.orb(0.1, 8.38, 0.11, 0.285, 0.285, 0.285, vermilion)
}

export function baba(b: Batch) {
  const x = -0.3,
    sky = 0x469dd8,
    azure = 0x2475b7,
    wood = 0x472b32,
    mint = 0x7eccc5
  // Narrow terraced lot with two air wells separating three tiled roofs.
  b.box(x, 0, -0.05, 6.12, 0.17, 48.9, ivory)
  for (const d of sides) b.box(x + 2.98 * d, 0.17, -0.05, 0.17, 6.61, 48.9, limestone)
  for (const [z, len, h] of [
    [15.43, 17.84, 11.43],
    [-3.26, 12.72, 7.27],
    [-18.5, 11.83, 5.56],
  ]) {
    b.box(x, 0.17, z, 6.02, h - 0.17, len, z > 0 ? sky : ivory)
    // Typical shophouse party walls carry the terracotta purlins.
    const half = len / 2
    for (const d of sides) {
      b.quad(
        [x - 3.1, h, z + half * d],
        [x + 3.1, h, z + half * d],
        [x + 3.1, h + 1.48, z],
        [x - 3.1, h + 1.48, z],
        d > 0 ? terracotta : tile,
      )
      for (let j = 0; j < 9; j++) {
        const u = x - 2.8 + j * 0.7
        b.rod([u, h + 0.04, z + half * d], [u, h + 1.52, z], 0.037, 0xff9360, 3)
      }
      const u = x + 3.05 * d
      b.tri([u, h, z - half], [u, h, z + half], [u, h + 1.47, z], ivory)
    }
    b.box(x, h + 1.45, z, 6.22, 0.135, 0.24, brick)
    const end = facade(b, x, z - half - 0.025, PI)
    for (const d of sides) {
      end.panel(1.38 * d, 0.56, 1.4, 2.63, teal)
      end.panel(1.38 * d, 4.32, 1.4, 1.2, sea)
    }
  }
  // Three arched shutters above a row of painted ceramic and plaster panels.
  const f = facade(b, x, 24.393)
  f.slab(0, 11.27, 6.25, 0.17, 0.6, slate, 0.19)
  f.slab(0, 11.44, 6.3, 0.16, 0.7, tile, 0.24)
  for (const u of [-2.91, 2.91]) {
    f.slab(u, 0.12, 0.21, 11.11, 0.245, porcelain, 0.058)
    f.slab(u, 4.13, 0.38, 0.38, 0.35, mint, 0.09)
    f.slab(u, 7.61, 0.37, 0.26, 0.29, porcelain, 0.09)
    f.slab(u, 10.88, 0.42, 0.31, 0.42, mint, 0.09)
  }
  for (const y of [4.03, 4.27, 7.83, 10.79]) f.slab(0, y, 6.16, 0.14, 0.29, y === 4.03 ? wood : ivory, 0.082)
  for (const n of [-1, 0, 1]) {
    const u = n * 1.72
    f.arch(u, 7.96, 1.54, 2.49, porcelain, 0.035)
    f.arch(u, 7.96, 1.33, 2.37, wood, 0.066)
    f.arch(u, 8.84, 1.18, 1.4, ink, 0.092)
    f.panel(u, 5.11, 1.38, 2.16, wood, 0.048)
    for (const d of sides) {
      for (const y of [5.21, 8.04]) {
        f.panel(u + 0.29 * d, y, 0.52, 1.68, slate, 0.095)
        for (let i = 0; i < 9; i++) f.panel(u + 0.29 * d, y + 0.19 * i, 0.51, 0.047, ink, 0.12)
      }
      f.slab(u + 0.7 * d, 5.11, 0.06, 2.19, 0.36, wood, 0.125)
    }
    for (const y of [4.58, 7.29]) {
      f.slab(u, y, 1.61, 0.5, 0.108, porcelain, 0.052)
      f.panel(u, y + 0.055, 1.44, 0.39, mint, 0.117)
      for (let i = -1; i <= 1; i++) {
        f.disc(u + i * 0.46, y + 0.25, 0.135, i ? terracotta : azure, 0.134, 6)
        f.disc(u + i * 0.46, y + 0.25, 0.066, ivory, 0.145, 6)
      }
    }
  }
  f.slab(0, 3.86, 5.9, 0.19, 0.39, vermilion, 0.166)
  f.panel(0, 0.18, 1.85, 2.69, wood)
  f.panel(0, 0.18, 1.54, 2.47, ink, 0.045)
  f.slab(0, 2.93, 1.65, 0.61, 0.115, oxblood, 0.05)
  for (const d of sides) {
    f.line(0.26 * d, 3.43, 0.26 * d, 3.054, 0.043, gold, 0.125)
    for (let i = 0; i < 3; i++)
      f.line(0.096 * d, 3.113 + i * 0.13, 0.41 * d, 3.113 + i * 0.13, 0.037, gold, 0.125)
    f.panel(1.778 * d, 1.09, 0.92, 1.59, wood)
    f.panel(1.778 * d, 1.14, 0.82, 1.43, ink, 0.038)
    for (let j = -2; j <= 2; j++) f.panel(1.778 * d + j * 0.159, 1.14, 0.037, 1.43, slate, 0.06)
    const gate = facade(b, x + d * 1.05, 24.57, -d * 0.73)
    gate.slab(0, 0.17, 0.49, 1.92, 0.06, wood)
    for (let j = 0; j < 3; j++) {
      gate.panel(0, 0.27 + j * 0.59, 0.37, 0.47, 0xbc834a, 0.037)
      gate.panel(0, 0.32 + j * 0.59, 0.26, 0.37, wood, 0.045)
      gate.disc(0, 0.51 + j * 0.59, 0.078, gold, 0.05, 5)
    }
    lantern(b, x + d * 1.89, 3.05, 24.65, 0.24)
    palm(b, x + d * 2.34, 24.7)
  }
}

export function mariamman(b: Batch, far = false) {
  const x = -3.45,
    z = 20.67,
    salmon = 0xec8768,
    lotus = 0xf580ae,
    violet = 0x634087,
    cobalt = 0x1c6aa5,
    mint = 0x5fc7b7
  const colors = [vermilion, cobalt, mint, lotus, gold, violet]
  b.box(-1.37, 0, 2.2, 17.32, 0.36, 36.25, limestone)
  b.box(-2.03, 0.36, -1.18, 14.88, 5.8, 32.68, ivory)
  b.box(7.45, 0, -7.94, 7.6, 7.28, 14.3, 0xffdbb2)
  b.box(6, 0, 10, 5.85, 6.67, 10.3, ivory)
  roof(b, -2, 6.16, -1.22, 15.72, 1.8, 32.94, terracotta)
  roof(b, 7.33, 7.28, -7.93, 7.98, 1.57, 14.79, tile)
  b.box(5.92, 6.67, 10, 6.3, 0.4, 10.89, limestone)
  const upper = facade(b, 5.92, 15.26)
  upper.panel(0, 4.68, 5.72, 1.82, oxblood)
  run(4, 0, 5.78, (u) => upper.slab(u, 4.58, 0.34, 2.04, 0.21, porcelain))
  if (far) {
    for (const v of [-11.68, 4]) {
      b.drum(-3, 7.51, v, 2.08, 2.27, cobalt, 6, 1.57)
      b.drum(-3, 9.78, v, 1.86, 1.56, gold, 6, 0.16)
    }
  } else
    for (const [u, v, r, y] of [
      [-3, -11.68, 2.45, 7.39],
      [-3, 4, 1.48, 7.49],
      [7, -11, 1.88, 8.39],
    ]) {
      for (let j = 0; j < 3; j++) {
        b.drum(u, y + 0.71 * j, v, r * (1 - 0.15 * j), 0.61, colors[j + 2], 8)
        b.drum(u, y + 0.71 * j + 0.59, v, r * (1.12 - 0.15 * j), 0.14, gold, 8)
      }
      b.orb(u, y + 2.19, v, r * 0.58, r * 0.59, r * 0.58, lotus, 8, 4)
      b.drum(u, y + 2.17 + r * 0.56, v, 0.213, 0.59, gold, 5, 0.046)
    }
  // Low wall and the sacred cows standing watch above its cornice.
  for (const [u, v, w, d] of [
    [-10.14, 1.47, 0.79, 39.5],
    [7.02, 13.63, 0.72, 17.7],
    [-1.67, 20.67, 17.17, 1.39],
  ]) {
    b.box(u, 0, v, w, 3.48, d, ivory)
    b.box(u, 3.48, v, w + 0.16, 0.3, d + 0.16, salmon)
    b.box(u, 3.78, v, w + 0.31, 0.16, d + 0.31, porcelain)
  }
  if (!far) {
    const west = facade(b, -10.57, 1.47, PI * 0.5)
    run(8, 0, 37.71, (u) => {
      west.disc(u, 1.71, 0.57, salmon)
      west.disc(u, 1.71, 0.41, oxblood, 0.04)
      west.panel(u, 1.3, 0.07, 0.82, ivory, 0.067)
      west.panel(u, 1.67, 0.82, 0.07, ivory, 0.067)
    })
    const east = facade(b, 11.27, -7.93, -PI * 0.5)
    run(4, 0, 13.51, (u) => east.arch(u, 4.15, 1.72, 2.13, teal))
  }
  const wall = facade(b, 0, 21.4)
  if (!far)
    for (const u of [-9.09, 1.94, 5.83]) {
      wall.disc(u, 1.54, 0.61, vermilion)
      wall.disc(u, 1.54, 0.548, oxblood, 0.02)
      for (let j = -1; j <= 1; j++) {
        wall.panel(u + 0.24 * j, 1.14, 0.045, 0.8, salmon, 0.046)
        wall.panel(u, 1.52 + 0.24 * j, 0.81, 0.045, salmon, 0.046)
      }
      b.orb(u, 4.23, 20.77, 0.82, 0.41, 0.348, porcelain, 7, 3)
      b.box(u, 4.33, 20.77, 0.68, 0.27, 0.72, teal)
      b.orb(u + 0.568, 4.55, 20.9, 0.255, 0.286, 0.23, porcelain, 6, 3)
      for (const s of sides)
        b.rod([u + 0.568 + s * 0.13, 4.74, 20.9], [u + 0.568 + s * 0.2, 4.92, 20.9], 0.051, slate)
    }
  for (const s of sides) {
    b.box(x + s * 2.996, 0, z, 1.66, 4.97, 5.59, slate)
    b.box(x + s * 2.996, 0.12, z, 1.86, 0.82, 5.82, 0x58607b)
    b.box(x + s * 2.996, 4.38, z, 1.91, 0.53, 5.82, 0x58607b)
  }
  const door = facade(b, x, 21.459)
  door.panel(0, 0.19, 4.19, 4.87, oxblood)
  for (const s of sides) {
    door.panel(s, 0.26, 1.91, 4.63, 0xb85d35, 0.032)
    if (!far)
      for (let i = 0; i < 7; i++)
        for (const a of [0.55, 1.43]) door.disc(s * a, 0.61 + 0.597 * i, 0.087, gold, 0.053, 5)
  }
  b.box(x, 4.925, z, 8.05, 0.55, 6.15, slate)
  // Brightly painted gopuram: stepped bands, a recessed centre, small
  // sculpted figures and a finial-lined vaulted crown over South Bridge Road.
  for (let row = 0; row < 5; row++) {
    const y = 5.475 + row * 1.684,
      w = 7.64 - 0.748 * row,
      d = 5.21 - 0.44 * row
    b.box(x, y, z, w, 1.59, d, colors[(row + 5) % 6])
    b.box(x, y + 0.01, z, w + 0.43, 0.145, d + 0.45, salmon)
    b.box(x, y + 0.17, z, w + 0.28, 0.095, d + 0.3, mint)
    b.box(x, y + 1.51, z, w + 0.16, 0.17, d + 0.22, gold)
    for (const side of sides) {
      const f = facade(b, x, z + side * (0.5 * d + 0.026), side === 1 ? 0 : PI)
      if (far) {
        run(7, 0, w, (u, i) => f.panel(u, y + 0.41, 0.43, 0.86, colors[(i + row + 2) % 6]))
        continue
      }
      f.arch(0, y + 0.276, 0.99, 1.19, ink)
      run(7, w > 6 ? 0 : 0.01, w, (u, i) => {
        const c = colors[(i * 2 + row) % 6],
          p = f.p
        const r = i === 3 ? 0.204 : 0.16
        b.drum(...p(u, y + 0.27, 0.142), r * 1.52, 0.432, c, 5, r * 0.74)
        b.orb(...p(u, y + 0.807, 0.151), r * 1.1, 0.252, r * 0.83, colors[(i + row + 2) % 6], 5, 3)
        b.drum(...p(u, y + 1.049, 0.151), r, 0.23, ivory, 4)
        b.drum(...p(u, y + 1.268, 0.151), r * 1.13, 0.199, gold, 4, 0.034)
        if (i % 2 === 0)
          for (const s of sides) {
            b.rod(p(u, y + 0.81, 0.15), p(u + s * r * 1.76, y + 1.048, 0.18), 0.063, mint, 3)
          }
      })
      const sf = facade(b, x + side * w * 0.5, z, -side * PI * 0.5)
      run(4, 0, d, (u) => {
        sf.arch(u, y + 0.41, 0.53, 1.03, cobalt, 0.043, 3)
        sf.disc(u, y + 0.954, 0.167, gold, 0.062, 5)
        sf.panel(u, y + 0.4, 0.26, 0.33, lotus, 0.066)
      })
    }
  }
  b.box(x, 13.879, z, 4.48, 0.39, 3.29, vermilion)
  b.rod([x - 1.93, 14.34, z], [x + 1.93, 14.34, z], 0.74, mint, 10)
  if (!far)
    run(7, x, 4.08, (u) => {
      b.drum(u, 14.66, z, 0.18, 0.51, vermilion, 6)
      b.drum(u, 15.17, z, 0.156, 0.5, gold, 5, 0.023)
    })
  for (const d of sides) {
    b.orb(x + d * 2, 14.68, z, 0.38, 0.664, 0.78, violet, 6, 3)
    b.drum(x + d * 2, 15.11, z, 0.238, 0.79, gold, 6, 0.036)
  }
}
