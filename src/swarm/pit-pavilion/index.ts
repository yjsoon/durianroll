import * as T from 'three'
import { cream, gem, gold, ink, mat } from '../../art'
import { Haze, Kit, type Face, type P2 } from './kit'

export const WIDTH = 24,
  LENGTH = 320,
  HEIGHT = 15,
  GARAGES = 36

// Three merged draws: cel-shaded structure, opaque lamps, translucent light.
const lampMaterial = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, toneMapped: false })
const hazeMaterial = new T.MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
  forceSinglePass: true,
  toneMapped: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -2,
})

const sea = [0x86c4ad, 0x79b7a1],
  pale = 0xdbe4e4,
  panel = 0xb4c2c6,
  joint = 0x91a3ab,
  stone = 0x78848e,
  slate = 0x4d5967,
  mint = 0x9fe0c8,
  steel = 0xaebac2,
  tyre = 0x20252e
const warm = 0xffcf87,
  amber = 0xf2a457,
  soft = 0xffe9c2,
  cool = 0xdcefff,
  dusk = 0x35607c
// Twelve made-up crews, three garages each. Neighbours contrast in hue and value.
export const crews = [
  0xef4940, 0x2fb8c9, 0xffbd2e, 0x5667d8, 0x57b95a, 0xf47fa6, 0x2d8be0, 0xf58233, 0x18a795, 0x9a5bd0, 0xc9d64a, 0xd63d6c,
]

const modules = 4,
  first = 60,
  span = 55,
  bays = GARAGES / modules,
  bay = span / bays
const wall = 7,
  back = -9.5
// Roof outlines as [distance north of the block's south end, height].
const wing: P2[] = [[4.2, 8.2], [1.6, 9.6], [0.35, 11.2], [0.2, 12.2], [0.9, 13], [2.4, 13.35], [28, 12.6], [55, 11.7]]
const head: P2[] = [
  [7, 7.3], [3.2, 9], [0.9, 11], [0.3, 12.8], [0.9, 14.2], [2.6, 14.9], [4.6, 15],
  [30, 13], [56, 10.6], [58.6, 9.9], [59.4, 8.8], [58.4, 7.3], [7, 7.3],
]
const curl: P2[] = [[5.5, 10.5], [2, 10.9], [0.5, 12.2], [0.6, 13.5], [2, 14.4], [4, 14.6], [20.5, 11]]
// Lamps sit 2 cm proud of the rim, so the rim itself stops just short of 12 m.
const wingFace: Face = (y) => 10.7 + ((y - 8.2) * 1.28) / 5.15
const headFace: Face = (y) => 10.4 + ((y - 7.3) * 1.58) / 7.7
const place = (path: P2[], z: number) => path.map(([d, y]): P2 => [z - d, y])

/** Height of the wing roof at a distance along one module. */
function roof(d: number) {
  for (let j = 5; j < wing.length; j++)
    if (d <= wing[j][0]) {
      const [a, y] = wing[j - 1],
        [b, h] = wing[j]
      return y + ((h - y) * (d - a)) / (b - a)
    }
  return wing[wing.length - 1][1]
}

type Paint = { k: Kit; l: Kit; h: Haze; far: boolean }

function guest(k: Kit, x: number, y: number, z: number, i: number) {
  const shirt = [cream, crews[i % 12], 0x34506b, crews[(i * 5 + 2) % 12]][i % 4]
  const h = 1.05 + (i % 3) * 0.07
  k.box(ink, x, y + 0.35, z, 0.26, 0.7, 0.34)
  k.box(shirt, x, y + 0.6 + h * 0.3, z, 0.32, h * 0.6, 0.5)
  k.box([0xe0a57c, 0x9b623f, 0xf0c39b][i % 3], x, y + 0.78 + h * 0.6, z, 0.25, 0.28, 0.25)
}

const wheel = new T.CylinderGeometry(0.5, 0.5, 1, 8, 1, true)
function tyres(k: Kit, x: number, z: number, color: number, count: number) {
  for (let j = 0; j < count; j++) k.add(wheel, j % 2 ? 0x2f3642 : tyre, x, 0.42 + j * 0.37, z, 0.74, 0.34, 0.74)
  const top = 0.25 + count * 0.37
  k.flat(tyre, top - 0.01, x - 0.27, x + 0.27, z - 0.27, z + 0.27)
  k.flat(color, top, x - 0.17, x + 0.17, z - 0.17, z + 0.17)
}

/** Tyres and trolley, wheel guns on an overhead boom, then the tool chest. */
function gear({ k, l }: Paint, z: number, color: number, crew: number) {
  const [a, b, c] = [z - bay * 0.5, z - bay * 1.5, z - bay * 2.5]
  k.block(steel, 8.5, 9.9, 0.12, 0.24, a - 1.7, a + 1.7)
  for (const [j, dz] of [-1.2, -0.4, 0.4, 1.2].entries())
    tyres(k, 9.2, a + dz, [0xef4940, 0xffd23f, 0xf4f4ee][(j + crew) % 3], j % 3 ? 4 : 3)
  k.beam(color, [9.9, 0.24, a + 1.7], [10.35, 1.15, a + 1.7], 0.07)
  k.beam(color, [9.9, 0.24, a - 1.7], [10.35, 1.15, a - 1.7], 0.07)
  k.beam(color, [10.35, 1.15, a - 1.7], [10.35, 1.15, a + 1.7], 0.07)

  k.beam(pale, [wall, 3.12, b], [11.5, 3.12, b], 0.2, 0.26)
  k.beam(color, [11.2, 3.12, b - 1.5], [11.2, 3.12, b + 1.5], 0.16)
  for (const dz of [-1.4, 1.4]) {
    k.beam(0xf08035, [11.2, 3.1, b + dz], [11.2, 1.45, b + dz], 0.05)
    k.box(0x3c4654, 11.2, 1.38, b + dz, 0.2, 0.2, 0.46)
    k.box(color, 11.2, 1.38, b + dz * 0.8, 0.3, 0.3, 0.12)
  }
  l.block(cool, 10.4, 10.7, 2.94, 2.99, b - 0.9, b + 0.9)
  // Quick-lift jack: long handle, two rollers and a cradle.
  const j = b - 1.9
  k.beam(color, [8.1, 0.24, j], [10.2, 0.32, j], 0.34, 0.12)
  k.beam(steel, [8.1, 0.24, j], [7.5, 1.25, j], 0.08)
  k.box(steel, 7.5, 1.25, j, 0.09, 0.09, 0.6)
  for (const x of [8.4, 9.9]) k.box(tyre, x, 0.14, j, 0.28, 0.28, 0.62)
  k.box(tyre, 10.3, 0.42, j, 0.16, 0.14, 0.7)

  // The drawer fronts face the garage and the pit lane alike.
  k.block(color, 7.7, 8.5, 0.16, 1.12, c - 1.1, c + 0.5)
  k.block(0x343d4b, 7.62, 8.58, 1.12, 1.2, c - 1.18, c + 0.58)
  for (let r = 0; r < 4; r++) k.front(r ? pale : gold, 8.52, 0.31 + r * 0.21, 0.36 + r * 0.21, c - 0.95, c + 0.35)
  k.block(ink, 7.95, 8.05, 1.2, 1.9, c - 0.85, c + 0.25)
  l.front(0x79dff0, 8.07, 1.3, 1.82, c - 0.77, c + 0.17)
  l.front(0xf4fbff, 8.08, 1.4, 1.47, c - 0.45, c + 0.05)
  l.front(crews[(crew + 5) % 12], 8.08, 1.58, 1.68, c - 0.65, c + 0.05)
  for (const dz of [1.25, 1.6]) {
    k.add(wheel, 0xe8433c, 7.75, 0.42, c + dz, 0.26, 0.7, 0.26)
    k.box(tyre, 7.75, 0.83, c + dz, 0.16, 0.14, 0.12)
  }
  for (const x of [10.4, 11.3]) {
    k.box(0xf58233, x, 0.05, c - 2.2, 0.46, 0.08, 0.46)
    k.box(0xf58233, x, 0.3, c - 2.2, 0.22, 0.46, 0.22)
    k.box(cream, x, 0.34, c - 2.2, 0.24, 0.12, 0.24)
  }
}

function garage(p: Paint, z: number, index: number) {
  const { k, l, h, far } = p
  const crew = Math.floor(index / 3),
    color = crews[crew]
  const z0 = z - 0.5,
    z1 = z - bay + 0.5,
    mid = z - bay / 2
  // One bay in seven has its shutter most of the way down.
  const shut = index % 7 === 5,
    low = shut ? 1.25 : 3.2
  if (far) {
    l.front(shut ? 0xa87a4c : warm, wall - 0.05, 0, 3.2, z0, z1)
    l.front(color, wall, 1.1, 1.75, z0, z1)
  } else {
    const deep = 2
    l.front(0xf3d6a4, deep, 0.05, 3.2, z0, z1)
    l.front(color, deep + 0.03, 1.25, 1.85, z0, z1)
    l.flat(0xa3795a, 0.05, deep, wall, z0, z1)
    l.flat(0xffe3b0, 3.2, deep, wall, z0, z1)
    for (const s of [z0 - 0.02, z1 + 0.02])
      l.quad(0xd9a86c, [deep, 0.05, s], [wall, 0.05, s], [wall, 3.2, s], [deep, 3.2, s])
    for (const s of [-1.1, 1.1]) l.flat(0xfffbea, 3.16, 3, 6.6, mid + s - 0.17, mid + s + 0.17)
    // Work benches and a wall of pinned tools.
    l.lit(color, 2.1, 2.9, 0.05, 0.95, mid - 1.9, mid - 0.2)
    l.lit(0x59687a, 2.1, 2.9, 0.05, 0.95, mid + 0.2, mid + 1.9)
    for (let j = 0; j < 5; j++) l.front(0x59687a, deep + 0.05, 2.1, 2.45 + (j % 2) * 0.2, mid - 1 + j * 0.45, mid - 0.88 + j * 0.45)
    if (index % 3 !== 1) l.lit(0x303946, 3.4, 4.2, 0.05, 1.2, mid - 1.3, mid - 0.5)
    if (shut) {
      k.front(panel, wall - 0.12, low, 3.2, z0, z1)
      for (let y = low; y < 3.1; y += 0.4) k.front(joint, wall - 0.1, y, y + 0.06, z0, z1)
    }
    // Warm light spills out of the door and picks up the board's colour at its edge.
    for (const [out, alpha, light] of [[2.4, 0.2, warm], [3.7, 0.14, warm], [5, 0.16, color]])
      h.quad(light, shut ? alpha / 2 : alpha, [wall, 0.06, z0], [wall + out, 0.06, z0 + 0.1 * out], [wall + out, 0.06, z1 - 0.1 * out], [wall, 0.06, z1])
    l.flat(cool, 4.18, 8.9, 9.3, z0 - 0.4, z1 + 0.4)
  }
  // Coloured board on the terrace edge, with a pale plate for its number.
  l.front(color, 9.95, 3.5, 4.5, z0 + 0.32, z1 - 0.32)
  if (!far) {
    l.front(0xfff6df, 9.97, 3.58, 4.42, mid + 0.85, mid - 0.85)
    l.digits(0x1d2c40, index + 1, 9.99, 4, mid, 0.66)
    for (const s of [1.25, 1.65, 2.05])
      for (const e of [-1, 1]) l.front(0xfff6df, 9.97, 3.68, 3.8, mid + e * s - 0.12, mid + e * s + 0.12)
  }
}

function terrace(p: Paint, south: number, level: 2 | 3, number: number) {
  const { k, l, h, far } = p
  const two = level === 2
  const floor = two ? 4.55 : 8.2,
    top = two ? 7.82 : 10.6,
    edge = two ? 9.9 : 10.7,
    glass = two ? 7.8 : 8
  const z0 = south - (two ? 0.4 : 6),
    z1 = south - span + 0.4
  k.block(pale, wall - 0.5, edge, floor - 0.35, floor, south, south - span)
  if (far) {
    l.front(two ? warm : amber, glass, floor, top, z0, z1)
    k.front(mint, edge, floor, floor + 1, z0, z1)
    return
  }
  const count = 9,
    step = (z0 - z1) / count
  for (let j = 0; j < count; j++) {
    const a = z0 - j * step,
      b = a - step,
      bright = (j * 5 + number * 3 + level) % 4
    l.front([soft, warm, warm, 0xe9b06b][bright], glass, floor + 1.15, top, a, b)
    l.front([warm, amber, 0xdc9250, 0xb9774a][bright], glass, floor, floor + 1.15, a, b)
    // Mullions lean with the façade.
    k.beam(mint, [glass + 0.05, floor, b], [glass + 0.55, top, b], 0.14)
    if (j % 2 === 0) l.flat(soft, top - 0.03, glass + 0.7, glass + 1.1, a - 1, b + 1)
    if ((j + number) % 3 === 0) {
      const z = (a + b) / 2
      k.box(ink, glass + 1.1, floor + 0.45, z, 0.1, 0.9, 0.1)
      k.box(cream, glass + 1.1, floor + 0.93, z, 0.7, 0.07, 0.7)
      l.lit(0xffe08c, glass + 1.02, glass + 1.18, floor + 0.97, floor + 1.17, z - 0.08, z + 0.08)
    }
    if ((j * 3 + number + level) % 4 < 2) {
      guest(k, edge - 0.45, floor, a - 1.4, j * 3 + number + level)
      if (j % 2) guest(k, edge - 0.6, floor, a - 2.1, j * 5 + number)
    }
    k.beam(steel, [edge - 0.06, floor, a], [edge - 0.06, floor + 1.08, a], 0.08)
  }
  l.flat(0xc98c55, top, glass, two ? 10.6 : wingFace(top) - 0.2, z0, z1)
  h.front(mint, 0.24, edge - 0.05, floor, floor + 1, z0, z1)
  k.block(pale, edge - 0.12, edge, floor + 1, floor + 1.1, z1, z0)
  l.front(two ? warm : cool, edge + 0.02, floor - 0.12, floor - 0.04, south - 0.4, z1)
}

function rear({ k, l, far }: Paint, south: number, number: number) {
  const north = south - span
  k.front(stone, back, 0, 12.4, south, north)
  for (const [y0, y1, color] of [[0.05, 3.3, 0xe4e7dc], [4.9, 6.9, soft], [8.6, 10.6, warm]] as const) {
    if (far) l.front(color, back - 0.05, y0, y1, south - 6, north + 5)
    else
      for (let j = 0; j < bays; j++)
        if ((j + number + Math.round(y0)) % 5)
          l.front(color, back - 0.05, y0, y1, south - j * bay - 0.7, south - (j + 1) * bay + 0.7)
  }
  for (const y of [4.4, 8]) {
    k.block(pale, -11.2, back, y - 0.3, y, north, south)
    if (!far)
      for (const r of [0.55, 1.05]) k.block(steel, -11.2, -11.12, y + r - 0.04, y + r + 0.04, north, south)
  }
  if (!far)
    for (let j = 1; j < bays; j++) {
      const z = south - j * bay
      k.beam(pale, [-11, 0, z], [-11, 8, z], 0.36)
      k.beam(steel, [-11, 8, z], [-10.1, 11.5, z], 0.16)
    }
}

/** Dark stair and lift tower with louvred plant above and planting at its corners. */
function core({ k, l, far }: Paint, z: number) {
  k.block(slate, -12, -7.5, 0, 12.4, z - 4, z + 4)
  k.block(0x64717d, -11.7, -3.2, 12.4, 14.3, z - 3.7, z + 3.7)
  l.front(cool, -12, 1, 11.6, z - 0.35, z + 0.35)
  if (far) return
  for (let y = 12.65; y < 14.3; y += 0.42) {
    k.block(steel, -11.8, -3.1, y, y + 0.12, z - 3.82, z + 3.82)
  }
  for (const [j, y] of [4.7, 8.5].entries())
    for (const s of [-1, 1]) {
      k.block(pale, -11.98, -11.2, y - 0.6, y - 0.3, z + s * 2.6 - 1.2, z + s * 2.6 + 1.2)
      for (const d of [-0.6, 0.5])
        k.add(gem, d > 0 ? 0x3f9b57 : 0x74b84c, -11.45, y + 0.05 + j * 0.1, z + s * 2.6 + d, 1, 1.05, 1.3)
    }
}

const font: Record<string, string> = {
  S: '01111 10000 10000 01110 00001 00001 11110',
  I: '01110 00100 00100 00100 00100 00100 01110',
  N: '10001 11001 11001 10101 10011 10011 10001',
  G: '01111 10000 10000 10111 10001 10001 01111',
  A: '01110 10001 10001 11111 10001 10001 10001',
  P: '11110 10001 10001 11110 10000 10000 10000',
  O: '01110 10001 10001 10001 10001 10001 01110',
  R: '11110 10001 10001 11110 10100 10010 10001',
  E: '11111 10000 10000 11110 10000 10000 11111',
}
/** The city's name in roof lamps, for a durian tall enough to look down on it. */
function rooftop({ l }: Paint) {
  ;[...'SINGAPORE'].forEach((letter, k) => {
    font[letter].split(' ').forEach((row, r) =>
      [...row].forEach((on, c) => {
        if (on === '0') return
        const x = 0.9 + r * 1.3,
          z = first - 16 - k * 22 + 2.6 - c * 1.3
        const y = roof((first - z) % span) + 0.14
        l.flat(k < 3 ? 0xff7a5c : 0x6fa8ff, y, x - 0.38, x + 0.38, z - 0.38, z + 0.38)
      }),
    )
  })
}

function block(p: Paint, i: number) {
  const { k, l, far } = p
  const south = first - i * span,
    north = south - span
  const path = place(wing, south)
  k.sheet(sea, path, -10.2, wingFace, far ? 2 : 16)
  // The solid nose and deep fascia frame the recessed upper terrace.
  k.fill(panel, [...path, [north, 10.6], [south - 5.3, 10.6], [south - 6, 8.2]], (y) => wingFace(y) - 0.12)
  k.rim(pale, path, wingFace, 0.5, far ? 0 : 0.4)
  l.rim(cool, path, (y) => wingFace(y) + 0.02, 0.13, 0)
  for (let j = 0; j < bays; j++) garage(p, south - j * bay, i * bays + j)
  terrace(p, south, 2, i)
  terrace(p, south, 3, i)
  rear(p, south, i)
  k.front(stone, wall, 3.2, 4.2, south, north)
  if (far) return

  l.front(warm, wingFace(10.6) - 0.05, 10.62, 10.74, south - 5.4, north + 0.3)
  for (let j = 0; j < 8; j++) {
    const z = south - 7 - j * 5.8
    const x = (y: number) => wingFace(y) - 0.08
    l.quad(j % 3 ? dusk : 0x5a93a8, [x(11.05), 11.05, z], [x(11.05), 11.05, z - 4.6], [x(11.45), 11.45, z - 4.6], [x(11.45), 11.45, z])
    const top = roof(south - z - 0.6) - 0.5
    k.quad(joint, [x(10.7), 10.7, z + 0.6], [x(10.7), 10.7, z + 0.52], [x(top), top, z + 0.52], [x(top), top, z + 0.6])
  }
  for (let j = 0; j <= bays; j++) {
    const z = south - j * bay
    k.block(j % 3 ? stone : slate, 6.4, 7.15, 0, 4.2, Math.max(-LENGTH / 2, z - 0.5), z + (j ? 0.5 : 0))
  }
  // White legs lean out under each step in the roof.
  k.beam(pale, [7.5, 0.1, south - 0.4], [10.3, 8, south - 0.4], 0.5, 0.42)
  for (let t = 0; t < 3; t++) gear(p, south - t * 3 * bay, crews[i * 3 + t], i * 3 + t)
  for (let r = 0; r < 3; r++)
    for (let j = 0; j < 7; j++) {
      const a = 7 + j * 6.1,
        x = -9 + r * 3
      const y = (d: number) => roof(d) + 0.12
      k.quad((r + j) % 2 ? 0x2b4568 : 0x34537a, [x, y(a), south - a], [x + 2.7, y(a), south - a], [x + 2.7, y(a + 5.7), south - a - 5.7], [x, y(a + 5.7), south - a - 5.7])
    }
}

/** Race control and suites beneath the tallest shell. */
function control(p: Paint) {
  const { k, l, h, far } = p
  const south = 139,
    path = place(head, south)
  k.sheet(sea, path, -10.8, headFace, far ? 2 : 22)
  const outline = path.slice(0, -1)
  k.fill(panel, outline, (y) => headFace(y) - 0.12)
  k.fill(stone, outline, () => -10.7)
  k.rim(pale, path, headFace, 0.75, far ? 0 : 0.5)
  l.rim(cool, path, (y) => headFace(y) + 0.02, 0.16, 0)
  k.rim(pale, path, () => -10.82, 0.6, 0)

  const base = 132,
    north = 80,
    front = 8.2
  k.block(stone, back, front, 0, 7.35, north, base)
  // A green skirt runs from beneath the shell to the ground.
  k.quad(sea[1], [back, 7.3, base], [front, 7.3, base], [front, 0, base + 7], [back, 0, base + 7])
  for (const x of [back, front]) k.tri(slate, [x, 7.3, base], [x, 0, base], [x, 0, base + 7])

  const x = (y: number) => headFace(y) + 0.02
  const count = far ? 1 : 8,
    from = south - 9.4,
    step = 46.4 / count
  for (let j = 0; j < count; j++) {
    const z = from - j * step
    for (const [y0, y1, color] of [[8.15, 8.9, j % 3 ? amber : 0xdc9250], [8.9, 9.95, j % 3 === 1 ? soft : warm]] as const)
      l.quad(color, [x(y0), y0, z], [x(y0), y0, z - step], [x(y1), y1, z - step], [x(y1), y1, z])
    if (!far) k.beam(mint, [x(8), 8, z], [x(10), 10, z], 0.18)
  }
  if (far) {
    l.front(dusk, front + 0.03, 4.4, 6.2, 128, 84)
    return
  }
  k.beam(mint, [x(8), 8, from - 46.4], [x(10), 10, from - 46.4], 0.18)
  k.beam(pale, [x(10), 10, from + 0.1], [x(10), 10, from - 46.5], 0.16)
  k.beam(pale, [x(8.1), 8.1, from + 0.1], [x(8.1), 8.1, from - 46.5], 0.16)
  l.block(warm, 10.02, 10.2, 7.18, 7.27, 82, 131)
  // Wall panel joints follow the falling roof.
  for (let j = 0; j < 11; j++) {
    const z = 133 - j * 4.6,
      top = 15 - (134.4 - z) * 0.083 - 0.8
    const w = (y: number) => headFace(y) - 0.09
    if (top > 10.2) k.quad(joint, [w(10.1), 10.1, z], [w(10.1), 10.1, z - 0.09], [w(top), top, z - 0.09], [w(top), top, z])
  }
  for (const [y, z] of [[11.4, 88], [12.8, 105]]) {
    const w = headFace(y) - 0.09
    k.front(joint, w, y, y + 0.08, 137, z)
  }

  for (let j = 0; j < 6; j++) {
    const z = 127.5 - j * 8
    k.front(pale, front + 0.03, 4.05, 6.35, z + 0.2, z - 5.6)
    for (let q = 0; q < 2; q++) {
      const s = z - q * 2.8
      l.front((j + q) % 3 ? 0x7fc0cf : warm, front + 0.05, 4.25, 6.15, s, s - 2.6)
      k.front(mint, front + 0.07, 5.1, 5.18, s, s - 2.6)
    }
    // Wall washers over the service doors.
    k.box(ink, front + 0.25, 3.62, z - 2.7, 0.5, 0.16, 0.5)
    l.flat(soft, 3.53, front + 0.05, front + 0.45, z - 2.92, z - 2.48)
    for (const [w, a] of [[0.9, 0.18], [1.5, 0.12]])
      h.quad(warm, a, [front + 0.06, 3.5, z - 2.45], [front + 0.06, 0.1, z - 2.7 + w], [front + 0.06, 0.1, z - 2.7 - w], [front + 0.06, 3.5, z - 2.95])
    if (j > 2) {
      k.front(panel, front + 0.03, 0.05, 3.1, z - 0.2, z - 5.2)
      for (let y = 0.5; y < 3; y += 0.5) k.front(joint, front + 0.04, y, y + 0.05, z - 0.2, z - 5.2)
    } else {
      k.front(pale, front + 0.03, 0.05, 2.5, z - 1.7, z - 3.7)
      k.front(slate, front + 0.04, 0.05, 2.5, z - 2.67, z - 2.73)
    }
  }
  k.block(slate, front, front + 0.55, 3.75, 4, 81, 131)
  for (let j = 0; j < 5; j++) l.front(j % 2 ? soft : dusk, back - 0.03, 4.5, 5.9, 126 - j * 9, 120 - j * 9)
  for (let j = 0; j < 6; j++) l.front(j % 2 ? cool : 0xcfd6d2, back - 0.03, 0.05, 3, 128 - j * 7.6, 123.5 - j * 7.6)
}

/** Lower link with a winners' terrace and three plain steps. */
function podium(p: Paint) {
  const { k, l, h, far } = p
  const south = 80,
    north = first
  k.block(stone, back, wall, 0, 7.9, north, south)
  const arch: P2[] = [[7.6, 7.9], [7.3, 9], [6.2, 10], [4.2, 10.7], [back, 10.9]]
  const strips = far ? 1 : 12
  for (let j = 1; j < arch.length; j++)
    for (let s = 0; s < strips; s++) {
      const [x0, y0] = arch[j - 1],
        [x1, y1] = arch[j],
        z = south - (s * 20) / strips,
        e = z - 20 / strips
      k.quad(sea[s % 2], [x0, y0, z], [x0, y0, e], [x1, y1, e], [x1, y1, z])
    }
  for (const z of [south, north]) for (let j = 1; j < arch.length; j++) k.tri(panel, [back, 7.9, z], [...arch[j - 1], z], [...arch[j], z])
  k.block(pale, wall - 0.5, 11, 4.2, 4.55, 62, 79)
  l.front(0x2d4d7c, 7.1, 4.55, 7.7, 63, 78)
  l.front(gold, 11.02, 4.33, 4.43, 62.2, 78.8)
  if (far) return
  // Confetti-coloured bars rather than sponsor boards.
  for (let j = 0; j < 12; j++) {
    const z = 77.4 - j * 1.2,
      t = 5.5 + ((j * 7) % 5) * 0.38
    l.front(crews[(j * 5) % 12], 7.13, t, 7.5, z, z - 0.72)
  }
  for (const [z, y, color] of [[70.5, 0.95, gold], [72.3, 0.65, 0xcfdde6], [68.7, 0.45, 0xd58a52]] as const) {
    k.block(cream, 8.3, 9.7, 4.55, 4.55 + y, z - 0.86, z + 0.86)
    l.front(color, 9.72, 4.65, 4.45 + y, z - 0.7, z + 0.7)
  }
  l.digits(0x243449, 1, 9.74, 5.03, 70.5, 0.55)
  l.digits(0x243449, 2, 9.74, 4.88, 72.3, 0.4)
  l.digits(0x243449, 3, 9.74, 4.78, 68.7, 0.28)
  h.front(mint, 0.34, 10.95, 4.55, 5.5, 62.1, 78.9)
  k.block(pale, 10.88, 11, 5.5, 5.6, 62, 79)
  for (let z = 62.1; z < 80; z += 2.8) k.beam(steel, [10.94, 4.5, z], [10.94, 5.55, z], 0.08)
  for (const z of [64.5, 70.5, 76.5]) {
    k.box(ink, 7.5, 7.75, z, 0.8, 0.16, 0.5)
    l.flat(soft, 7.66, 7.3, 7.88, z - 0.2, z + 0.2)
    for (const [w, a] of [[1.1, 0.14], [2, 0.09]])
      h.quad(soft, a, [7.6, 7.6, z + 0.2], [9.4, 4.6, z + w], [9.4, 4.6, z - w], [7.6, 7.6, z - 0.2])
  }
  for (let j = 0; j < 3; j++) {
    const z = 78 - j * 5.8
    k.front(panel, wall + 0.03, 0.05, 3.1, z, z - 4.6)
    for (let y = 0.5; y < 3; y += 0.5) k.front(joint, wall + 0.04, y, y + 0.05, z, z - 4.6)
    l.flat(cool, 4.18, 9.2, 9.6, z, z - 4.6)
  }
}

/** Braced open-air deck at the last corner, with a glazed lounge under a loose curl of roof. */
function deck(p: Paint) {
  const { k, l, h, far } = p
  const plan: P2[] = [[-8, 160], [6.4, 160], [11.2, 155.2], [11.2, 138], [-8, 138]]
  const [low, floor] = [6.5, 7.2]
  plan.forEach((a, j) => {
    const b = plan[(j + 1) % plan.length]
    k.quad(pale, [a[0], low, a[1]], [b[0], low, b[1]], [b[0], floor, b[1]], [a[0], floor, a[1]])
  })
  for (const [y, color] of [[low, slate], [floor, 0x9b7657]]) {
    k.quad(color, [-8, y, 160], [6.4, y, 160], [11.2, y, 155.2], [11.2, y, 138])
    k.tri(color, [-8, y, 160], [11.2, y, 138], [-8, y, 138])
  }
  // The lounge glows on three sides.
  const [x0, x1, z0, z1, top] = [-7.4, 3.4, 158.6, 140, 10.2]
  for (const [y, t, color] of [[floor, 8.4, amber], [8.4, top, warm]]) {
    l.front(color, x1, y, t, z0, z1)
    l.front(color, x0, y, t, z0, z1)
    l.quad(color, [x0, y, z0], [x1, y, z0], [x1, t, z0], [x0, t, z0])
  }
  k.block(pale, -8, 4.6, top, top + 0.35, 138.4, 159.6)
  const path = place(curl, 160)
  k.sheet(sea, path, -11.4, () => -1.2, far ? 2 : 10)
  k.rim(pale, path, () => -1.2, 0.3, 0)
  const legs = [[-7, 158.8], [1, 158.8], [10, 153.6], [10, 143], [1, 143], [-7, 143]]
  for (const [x, z] of legs) k.beam(steel, [x, 0, z], [x, low, z], 0.5)
  // The lift tower stands closer than it does on site to stay inside the footprint.
  k.block(sea[1], -12, -9.4, 0, 11, 151, 155)
  k.block(sea[0], -9.4, -8, 7.2, 9.6, 151.6, 154.4)
  for (const [x, z] of [[8.6, 157.4], [10.9, 149]]) k.beam(steel, [x, floor, z], [x, HEIGHT - 0.12, z], 0.12)
  if (far) return
  for (const [x, z] of [[8.6, 157.4], [10.9, 149]]) l.lit(0xff5a4c, x - 0.12, x + 0.12, HEIGHT - 0.24, HEIGHT, z - 0.12, z + 0.12)

  // Truss along the open edge of the curl.
  for (let j = 0; j < 11; j++) {
    const d = 4 + j * 1.5,
      y = (v: number) => 14.6 - ((v - 4) * 3.6) / 16.5
    k.beam(pale, [-1.2, y(d) - 0.25, 160 - d], [-1.2, y(d + 0.75) - 0.95, 159.25 - d], 0.1)
    k.beam(pale, [-1.2, y(d + 0.75) - 0.95, 159.25 - d], [-1.2, y(d + 1.5) - 0.25, 158.5 - d], 0.1)
  }
  k.beam(pale, [-1.2, 13.65, 156], [-1.2, 10.4, 141], 0.12)
  k.beam(pale, [-1.2, 10.4, 155], [-1.2, 14.4, 155], 0.24)
  for (let j = 0; j <= 6; j++) {
    const z = z0 - ((z0 - z1) * j) / 6
    k.beam(mint, [x1 + 0.05, floor, z], [x1 + 0.05, top, z], 0.16)
  }
  for (let j = 0; j <= 4; j++) k.beam(mint, [x0 + j * 2.7, floor, z0], [x0 + j * 2.7, top, z0], 0.16)

  // Cross-braces sit in two planes under the deck.
  const brace = (a: number[], b: number[]) => {
    k.beam(pale, [a[0], 0.4, a[1]], [b[0], low, b[1]], 0.16)
    k.beam(pale, [b[0], 0.4, b[1]], [a[0], low, a[1]], 0.16)
  }
  brace(legs[0], legs[1])
  brace(legs[1], legs[2])
  brace(legs[2], legs[3])
  brace(legs[4], legs[5])
  for (const [x, z] of legs) l.lit(soft, x - 0.32, x + 0.32, 0.05, 0.3, z - 0.32, z + 0.32)
  // Two flights climb to the terrace.
  k.beam(steel, [4, 0.25, 151.5], [4, 3.3, 145.5], 1.5, 0.22)
  k.block(steel, 3.2, 7.2, 3.2, 3.4, 143.7, 145.6)
  k.beam(steel, [6.4, 3.3, 145.5], [6.4, low, 151.5], 1.5, 0.22)
  k.beam(pale, [4.75, 1.1, 151.5], [4.75, 4.3, 145.5], 0.08)
  k.beam(pale, [7.15, 4.3, 145.5], [7.15, low, 149.6], 0.08)

  const rail: P2[] = [[-8, 159.9], [6.35, 159.9], [11.1, 155.15], [11.1, 139]]
  for (let j = 1; j < rail.length; j++) {
    const [a, b] = [rail[j - 1], rail[j]]
    h.quad(mint, 0.34, [a[0], floor, a[1]], [b[0], floor, b[1]], [b[0], floor + 1, b[1]], [a[0], floor + 1, a[1]])
    k.beam(pale, [a[0], floor + 1.03, a[1]], [b[0], floor + 1.03, b[1]], 0.1)
    l.beam(warm, [a[0], low + 0.12, a[1] + 0.02], [b[0], low + 0.12, b[1] + 0.02], 0.09)
  }
  for (let j = 0; j < 4; j++) {
    const x = 6.4 + (j % 2) * 2,
      z = 153 - j * 3.6
    k.box(ink, x, floor + 0.45, z, 0.12, 0.9, 0.12)
    k.box(cream, x, floor + 0.93, z, 0.8, 0.07, 0.8)
    l.lit(0xffe08c, x - 0.09, x + 0.09, floor + 0.97, floor + 1.2, z - 0.09, z + 0.09)
    guest(k, x + 0.7, floor, z + 0.5, j)
    guest(k, x - 0.5, floor, z - 0.6, j + 5)
  }
  for (let j = 0; j < 5; j++) guest(k, 10.4, floor, 152 - j * 2.7, j * 3 + 1)
}

/** Singapore's pit building at night. Origin at the centre of its footprint, front towards +X. */
export function paddock(far = false) {
  const p: Paint = { k: new Kit(), l: new Kit(), h: new Haze(), far }
  for (let i = 0; i < modules; i++) block(p, i)
  for (const z of [56, 5, -50, -105, -156]) core(p, z)
  control(p)
  podium(p)
  deck(p)
  rooftop(p)
  // Close the north end below the last roof.
  const end = -LENGTH / 2
  for (const [x, y0, y1] of [[wall, 0, 4.2], [9.9, 4.2, 8.2], [wingFace(11.2), 8.2, 11.7]])
    p.k.quad(stone, [back, y0, end], [x, y0, end], [x, y1, end], [back, y1, end])

  const root = new T.Group()
  root.name = 'Singapore pit building'
  const shell = new T.Mesh(p.k.geo(), mat)
  shell.name = 'Pit building structure'
  shell.castShadow = !far
  shell.receiveShadow = true
  const glow = p.l.geo()
  glow.deleteAttribute('normal')
  const lamps = new T.Mesh(glow, lampMaterial)
  lamps.name = 'Pit building lamps and signs'
  root.add(shell, lamps)
  if (!far) {
    const haze = new T.Mesh(p.h.geo(), hazeMaterial)
    haze.name = 'Pit building light spill'
    haze.renderOrder = 2
    root.add(haze)
  }
  return root
}
