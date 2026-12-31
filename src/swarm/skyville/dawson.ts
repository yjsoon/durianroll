import * as T from 'three'
import { Art, cream, gold, ink, label, white, gem } from '../../art'
import { beds, height, side, stops, type Level } from './trip'

export type Survey = { blocks: number[][]; towers: number[][] }
const jade = 0x08756b, terracotta = 0xcd6042, wood = 0x965237, glass = 0x46758a
const petals = [0xff6776, 0xffb421, 0xff3880, white]
const leaf = new T.IcosahedronGeometry(0.5)
const both = [-1, 1]

export function district({ blocks, towers }: Survey) {
  const a = new Art().ground(0x73b277, 0, -0.25, 0, 1150, 1150)
  a.ground(glass, 0, -0.12, -70, 520, 14)
  for (let i = -13; i <= 13; i++) {
    a.ground(white, i * 16, -0.11, -70, 8, 0.5)
    for (let j = 0; j < 7; j++) {
      const y = 9 + 5 * Math.cos(i * 8 + j)
      a.add(leaf, (i + j) % 2 ? 0x478957 : 0x589943, i * 17, 2, -87 - j * 29, 30, y * 2, 30)
    }
  }
  for (const [x, z, w, d, h] of blocks) {
    a.box(0xe5dfd3, x, h / 2, z, w * 0.77, h, d * 0.77)
    a.box(0x9bb0bb, x, h + 1, z, w * 0.52, 2, d * 0.46)
    if (Math.hypot(x, z) < 230) for (let y = 5; y < h; y += 6)
      a.box(0x7798a6, x, y, z, w * 0.78, 2.5, d * 0.78)
  }
  // Split wings and dark window ribbons interrupted by four green terraces.
  for (const [east, south] of [towers[0], towers[2]]) {
    const x = Math.sign(east - towers[1][0]) * Math.hypot(east - towers[1][0], south - towers[1][1])
    for (const s of both) {
      a.box(0xe3c7a9, x, 69, 12 * s, 40, 138, 13)
      for (let i = 1; i < 46; i++) {
        const deck = i % 11 === 2
        a.box(deck ? jade : glass, x, 3 * i + 1, s * 12, deck ? 43 : 40.2, deck ? 3 : 1.64, 13.2)
        if (deck) for (let j = -18; j <= 18; j += 4)
          a.add(leaf, 0x64a743, x + j, 3 * i + 1.2, s * 19, 5, 2.5, 3)
      }
      for (let j = -18; j <= 18; j += 6) a.box(cream, x + j, 69, s * 12, 1, 138, 14)
      a.box(cream, x, 138, s * 12, 43, 1, 17)
      a.box(ink, x, 145, s * 12, 33, 0.7, 11)
      for (let j = -15; j <= 15; j += 10) a.box(white, x + j, 141.5, s * 12, 0.6, 7, 0.6)
    }
  }
  a.ground(0x526479, 0, -0.15, 28, 220, 9)
  for (let i = -90; i <= 90; i += 6) {
    a.ground(white, i, -0.14, 28, 3.4, 0.15)
    for (const s of both) {
      a.box(wood, i, 3, s * 37, 0.6, 6, 0.6)
      a.add(gem, i % 12 ? 0x55983c : 0x288264, i, 6, s * 37, 13, 5, 10)
    }
  }
  return a.mesh(false)
}

function planter(a: Art, x: number, z: number, depth: number, level: Level) {
  a.box(0xb17b62, x, 0.31, z, 3.4, 0.54, depth)
  a.box(cream, x, 0.6, z, 3.44, 0.14, depth + 0.04)
  a.box(0x238455, x, 0.7, z, 3.28, 0.18, depth - 0.15)
  for (let i = 0; i < 25; i++) {
    const angle = i * 2.4, u = x + Math.sin(angle) * 1.33, v = z + Math.cos(angle) * (depth / 2 - 0.3)
    a.add(leaf, [0x83c637, 0x39975b, 0x47af52][i % 3], u, 0.83, v, 0.68, 0.93, 0.48, angle, angle)
    if (i % 3) a.add(leaf, petals[level === 36 ? i % 3 : 3], u, 1.1, v, 0.29, 0.21, 0.27)
  }
  if (depth === 2) return
  a.cyl(wood, x, 1.94, z, 0.29, 3.1)
  for (let j = 0; j < 7; j++) {
    const angle = j * 2.4, u = x + Math.sin(angle), v = z + Math.cos(angle)
    a.add(gem, [0x288661, 0x76c442, 0x479d4a][j % 3], u, 3.7 + Math.sin(j * 4) * 0.53, v, 2.7, 1.73, 2.7)
    a.add(leaf, level === 47 ? 0xf9859c : 0xb3dc53, u, 4.22 + Math.sin(j * 4) * 0.53, v, 1.8, 1, 2)
  }
}

export function terrace(level: Level) {
  const root = new T.Group(), s = side(level), floor = new Art()
  let a = new Art()
  const tone = level === 36 ? terracotta : level === 47 ? jade : 0x296b87
  root.position.y = height(level)
  floor.box(0xe0cdb2, 0, -0.28, s * 12.5, 48, 0.64, 19)
  for (let i = -12; i < 12; i++) for (let j = 0; j < 10; j++)
    floor.ground((i + j) % 2 ? cream : 0xf8e7cb, i * 2 + 1, 0.041, (4 + j * 1.9) * s, 1.97, 1.87)
  floor.ground(level === 1 ? 0xe6b380 : 0x83d4ae, 0, 0.048, 12 * s, 48, 2.9)
  for (const j of both) {
    floor.ground(white, 0, 0.05, (12 + j * 1.3) * s, 48, 0.065)
    a.box(ink, j * 24, 1.24, s * 12.5, 0.11, 0.09, 19)
    a.box(white, j * 24, 0.24, s * 12.5, 0.18, 0.44, 19)
    for (let i = 3; i < 23; i++) a.box(glass, j * 24, 0.8, s * i, 0.06, 0.86, 0.06)
  }
  a.box(ink, 0, 1.24, s * 22, 48, 0.09, 0.11)
  a.box(white, 0, 0.24, s * 22, 48, 0.44, 0.18)
  for (let j = -24; j <= 24; j++) a.box(glass, j, 0.8, s * 22, 0.06, 0.86, 0.06)
  const plants = beds.flatMap(x => [8, 16].map(u => {
    const green = new Art()
    planter(green, x, u * s, u === 8 ? 3 : 2, level)
    return { mesh: green.mesh(false), x, z: u * s }
  }))
  const yaw = s === 1 ? 0 : Math.PI
  if (level !== 1) {
    for (const j of both) a.box(wood, 2.9 * j, 0.84, 16 * s, 0.2, 1.68, 1.4)
    for (let i = 0; i <= 16; i++) {
      a.box(wood, -2.9 + i * 0.36, 1.74, 16 * s, 0.16, 0.16, 1.4)
      a.add(leaf, i % 3 ? 0x439b59 : 0xf15d84, -2.9 + i * 0.36, 1.94, 16 * s, 0.64, 0.45, 1.5)
    }
    label(root, '1.6 m  •  Garden walk', 0, 1.98, 15.21 * s, 3, 0.51, '#135749', '#fff6c9', yaw + Math.PI)
  }
  const walls = new T.Group()
  walls.add(a.mesh(false), ...root.children.slice(), ...plants.map(p => p.mesh))
  a = new Art()
  // The roof gets PV awnings; lower levels sit under the next residential wing.
  for (const j of both) {
    a.box(white, j * 14, 6.3, 6 * s, 19, 0.53, 13)
    for (let i = 0; i < 8; i++) {
      if (level === 47) a.box(glass, j * 14, 6.62, (0.8 + i * 1.5) * s, 18.8, 0.12, 1.39)
      else {
        a.box(0xeed1ad, j * 14, 8 + i * 3, 2 * s, 18.8, 3, 6)
        a.box(glass, j * 14, 8 + i * 3, 5.01 * s, 18.5, 1.7, 0.08)
        a.box(white, j * 14, 7 + i * 3, 5.21 * s, 19, 0.32, 0.53)
      }
    }
  }
  const canopy = a.mesh(false)
  a = new Art()
  let edge = -24
  for (const { x, to } of stops[level]) {
    const end = x - 2.5
    a.box(0xf1d7b8, (edge + end) / 2, 3, 0, end - edge, 6, 6)
    edge = x + 2.5
    for (const j of both) {
      a.box(tone, x + j * 2.77, 2.93, 3 * s, 0.54, 5.86, 0.26)
      a.box(ink, x + j * 2.76, 1.39, 3.16 * s, 0.25, 0.68, 0.05)
      a.box(gold, x + j * 2.76, 1.41, 3.2 * s, 0.13, 0.13, 0.03)
      floor.ground(tone, x + j * 0.69, 0.054, 7.71 * s, 0.09, 9.36)
    }
    a.box(tone, x, 5.29, 0, 5, 1.38, 6)
    const title = to === 1 ? '01   Dawson Rd' : to === 36 ? '36   Sky Garden' : '47   Roof Park'
    label(root, title, x, 5.19, 3.06 * s, 4.96, 0.94, '#163649', '#ffdb5e', yaw)
    for (let j = 0; j < 3; j++) for (const k of both)
      floor.ground(gold, x + k * 0.24, 0.058, (4.5 + j * 2.5) * s, 0.66, 0.17, -s * k * 0.64)
  }
  a.box(0xf1d7b8, (edge + 24) / 2, 3, 0, 24 - edge, 6, 6)
  const cx = level === 1 ? -8 : level === 36 ? 8 : 0
  for (let j = -5; j <= 5; j++) a.box(j % 2 ? wood : 0xbd8254, cx + j * 0.75, 2.9, 3.04 * s, 0.64, 5.8, 0.17)
  label(root, level === 1 ? '87   SkyVille @ Dawson' : level === 36 ? '36   Village 4' : '47   Roof Park', cx, 2.6, 3.16 * s, 7.4, 1.16, '#0e685e', '#fffbea', yaw)
  const lobby = new T.Group()
  lobby.add(a.mesh(false), ...root.children.slice())
  walls.add(lobby, canopy)
  root.add(floor.mesh(false), walls)
  return { root, walls, canopy, lobby, plants }
}

export function cabin() {
  const root = new T.Group(), a = new Art()
  a.box(ink, 0, -0.1, 0, 5, 0.3, 6)
  a.ground(0x5ec6b4, 0, 0.052, 0, 4.79, 5.83)
  a.cyl(gold, 0, 0.054, 0, 2.6, 0.006)
  a.cyl(jade, 0, 0.059, 0, 2.29, 0.005)
  for (const j of both) {
    a.box(glass, 2.49 * j, 0.55, 0, 0.09, 1, 6)
    a.box(cream, 2.43 * j, 1.09, 0, 0.11, 0.12, 6)
    for (const k of both) a.box(ink, 2.48 * j, 2.31, 2.91 * k, 0.14, 4.62, 0.14)
  }
  root.add(a.mesh(false))
  const door = new Art().box(jade, 0, 0.39, 0, 2.5, 0.67, 0.09)
    .box(gold, 0, 0.77, 0, 2.5, 0.08, 0.1)
    .box(ink, 1.2, 2.25, 0, 0.1, 4.5, 0.12)
    .box(ink, 0, 4.3, 0, 2.5, 0.42, 0.12).mesh(false)
  const panels = [door, door.clone(), door.clone(), door.clone()]
  root.add(...panels)
  return { root, panels }
}
