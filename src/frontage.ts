import { Art, white, cream } from './art'
import { mulberry, area, type Pt } from './geo'
import { stairLanding } from './seng-poh'

const digits: Record<string, string> = {
  '0': '123567',
  '1': '23',
  '2': '12457',
  '3': '12347',
  '4': '2346',
  '5': '13467',
  '6': '134567',
  '7': '123',
  '8': '1234567',
  '9': '123467',
  A: '123456',
  B: '34567',
  C: '1567',
  D: '23457',
}
const bars = [
  [0, -1],
  [1, -0.5],
  [1, 0.5],
  [0, 0],
  [-1, 0.5],
  [-1, -0.5],
  [0, 1],
]
export const walkUp = (x: number, z: number, h: number, kind: string) =>
  h > 7 &&
  h < 18 &&
  x > -3010 &&
  x < -2380 &&
  z > -160 &&
  z < 369 &&
  (kind.startsWith('hdb') || kind === 'condo')
// Camera-only stairwell projections. The entrance wall stands nearly
// 90 cm outside the surveyed footprint. Cache against the streamed ring
// so unloading the block also releases this small set of extra edges.
const stairAt = 0.247
export const walkUpStairs = new WeakMap<Pt[], Pt[][]>()
export function registerWalkUp(wall: Pt[]) {
  const face = area(wall) < 0 ? 1 : -1
  const stairs: Pt[][] = []
  for (let i = 0; i < wall.length; i++) {
    const [x, z] = wall[i],
      [bx, bz] = wall[(i + 1) % wall.length],
      length = Math.hypot(bx - x, bz - z)
    if (length < 20) continue
    const c = (bx - x) / length,
      s = (z - bz) / length
    for (const sign of [-1, 1]) {
      const at = length * (0.5 + stairAt * sign)
      const corner = (along: number, across: number): Pt => [
        x + (at + along) * c + face * s * across,
        z - (at + along) * s + face * c * across,
      ]
      stairs.push([corner(-1.4, 0), corner(1.4, 0), corner(1.4, 1.06), corner(-1.4, 1.06)])
    }
  }
  if (stairs.length) walkUpStairs.set(wall, stairs)
}

// Give the low-rise estate its own treatment. The surveyed footprints and
// heights remain unchanged. Fine details represent the neighbourhood style.
export function frontage(
  a: Art,
  id: number,
  old: boolean,
  h: number,
  name: string,
  x: number,
  z: number,
  width: number,
  angle: number,
  face: number,
  floors = Math.max(1, Math.round(h / 3.25)),
) {
  const c = Math.cos(angle),
    s = Math.sin(angle),
    rng = mulberry(id * 21 + Math.round(x * 15 + z * 9))
  const add = (hex: number, u: number, y: number, q: number, w: number, d: number, b: number) =>
    a.box(hex, x + c * u + face * s * q, y, z - s * u + face * c * q, w, d, b, angle)
  const step = h / floors
  if (old) {
    add(0x6d9387, 0, 0.53, 0.12, width + 0.08, 1.031, 0.17)
    add(0xfff6d9, 0, 1.081, 0.16, width + 0.07, 0.107, 0.19)
    for (let f = 1; f < floors; f++) {
      const y = step * f
      add(cream, 0, y - 0.07, 0.31, width + 0.19, 0.159, 0.98)
      add(0x91b7ad, 0, y - 0.191, 0.69, width + 0.165, 0.077, 0.171)
      add(0xfffaea, 0, y + 0.455, 0.18, width, 0.109, 0.236)
    }
    add(white, 0, h + 0.184, 0.05, width + 0.11, 0.496, 0.27)
    add(0x66aaa0, 0, h + 0.462, 0.023, width + 0.26, 0.135, 0.389)
    if (width >= 20) {
      for (const sign of [-1, 1]) {
        const u = width * stairAt * sign
        // 1949 HDB records: 17 & 18 Tiong Bahru Rd, 19 Lim Liak St.
        if (id === 60829 || id === 57146 || id === 57143) {
          add(0x264958, u, h / 2, 0.29, 2.68, h, 0.18)
          for (const side of [-1, 1]) add(white, u + side * 1.2, h / 2, 0.4, 0.34, h, 0.83)
          add(cream, u, 2.76, 0.5, 2.78, 0.32, 1.06)
          add(0x55988c, u, 1.22, 0.4, 1.54, 2.44, 0.08)
          add(white, u, h + 0.24, 0.42, 2.78, 0.51, 1.05)
          stairLanding(a, x + c * u, z - s * u, angle, face, step)
          continue
        }
        add(0xeee4cc, u, h * 0.501, 0.379, 2.61, h + 0.427, 0.871)
        add(white, u, h + 0.42, 0.477, 3, 0.283, 1.33)
        add(0x385860, u, 1.27, 0.851, 2.25, 2.565, 0.077)
        add(cream, u, 2.675, 1.1, 2.88, 0.245, 2.002)
        add(0x2c9383, u, 2.68, 2.09, 2.89, 0.112, 0.083)
        for (let f = 1; f < floors; f++) {
          const y = f * step + 0.35
          add(0x487a77, u, y, 0.841, 1.32, 2.146, 0.082)
          for (let n = 0; n < 6; n++) add(white, u, y - 0.89 + 0.347 * n, 0.9, 1.345, 0.116, 0.085)
        }
        for (const side of [-1, 1]) add(0x739394, u + side * 1.752, h * 0.49, 0.35, 0.124, h, 0.14)
      }
      for (let i = 0; i < 10; i++) {
        const u = (rng() - 0.5) * (width - 3.6),
          f = 1 + Math.floor(rng() * (floors - 1))
        if (Math.abs(Math.abs(u) - width * stairAt) < 3) continue
        const y = f * step + 1.087
        if (i % 2) {
          add(0x667e80, u, y, 0.632, 2.824, 0.057, 0.067)
          for (let k = 0; k < 4; k++) {
            const color = [0xff7165, 0x52b3d3, 0xf9cb39, white, 0xb3a6ef][(id + k + i) % 5]
            add(color, u - 0.97 + k * 0.63, y - 0.319, 0.649, 0.532, 0.71, 0.041)
            add(color, u - 0.97 + k * 0.63, y - 0.149, 0.649, 0.64, 0.22, 0.044)
          }
        } else {
          add(0xe2e2d5, u, y, 0.326, 0.918, 0.663, 0.486)
          add(0x798f90, u - 0.154, y, 0.58, 0.445, 0.453, 0.04)
          for (let k = 0; k < 5; k++) add(cream, u - 0.154, y - 0.168 + 0.086 * k, 0.612, 0.466, 0.032, 0.07)
        }
      }
    }
  }
  if (name.startsWith('Blk ') && width > 6 && width < 60) {
    const code = name.slice(4).toUpperCase()
    if (code.length > 4 || ![...code].every((d) => digits[d])) return
    const u = -width * 0.5 + 2.18,
      y = Math.min(12.5, h - 1.71)
    add(0xfff8d8, u, y, 0.795, code.length * 0.86 + 0.59, 2.28, 0.345)
    for (let n = 0; n < code.length; n++) {
      const x0 = u + 0.83 * (n - (code.length - 1) * 0.5) * face
      for (const b of digits[code[n]]) {
        const [dx, dy] = bars[Number(b) - 1]
        add(
          0x215971,
          x0 + dx * 0.272 * face,
          y - dy * 0.601,
          0.997,
          dx ? 0.144 : 0.637,
          dx ? 0.675 : 0.142,
          0.077,
        )
      }
    }
  }
}
// A facade atlas represents four neighbouring bays. Use a repeating row
// of louvres and sliding panels instead of one window copied up the whole wall.
export function windows(p: CanvasRenderingContext2D, style: number) {
  const rect = (c: string, x: number, y: number, w: number, h: number) => {
    p.fillStyle = c
    p.fillRect(x, y, w, h)
  }
  if (style === 5) {
    // Three double-height glazed bays with silver fins. Leave white
    // in the texture corners for untextured trim sharing this draw.
    rect('#fffefb', 0, 0, 512, 384)
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 3; j++) {
        const u = 64 * i,
          y = 128 * j
        rect('#344f60', u + 2, y + 3, 60, 122)
        rect(['#4a8295', '#649ead', '#59899e', '#588396'][(i + 3 * j) % 4], u + 4, y + 5, 56, 99)
        rect('#9dbfbd', u + 6, y + 12, 52, 4)
        rect('#285066', u + 4, y + 87, 56, 21)
        rect('#316374', u + 4, y + 104, 56, 10)
        rect('#b0c8c9', u + 3, y + 64, 58, 3)
        rect('#eac28a', u + 3, y + 113, 58, 4)
        if ((i + 2 * j) % 3 === 1)
          for (let a = 0; a < 30; a++) rect('#9ecbd4', u + 5 + a, y + 56 - a * 1.51, 2, 16)
      }
    return
  }
  const walk = style === 3,
    shop = style === 2,
    modern = style === 4
  const random = mulberry(3731 + style)
  for (let y = 0; y < 3; y++)
    for (let x = 0; x < 4; x++) {
      p.save()
      p.translate(x * 128, y * 128)
      rect('#fffefb', 0, 0, 128, 128)
      if (walk) {
        rect('#d3d9d3', 0, 16, 128, 84)
        rect('#ecf4ef', 0, 27, 128, 78)
        rect('#639491', 3, 28, 122, 63)
      }
      const bays = modern ? 2 : shop ? 2 : 3
      for (let j = 0; j < bays; j++) {
        const width = walk ? 40 : modern ? 43 : shop ? 44 : 31
        const f = (128 - bays * width) / 2 + width * j
        const tint = random()
        rect('#fffef0', f, 20, width, 74)
        rect(tint < 0.3 ? '#335e71' : tint < 0.7 ? '#638999' : '#6997a3', f + 2, 24, width - 4, 66)
        rect('#32586c', f + 2, 24, width - 4, 10)
        rect('#91b6bf', f + 2, 56, width - 4, 4)
        rect('#e7ebdd', f + 2, 61, width - 4, 3)
        if (shop) {
          const paint = ['#4e9d8a', '#5396a8', '#336e78'][x % 3]
          rect(paint, f + 3, 27, width - 6, 70)
          for (let k = 0; k < 9; k++) rect('#285e62', f + 6, 31 + k * 7, width - 12, 2.82)
        } else if (tint < 0.28) {
          rect('#e2dfc7', f + 3, 33, width * 0.55, 55)
          rect('#fdf2c9', f + 7, 34, 4.5, 54)
        } else if (tint > 0.73) {
          rect('#305265', f + 2, 37, width * 0.59, 46)
          rect('#f1eacc', f + 3, 36, width - 6, 3.4)
        }
      }
      rect('#fdf9e8', 0, 93, 128, 5)
      rect('#9cada8', 0, 98, 128, 5)
      if (modern) {
        rect('#e6edf1', 0, 102, 128, 21)
        rect('#d1e5ed', 0, 116, 128, 12)
        rect('#8da2a4', 124, 0, 4, 128)
      }
      if (shop) {
        rect('#e3d6b1', 0, 12, 128, 8)
        rect('#ffcb89', 0, 116, 128, 12)
      }
      p.restore()
    }
}

// Interpret the podiums around Bayfront Avenue along each of the mapped
// walls. Their footprint, height and collection identity stay unchanged.
export function expo(a: Art, h: number, x: number, z: number, w: number, yaw: number, face: number) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const box = (t: number, u: number, y: number, q: number, width: number, height: number, depth: number) =>
    a.box(t, x + c * u + face * s * q, y, z - s * u + face * c * q, width, height, depth, yaw)
  box(0xf6e5c4, 0, h - 0.42, 0.17, w + 0.12, 0.87, 0.412)
  box(0x92b9bf, 0, h - 0.94, 0.213, w + 0.16, 0.224, 0.703)
  box(0xd9c6a4, 0, 1.055, 0.069, w, 2.11, 0.14)
  box(0x4c575f, 0, 0.288, 0.089, w, 0.576, 0.185)
  if (w < 7) return
  const bays = Math.max(1, Math.round(w / 6.52)),
    step = w / bays
  box(0x456578, 0, 5.406, 0.826, w, 0.289, 1.93)
  box(0xf7ecda, 0, 5.601, 1.842, w, 0.438, 0.214)
  box(0xe9ad59, 0, 5.876, 1.809, w, 0.136, 0.326)
  for (let i = 0; i < bays; i++) {
    const u = (i + 0.5) * step - w * 0.5
    box(0x7297a2, u, 2.245, 0.136, step - 0.4, 4.472, 0.119)
    box(0x20445a, u, 2.143, 0.204, step - 0.667, 3.914, 0.058)
    box(0xa8d1d2, u, 2.586, 0.24, step - 0.808, 0.222, 0.03)
    box(0xf6e3c8, u - step * 0.5, h * 0.5, 0.219, 0.443, h, 0.573)
    box(0x94acb2, u - step * 0.5, 2.315, 1.316, 0.304, 4.63, 0.31)
    box(0xe0d9c9, u - step * 0.5, 4.91, 1.313, 0.572, 0.788, 0.596)
    box(0xdbc79a, u, 1.832, 0.282, 0.09, 3.646, 0.084)
  }
  if (h > 24)
    for (let i = 0; i < 4; i++)
      box([white, 0xacc3c9][i % 2], 0, h - 1.83 - i * 0.471, 0.305, w + 0.184, 0.198, 0.786)
}
