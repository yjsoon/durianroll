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
  porcelain,
  limestone,
  ivory,
  marble,
  slate,
  terracotta,
  brick,
  sea,
  ink,
  gold,
  vermilion,
  oxblood,
} from './civic-kit'

// A tiny, self-contained set of geometric sign letters. Every stroke shares
// the building mesh, so neither fonts nor additional textures are required.
type Face = ReturnType<typeof facade>
const strokes: Record<string, string> = {
  A: '00 25 40,12 32',
  C: '45 15 04 01 10 40',
  E: '45 05 00 40,02 32',
  F: '00 05 45,02 32',
  L: '05 00 40',
  M: '00 05 22 45 40',
  R: '00 05 35 44 43 32 02,22 40',
  S: '45 15 04 03 42 41 30 00',
  W: '05 10 23 30 45',
  X: '05 40,00 45',
  珍: '06 26,14 16,14 11,03 23,00 21,24 56 74,33 54,32 63,30 72',
  珠: '06 26,11 16,03 23,00 21,34 46,35 75,33 73,56 50,53 30,53 70',
  坊: '16 11,04 24,00 21,56 55,35 75,45 43 31 20,43 63 60 50',
}
export function letters(
  f: Face,
  text: string,
  u: number,
  y: number,
  width: number,
  h: number,
  color: number,
  v = 0.06,
) {
  const step = width / text.length
  run(text.length, u, width, (x, i) => {
    const large = text.charCodeAt(i) > 127
    for (const path of strokes[text[i]].split(',')) {
      const parts = path.split(' ')
      const point = (str: string): [number, number] => [
        x + (+str[0] / (large ? 7 : 4) - 0.5) * step * 0.78,
        y + (h * +str[1]) / (large ? 6 : 5),
      ]
      for (let j = 1; j < parts.length; j++)
        f.line(...point(parts[j - 1]), ...point(parts[j]), (large ? 0.076 : 0.112) * h, color, v)
    }
  })
}

export function wealth(b: Batch) {
  const bronze = 0xc07341,
    amber = 0xf9ae58,
    water = 0x38b8e0,
    foam = 0xb2f2fc
  b.drum(0, 0, 0, 23.5, 0.38, slate, 40)
  b.drum(0, 0.38, 0, 23.4, 0.25, limestone, 40)
  b.drum(0, 0.63, 0, 21.4, 0.08, water, 40)
  b.drum(0, 0.71, 0, 7, 0.35, porcelain, 24)
  b.drum(0, 1.06, 0, 6.5, 0.12, 0x5acfe5, 24)
  b.drum(0, 1.18, 0, 3.4, 0.32, bronze, 20)
  b.drum(0, 1.5, 0, 3.2, 0.07, water, 20)
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2 + 0.7
    const point = (r: number, y: number): V => [cos(a) * r, y, sin(a) * r]
    b.drum(...point(16.7, 0.71), 1.93, 0.72, slate, 8)
    b.rod(point(16.7, 1.43), point(10.65, 12.98), 1.03, bronze, 10)
    b.rod(point(16.7, 1.43), point(16.2, 2.41), 1.154, amber, 10)
  }
  const ring = (a: number, u: number, r: number, y: number, thickness: number): V => [
    cos(a) * (r + thickness * cos(u)),
    y + thickness * sin(u),
    sin(a) * (r + thickness * cos(u)),
  ]
  // An inward curtain of individual water jets leaves sight-lines through
  // the model at street level. Each tube is merged into the common buffer.
  for (let i = 0; i < 48; i++) {
    const a = (i * tau) / 48,
      c = ((i + 1) * tau) / 48
    for (let k = 0; k < 8; k++) {
      const p = (t: number, j: number) => ring(t, (j * tau) / 8, 10.7, 12.98, 0.82)
      b.quad(p(a, k), p(a, k + 1), p(c, k + 1), p(c, k), k === 3 || k === 1 ? amber : bronze)
    }
    function spray(t: number): V {
      const r = 10.27 - 5.95 * t
      return [r * cos(a), 12.31 - 1.02 * t - 10.11 * t * t, r * sin(a)]
    }
    for (let j = 0; j < 4; j++)
      b.rod(spray(j / 4), spray((j + 1) / 4), i % 2 ? 0.072 : 0.114, i % 3 ? foam : 0x6bd6ef, 3)
    if (i % 3 === 0) {
      const h = 2.63 + 0.44 * sin(i * 31)
      b.rod([2.6 * cos(a), 1.5, 2.6 * sin(a)], [0.83 * cos(a), h, 0.83 * sin(a)], 0.148, foam, 4)
      b.rod([0.83 * cos(a), h, 0.83 * sin(a)], [0, 1.52, 0], 0.149, water, 4)
    }
    const mark = (r: number, t: number, y: number): V => [r * cos(t), y, r * sin(t)]
    b.quad(
      mark(21.44, a, 0.64),
      mark(21.44, c, 0.64),
      mark(22.85, c, 0.64),
      mark(22.85, a, 0.64),
      i % 2 ? 0xf8d7a0 : 0xd5854c,
    )
  }
}

export function maxwell(b: Batch) {
  const roofTile = 0xce7150,
    cornice = 0x338f80,
    copper = 0x638797
  b.box(0, 0, 0, 41.1, 0.27, 80, limestone)
  // Three long hawker aisles. Slatted clerestories and two gable heights.
  for (let i = -1; i <= 1; i++) {
    const x = i * 13.58,
      h = i === 0 ? 1.67 : 0
    b.box(x, 0.27, 0, 13.36, 3.82, 79.05, 0x715452)
    b.box(x, 4.09, 0, 13.64, 0.42, 79.8, 0xffd68a)
    b.box(x, 4.51, 0, 13.54, h + 0.28, 79.61, ivory)
    roof(b, x, 4.79 + h, 0, 13.93, 2.42, 80.5, roofTile, 0)
    b.box(x, 6.48 + h, 0, 3.34, 1.53, 74.83, copper)
    roof(b, x, 8 + h, 0, 3.66, 1.1, 75.1, 0x9ebecd, 0)
    for (const d of sides) {
      const f = facade(b, x, 40.3 * d, d === 1 ? 0 : PI)
      f.pediment(0, 4.75 + h, 13.86, 2.4, 0, 0xfff1d4, porcelain)
      f.disc(0, 5.68 + h, 0.59, brick, 0.05)
      f.disc(0, 5.68 + h, 0.39, oxblood, 0.094)
      for (let j = 0; j < 10; j++) {
        const z = -34.695 + 7.71 * j
        b.quad(
          [x + 1.69 * d, 6.72 + h, z - 3.3],
          [x + 1.69 * d, 6.72 + h, z + 3.3],
          [x + 1.69 * d, 7.83 + h, z + 3.3],
          [x + 1.69 * d, 7.83 + h, z - 3.3],
          sea,
        )
        b.rod([x, 7.24 + h, z], [x + d * 6.97, 4.82 + h, z], 0.085, 0xe59578, 3)
      }
      run(4, 0, 12.62, (u) => {
        f.panel(u, 1.07, 2.44, 2.34, ink, -0.69)
        f.panel(u, 2.67, 2.42, 0.61, [vermilion, gold, sea][i + 1], -0.63)
        f.panel(u, 0.82, 2.39, 0.58, ivory, -0.67)
        f.panel(u, 1.41, 2.39, 0.13, 0xffbd52, -0.62)
        f.slab(u, 0.27, 0.36, 3.94, 0.49, ivory, -0.38)
        f.slab(u, 0.27, 0.47, 0.71, 0.57, terracotta, -0.36)
      })
      f.slab(0, 3.83, 13.62, 0.39, 0.66, cornice, -0.18)
      f.slab(0, 4.18, 13.62, 0.19, 0.8, gold, -0.18)
    }
  }
  const colors = [vermilion, gold, 0x2e8b75, 0x5191c2]
  for (const s of sides) {
    const f = facade(b, 20.35 * s, 0, (-PI / 2) * s)
    run(18, 0, 79, (u, i) => {
      f.panel(u, 0.36, 4.05, 3.19, ink)
      f.panel(u, 0.51, 4.13, 0.91, i % 3 ? ivory : 0xffdfa1, 0.08)
      f.panel(u, 2.73, 4.15, 0.86, colors[i % 4], 0.06)
      f.panel(u, 3.02, 2.11, 0.22, porcelain, 0.21)
      f.panel(u - 1.42, 2.92, 0.38, 0.42, ink, 0.21)
      f.slab(u - 2.16, 0.27, 0.27, 4.02, 0.64, 0xffda87, 0.14)
      f.slab(u - 2.16, 0.27, 0.45, 0.59, 0.72, brick, 0.14)
    })
    f.slab(0, 3.81, 79.9, 0.42, 0.91, cornice, 0.22)
    f.slab(0, 4.22, 79.9, 0.16, 1, gold, 0.22)
  }
  b.box(-1, 0, 43.06, 10.13, 0.22, 6.17, porcelain)
  for (const x of [-5.58, 3.58]) {
    b.box(x, 0.21, 45.7, 0.61, 3.59, 0.7, 0xffd395)
    b.box(x, 0.2, 45.7, 0.84, 0.86, 0.83, terracotta)
  }
  b.box(-1, 3.8, 43.08, 10.7, 1.24, 6.27, cornice)
  roof(b, -1, 5.04, 43.08, 10.74, 1.42, 6.41, terracotta)
  letters(facade(b, -1, 46.23), 'MAXWELL', 0, 4.03, 7.84, 0.79, porcelain)
  const rear = facade(b, 0, -40.73, PI)
  rear.slab(0, 4.68, 11.67, 1.57, 0.49, cornice, -0.13)
  letters(rear, 'MAXWELL', 0, 5, 8.17, 0.91, porcelain, 0.15)
}

export function peoplesPark(b: Batch) {
  // 2025 red and white scheme. The OSM building part for the residential
  // slab is only 15 m thick and runs perpendicular to the podium frontage.
  const red = 0xe74339,
    rust = 0xb12f32,
    metal = 0x7a868c,
    glass = 0x34445c
  b.box(1, 0, 0, 123.98, 15.51, 72.49, red)
  b.box(-18.5, 0, -47.75, 26.84, 15.48, 23.75, rust)
  b.box(-9.2, 0, -67.67, 8.28, 15.45, 16.19, rust)
  b.box(1, 15.51, 0, 124.12, 1.14, 72.72, porcelain)
  b.box(1, 16.65, 0, 122.68, 0.15, 71.18, metal)
  for (const s of sides) {
    for (const f of [facade(b, 1, s * 36.32, s > 0 ? 0 : PI), facade(b, 1 + s * 62.02, 0, (-s * PI) / 2)]) {
      f.panel(0, 0.14, 68, 5.24, ink)
      f.panel(0, 6.78, 67, 5.56, rust)
      run(9, 0, 66, (u, i) => {
        f.panel(u, 0.55, 6.21, 4.08, i % 3 === 1 ? 0x83b3be : glass, 0.04)
        f.panel(u, 7.36, 6, 4.34, [gold, sea, porcelain][i % 3], 0.04)
        f.panel(u, 8.61, 3.74, 1.46, i % 3 ? red : ink, 0.07)
        f.slab(u + 3.53, 0.03, 0.56, 5.41, 0.96, limestone, 0.18)
      })
      f.slab(0, 5.41, 69.72, 0.61, 1.13, porcelain, 0.38)
      f.panel(0, 13.58, 70, 0.48, porcelain)
    }
    for (let i = 0; i < 5; i++) {
      const x = 11.66 * i + 1
      b.box(x, 16.8, s * 17.3, 8.1, 1.31, 7.13, marble)
      b.box(x, 18.11, s * 17.3, 6.81, 0.22, 5.79, slate)
    }
  }
  const x = -25.43,
    z = -11.47
  b.box(x, 16.8, z, 9.74, 3.7, 86.5, marble)
  b.box(x, 20.5, z, 14.32, 75.74, 95.82, red)
  b.box(x, 96.24, z, 14.6, 6.76, 96.15, porcelain)
  for (const s of sides) {
    const f = facade(b, x + 7.18 * s, z, -PI * 0.5 * s)
    // A white circular figure spans the red balconies. For every storey,
    // clip its sectors to that row instead of duplicating apartment meshes.
    for (let j = 0; j < 25; j++) {
      const h = 20.72 + 3 * j
      const y = h + 1.54 - 58
      const half = (r: number) => Math.sqrt(Math.max(0, r * r - y * y))
      const border = half(28),
        middle = half(19.2)
      if (border > 0) {
        f.panel(0, h, border * 2, 2.96, porcelain, 0.016)
        if (middle > 0) f.panel(0, h, middle * 2, 2.96, red, 0.031)
      }
      f.panel(0, h + 0.28, 95.71, 1.47, glass, 0.046)
      f.panel(0, h + 1.72, 95.79, 0.19, 0x9ba6b0, 0.058)
      for (let k = 0; k < 11; k++) {
        const u = (k - 5) * 8.51
        f.panel(u, h + 0.31, 4.64, 1.28, (j * 5 + k) % 7 === 1 ? 0xb5c8bb : ink, 0.069)
        if ((j + 2 * k) % 5 === 0) f.panel(u + 1.05, h + 0.38, 0.92, 0.81, 0xf2cc8d, 0.085)
      }
    }
    run(12, 0, 95.64, (u) => f.slab(u, 20.54, 0.26, 75.53, 0.5, rust, 0.157))
    run(11, 0, 94.5, (u) => {
      f.disc(u, 99.58, 1.83, metal, 0.157, 9)
      f.disc(u, 99.58, 1.42, glass, 0.184, 9)
    })
    const end = facade(b, x, z + 47.95 * s, s > 0 ? 0 : PI)
    end.panel(0, 20.51, 14.33, 75.72, red)
    for (let j = 0; j < 4; j++) end.panel(0, 39.66 + j * 14.45, 14.32, 1.14, glass, 0.03)
    for (const [i, char] of [...'珍珠坊'].entries())
      letters(end, char, 0, 72.15 - i * 14.45, 11.6, 8.92, porcelain, 0.094)
    end.disc(0, 91.15, 4.22, porcelain, 0.06, 18)
    end.disc(0, 91.15, 3.38, red, 0.079, 18)
    end.line(-1.29, 92.9, 2, 89.52, 0.92, porcelain, 0.094)
    for (let j = 0; j < 3; j++) end.disc(4.43 * (j - 1), 99.7, 0.66, slate, 0.21, 6)
  }
}
