import * as T from 'three'
import { Art, cream, gold, ink, red, teal, white } from '../../art'
import { mulberry } from '../../geo'
import { panel, bar, lamplit, pitch, rise, tread, type P } from './plan'

const skins = [0xf3b987, 0xe29b63, 0xc27b47, 0x99512f, 0x70402c],
  hairs = [0x28202e, 0x3a2a2c, 0x5a3527, 0x28202e],
  shirts = [red, white, 0x18b7b0, 0xff7a2f, gold, 0xed4b8b, 0x55b4f5, 0x9bcc36, 0x7b58d6],
  husk = 0x76b82a

// Only the side facing the road exists. Rows ahead hide most of the legs.
const arc = [-1.45, -0.5, 0.5, 1.45]
function shell(a: Art, colour: number[], z: number, x: number, y: number, r: number, y1: number, r1: number) {
  const at = (angle: number, h: number, w: number): P => [
    x - Math.cos(angle) * w * 0.8,
    h,
    z + Math.sin(angle) * w,
  ]
  for (let j = 0; j < 3; j++)
    panel(a, colour[j % colour.length], at(arc[j], y, r), at(arc[j + 1], y, r), at(arc[j + 1], y1, r1), at(arc[j], y1, r1))
}
function lid(a: Art, colour: number, z: number, x: number, y: number, r: number, peak: number) {
  const at = (angle: number): P => [x - Math.cos(angle) * r * 0.8, y, z + Math.sin(angle) * r]
  const top: P = [x + 0.06, peak, z]
  panel(a, colour, at(arc[0]), at(arc[1]), top)
  panel(a, colour, at(arc[1]), at(arc[2]), top)
  panel(a, colour, at(arc[2]), at(arc[3]), top)
}
// A flat limb, wide in Z so that it reads from the road.
function limb(a: Art, colour: number, x: number, z: number, y: number, x1: number, z1: number, y1: number, w = 0.11) {
  const l = Math.hypot(z1 - z, y1 - y),
    dz = ((y1 - y) / l) * w * 0.5,
    dy = ((z1 - z) / l) * w * 0.5
  panel(a, colour, [x, y + dy, z - dz], [x, y - dy, z + dz], [x1, y1 - dy, z1 + dz], [x1, y1 + dy, z1 - dz])
}

type Look = { skin: number; hair: number; shirt: number; hat: number; arms: number; size: number }
function person(a: Art, x: number, y: number, z: number, look: Look, far: boolean) {
  const { skin, hair, shirt, hat, arms, size: s } = look
  const h = (v: number) => y + v * s
  if (far) {
    // Two bold panels hold the colour of the crowd at a few pixels tall.
    panel(a, shirt, [x, h(0.3), z - 0.27], [x, h(0.3), z + 0.27], [x, h(1.14), z + 0.3], [x, h(1.14), z - 0.3])
    panel(a, hat === 3 ? hair : skin, [x, h(1.14), z - 0.18], [x, h(1.14), z + 0.18], [x, h(1.6), z + 0.17], [x, h(1.6), z - 0.17])
    return
  }
  // Long trousers start below the deck and come into view when a fan jumps up.
  panel(a, ink, [x, y - 0.44, z - 0.17], [x, y - 0.44, z + 0.17], [x, h(0.3), z + 0.2], [x, h(0.3), z - 0.2])
  shell(a, [shirt], z, x, h(0.28), 0.23 * s, h(1.1), 0.3 * s)
  lid(a, shirt, z, x, h(1.1), 0.3 * s, h(1.23))
  const scarf = hat === 3
  shell(a, scarf ? [hair, skin, hair] : [skin], z, x - 0.02, h(1.14), 0.17 * s, h(1.41), 0.22 * s)
  const crown = hat === 1 ? shirt : hat === 2 ? husk : hair
  shell(a, [crown], z, x - 0.02, h(1.41), 0.23 * s, h(1.55), 0.2 * s)
  lid(a, crown, z, x - 0.02, h(1.55), 0.2 * s, h(1.66))
  const face = x - 0.02 - 0.175 * s
  for (const e of [-1, 1])
    panel(a, ink, [face, h(1.31), z + (e * 0.075 - 0.025) * s], [face, h(1.31), z + (e * 0.075 + 0.025) * s], [face - 0.012, h(1.385), z + e * 0.075 * s])
  panel(a, 0x8c2f35, [face + 0.012, h(1.255), z - 0.055 * s], [face + 0.012, h(1.205), z], [face + 0.012, h(1.255), z + 0.055 * s])
  // Peaked cap, or a homemade durian hat.
  if (hat === 1)
    panel(a, white, [face - 0.17 * s, h(1.41), z - 0.13 * s], [face - 0.17 * s, h(1.41), z + 0.13 * s], [face + 0.02, h(1.45), z + 0.18 * s], [face + 0.02, h(1.45), z - 0.18 * s])
  if (hat === 2)
    for (const j of [-1, 0, 1])
      panel(a, j ? husk : 0xa9d43c, [x - 0.17, h(1.5), z + (j * 0.14 - 0.08) * s], [x - 0.17, h(1.5), z + (j * 0.14 + 0.08) * s], [x - 0.12, h(1.8 - 0.07 * Math.abs(j)), z + j * 0.21 * s])
  const shoulder = 0.27 * s
  // Both up, one up, clapping, or a foam hand held high.
  for (const e of [-1, 1]) {
    if (arms === 2) limb(a, skin, x - 0.16, z + e * shoulder, h(1), x - 0.4, z + e * 0.03, h(1.12))
    else if (arms === 0 || e === 1) {
      const hand = z + e * (shoulder + 0.09)
      limb(a, skin, x - 0.05, z + e * shoulder, h(1.08), x - 0.13, hand, h(1.75))
      if (arms === 3) {
        limb(a, gold, x - 0.14, hand, h(1.66), x - 0.15, hand, h(1.95), 0.27)
        limb(a, gold, x - 0.14, hand - 0.05, h(1.93), x - 0.15, hand - 0.05, h(2.2), 0.1)
      }
    } else limb(a, skin, x - 0.08, z - shoulder, h(1.07), x - 0.24, z - shoulder * 1.15, h(0.72))
  }
}

// Each block fills every other seat across five columns and two rows. Its
// partner takes the gaps, so neighbours bounce on different beats.
const spare = [2, 1, 6, 9]
export const taken = (variant: number, column: number, row: number) =>
  (column + row + variant) % 2 === 0 && spare[variant] !== column + row * 5
export function block(variant: number, far: boolean) {
  const a = new Art(),
    rand = mulberry(620 + variant)
  for (let row = 0; row < 2; row++)
    for (let c = 0; c < 5; c++) {
      if ((c + row + variant) % 2) continue
      const pick = (n: number) => Math.floor(rand() * n)
      const look = {
        skin: skins[pick(5)],
        hair: hairs[pick(4)],
        shirt: shirts[(variant * 5 + c + row * 3) % shirts.length],
        hat: [0, 0, 1, 2, 3, 0, 1][(variant * 3 + c + row * 2) % 7],
        arms: [0, 1, 2, 0, 3][(variant + c + row * 2) % 5],
        size: 0.88 + 0.16 * rand(),
      }
      if (look.hat === 3) look.hair = [0x2fa394, 0xf08aa5, 0x4d6fc4][pick(3)]
      const dx = (rand() - 0.5) * 0.12,
        dz = (rand() - 0.5) * 0.14
      if (taken(variant, c, row)) person(a, row * tread + dx, row * rise, (c - 2) * pitch + dz, look, far)
    }
  return lamplit(a).geo()
}

// Cloth in the plane of X, flying towards local +Z. `cheer` scales the fold
// and leans the fly, two motions that together read as a travelling ripple.
const fly = 1.55,
  low = 0.5,
  high = 1.5
const fold = (z: number) => 0.17 * Math.sin((z / fly) * 5.4) * Math.min(1, z / 0.5)
function cloth(a: Art, columns: number, lines: number, colour: (c: number, l: number) => number) {
  for (let c = 0; c < columns; c++)
    for (let l = 0; l < lines; l++) {
      const z = 0.03 + (fly * c) / columns,
        z1 = 0.03 + (fly * (c + 1)) / columns,
        y = low + ((high - low) * l) / lines,
        y1 = low + ((high - low) * (l + 1)) / lines
      panel(a, colour(c, l), [fold(z), y, z], [fold(z1), y, z1], [fold(z1), y1, z1], [fold(z), y1, z])
    }
}
export const designs = 4
const burst = [gold, 0xffdc5e]
export function flag(design: number) {
  const a = new Art()
  bar(a, cream, [0, -0.35, 0], [0, high + 0.07, 0], 0.055)
  if (design === 0) cloth(a, 6, 4, (c, l) => ((c + l) % 2 ? 0x1b2536 : white))
  if (design === 1) cloth(a, 6, 3, (_, l) => [0x18b7b0, white, 0xed4b8b][l])
  if (design === 2) {
    // A gold durian burst, painted on both faces of the green cloth.
    cloth(a, 6, 1, () => 0x2f8f4a)
    const y = (low + high) / 2,
      z = fly * 0.5
    for (const side of [-1, 1])
      for (let j = 0; j < 8; j++) {
        const at = (k: number, r: number): P => {
          const angle = (k * Math.PI) / 8,
            dz = Math.sin(angle) * r
          return [fold(z + dz) + side * 0.05, y + Math.cos(angle) * r, z + dz]
        }
        const points: P[] = [at(j * 2 - 1, 0.24), at(j * 2, 0.43), at(j * 2 + 1, 0.24), at(0, 0)]
        panel(a, burst[j % 2], ...(side > 0 ? points : points.reverse()))
      }
  }
  if (design === 3) cloth(a, 6, 2, (c, l) => ((c + (l ? 0 : 1)) % 3 === 0 ? gold : c % 2 ? 0xff7a2f : red))
  // Alternate designs fly the other way. Turning an instance round instead
  // would light the cloth from behind.
  if (design % 2) {
    for (let i = 2; i < a.p.length; i += 3) {
      a.p[i] *= -1
      a.n[i] *= -1
    }
    a.i.reverse()
  }
  return lamplit(a).geo()
}

export function farFlag() {
  const a = new Art()
  cloth(a, 2, 1, () => white)
  return lamplit(a).geo()
}

// Tall teardrop banners, as flown behind the Padang seating.
export function feather(far: boolean) {
  const a = new Art()
  if (!far) bar(a, cream, [0, 0, 0], [0, 4.7, 0], 0.07)
  const wide = [0.75, 0.95, 1, 0.9, 0.35],
    tint = [red, 0xff7a2f, gold, 0x18b7b0]
  for (let j = 0; j < 4; j++) {
    const y = 0.8 + j,
      bulge = (k: number) => 0.13 * Math.sin(k * 1.7)
    panel(a, tint[j], [0, y, 0], [bulge(j), y, wide[j]], [bulge(j + 1), y + 1, wide[j + 1]], [0, y + 1, 0])
  }
  return lamplit(a).geo()
}

// Crossed blades glow from the road and from either end.
export function lightStick() {
  const a = new Art()
  panel(a, 0xffffff, [0, 0, -0.045], [0, 0, 0.045], [0, 0.62, 0.045], [0, 0.62, -0.045])
  panel(a, 0xffffff, [-0.045, 0, 0], [0.045, 0, 0], [0.045, 0.62, 0], [-0.045, 0.62, 0])
  return a.geo()
}
export const glows = [0x7df4ff, 0xff7ad0, 0xc8ff5a, 0xffd84a].map((c) => new T.Color(c))
export const dyes = [0xf4f4f4, 0x59cfc8, 0x3f9e58, teal, 0xff7a2f, gold].map((c) => new T.Color(c))
