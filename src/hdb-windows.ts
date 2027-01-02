import * as T from 'three'
import { mulberry } from './geo'

// Each horizontal strip has eight adjacent bays. The same UV range works
// for an entire storey, even if it wraps several times down a long slab.
// Insets give each strip its own mipmap gutter. The last strip also
// supplies a white texel for solid trim, pillars and the roof.
export const bays = 8,
  strips = 16,
  cell = 128
export const solidU = 0.5,
  solidV = 0.5 / strips
export const panel = {
  kitchen: 0,
  corridor: 2,
  casement: 4,
  tall: 6,
  vents: 8,
  stairs: 9,
  ribbon: 10,
  gantry: 11,
  parked: 12,
  services: 13,
  gable: 14,
}
const off = '#fefff6',
  pearly = '#d5e1de',
  deep = '#2d4a58',
  mullion = '#a5b9bc'
const curtains = ['#f2dda4', '#fcc0aa', '#b7d8df', '#edd3e2', '#c5dfcc', '#efe9d3']
const blind = ['#5c8186', '#977a58', '#af5754', '#2d666e']
const paint = ['#cccacf', '#ffede1', '#7e9694', '#adb4cc', '#ede5ce']
const cars = ['#669aa6', '#e56744', '#3383bf', '#a7b6be', '#eeded5', '#f3f2f1', '#384d59']

let material: T.MeshLambertMaterial | undefined
export function flatWindows() {
  if (material) return material
  const canvas = document.createElement('canvas')
  canvas.width = bays * cell
  canvas.height = strips * cell
  const p = canvas.getContext('2d')!
  const rng = mulberry(21071978)
  const pick = (list: string[]) => list[Math.floor(rng() * list.length)]
  function fill(color: string, x: number, y: number, w: number, h: number) {
    p.fillStyle = color
    p.fillRect(x, y, w, h)
  }
  function fan(x: number, y: number) {
    fill('#8da5a8', x + 2, y + 3, 31, 21)
    fill('#f5f4e6', x, y, 30, 21)
    p.fillStyle = '#6e8994'
    p.beginPath()
    p.arc(x + 11, y + 10, 8.4, 0, 2 * Math.PI)
    p.fill()
    for (let k = -2; k <= 2; k++) fill('#adc0c2', x + 5, y + 9 + 3 * k, 12, 1)
    fill(white, x + 10, y + 8, 3, 4)
    fill('#307393', x + 22, y + 5, 7, 2.4)
    fill('#a8b8af', x + 22, y + 9, 5, 1)
  }
  function green(x: number, y: number) {
    const leaf = ['#389366', '#577d49', '#7bb44d', '#b1d46a']
    for (let j = 0; j < 4; j++) {
      const dx = (j - 1.5) * 3.4
      fill(pick(leaf), x + dx - 3, y - 8 - rng() * 5, 5.5, 11)
      fill(pick(leaf), x + dx - 4, y - 5 - rng() * 6, 5.2, 7)
    }
    fill('#ce805e', x - 5, y, 10, 8)
    fill('#f9af79', x - 6, y - 1, 12, 2)
  }
  const white = '#ffffff'
  // Casements, one curtain drawn, a missing reflection or an open louvre.
  function room(x: number, y: number, w: number, h: number, n: number, kind: number) {
    const section = w / n
    const rim = kind === 3 ? '#3a6371' : off
    const tone = pick(curtains)
    const shaded = rng() < 0.36
    const open = Math.floor(rng() * (n + 2))
    fill('#c9d0c8', x - 3, y - 2, w + 6, h + 5)
    fill('#465e65', x, y, w, h)
    for (let j = 0; j < n; j++) {
      const u = x + j * section + 1.6,
        ww = section - 3.2
      fill(open === j ? deep : pick(['#6494a2', '#588593', '#7295a9', '#547b83']), u, y + 2, ww, h - 4)
      fill('#284857', u, y + 3, ww, 6)
      if (shaded && j !== open && (j === 0 || j === n - 1 || rng() < 0.38)) {
        const cw = ww * (0.5 + 0.5 * rng())
        const dx = u + (j ? ww - cw : 0)
        fill(tone, dx, y + 9, cw, h - 11)
        fill('#fffae5', dx + cw * 0.24, y + 10, 2, h - 14)
        fill('#efdabe', dx + cw * 0.55, y + 10, 1.6, h - 13)
      } else if (j === open && kind === 0) {
        for (let k = 0; k < 6; k++) fill(mullion, u, y + 10 + k * 6.5, ww, 2.5)
      } else if (j !== open) {
        fill('#9fbfca', u, y + h - 13, ww, 11)
        fill('#91b5bd', u, y + 12, ww, 3)
      }
      fill(rim, u - 2.3, y + 1, 2.1, h - 1)
    }
    fill(rim, x + w - 1.7, y + 2, 2.3, h - 1)
    fill(rim, x, y + 1, w, 2.1)
    if (kind === 0 || kind === 3) fill(rim, x, y + h * (kind === 3 ? 0.66 : 0.31), w, 3)
    if (kind === 2) {
      fill('#234453', x, y + 13, w, 3)
      fill(off, x, y + 13, w, 1.7)
    }
    fill('#dce4db', x - 2, y + h, w + 5, 4)
    fill('#91a7ab', x - 1, y + h + 4, w + 5, 2.5)
  }
  function passage(second: boolean, i: number) {
    fill('#425761', 0, 5, 128, 121)
    fill('#b5c3bf', 0, 21, 128, 77)
    fill('#85979a', 0, 21, 128, 14)
    fill('#64787b', 0, 31, 128, 5)
    if (i % 2) {
      room(9, 37, 57, 40, 3, 0)
      fill('#304652', 76, 33, 32, 58)
      fill(pick(['#a96551', '#6d827d', '#c18a4d', '#728a9e']), 81, 37, 23, 54)
      for (let k = 0; k < 4; k++) fill(deep, 81 + 6 * k, 37, 2, 49)
      fill('#f7ebc8', 109, 42, 9, 4)
      if (rng() < 0.4) fill('#c04a3a', 86, 45, 11, 11)
    } else room(17, 37, 80, 41, 4, 0)
    if (second && rng() < 0.41) {
      const color = pick(blind)
      const drop = 29 + Math.floor(33 * rng())
      fill(color, 6, 7, 112, drop)
      for (let j = 0; j < 15; j++) fill('#ded5be', 9 + 7.4 * j, 8, 3, drop - 1)
      fill(deep, 6, drop + 7, 112, 3)
    }
    fill(white, 0, 8, 9, 101)
    fill('#a6b5af', 9, 9, 5, 94)
    fill('#d3dedc', 0, 83, 128, 41)
    if (!second) {
      for (let j = 0; j < 9; j++) fill('#5e7778', 8 + j * 13, 88, 6, 12)
      fill(off, 0, 101, 128, 7)
    } else fill(off, 0, 91, 128, 30)
    fill('#5f7175', 0, 84, 128, 4)
    fill(white, 0, 81, 128, 4)
    fill(deep, 0, 70, 128, 3)
    for (let j = 0; j < 4; j++) fill('#4d6d70', 9 + j * 34, 71, 2.8, 11)
    if (rng() < 0.65) for (let n = 0; n < 1 + 2 * rng(); n++) green(26 + n * 20, 75)
  }
  function garage(ground: boolean) {
    fill('#344755', 0, 3, 128, 107)
    fill('#576c75', 0, 18, 128, 93)
    fill('#3a545e', 0, 25, 128, 72)
    fill('#adc1b7', 44, 22, 37, 3)
    fill('#fff7d8', 45, 24, 35, 1.8)
    fill('#243b49', 0, 69, 128, 34)
    if (!ground || rng() < 0.53) {
      const body = pick(cars)
      const y = rng() > 0.5 ? 47 : 41
      fill('#203c49', 21, y + 5, 84, 55)
      fill(body, 25, y, 75, 19)
      fill('#28434e', 28, y + 4, 69, 16)
      fill('#597787', 33, y + 5, 49, 10)
      fill(body, 17, y + 19, 91, 25)
      fill('#fff3d4', 20, y + 21, 15, 6)
      fill('#fff3d4', 89, y + 21, 15, 6)
      fill(deep, 44, y + 24, 39, 7)
      fill('#ecbd57', 53, y + 32, 20, 6)
    }
    fill('#e6e3d8', 2, 9, 9, 113)
    fill('#6b7d81', 11, 19, 3, 91)
    if (ground) {
      fill('#e0b746', 2, 66, 9, 29)
      fill('#364250', 2, 73, 9, 6)
      fill('#364250', 2, 86, 9, 6)
      fill('#a5b8b8', 0, 100, 128, 26)
      fill('#eef3de', 10, 102, 7, 19)
    } else {
      fill('#879e9f', 0, 80, 128, 6)
      fill(white, 0, 86, 128, 37)
      fill('#ced9d4', 0, 113, 128, 6)
    }
  }
  fill(white, 0, 0, canvas.width, canvas.height)
  for (let row = 0; row < strips - 1; row++)
    for (let bay = 0; bay < bays; bay++) {
      p.save()
      p.translate(bay * cell, row * cell)
      fill(white, 0, 0, 128, 128)
      fill('#bfcfcf', 0, 4, 128, 15)
      fill('#e2e8e2', 0, 16, 128, 6)
      switch (row) {
        case 0:
        case 1:
          room(18, 28, 92, 54, row ? 4 : 3, 0)
          if (rng() < 0.48) fan(bay % 2 ? 75 : 26, 89)
          if (rng() < 0.23) green(bay % 2 ? 45 : 87, 76)
          if (row === 1) fill('#c5ccc6', 3, 12, 4, 108)
          break
        case 2:
        case 3:
          passage(row === 3, bay)
          break
        case 4:
        case 5:
          room(14, 25, 100, 64, 3, 2)
          if (rng() < 0.43) fan(23 + (bay % 3) * 23, 94)
          if (row === 5) fill('#e4eae6', 2, 12, 7, 102)
          break
        case 6:
        case 7:
          fill('#738d99', 12, 5, 104, 118)
          fill('#afc0c3', 12, 96, 104, 26)
          room(15, 19, 98, 79, row === 6 ? 3 : 4, 3)
          fill('#374f5a', 14, 98, 100, 6)
          fill('#dbe4e6', 14, 105, 100, 6)
          if (rng() < 0.27) green(37, 91)
          // Newer flats keep the compressor on a ledge below the sill. The
          // fixed pattern leaves the random stream of later strips alone.
          if ((bay * 3 + row) % 5 < 2) fan(78, 99)
          break
        case 8:
          fill('#4d626e', 16, 15, 96, 90)
          for (let j = 0; j < 12; j++) fill('#a1b5b0', 16, 18 + j * 7, 96, 4)
          fill(pearly, 15, 99, 99, 19)
          break
        case 9:
          fill('#325665', 9, 28, 110, 69)
          for (let k = 0; k < 5; k++)
            for (let j = 0; j < 9; j++) {
              fill('#f8f4e3', 9 + j * 12.3, 28 + k * 13.5, 12, 5)
              fill('#b7c6bc', 10 + j * 12.3 + (k % 2) * 5, 33 + k * 13.5, 4, 9)
            }
          fill(off, 8, 95, 112, 7)
          break
        case 10:
          fill('#819eab', 0, 0, 128, 128)
          room(11, 2, 106, 109, 4, 3)
          fill('#586c71', 0, 107, 128, 14)
          break
        case 11:
        case 12:
          garage(row === 11)
          break
        case 13: {
          fill('#a0b3b3', 0, 7, 128, 119)
          fill(pick(paint), 4, 22, 122, 96)
          fill('#58747c', 12, 31, 101, 49)
          if (bay % 3 === 1) {
            for (let j = 0; j < 9; j++) fill(off, 11, 31 + 5.9 * j, 105, 2.7)
          } else {
            fill('#3d5862', 29, 25, 69, 95)
            for (let j = 0; j < 2; j++) fill('#94a9aa', 32 + j * 32, 27, 31, 90)
            fill(white, 60, 70, 6, 2)
          }
          fill('#f8f1df', 0, 9, 14, 114)
          fill('#73888b', 0, 85, 14, 38)
          break
        }
        case 14:
          fill('#57727e', 53, 35, 22, 39)
          for (let k = 0; k < 5; k++) fill('#dadfd5', 52, 34 + k * 8, 24, 3)
          fill('#b4c1bf', 0, 115, 128, 4)
          break
      }
      fill('#a7b8b7', 0, 120, 128, 5)
      p.restore()
    }
  const map = new T.CanvasTexture(canvas)
  map.wrapS = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 2
  material = new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide })
  return material
}
