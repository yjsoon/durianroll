import * as T from 'three'
import { Art, cream, gem, gold, ink, label, mat, teal, white } from '../../art'
import { Batch } from '../../landmarks'
import { airGeo } from '../../jets'
import { carousel, height, lap, mouth, pillars, type Kind } from './trip'

const slate = 0x395574, steel = 0xa7bed0, jade = 0x087c76, melon = 0xf76c51
export const sides = [-1, 1]
export const tau = 2 * Math.PI
export type XYZ = [number, number, number]
export function sign(root: T.Group, text: string, x: number, y: number, z: number, w: number, h: number, yaw = 0, bg = '#15364b', fg = '#ffda54') {
  label(root, text, x, y, z, w, h, bg, fg, yaw)
}

export function souvenir(kind: Kind, colour: number) {
  const a = new Art()
  if (kind === 'cart') {
    for (const side of sides) {
      a.box(steel, 0, 0.18, 0.24 * side, 0.94, 0.07, 0.045)
      a.box(steel, -0.31, 0.57, side * 0.24, 0.055, 0.82, 0.055, 0, 0.24)
      for (const x of [-0.38, 0.38]) a.cyl(ink, x, 0.087, side * 0.24, 0.17, 0.063, 0.17, Math.PI / 2)
    }
    for (let i = 0; i < 5; i++) a.box(steel, i * 0.17 - 0.26, 0.2, 0, 0.06, 0.03, 0.5)
    a.box(teal, -0.42, 0.961, 0, 0.08, 0.078, 0.65)
    a.box(steel, -0.206, 0.73, 0, 0.42, 0.05, 0.5)
    a.box(jade, -0.02, 0.81, 0, 0.06, 0.17, 0.5)
    a.box(gold, 0.014, 0.81, 0, 0.01, 0.04, 0.48)
  } else if (kind === 'tag') {
    a.box(0xf85860, 0, 0.06, 0, 0.56, 0.12, 1)
    a.box(white, 0, 0.129, 0.064, 0.49, 0.02, 0.62)
    for (let i = 0; i < 5; i++) a.box(ink, -0.17 + 0.083 * i, 0.15, 0.15, 0.026 + (i % 2) * 0.03, 0.02, 0.26)
    a.cyl(gold, 0, 0.134, -0.375, 0.17, 0.03)
  } else if (kind === 'pineapple') {
    a.cyl(0xe58b2b, 0, 0.16, 0, 1, 0.32)
    a.cyl(0xffe36d, 0, 0.32, 0, 1, 0.18)
    a.add(gem, 0xea6226, 0, 0.43, 0, 0.79, 0.41, 0.79)
    for (const dir of sides) a.box(cream, 0, 0.61, 0, 0.71, 0.045, 0.075, dir * 0.72)
  } else if (kind === 'orchid') {
    for (let i = 0; i < 5; i++) {
      const f = i * tau / 5
      a.add(gem, i % 2 ? 0xff95d8 : 0xc656dc, 0.27 * Math.sin(f), 0.18, 0.27 * Math.cos(f), 0.43, 0.3, 0.54, f)
    }
    a.add(gem, gold, 0, 0.26, 0, 0.38)
  } else {
    a.box(colour, 0, 0.465, 0, 0.55, 0.79, 0.75)
    a.box(ink, 0, 0.455, 0, 0.56, 0.8, 0.045)
    for (const side of sides) {
      a.box(0x29344c, 0, 0.91, 0.155 * side, 0.055, 0.15, 0.055)
      a.box(kind === 'gold' ? melon : white, 0, 0.465, side * 0.242, 0.58, 0.82, 0.049)
      for (const z of [-0.26, 0.26]) a.box(ink, 0.19 * side, 0.055, z, 0.12, 0.11, 0.125)
      a.box(cream, 0.298 * side, 0.59, 0, 0.016, 0.22, 0.26, 0, 0, 0.27)
      a.box(jade, 0.312 * side, 0.61, 0, 0.012, 0.06, 0.24, 0, 0, 0.27)
    }
    a.box(ink, 0, 0.971, 0, 0.086, 0.058, 0.39)
  }
  return a.geo()
}

// Both the rubber slats and the cases sample the same rounded loop.
export function arrivals() {
  const root = new T.Group(), a = new Art(), b = new Batch()
  a.box(0xe6c699, 0, -0.1, 85, 26, 0.2, 26)
  for (let i = -6; i <= 6; i++) {
    a.ground(0xc6ad99, i * 2, 0.006, 85, 0.023, 26)
    a.ground(0xc6ad99, 0, 0.007, 85 + i * 2, 26, 0.023)
    a.box(cream, i * 2, 9.2, 85, 1.83, 0.23, 26)
    a.box(0xcb884f, i * 2, 8.98, 85, 0.1, 0.23, 26)
    for (let l = 0; l < 4; l++) a.box(white, i * 2 + 0.45, 9, 76 + l * 6, 0.21, 0.16, 4.5)
  }
  for (const [x, z] of pillars) {
    a.cyl(white, x, 4.5, z, 0.88, 9)
    a.cyl(slate, x, 0.35, z, 0.91, 0.7)
    a.cyl(gold, x, 2.3, z, 0.91, 0.18)
    b.drum(x, 7.5, z, 0.44, 1.5, 0xf4cb93, 12, 1.5)
  }
  for (const side of sides) {
    const x = side * 5
    for (const p of [0.8, 1.12]) a.ground(p < 1 ? jade : gold, side * p, 0.01, 82, 0.075, 20)
    for (let i = 0; i < 6; i++) {
      const z = 74.1 + i * 4.32
      a.ground(0xffe3b1, side * 9.2, 0.003, z, 6.8, 3.8, -0.4)
      a.box(i % 2 ? 0x50a5c5 : 0x69c5ce, side * 13.1, 4.5, z, 0.3, 9, 4.4)
      a.box(white, side * 12.9, 4.5, z + 2.1, 0.34, 9, 0.16)
      a.box(0xaddce2, side * 12.93, 5.5, z, 0.05, 6.7, 0.36, 0, 0, -0.41)
    }
    a.box(jade, side * 12.89, 2.65, 85, 0.24, 0.45, 26)
    a.box(0x146678, side * 9, 4.5, 71.91, 8, 9, 0.22)
    for (let i = 0; i < 13; i++) a.box(0x36a892, side * (5.4 + i * 0.6), 4.6, 72.05, 0.18, 8.8, 0.18)
    a.box(ink, x, 0.17, 83, 3.56, 0.34, 8)
    for (const z of [79, 87]) b.drum(x, 0, z, 1.78, 0.345, ink, 32)
    a.box(steel, x, 0.37, 83, 2.53, 0.36, 8)
    a.box(0x64bb94, x, 0.56, 83, 2.39, 0.12, 7.8)
    for (const z of [79, 87]) b.drum(x, 0.36, z, 1.265, 0.22, steel, 20)
    for (let i = 0; i < 14; i++) {
      const z = 79.4 + 0.55 * i
      a.add(gem, i % 2 ? 0x389247 : 0x80c937, x + Math.sin(i) * 0.6, 0.68, z, 1.08, 0.76, 1.22)
      a.add(gem, i % 3 ? 0xff738a : gold, x + Math.sin(i) * 0.6, 1, z, 0.39, 0.39, 0.38)
    }
    for (const z of [80, 86]) {
      a.cyl(steel, x, 1.64, z, 0.14, 2.46)
      a.box(ink, x, 2.32, z, 2.48, 1.1, 0.16)
      sign(root, `Belt  ${side < 0 ? '41' : '42'}`, x, 2.32, z + 0.09, 2.32, 0.82)
    }
  }
  a.box(slate, 0, 4.5, 98.1, 26, 9, 0.22)
  for (const x of [-4.5, 4.5]) a.box(steel, x, 7.9, 72, 0.1, 2.6, 0.1)
  sign(root, '↑   Jewel    /    Row 11', 0, 6, 72.18, 9.6, 1.32)
  sign(root, 'T3   Arrivals', -9, 4.1, 72.18, 6, 1.22, 0, '#0d6673', '#fffff8')
  sign(root, 'Welcome home!', 9, 4.1, 72.18, 6, 1.22, 0, '#0d6673', '#fffff8')
  sign(root, 'Singapore  /  T3', 0, 4, 97.9, 12, 2, Math.PI, '#395574', '#fff6dd')
  sign(root, 'Exit  /  Taxis', 12.7, 3.6, 95, 5.1, 1.1, -Math.PI / 2)
  a.ground(gold, 11.7, 0.012, 95, 2.6, 4.5)
  root.add(a.mesh(false), b.build('Carousel ends'))
  const n = 78
  const slats = new T.InstancedMesh(new Art().box(0x526679, 0, 0, 0, 0.49, 0.02, 0.285).geo(), mat, n * 2)
  slats.frustumCulled = false
  const pose = new T.Matrix4()
  root.add(slats)
  function move(time: number) {
    let k = 0
    for (const side of sides) for (let i = 0; i < n; i++) {
      const p = carousel(i * lap / n + time * 1.45, side)
      slats.setMatrixAt(k++, pose.makeRotationY(p.yaw).setPosition(p.x - side * 0.08 * Math.cos(p.yaw), 0.354, p.z + side * 0.08 * Math.sin(p.yaw)))
    }
    slats.instanceMatrix.needsUpdate = true
  }
  return { root, move }
}

export function bridge() {
  const root = new T.Group(), a = new Art(), b = new Batch()
  const plank = (x: number, width: number, color: number, lift: number) => {
    a.ground(color, x, lift + 3, 64, 16, width, Math.PI / 2, 6 / 16)
    a.ground(color, x, lift + 6, (mouth + 56) / 2, width, 56 - mouth)
  }
  plank(0, 10, 0xe6c798, 0)
  for (const side of sides) {
    const x = side * 4.98
    for (const y of [0.2, 1.15, 6.6]) {
      b.rod([x, y, 72], [x, y + 6, 56], 0.106, jade)
      b.rod([x, y + 6, 56], [x, y + 6, mouth], 0.106, jade)
    }
    for (let i = 0; i < 14; i++) {
      const z = 72 - i * 3.2, y = height(x, z)
      a.box(white, x, y + 3.3, z, 0.2, 6.6, 0.2)
      b.rod([x, y + 5, z], [0, y + 7.75, z], 0.12, white)
      b.rod([x, y + 6.6, z], [0, y + 7.75, z], 0.1, steel)
      b.rod([x, y, z], [x, height(x, z - 3.2) + 6.5, z - 3.2], 0.065, white)
      if (i > 5) a.ground(0xe2c794, 0, 6.014, z, 10, 0.18, -0.22)
    }
    plank(side * 4.6, 0.09, gold, 0.013)
    for (let i = 0; i < 7; i++) {
      const z = 70 - 2 * i
      a.ground(0xc89c75, side * 2.1, height(0, z) + 0.01, z, 0.09, 4, Math.PI / 2, 6 / 16)
    }
    for (let i = 0; i < 8; i++) {
      const z = 28 + i * 7
      b.box(side * 35, -1, z, 9, 6 + i % 3, 6.9, i % 2 ? steel : 0x82becf)
      b.orb(side * 21, 0.2, z, 4, 3.3, 5.1, i % 2 ? 0x58a947 : 0x87c753)
    }
  }
  a.box(0xaed7e4, 0, 12.93, 43, 7.8, 0.045, 26)
  a.box(0x82bd75, 0, -1.5, 48, 160, 0.2, 59)
  a.box(slate, -0.95, 6.015, 43.5, 5.68, 0.025, 23)
  a.box(teal, 2.86, 6.015, 43.5, 1.9, 0.025, 23)
  for (const x of [-3.8, 1.87, 3.82]) a.box(gold, x, 6.04, 43.5, 0.1, 0.04, 23)
  b.drum(17, 0, 39, 1.5, 21, cream, 16, 0.96)
  b.drum(17, 20, 39, 1, 2, ink, 16, 3.9)
  b.drum(17, 22, 39, 3.96, 2.6, 0x226589, 16, 4.4)
  b.drum(17, 24.6, 39, 4.55, 0.68, white, 16)
  b.orb(17, 27, 39, 2.25, 2.25, 2.25, white)
  const jet = new T.Mesh(airGeo(0, 1, true, true), mat)
  jet.position.set(-23, 1, 54)
  jet.rotation.y = -1.1
  sign(root, '↑   Jewel   ·   L3', 0, 11.9, 54, 7.7, 1.22)
  sign(root, '↑   T3   ·   Arrivals', 0, 11.9, 54, 7.7, 1.22, Math.PI)
  root.add(jet, a.mesh(false), b.build('Link bridge'))
  const tread = new Art()
  for (let i = 0; i < 16; i++) {
    for (const dir of sides) tread.ground(0xb8e7e0, dir * 0.26, 0, i * 1.35, 0.64, 0.11, -dir * 0.59)
    tread.ground(0x90aeb7, 0, 0, i * 1.35 + 0.54, 1.72, 0.025)
  }
  const tracks = [-2.37, 0.48, 2.86].map(x => {
    const m = tread.mesh(false)
    m.position.set(x, 6.052, 0)
    if (x > 2) m.rotation.y = Math.PI
    root.add(m)
    return m
  })
  return { root, move(time: number) {
    for (const m of tracks) m.position.z = m.position.x > 2 ? 53.5 + time * 2.35 % 1.35 : 33.5 - time * 2.35 % 1.35
  } }
}
