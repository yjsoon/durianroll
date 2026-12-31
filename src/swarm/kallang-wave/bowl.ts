import * as T from 'three'
import { Art, gold, ink, label, white } from '../../art'
import { mulberry } from '../../geo'
import { court } from '../../grounds'
import { colours, lapRadius, lines, mouth, ring, shade, tau, type Stadium } from './trip'

const banks = 72, wedge = tau / banks
const sin = Math.sin, cos = Math.cos
type Point = [number, number, number]
const at = (a: number, r: number, y: number): Point => [sin(a) * r, y, cos(a) * r]

// One quad per strip, including the open edges of the oval. Art's double
// sided material also works in the CPU renderer.
function band(b: Art, colour: number, a: number, w: number, r: number, h: number, end: number, top: number) {
  const k = b.p.length / 3, c = new T.Color(colour)
  b.p.push(...at(a, r, h), ...at(a + w, r, h), ...at(a, end, top), ...at(a + w, end, top))
  for (let j = 0; j < 4; j++) {
    b.n.push(0, 1, 0)
    b.c.push(c.r, c.g, c.b)
  }
  b.i.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
}

export function bowl(root: T.Group) {
  const b = new Art(), people = new Art(), rand = mulberry(1965)
  const offsets: number[] = []
  const seat = [0xc62a46, 0xe7801a, 0x00858e]
  for (let i = 0; i < banks; i++) {
    const a = (i + 14) * wedge, centre = a + wedge / 2, section = Math.floor(i / 24)
    const bay = cos(centre) < -0.9, tunnel = cos(centre) > 0.998
    offsets.push(people.p.length)
    if (tunnel) continue
    const tint = colours[section]
    band(b, ink, a, wedge, ring, 0, ring, 1.45)
    band(b, i % 4 ? tint : white, a, wedge, ring, 1.45, ring, 1.86)
    for (let row = 0; row < (bay ? 1 : 10); row++) {
      const r = ring + row * 4.2, y = 1.86 + 2.53 * row
      band(b, row === 5 ? ink : seat[section], a, wedge, r, y, r + 4.2, y + 2.53)
      band(b, row === 5 ? white : tint, a, wedge, r, y, r, y + 0.58)
      band(b, 0xffebce, a, wedge * 0.06, r - 0.1, y, r + 4.1, y + 2.53)
      if (row === 5) continue
      // Folded paper silhouettes. No per-person transforms or timers.
      for (let j = 0; j < 6; j++) {
        const angle = a + (0.09 + j * 0.15) * wedge, u = 0.105 * wedge
        const shirt = rand() < 0.22 ? white : rand() < 0.2 ? ink : tint
        const head = [0x512e34, 0xb7623b, 0xffb578, 0xffd598][Math.floor(rand() * 4)]
        const shoulder = y + 1.7 + rand() * 0.46
        band(people, shirt, angle, u, r + 1, y + 0.55, r + 1, shoulder)
        band(people, head, angle + u * 0.16, u * 0.68, r + 1, shoulder, r + 1, shoulder + 0.59)
        if (j % 2) band(people, white, angle - u * 0.3, u * 1.6, r + 0.9, shoulder + 0.63, r + 0.9, shoulder + 0.84)
      }
    }
    if (!bay) {
      band(b, 0x355773, a, wedge, 118, 26.9, 121, 40)
      band(b, white, a, wedge, 117, 29, 117, 30)
      band(b, i % 3 ? 0xfff9bf : ink, a, wedge, 118, 32, 118, 34)
    }
  }
  offsets.push(people.p.length)
  const crowd = people.mesh(false), geo = crowd.geometry
  const pos = geo.attributes.position, rgb = geo.attributes.color
  const levels = new Float32Array(banks)
  root.add(b.mesh(false), crowd)
  return (trip: Stadium) => {
    let changed = false
    for (let i = 0; i < banks; i++) {
      const light = Math.round(32 * trip.light(Math.floor(i / 24), (i % 24) / 24)) / 32
      const level = trip.game.steady ? -light : light
      if (levels[i] === level) continue
      levels[i] = level
      changed = true
      for (let j = offsets[i]; j < offsets[i + 1]; j += 3) {
        pos.array[j + 1] = people.p[j + 1] + (trip.game.steady ? 0 : light * 1.45)
        rgb.array[j] = people.c[j] + light
        rgb.array[j + 1] = people.c[j + 1] + 0.85 * light
        rgb.array[j + 2] = people.c[j + 2] + 0.34 * light
      }
    }
    if (changed) pos.needsUpdate = rgb.needsUpdate = true
  }
}

export function roof() {
  const a = new Art()
  const strut = (p: Point, q: Point, w: number, col: number) => {
    const x = q[0] - p[0], y = q[1] - p[1], z = q[2] - p[2]
    a.box(col, p[0] + x / 2, p[1] + y / 2, p[2] + z / 2, Math.hypot(x,y,z), w, w,
      Math.atan2(-z, x), Math.atan2(y, Math.hypot(x, z)))
  }
  const edge = (angle: number, step: number): Point => {
    const hole = (Math.abs(sin(angle) / 41) ** 4 + Math.abs(cos(angle) / 110) ** 4) ** -0.25
    const r = hole + (155 - hole) * step / 5
    return at(angle, r, 85 - 73 * (r / 155) ** 2)
  }
  for (let i = 0; i < banks; i++) {
    const angle = i * wedge
    if (cos(angle + wedge / 2) < -0.9) continue
    for (let j = 0; j < 5; j++) {
      const p = edge(angle, j), q = edge(angle, j + 1), b = edge(angle + wedge, j)
      const k = a.p.length / 3, c = new T.Color(i % 2 ? 0xb8c9d6 : 0xdee8e8)
      a.p.push(...p, ...q, ...b, ...edge(angle + wedge, j + 1))
      for (let n = 0; n < 4; n++) { a.n.push(0, -1, 0); a.c.push(c.r,c.g,c.b) }
      a.i.push(k,k+1,k+2,k+2,k+1,k+3)
      if (!j || j === 2) strut(p, b, 1.5, ink)
      if (i % 3 === 0) {
        strut(p, q, 0.98, white)
        strut(p, [q[0], q[1] - 3, q[2]], 0.5, 0x526984)
        strut([p[0], p[1] - 3, p[2]], [q[0], q[1] - 3, q[2]], 0.76, ink)
      }
    }
  }
  return a.mesh(false)
}

export function skyline() {
  const a = new Art(), rand = mulberry(55)
  a.ground(0x1fbbcf, 0, -0.4, -230, 500, 320)
  for (let i = 0; i < 32; i++) {
    const x = i * 8 - 124, h = 9 + 34 * rand()
    a.box(i % 2 ? 0x648aaa : 0x4287ab, x, h / 2, -290 - 20 * rand(), 9, h, 10)
  }
  for (let i = -1; i <= 1; i++) {
    const x = 20 + i * 24
    a.box(0x327da3, x, 30, -234, 16, 60, 8)
    for (const dx of [-7, 7]) a.box(white, x + dx, 30, -229, 1.4, 60, 3, 0, -0.066)
    for (let j = 0; j < 13; j++) a.box(0x8ad0e8, x, 4.4 * j, -229, 15, 1.3, 1)
  }
  a.box(white, 18, 60, -234, 90, 5, 12).box(0x209870, 18, 63, -234, 88, 2, 11)
  a.sphere(white, -26, 61, -234, 18, 6, 12)
  for (let i = 0; i < 28; i++) {
    const h = i * tau / 28
    a.box(white, -46 + 23 * sin(h), 26 + 23 * cos(h), -176, 5.4, 0.58, 0.7, 0, -h)
    a.box(ink, -46 + 23 * sin(h), 26 + 23 * cos(h), -174, 2, 1.6, 2)
    if (i % 2 === 0) a.box(white, -46, 26, -176, 0.24, 46, 0.24, 0, -h)
  }
  for (const s of [-1, 1]) a.box(white, -46 + 4 * s, 13, -175, 1, 28, 2, 0, 0.3 * s)
  return a.mesh(false)
}

export function ground(root: T.Group, canopy: T.Group) {
  const b = new Art(), walls = new Art()
  b.ground(0x3f9d70, 0, -0.04, 0, 154, 154)
  court(b, 0, 0, Math.PI / 2, 105, 68, 3, 0)
  for (let i = 0; i < 144; i++) {
    const a = i * wedge / 2
    band(b, 0xd45c46, a, wedge / 2, 63, 0, ring + 0.2, 0)
    for (const r of [63, 66.5, lapRadius, 73.5]) band(b, white, a, wedge / 2, r, 0.013, r + 0.12, 0.013)
    if (!(i % 3)) band(b, gold, a, wedge / 3, lapRadius - 0.4, 0.018, lapRadius + 0.4, 0.018)
  }
  for (const [i, z] of lines.entries()) {
    b.ground(ink, 0, 0.01, z, 10.3, 1.6).ground(colours[i], 0, 0.017, z, 10, 1.36)
    for (const s of [-1,1]) {
      for (const x of [0, 2, 4]) b.ground(white, s * (x + 0.29), 0.022, z, 0.84, 0.17, -s * 0.74)
      for (let j = 0; j <= i; j++) {
        const x = s * (5 + j * 0.48)
        walls.box(colours[i], x, 1.35, z, 0.38, 2.7, 0.25).box(white, x, 2.3, z, 0.4, 0.26, 0.28)
      }
    }
  }
  for (let z = -40; z < 62; z += 2) {
    if (lines.some(line => Math.abs(line - z) < 1)) continue
    b.ground(0xffef93, 0, 0.019, z, 0.11, 0.68)
  }
  for (let j = 0; j < 48; j++) {
    const z = 72 + j / 2
    const colour = new T.Color(0xf3d59d).lerp(new T.Color(0x516583), shade(0, z)).getHex()
    b.ground(colour, 0, 0.021, z + 0.25, 10, 0.5)
  }
  for (const s of [-1,1]) {
    b.ground(gold, s * 2.1, 0.027, 84, 0.12, 24)
    walls.box(ink, s * (mouth + 0.2), 3.5, 86, 0.4, 7, 20.4)
    walls.box(0xde354b, s * 4.94, 1.26, 86, 0.14, 1.8, 20.4)
    walls.box(white, s * 4.87, 2.26, 86, 0.1, 0.17, 20.4)
    for (let j = 0; j < 7; j++) {
      walls.box(0x438395, s * 4.9, 4.65, 77 + 2.8 * j, 0.23, 4.6, 0.54, 0, 0, 0.32)
      walls.box(white, s * 4.8, 1.3, 77 + 2.8 * j, 0.2, 0.88, 0.22, 0, 0, 0.56)
    }
  }
  const cover = new Art()
  cover.box(0x39617a, 0, 7.2, 83, 11, 0.4, 15)
  for (let z = 77; z <= 90; z += 3) cover.box(white, 0, 6.94, z, 7, 0.14, 0.34)
  cover.box(ink, 0, 5.9, 77, 10, 2, 0.5)
  label(canopy, 'NATIONAL STADIUM', 0, 5.9, 77.3, 9.7, 1.6, '#163649', '#ffdd56')
  label(canopy, 'CC6  •  STADIUM', 0, 5.9, 76.7, 9.7, 1.6, '#163649', '#ffdd56', Math.PI)
  canopy.add(cover.mesh(false))
  root.add(canopy)
  label(root, 'KALLANG', 14, 1, -73.9, 11, 1.55, '#163649', '#fff4d7', -0.186)
  root.add(walls.mesh(false))
  return b.mesh(false)
}
