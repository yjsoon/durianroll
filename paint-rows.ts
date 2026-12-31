/** Bake the repeating plasterwork once. No remote images or fonts.
 * npm run paint-rows. References for the six illustrated styles in ROWS.txt. */
import { createCanvas, GlobalFonts } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
import { schemes } from './src/row-palette'

const c = createCanvas(2048, 2048)
const p = c.getContext('2d')
const chalk = '#fff8e6',
  shadow = '#42364b59',
  brass = '#ffc852',
  gleam = '#ffffff80'
const css = (k: number) => '#' + k.toString(16).padStart(6, '0')
function rect(ink: string, x: number, y: number, w: number, h: number) {
  p.fillStyle = ink
  p.fillRect(x, y, w, h)
}
function edge(ink: string, x: number, y: number, w: number, h: number, d = 2) {
  p.strokeStyle = ink
  p.lineWidth = d
  p.strokeRect(x, y, w, h)
}
function dot(ink: string, x: number, y: number, r: number, h = r) {
  p.fillStyle = ink
  p.beginPath()
  p.ellipse(x, y, r, h, 0, 0, Math.PI * 2)
  p.fill()
}
function line(color: string, w: number, x: number, y: number, ...coords: number[]) {
  p.lineWidth = w
  p.strokeStyle = color
  p.beginPath()
  p.moveTo(x, y)
  for (let i = 0; i < coords.length; i += 2) p.lineTo(coords[i], coords[i + 1])
  p.stroke()
}
function start(j: number, ink: string) {
  p.save()
  p.translate((j % 8) * 256, Math.floor(j / 8) * 256)
  rect(ink, 0, 0, 256, 256)
  p.beginPath()
  p.rect(3, 3, 250, 250)
  p.clip()
  p.translate(8, 8)
  p.scale(1, 1.25) // usable face 240 by 192
}
function flower(x: number, y: number, r: number, color: string) {
  p.save()
  p.translate(x, y)
  for (let i = 0; i < 6; i++) {
    dot(shadow, 1, r * 0.6, r * 0.25, r * 0.52)
    dot(color, 0, r * 0.565, r * 0.24, r * 0.49)
    p.rotate(Math.PI / 3)
  }
  dot(brass, 0, 0, r * 0.37)
  p.restore()
}
function arch(wood: string, glass: string, x: number, b: number, r: number, ornate: boolean) {
  const h = ornate ? 0.61 : 0.76
  p.save()
  p.translate(x, b)
  p.scale(1, h)
  p.beginPath()
  p.arc(0, 0, r + 4, Math.PI, Math.PI * 2)
  p.closePath()
  p.fillStyle = glass
  p.fill()
  p.lineWidth = 6
  p.strokeStyle = chalk
  p.stroke()
  p.beginPath()
  p.arc(0, 0, r, Math.PI, Math.PI * 2)
  p.lineWidth = 3
  p.strokeStyle = wood
  p.stroke()
  for (let i = -2; i <= 2; i++) {
    const a = (i * Math.PI) / 6
    line(chalk, 1.8, 0, 0, r * Math.sin(a), -r * Math.cos(a))
  }
  dot(brass, 0, 0, 5)
  if (ornate) {
    for (let j = 0; j < 9; j++) {
      const a = (j - 4) * Math.PI * 0.097
      dot(chalk, (r + 7) * Math.sin(a), -(r + 7) * Math.cos(a), 1.9, 2.4)
    }
    dot(chalk, 0, -r - 7, 4.8, 8)
  }
  p.restore()
}
function shutter(x: number, y: number, w: number, h: number, wood: string, slats: string, raised: boolean) {
  rect(shadow, x + 2.5, y + 2.9, w, h)
  rect(wood, x, y, w, h)
  const lower = h * 0.65
  for (const [base, depth] of [
    [y + 3, lower - 5],
    [y + lower + 1, h - lower - 4],
  ]) {
    rect(slats, x + 2.6, base, w - 5.2, depth)
    if (raised && base > y + 6) {
      edge(wood, x + 4.5, base + 2, w - 9, depth - 4, 1)
      rect(shadow, x + 5, base + 2, w - 10, 2)
    } else
      for (let z = base + 1; z < base + depth - 1; z += 4.3) {
        rect(shadow, x + 2.6, z, w - 5.2, 1.45)
        rect(gleam, x + 2.6, z + 1.46, w - 5.2, 0.8)
      }
    rect(shadow, x + 2.7, base, 1.9, depth)
  }
  rect(gleam, x, y, 1, h)
  rect(gleam, x, y, w, 1.5)
}
function bars(wood: string, metal: string, x: number, y: number, w: number, h: number) {
  rect(wood, x, y, w, h)
  const columns = Math.round(w / 14)
  for (let j = 0; j < columns; j++) {
    const u = x + 2 + (j * (w - 4)) / columns,
      d = (w - 4) / columns
    rect(j % 3 ? '#326176' : '#517f8b', u, y + 2, d - 2, h - 4)
    rect('#88c9ce55', u, y + h * 0.4, d - 2, h * 0.18)
    rect(shadow, u, y + 2, d - 2, 3)
  }
  rect(metal, x, y + h * 0.48, w, 1.6)
}
function frieze(y: number, wall: string, ornate: boolean) {
  rect(chalk, -6, y, 252, 3)
  rect(shadow, -6, y + 3, 252, 1.3)
  if (ornate) {
    for (let j = 0; j < 24; j++) {
      const x = j * 10
      rect(shadow, x + 1, y + 3, 6, 6)
      rect(chalk, x, y + 3, 5, 4.5)
      rect(wall, x, y + 7.5, 4, 0.75)
    }
  }
}
function pilaster(x: number, h: number, foot: number, wall: string, ornate: boolean) {
  const y = foot - h
  rect(shadow, x - 5, y, 13, h)
  rect(chalk, x - 6, y, 11, h)
  rect(wall, x - 3.5, y + 3, 6, h - 5)
  if (ornate) for (let i = -1; i <= 1; i++) rect(shadow, x + i * 1.93 - 1, y + 6, 0.84, h - 13)
  for (const [v, height, w] of [
    [foot - 13, 13, 14],
    [foot - 5, 5, 17],
    [y, 12, 14],
    [y, 4, 16],
  ]) {
    rect(shadow, x - w / 2 + 1, v + 1.4, w, height)
    rect(chalk, x - w / 2, v, w, height)
    rect(wall, x - w / 2, v + height - 2, w, 1)
  }
  if (ornate) flower(x, y + 10, 4.2, chalk)
}
function upper(style: number, shade: number) {
  const [wall, wood, slat, tiles, ink] = schemes[shade].map(css)
  start(style * 8 + shade, wall)
  const ornamental = style === 2,
    column = style >= 2
  const floor = style === 5 ? 159 : 174
  frieze(0, wall, ornamental)
  if (style === 5) {
    // Modern, continuous steel casements behind a concrete sunshade.
    rect(shadow, 11, 12, 219, 121)
    rect(chalk, 10, 13, 220, 115)
    bars(wood, chalk, 14, 18, 212, 107)
    rect('#72acae', 14, 27, 212, 2)
    rect(chalk, 13, 42, 214, 4)
    for (let i = 1; i < 4; i++) rect(wall, 6 + i * 56 - 2, 12, 5, 124)
    for (let j = 0; j < 7; j++) for (let i = 0; i < 16; i++) rect(tiles, i * 12 + 25, j * 5 + 138, 10, 3)
  } else if (style === 4) {
    // Deco, flat projecting bands and geometric balustrade.
    rect(shadow, 14, 19, 212, 139)
    bars(ink, chalk, 19, 27, 202, 103)
    for (let j = 0; j < 3; j++) {
      const x = 25 + j * 66
      edge(wood, x, 127, 57, 26, 3)
      line(chalk, 2, x + 1, 128, x + 56, 152, x + 1, 152, x + 56, 128)
      edge(chalk, x + 17, 130, 23, 19, 2.4)
    }
    for (let j = 0; j < 4; j++) pilaster(20 + j * 67, 139, 162, wall, false)
    for (const y of [8, 14, 21, 122, 156, 164]) {
      rect(shadow, 0, y + 2, 240, 4)
      rect(chalk, 0, y, 240, 3.5)
    }
  } else {
    const count = column ? 3 : 2
    const pitch = column ? 70 : 104
    const open = (shade * 5 + style) % 4
    const window = column ? 50 : style === 0 ? 51 : 60
    const top = style === 0 ? 38 : style === 1 ? 43 : style === 3 ? 46 : 52
    const bottom = style === 0 ? 156 : style === 1 ? 159 : 137
    const length = bottom - top
    for (let j = 0; j < count; j++) {
      const x = 120 + (j - (count - 1) * 0.5) * pitch
      const l = x - window * 0.5
      const transom = style === 3 || (style === 1 && shade % 2 === 0) || (ornamental && shade % 2)
      if (ornamental || column) {
        rect(shadow, l - 3, bottom + 6, window + 6, 24)
        rect(wall, l - 3, bottom + 4, window + 6, 24)
        edge(chalk, l - 2, bottom + 4, window + 4, 23, 2)
        if (ornamental) {
          for (let side of [-1, 1]) {
            line(chalk, 2, x, bottom + 15, x + side * 10, bottom + 20, x + side * 19, bottom + 12)
            dot(chalk, x + side * 16, bottom + 13, 4, 2.3)
          }
          flower(x, bottom + 14.5, 8, chalk)
        } else {
          for (let n = 0; n < 5; n++) rect(chalk, l + 3 + n * 9, bottom + 5, 3, 21)
        }
      }
      rect(shadow, l - 3, top - 2, window + 10, length + 10)
      rect(chalk, l - 4, top - 4, window + 8, length + 7)
      if (transom) arch(wood, '#3e6570', x, top, window * 0.536, ornamental)
      else if (style !== 0) {
        bars(wood, chalk, l - 1, top - 22, window + 2, 20)
        rect(chalk, l - 4, top - 25, window + 8, 3)
      } else if (shade % 2 === 1) {
        for (let i = -1; i < 2; i++) {
          dot(chalk, x + 12 * i, 21, 6, 5)
          dot(ink, x + 12 * i, 21, 3.8, 3.6)
        }
      }
      rect(ink, l, top, window, length)
      rect('#2f5459', l + 4, top + 12, window - 8, length * 0.72)
      rect(shadow, l + 3, top, window - 6, 16)
      if (style === 0 || (style === 1 && open === 1) || (open === 2 && j === 0)) {
        const a = style === 0 ? 0.39 : 0.27
        shutter(l - window * a + 1, top, window * a + 2, length, wood, slat, false)
        shutter(l + window - 3, top, window * a + 2, length, wood, slat, false)
        for (let n = 0; n < 6; n++) {
          rect(slat, l + 4 + (n * (window - 9)) / 5, bottom - length * 0.38, 2.1, length * 0.38)
        }
        rect(chalk, l + 1, bottom - length * 0.4, window - 2, 3)
        rect(shadow, l + 1, bottom - 5, window - 2, 4)
      } else {
        const narrow = open === 0 && j === 1 ? 6 : 0
        for (const side of [0, 1])
          shutter(
            l + 1 + side * (window * 0.5 + narrow),
            top + 1,
            window * 0.5 - 1 - narrow,
            length - 2,
            wood,
            slat,
            style === 1 || ornamental,
          )
        if (!narrow) dot(brass, x + 3, bottom - length * 0.41, 1.6, 1.95)
      }
      rect(shadow, l - 6, bottom + 3, window + 12, 3)
      rect(chalk, l - 6, bottom, window + 12, 3)
    }
    if (column) for (const n of [-1, 1]) pilaster(120 + n * 35, 144, 169, wall, ornamental)
    if (ornamental) {
      for (let j = 0; j < 10; j++) flower(21 + j * 22, 13, 3.8, chalk)
      rect(shadow, 0, 20, 240, 1.5)
    }
  }
  for (const x of [8, 232]) pilaster(x, floor - 3, floor, wall, ornamental)
  rect(shadow, -4, 0, 248, 8)
  rect(ink, -3, 178, 246, 13)
  rect(tiles, -2, 179, 244, 10)
  for (let i = 0; i < 20; i++) {
    if (ornamental || style === 4) flower(i * 12 + 6, 184, 3.7, chalk)
    else rect(chalk, i * 12 + 2, 181, 7, 6)
  }
  frieze(173, wall, false)
  rect(chalk, -3, 189, 246, 4)
  p.restore()
}
function tile(
  x: number,
  y: number,
  w: number,
  h: number,
  face: string,
  accent: string,
  jade: string,
  floral: boolean,
) {
  rect(face, x + 0.39, y + 0.32, w - 0.76, h - 0.64)
  const r = w * 0.45,
    b = h * 0.443
  const u = x + w / 2,
    v = y + h / 2
  line(accent, 1.15, u - r, v, u, v - b, u + r, v, u, v + b, u - r, v)
  if (floral) {
    flower(u, v, w * 0.265, jade)
    for (const a of [-1, 1])
      for (const e of [-1, 1]) dot(accent, u + e * w * 0.42, v + a * h * 0.42, w * 0.084)
  } else {
    dot(accent, u, v, w * 0.223)
    dot(face, u, v, w * 0.14)
  }
}
function entrance(i: number) {
  const [wall, wood, slat, tiles, ink] = schemes[i].map(css)
  start(48 + i, wall)
  rect('#b5a18b', -4, 122, 248, 70)
  for (let col = 0; col < 16; col++)
    for (let j = 0; j < 5; j++) tile(col * 15, 122 + j * 12, 15, 12, chalk, tiles, wood, i % 2 === 0)
  rect(tiles, -4, 123, 248, 2.5)
  rect(chalk, -4, 119, 248, 4)
  rect(wood, -4, 182, 248, 10)
  for (const side of [-1, 1]) {
    const x = 120 + side * 77
    rect(chalk, x - 28, 43, 56, 76)
    rect(wood, x - 26, 46, 52, 73)
    rect(ink, x - 24, 48, 48, 66)
    for (let j = 0; j < 8; j++) {
      const u = x - 21 + 6 * j
      rect(gleam, u - 1, 50, 2, 62)
      rect(slat, u, 50, 1, 62)
    }
    rect(wood, x - 23, 92, 46, 2)
    rect(shadow, x - 28, 118, 56, 2)
    rect(chalk, x - 30, 114, 60, 4)
    rect(shadow, x - 27, 49, 54, 7)
    if (i % 2 === 0) arch(wood, ink, x, 43, 22, false)
    else
      for (const d of [-1, 0, 1]) {
        dot(chalk, x + d * 14, 29, 6.4, 5.6)
        dot(ink, x + d * 14, 29, 4.9, 4.1)
        line(wood, 1, x + d * 14 - 4, 29, x + d * 14 + 4, 29)
        line(wood, 1, x + d * 14, 25, x + d * 14, 33)
      }
  }
  for (const x of [8, 232]) pilaster(x, 179, 185, wall, true)
  rect(shadow, 88, 37, 70, 153)
  rect(chalk, 84, 36, 72, 154)
  rect(wood, 87, 38, 66, 148)
  bars(ink, slat, 90, 41, 60, 23)
  for (let j = 0; j < 2; j++) {
    const x = 90 + 30.4 * j
    rect(i % 2 === 1 ? wood : ink, x, 66, 29, 117)
    for (const [y, h] of [
      [70, 49],
      [126, 51],
    ]) {
      rect(slat, x + 3, y, 23, h)
      edge(wood, x + 6, y + 3, 17, h - 6, 1.2)
      rect(shadow, x + 7, y + 4, 15, 2)
      rect(gleam, x + 7, y + h - 6, 15, 2)
      flower(x + 14, y + h * 0.48, 6.9, wood)
    }
    dot(ink, 115 + j * 10, 123, 3)
    dot(brass, 115 + j * 10, 123, 2)
  }
  rect(ink, 94, 12, 52, 19)
  edge(brass, 96, 13, 48, 17)
  for (let j = 0; j < 3; j++) flower(105 + j * 15, 21, 5.8, brass)
  rect(shadow, -4, 0, 248, 13)
  rect(shadow, -4, 13, 248, 7)
  frieze(0, wood, false)
  p.restore()
}
function shop(i: number) {
  const [wall, wood, slat, tiles, ink] = schemes[[2, 0, 1, 3][i]].map(css)
  start(56 + i, ink)
  // Cut-in sliding shutters, display cabinet, provisions, and a lamp.
  for (const x of [1, 218]) shutter(x, 19, 21, 164, wood, slat, false)
  rect('#27353e', 23, 29, 193, 153)
  rect('#4e4440', 24, 51, 191, 117)
  if (i === 2) {
    for (let k = 0; k < 3; k++) {
      const a = k * 64
      rect(k === 1 ? '#205360' : '#2e7183', 25 + a, 28, 62, 146)
      rect('#143e4d', 26 + a, 134, 61, 33)
      for (let j = 0; j < 10; j++)
        for (const d of [-1, 1]) {
          line(
            '#aac5be',
            1.4,
            25 + a,
            30 + j * 10 + 10 * (d === 1 ? 0 : 1),
            87 + a,
            30 + j * 10 + 10 * (d === 1 ? 1 : 0),
          )
        }
      edge(slat, 29 + a, 138, 53, 24, 1.5)
      rect(ink, a + 31, 152, 47, 1.6)
    }
  } else {
    for (const base of [65, 97, 124, 149]) {
      for (let k = 0; k < 12; k++) {
        const x = 30 + k * 15,
          h = 11 + ((k * 13 + base) % 12)
        if (x > 104 && x < 150) continue
        const paint = ['#ff7036', '#358a79', '#c74339', '#749ab1', '#9c6738', '#de9841'][
          (k * 5 + base + i * 5) % 6
        ]
        rect(ink, x, base - h + 1, 13, h)
        rect(paint, x - 1, base - h, 13, h)
        rect(chalk, x - 1, base - h * 0.8, 13, h * 0.43)
        rect(glint, x - 1, base - h, 3, h)
      }
      rect('#945b37', 23, base, 193, 4)
      rect(ink, 23, base + 4, 193, 2)
    }
    rect(wood, 104, 25, 47, 153)
    rect(ink, 107, 30, 41, 148)
    rect('#466879', 109, 48, 38, 106)
    rect(shadow, 109, 48, 38, 24)
    line('#a6dde655', 7, 110, 123, 145, 92)
    rect(chalk, 112, 99, 2, 26)
    rect(tiles, 26, 144, 78, 40)
    rect(tiles, 150, 144, 64, 40)
    for (const [x, w] of [
      [26, 78],
      [150, 64],
    ]) {
      rect(chalk, x, 139, w, 6)
      edge(wall, x + 3, 149, w - 7, 27)
      for (let j = 0; j < 2; j++) edge(shadow, x + 9 + (w / 2 - 4) * j, 155, w / 2 - 15, 15)
      rect(gleam, x, 103, w, 35)
    }
    for (const x of [29, 101, 150, 213]) rect(wall, x, 26, 4, 156)
    for (const x of [63, 184]) {
      rect(ink, x - 1, 8, 2, 30)
      dot('#ffe8ab33', x, 43, 17, 14)
      dot('#fff0ae', x, 42, 11, 9)
      rect('#97623d', x - 5, 33, 10, 3)
    }
  }
  rect('#c8b793', -3, 184, 246, 9)
  rect(wood, 0, -3, 240, 29)
  rect(shadow, 0, 26, 240, 8)
  for (let j = 0; j < 13; j++) {
    rect(chalk, 4 + 18 * j, 1, 16, 22)
    rect(slat, 6 + 18 * j, 3, 12, 18)
    for (let k = 0; k < 3; k++) rect(ink, 7 + 18 * j, 6 + 4 * k, 10, 1.68)
  }
  p.restore()
}
const glint = '#ffffff33'
rect('#ffffff', 0, 0, 2048, 2048)
for (let i = 0; i < 8; i++) {
  for (let j = 0; j < 6; j++) upper(j, i)
  entrance(i)
}
for (let i = 0; i < 4; i++) shop(i)
for (let j = 0; j < 2; j++) {
  const dark = j ? '#a16d56' : '#326771',
    light = j ? '#ebca98' : '#a2c7b3'
  start(60 + j, dark)
  for (let a = 0; a < 8; a++)
    for (let b = 0; b < 15; b++) {
      const edge = a === 0 || a === 7
      tile(16 * b, 24 * a, 16, 24, edge ? light : '#ffecc7', dark, edge ? chalk : light, edge || b % 3 === 1)
    }
  p.restore()
}
start(62, '#b59373')
for (let col = 0; col < 22; col++)
  for (let row = 0; row < 15; row++) {
    const u = col * 11.4 - 4,
      v = row * 14 - 4
    rect(['#f5e3cb', '#fff5dc', '#ffedd9'][(col * 5 + row * 7) % 3], u, v, 11.3, 14)
    rect('#cfaca1', u, v, 2, 14)
    rect('#fffbdf', u + 3, v, 3, 14)
    rect('#b5806b', u, v + 12.4, 11.4, 1.8)
  }
p.restore()
start(63, '#c0c0c0')
shutter(0, 0, 240, 192, '#efefef', '#ffffff', false)
for (let y = 0; y < 192; y += 9) rect('#727272', 3, y, 234, 1.8)
p.restore()
// The bottom four modern panels contain four hanging signs each.
// They advertise what you might buy, without inventing named tenants.
const banners = [
  ['KUEH', '糕点', '#d04239', '#ffe369'],
  ['KOPI', '咖啡', '#176865', '#fff3b1'],
  ['LAKSA', '叻沙', '#ac2823', '#ffe5b2'],
  ['KAYA', 'ROTI', '#1a638c', '#fff0b6'],
  ['PROVISIONS', '杂货', '#308052', '#ffd162'],
  ['TEA', '茶室', '#a4432a', '#ffcf58'],
  ['BAKERY', '面包', '#e25b36', '#fff6d4'],
  ['BARBER', '理发', '#265482', '#ffe5a8'],
  ['PADANG', 'NASI', '#166051', '#ffe8ae'],
  ['RUNCIT', 'KEDAI', '#a73229', '#ffe290'],
  ['BATIK', 'KAIN', '#993c77', '#f5dfa7'],
  ['TARIK', 'TEH', '#ce5625', '#ffebc2'],
  ['SPICES', 'மசாலா', '#9b3829', '#ffcf48'],
  ['SILKS', 'பட்டு', '#7b2967', '#ffdc6c'],
  ['FLOWERS', 'பூக்கள்', '#166254', '#ffdd7a'],
  ['TEA', 'தேநீர்', '#2b5392', '#fff1b1'],
]
if (
  !GlobalFonts.registerFromPath(
    'node_modules/@fontsource/fredoka/files/fredoka-latin-600-normal.woff',
    'Trade',
  ) ||
  !GlobalFonts.families.some((x) => x.family === 'Noto Sans Tamil') ||
  !GlobalFonts.families.some((x) => x.family.includes('Noto Sans CJK'))
)
  throw Error('Install Noto Sans Tamil and Noto Sans CJK before rebaking the shophouse panels.')
for (const [i, [bottom, top, paint, light]] of banners.entries()) {
  const x = (i % 2) * 128 + (i >> 2) * 256 + 1024,
    y = 1280 + ((i >> 1) % 2) * 128
  p.save()
  p.translate(x, y)
  rect('#442d2d', 0, 0, 128, 128)
  rect(light, 5, 5, 118, 118)
  rect(paint, 9, 9, 110, 110)
  edge(light, 13, 13, 102, 102, 1.7)
  const tamil = i >= 12
  const latin = /^[A-Z]+$/.test(top)
  p.textBaseline = 'middle'
  p.textAlign = 'center'
  p.fillStyle = '#fff9cf'
  p.font = latin ? '600 31px Trade' : tamil ? '700 26px "Noto Sans Tamil"' : '700 42px "Noto Sans CJK JP"'
  p.fillText(top, 64, 45, 93)
  rect(light, 32, 71, 64, 2)
  p.fillStyle = light
  p.font = '600 29px Trade'
  p.fillText(bottom, 64, 91, 93)
  for (const u of [18, 110]) for (const v of [18, 110]) dot(light, u, v, 2.5)
  p.restore()
}

// Untextured vertices sample pure white, including the portable renderer
// whose wrapping mode may address either edge at exactly zero.
for (const x of [0, 2040]) for (const y of [0, 2040]) rect('#fff', x, y, 8, 8)
const data = c.toBuffer('image/webp', 100)
writeFileSync('public/map/atlas/rows.webp', data)
console.log('Baked 60 shophouse panels and 16 signs', data.length, 'bytes')
