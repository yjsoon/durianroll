import * as T from 'three'
import { cream, gold, ink, red, teal, white } from '../../art'
import { Body, type P } from '../../coachwork'
import { mulberry } from '../../geo'
import { benches, flights } from './trail'

// Original illustrations for the viewing trail. No operator logos or flight
// identifiers. All the cafe names, customers and furnishings are fictional.
const leaf = 0x157456,
  jade = 0x109687,
  teak = 0xa45535,
  frame = 0x263338,
  roof = 0xad4d36
const fern = [0x30694e, 0x298451, 0x68b540, 0xb1cf39]
const bud = new T.OctahedronGeometry(0.5)
const round = new T.IcosahedronGeometry(0.5)
const stick = new T.CylinderGeometry(0.5, 0.5, 1, 7)
const pot = new T.CylinderGeometry(0.5, 0.37, 1, 7)
const twoPi = Math.PI * 2

// One draw for the signs, shutters, menus and observation deck emblems.
// Keep the texel density isotropic, especially on distant signs, so
// mipmapping does not soften narrow letters at the viewing pads.
// prettier-ignore
const cells = [
  [0,0,80,80],[80,0,80,80],[160,0,80,80],
  [0,128,256,64],[256,128,256,64],[0,192,256,64],[256,192,256,64],
  [256,0,80,128],[0,256,256,64],[256,256,256,64],[0,320,256,64],
  [336,0,80,128],[256,320,256,64],[0,384,512,80],[416,0,96,128],
]
export class Boards {
  private points: number[] = []
  private uv: number[] = []
  private indices: number[] = []
  add(id: number, x: number, y: number, z: number, w: number, h: number, towards = 1) {
    const a = (w * towards) / 2,
      b = h / 2,
      start = this.points.length / 3
    this.points.push(x - a, y + b, z, x + a, y + b, z, x - a, y - b, z, x + a, y - b, z)
    this.indices.push(start, start + 2, start + 1, start + 2, start + 3, start + 1)
    const [u, v, s, r] = cells[id]
    const l = (u + 2) / 512,
      t = 1 - (v + 2) / 512,
      right = (u + s - 2) / 512,
      base = 1 - (v + r - 2) / 512
    this.uv.push(l, t, right, t, l, base, right, base)
  }
  mesh() {
    const c = document.createElement('canvas')
    c.width = c.height = 512
    const p = c.getContext('2d')!
    const rect = (colour: string, x: number, y: number, w: number, h: number) => {
      p.fillStyle = colour
      p.fillRect(x, y, w, h)
    }
    const paint = (
      s: string,
      colour: string,
      x: number,
      y: number,
      size: number,
      w = 118,
      style = 'sans-serif',
    ) => {
      p.fillStyle = colour
      p.font = '900 ' + size + 'px ' + style
      p.fillText(s, x, y, w)
    }
    const sun = '#ffc04a',
      paper = '#fff6d4',
      navy = '#163951',
      mint = '#175c50'
    p.textAlign = 'center'
    p.textBaseline = 'middle'
    const colors = [navy, mint, '#10374d', '#8e3b28']
    for (let i = 0; i < cells.length; i++) {
      p.save()
      const [x, y, w, h] = cells[i]
      p.translate(x, y)
      p.scale(w / 128, h / 128)
      const bg = colors[i % 4]
      rect(bg, 0, 0, 128, 128)
      if (i < 3) {
        rect(paper, 4, 4, 120, 120)
        rect(navy, 8, 8, 112, 112)
        rect('#' + flights[i].colour.toString(16), 8, 103, 112, 9)
        paint(flights[i].gate, paper, 64, 65, 100)
      } else if (i === 12) {
        rect(paper, 4, 6, 120, 116)
        rect(navy, 6, 11, 116, 106)
        // Original plane pictogram banking over a sunrise.
        p.save()
        p.scale(0.26, 1)
        p.fillStyle = sun
        p.beginPath()
        p.arc(83, 64, 39, 0, twoPi)
        p.fill()
        p.translate(82, 67)
        p.rotate(-0.34)
        p.fillStyle = navy
        p.beginPath()
        p.moveTo(-33, -18)
        // prettier-ignore
        for(const [u,v] of [[-22,-18],[-13,-5],[-4,-5],[-14,-32],[-3,-32],[12,-5],[33,-5],[41,1],[33,6],[12,6],[-4,32],[-14,32],[-4,6],[-27,6]])p.lineTo(u,v)
        p.fill()
        p.restore()
        paint('SELETAR', paper, 79, 69, 64, 76)
      } else if (i === 7 || i === 11) {
        // Banded louvres and divided casements on the bungalows.
        rect('#1e2b32', 0, 0, 128, 128)
        for (const x of [7, 67]) {
          rect(i === 7 ? '#71b7b7' : '#336363', x, 6, 54, 116)
          for (let y = 11; y < 120; y += i === 7 ? 27 : 8)
            rect(i === 7 ? '#223637' : '#1d4044', x, y, 54, i === 7 ? 5 : 4)
          if (i === 7) rect('#1e323e', x + 24, 5, 5, 117)
        }
      } else if (i === 14) {
        rect('#ead9a4', 0, 0, 128, 128)
        rect(mint, 8, 8, 112, 112)
        paint('KOPI', paper, 64, 35, 33)
        paint('TEH', sun, 64, 67, 27)
        paint('KAYA TOAST', paper, 64, 96, 17)
      } else {
        // prettier-ignore
        const text=['','','','THE OVAL','SELETAR','PICNIC LAWN','THE OVAL','','KAYA & CO','KOPI HOUSE','PARK CAFÉ','','','SELETAR'][i]
        const big = i === 13
        if (!big) {
          rect(paper, 4, 6, 120, 116)
          rect(bg, 6, 11, 116, 106)
          rect(sun, 16, 27, 39, 5)
          rect(sun, 73, 27, 39, 5)
          p.fillStyle = sun
          p.beginPath()
          p.moveTo(63, 14)
          p.lineTo(69, 30)
          p.lineTo(63, 41)
          p.lineTo(57, 30)
          p.fill()
        }
        paint(text, paper, 64, big ? 68 : 75, big ? 103 : 70, 104, i >= 8 && i <= 10 ? 'serif' : 'sans-serif')
      }
      p.restore()
    }
    const map = new T.CanvasTexture(c)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.points, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    geo.setIndex(this.indices)
    const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map }))
    m.name = 'Oval enamel and shutters'
    return m
  }
}

function flowerBox(a: Body, x: number, z: number, width: number, seed: number) {
  a.box(teak, x, 0.155, z, width, 0.31, 0.56).box(0xde8856, x, 0.32, z, width + 0.06, 0.09, 0.64)
  const n = Math.ceil(width * 2.25)
  for (let j = 0; j < n; j++) {
    const u = x + width * ((j + 0.5) / n - 0.5)
    a.add(bud, fern[(j + seed) % 4], u, 0.45, z, 0.78, 0.44 + 0.1 * Math.sin(j), 0.62)
    for (const s of [-1, 1]) {
      const y = 0.56 + 0.08 * Math.sin(j + seed + s * 2)
      a.add(
        bud,
        [0xff7161, 0xf9536f, 0xfca23e, 0xffcb50][(j + seed) % 4],
        u + s * 0.09,
        y,
        z + s * 0.11,
        0.19,
        0.18,
        0.19,
      )
    }
  }
}

// Observation deck. Signs and flower boxes sit behind the collision rail.
// Only low paint and shadows are on the playable route to the three pads.
export function deck(a: Body, floor: Body, boards: Boards) {
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = s * [6.3, 17.75, 26][i]
      flowerBox(a, x, -3.82, 3.2, i + (s > 0 ? 1 : 0))
      if (i === 1) continue
      a.box(teak, x, 0.62, -3.066, 3.32, 0.93, 0.116)
      for (const j of [-1, 1]) a.box(ink, x + 1.4 * j, 0.51, -3.17, 0.11, 1.03, 0.1)
      boards.add(i === 0 ? (s > 0 ? 12 : 3) : 4, x, 0.62, -3.003, 3.22, 0.83)
    }
    for (let i = 0; i < 14; i++) a.box(ink, s * 32.13, 0.45, -2 + i * 1.7, 0.13, 0.92, 0.12)
    // Stone edging continues past the benches to the cafe.
    floor.ground(0xdaa46d, s * 1.93, -0.009, 12.83, 0.12, 8.86)
    // A painted picnic blanket just off the path, laid flat beneath the ball.
    for (const [x, z, col] of [
      [s * 3.86, 3.7, s > 0 ? 0xe85b43 : jade],
      [s * 5.66, 13.21, s > 0 ? jade : 0xe65348],
    ]) {
      const ang = s * 0.12
      floor.ground(col, x, -0.014, z, 2.68, 1.17, ang)
      for (let j = -5; j <= 5; j++)
        floor.ground(
          cream,
          x + j * 0.24 * Math.cos(ang),
          -0.009,
          z - j * 0.24 * Math.sin(ang),
          0.089,
          1.17,
          ang,
        )
      for (let j = -2; j <= 2; j++)
        floor.ground(
          cream,
          x + j * 0.24 * Math.sin(ang),
          -0.008,
          z + j * 0.24 * Math.cos(ang),
          2.68,
          0.071,
          ang,
        )
    }
    // Dark, sun-bleached plank end caps and narrow wood grain.
    for (let i = -39; i <= 39; i++) {
      const x = i * 0.8 + 0.31
      floor.ground(
        0xd49357,
        x,
        0.003,
        1.74 * s + 0.23 * Math.cos(i * 7),
        0.025,
        1.08 + 0.66 * Math.cos(i * 1.41),
      )
    }
    for (let j = -16; j <= 16; j++) {
      floor.ground(0xb76a42, j * 1.96, 0.004, s * 2.83, 0.053, 0.066)
      floor.ground(0xd99153, j * 1.96, 0.003, s * 3.03, 1.96, 0.09)
    }
    for (let j = 0; j < 20; j++) floor.ground(0xd29e6c, s * 2.36, -0.009, 3.5 + j * 0.72, 0.2, 0.68)
    for (let i = 0; i < 10; i++) floor.ground(0xd8aa71, s * 1.43, -0.002, 4 + i * 0.6, 0.1, 0.15)
  }
  for (let j = -18; j <= 18; j++) {
    if (!j) continue
    floor.ground(0xdbac75, j * 1.78, -0.012, 6.55, 0.017, 4.7)
  }
  floor.ground(0xd29258, 0, -0.025, 3.68, 64, 0.97)
  floor.ground(0xdda566, 0, -0.026, 19.56, 4.6, 3.36)
  floor.ground(0xf2cd8f, 0, -0.023, 19.56, 4.41, 3.34)
  for (const s of [-1, 1]) {
    // Rows of brick and a dashed cycle margin on the public connector.
    for (let j = -18; j <= 18; j++)
      floor.ground(j % 3 ? 0xc58355 : 0xe79f63, j * 1.73, -0.009, 6.55 + s * 2.21, 1.69, 0.21)
  }
  for (const s of [-1, 1]) floor.ground(0xce8c58, 0, 0.005, -2.54 + s * 0.08, 64, 0.046)
  for (const x of benches) {
    // Slatted timber and teal ironwork occupy the existing bench footprints.
    for (let k = -2; k <= 2; k++)
      a.box(k % 2 ? 0xcb7947 : 0xe2a262, x, 0.556, 11 + k * 0.114, 2.43, 0.05, 0.097)
    for (const s of [-1, 1]) {
      a.box(teak, x, 0.8 + s * 0.107, 11.202, 2.38, 0.17, 0.041)
      a.box(ink, x + s * 1.12, 0.687, 10.98, 0.065, 0.278, 0.071)
      a.box(ink, x + s * 1.12, 0.828, 11.01, 0.08, 0.067, 0.523)
    }
    floor.ground(0x72a94f, x + 0.13, -0.035, 10.82, 2.75, 1.24)
    const u = x + 0.63
    a.add(pot, 0xca773e, u, 0.73, 11, 0.46, 0.31, 0.322)
    a.box(x > 0 ? red : jade, u, 0.88, 11, 0.45, 0.055, 0.31)
    for (const s of [-1, 1]) a.box(cream, u + s * 0.09, 0.91, 11, 0.047, 0.012, 0.318)
    a.add(pot, white, x + 0.22, 0.704, 10.92, 0.148, 0.246)
    a.add(stick, teal, x + 0.22, 0.837, 10.92, 0.162, 0.028)
    a.add(stick, red, x + 0.21, 0.908, 10.92, 0.012, 0.127, 0.012, 0, 0.11)
  }
}

// Black-and-white bungalows on the original 15 m spacing, behind the
// public fence. Deep verandahs and high vents shade the timber casements.
function house(a: Body, board: Boards, i: number, coarse: boolean) {
  const x = i * 15,
    variant = (4 + i) % 3
  const high = variant === 1 ? 4.81 : 4.21
  const accent = [0xb04a31, 0x17796a, 0x255574][variant]
  const tile = i % 2 ? 0x914335 : roof
  a.box(white, x, high / 2, 33.7, 12, high, 8.6)
  a.box(0xd4c59f, x, 0.21, 32.88, 12.8, 0.49, 11.37)
  a.box(frame, x, 0.48, 33.63, 12.12, 0.22, 8.76)
  a.box(frame, x, high - 0.17, 33.14, 12.4, 0.29, 9.95)
  for (const s of [-1, 1]) {
    const e = x + 6.78 * s
    // Hipped clay tiles, ridge roll and wide overhang.
    a.face(tile, [e, high, 27.21], [e, high, 39.27], [x + 2.95 * s, high + 2.67, 33.24])
    const z = 33.24 + s * 6.03
    a.face(
      tile,
      [x - 6.78, high, z],
      [x + 6.78, high, z],
      [x + 2.95, high + 2.67, 33.24],
      [x - 2.95, high + 2.67, 33.24],
    )
    a.box(frame, x, high - 0.065, z, 13.68, 0.22, 0.19)
    a.box(white, e, high - 0.11, 33.24, 0.12, 0.17, 12)
    a.tube([e, high, 27.21], [x + 2.95 * s, high + 2.67, 33.24], 0.1, 0xd46a48)
    a.box(frame, x + 5.93 * s, high / 2, 29.34, 0.19, high, 0.17)
  }
  a.box(0xd5754b, x, high + 2.67, 33.23, 6.15, 0.18, 0.18)
  if (coarse) {
    for (let j = -2; j <= 2; j++) {
      const u = x + j * 2.45
      board.add(j === 0 ? 11 : 7, u, 1.94, 29.18, 1.79, 2.56, -1)
      if (j !== 2) a.box(frame, u + 1.2, high / 2, 27.61, 0.18, high, 0.18)
    }
    if (Math.abs(i) <= 2) {
      a.box(frame, x, high - 0.72, 27.12, 3.55, 1.1, 0.25)
      board.add(8 + variant, x, high - 0.72, 26.97, 3.43, 0.96, -1)
    }
    return
  }
  for (let k = -2; k <= 2; k++) {
    const u = x + k * 2.37
    if (k === 0) {
      a.box(frame, u, 1.93, 29.35, 1.97, 2.8, 0.21)
      for (const s of [-1, 1]) {
        a.box(accent, u + s * 0.44, 1.94, 29.2, 0.81, 2.63, 0.17)
        board.add(7, u + s * 0.44, 2.24, 29.1, 0.66, 1.58, -1)
        a.box(gold, u + s * 0.117, 1.77, 29.08, 0.06, 0.27, 0.06)
      }
    } else {
      a.box(frame, u, 2.11, 29.29, 1.94, 2.27, 0.24)
      board.add(7, u, 2.12, 29.15, 1.23, 2.12, -1)
      for (const s of [-1, 1]) board.add(11, u + s * 0.81, 2.12, 29.14, 0.36, 2.17, -1)
      a.box(frame, u, 0.99, 29.2, 2.12, 0.17, 0.62)
    }
    a.box(frame, u, 3.6, 29.33, 1.72, 0.34, 0.14)
    for (const y of [3.51, 3.64]) a.box(0x6da2a0, u, y, 29.24, 1.64, 0.043, 0.08)
    if (Math.abs(k) === 2) {
      a.box(frame, u, 3.36, 27.61, 2.25, 0.1, 0.3)
      a.box(frame, u, 2.12, 27.61, 0.14, 4.17, 0.17)
    }
  }
  for (const s of [-1, 1]) {
    for (const u of [1.97, 5.79]) {
      const p = x + s * u
      a.box(frame, p, high / 2, 27.6, 0.21, high, 0.24)
      a.box(white, p, 0.95, 27.59, 0.41, 1.22, 0.41)
      a.box(frame, p, 1.53, 27.59, 0.47, 0.13, 0.47)
      for (const k of [-1, 1])
        a.tube([p, high - 0.87, 27.58], [p + k * 0.57, high - 0.19, 27.58], 0.079, frame, 4)
    }
    a.box(frame, x + s * 3.88, 1.31, 27.55, 3.78, 0.133, 0.18)
    a.tube([x + s * 2, 0.53, 27.55], [x + s * 5.8, 1.32, 27.55], 0.053, frame, 4)
    a.tube([x + s * 2, 1.32, 27.55], [x + s * 5.8, 0.53, 27.55], 0.053, frame, 4)
  }
  // Porches have different pitched fronts, with a painted bargeboard.
  if (variant !== 2) {
    const w = variant === 1 ? 3.05 : 2.45
    const peak = high + 1.62
    a.face(cream, [x - w, high - 0.24, 26.93], [x + w, high - 0.24, 26.93], [x, peak, 26.93])
    a.box(frame, x, high - 0.16, 26.88, 2 * w, 0.15, 0.12)
    for (const y of [0.21, 0.43, 0.65]) a.box(frame, x, high + y, 26.86, 1.14 - y, 0.113, 0.15)
    for (const s of [-1, 1]) {
      a.face(
        tile,
        [x + s * w, high - 0.17, 26.76],
        [x + s * w, high - 0.17, 31.33],
        [x, peak, 31.33],
        [x, peak, 26.76],
      )
      a.tube([x + s * w, high - 0.12, 26.76], [x, peak, 26.76], 0.127, frame, 5)
    }
  }
  a.box(0xd9b888, x, 0.14, 26.79, 3.14, 0.32, 1.25)
  a.box(cream, x, 0.053, 26.2, 3.17, 0.15, 1.04)
  if (Math.abs(i) > 2) return
  a.box(frame, x, high - 0.8, 27.12, 3.55, 1.1, 0.25)
  board.add(8 + variant, x, high - 0.8, 26.97, 3.43, 0.96, -1)
  for (const s of [-1, 1]) {
    const u = x + s * 3.89
    // Striped awnings and a scalloped valance.
    for (let j = -4; j <= 4; j++) {
      const l = u + (j - 0.5) * 0.444,
        r = l + 0.444
      const col = j % 2 ? cream : accent
      a.face(col, [l, 3.4, 27.58], [r, 3.4, 27.58], [r, 2.85, 25.91], [l, 2.85, 25.91])
      a.face(col, [l, 2.85, 25.91], [r, 2.85, 25.91], [r, 2.61, 25.91], [l, 2.61, 25.91])
      a.face(col, [l, 2.61, 25.91], [r, 2.61, 25.91], [(l + r) / 2, 2.52, 25.91])
    }
  }
  a.ground(0xdbad7b, x, -0.022, 24.65, 12.9, 6.1)
  a.ground(0xbb895e, x, -0.012, 26.17, 12.9, 1.2)
  const side = i % 2 ? 1 : -1
  a.box(teak, x + side * 1.72, 0.63, 25.36, 0.79, 1.18, 0.16)
  board.add(14, x + side * 1.72, 0.68, 25.24, 0.72, 0.96, -1)
  for (const s of [-1, 1]) {
    const u = x + 3.96 * s
    const z = s * side > 0 ? 23.81 : 24.67
    const shade = s === side
    if (shade) {
      // Eight panels on one low picnic parasol outline.
      a.add(stick, teak, u, 1.36, z, 0.062, 2.79)
      for (let j = 0; j < 8; j++) {
        const edge = (k: number, y: number): P => [
          u + 1.46 * Math.cos((k * twoPi) / 8),
          y,
          z + 1.46 * Math.sin((k * twoPi) / 8),
        ]
        const col = j % 2 ? cream : accent
        a.face(col, edge(j, 2.25), edge(j + 1, 2.25), [u, 2.83, z])
        a.face(col, edge(j, 2.25), edge(j + 1, 2.25), edge(j + 1, 2.1), edge(j, 2.1))
      }
      a.add(round, 0xb28055, u + 0.31, -0.01, z, 3.17, 0.008, 2.4)
    }
    a.add(stick, cream, u, 0.79, z, 1.25, 0.07).add(stick, ink, u, 0.39, z, 0.13, 0.8)
    for (const k of [-1, 1]) {
      const px = u + k * 0.89
      a.box(accent, px, 0.49, z, 0.48, 0.08, 0.49)
      a.box(accent, px + k * 0.21, 0.79, z, 0.067, 0.61, 0.46)
      for (const l of [-1, 1]) a.box(teak, px + l * 0.18, 0.23, z, 0.072, 0.47, 0.38)
      a.add(stick, white, u + k * 0.34, 0.91, z - 0.14, 0.14, 0.21)
      a.add(stick, gold, u + k * 0.33, 0.84, z + 0.13, 0.28, 0.041)
    }
  }
}

function garden(a: Body, x: number, z: number, n: number) {
  for (let j = 0; j < n; j++) {
    const yaw = j * 2.41,
      h = 0.76 + 0.32 * Math.cos(j * 2.75)
    const u = x + 0.36 * Math.sin(yaw),
      v = z + 0.36 * Math.cos(yaw)
    a.add(bud, fern[j % 4], u, h * 0.63, v, 0.43, h * 1.63, 0.27, yaw, 0, 0.66)
    if (j % 3 === 0) {
      a.tube([u, 0.16, v], [u, 1.04, v], 0.023, leaf, 4)
      a.add(round, j % 2 ? red : gold, u, 1.09, v, 0.15, 0.39, 0.14, yaw, 0.31)
    }
  }
}

export function terraces(world: T.Group, board: Boards, giant: boolean) {
  // Split the cafe row into small batches for frustum culling. The front
  // view skips the verandahs. All solids are outside the public strip.
  for (const centre of [-3.5, -1.5, 0, 1.5, 3.5]) {
    const a = new Body()
    for (const i of centre === 0 ? [0] : [centre - 0.5, centre + 0.5]) {
      const coarse = giant || Math.abs(i) > 2
      house(a, board, i, coarse)
      const x = i * 15
      for (const s of [-1, 1]) {
        if (s !== 1 || i === 4) {
          a.box(teak, x + s * 7.44, 3.13, 33, 0.5, 6.31, 0.53)
          for (let k = 0; k < 4; k++)
            a.add(
              round,
              fern[(i + k + 4) % 4],
              x + s * (7 + 2 * Math.cos(k * 1.6)),
              7.21 + 1.34 * Math.sin(k * 3.79 + i),
              33 + Math.cos(k * 3),
              6,
              4.2,
              5.61,
            )
        }
        if (coarse) continue
        garden(a, x + s * 6.37, 23, 7)
        flowerBox(a, x + s * 4.03, 22.04, 2.95, (i + 4) % 4)
      }
    }
    const mesh = a.mesh(false)
    mesh.name = 'Oval verandahs'
    world.add(mesh)
  }
}

// The folded map, sun hats and pointing arms are all static geometry.
// Keep the spectators on the terraces or beyond the end rails.
function spotter(a: Body, x: number, z: number, h: number, colour: number, point: boolean, facing = 1) {
  const skin = h > 1.6 ? 0xb96e45 : 0xf6ad72,
    cap = point ? gold : teal
  const p = (u: number, v: number, w: number): P => [x + u * h * facing, v * h, z + w * h * facing]
  const size = (v: number) => v * h
  for (const s of [-1, 1]) {
    a.tube(p(s * 0.05, 0.44, 0), p(s * 0.072, 0.063, 0), size(0.046), ink, 5)
    a.add(round, white, ...p(s * 0.07, 0.036, -0.021), size(0.126), size(0.087), size(0.19))
    const hand =
      point && s > 0 ? p(0.24, 0.92, -0.28) : p(s * 0.13, point ? 0.44 : 0.57, point ? -0.05 : -0.21)
    const elbow = point && s > 0 ? p(0.19, 0.78, -0.13) : p(s * 0.17, 0.58, -0.04)
    a.tube(p(s * 0.09, 0.71, 0), elbow, size(0.048), colour)
    a.tube(elbow, hand, size(0.031), skin)
    a.add(round, skin, ...hand, size(0.089))
  }
  a.add(pot, colour, ...p(0, 0.598, 0), size(0.298), size(0.362), size(0.21))
  a.add(round, skin, ...p(0, 0.86, 0), size(0.244), size(0.281), size(0.238))
  a.add(stick, cap, ...p(0, 0.907, -0.034), size(0.327), size(0.027))
  a.add(round, cap, ...p(0, 0.938, 0), size(0.265), size(0.181), size(0.234))
  for (const s of [-1, 1])
    a.add(round, ink, ...p(s * 0.043, 0.866, -0.107), size(0.021), size(0.036), size(0.018))
  if (!point) {
    a.box(cream, ...p(0, 0.61, -0.212), size(0.286), size(0.19), 0.037, 0, 0, -0.4 * facing)
    a.box(0x58b4c2, ...p(0, 0.61, -0.212), size(0.196), size(0.135), 0.039, 0, 0, -0.4 * facing)
  }
  a.ground(0xa47655, x + 0.12, -0.011, z - 0.04, h * 0.36, h * 0.3)
}

export function picnic(world: T.Group, board: Boards) {
  const a = new Body()
  for (const s of [-1, 1]) {
    spotter(a, 5.86 * s, 22.51, 1.69, s > 0 ? 0xfe7353 : 0x289aae, s === 1)
    spotter(a, 5.17 * s, 22.53, 1.09, s > 0 ? teal : red, s === -1)
    spotter(a, 13.42 * s, 23.34, 1.57, s > 0 ? 0xf486b2 : gold, false, -1)
    spotter(a, 33.58 * s, 6.01, 1.71, s > 0 ? teal : gold, true)
    spotter(a, 34.3 * s, 5.93, 1.17, red, false)
    for (const x of [10.3, 20, 25.41, 30.31]) {
      a.box(teak, s * x, 1.19, 21.51, 0.106, 2.38, 0.17)
      a.box(frame, s * x, 2.08, 21.51, 0.24, 0.164, 0.28)
      a.box(0xffdc8b, s * x, 2.38, 21.51, 0.22, 0.46, 0.21)
      a.box(frame, s * x, 2.65, 21.51, 0.37, 0.15, 0.37)
    }
    for (const [k, x] of [10.3, 20.0].entries()) {
      a.box(teak, s * x, 1.62, 21.39, 2.21, 0.66, 0.13)
      board.add(k ? 5 : 6, s * x, 1.62, 21.316, 2.14, 0.58, -1)
    }
  }
  const m = a.mesh(false)
  m.name = 'Oval picnic visitors'
  world.add(m)
}

export function apron(a: Body, board: Boards) {
  const rand = mulberry(541)
  a.ground(0x97b1ad, 0, -0.045, -67.45, 364, 21.6)
  for (let i = -5; i <= 5; i++) {
    const x = i * 31,
      style = (i + 6) % 3
    const h = 8 + Math.cos(i * 4) + style * 0.85
    const col = [0x237d80, 0x356585, 0x267d9d][style]
    a.box(0xf2e6c7, x, h / 2, -87, 29, h, 24)
    a.box(0x274764, x, h * 0.43, -74.91, 24, h * 0.81, 0.22)
    if (style === 2) {
      a.box(col, x, h, -87, 30.3, 0.8, 25)
      a.box(cream, x, h + 1.86, -88, 24, 3.5, 19)
      a.box(0x719ea6, x, h + 1.51, -78.44, 24.2, 1.43, 0.56)
      a.box(ink, x, h + 3.47, -88, 24.8, 0.42, 20)
    } else {
      a.face(cream, [x - 14.7, h, -75], [x + 14.7, h, -75], [x, h + 2.46, -75])
      for (const s of [-1, 1]) a.box(col, x + s * 7.5, h + 1.04, -87, 15.4, 0.57, 25, 0, -s * 0.154)
    }
    if (Math.abs(i) > 2) {
      for (const s of [-1, 1]) a.box(0x87acb8, x + s * 6, h * 0.42, -74.58, 11.25, h * 0.798, 0.22)
      continue
    }
    for (let j = -3; j <= 3; j++) {
      const u = x + j * 3.34
      const open = style !== 1 && Math.abs(j) < 2
      if (!open) {
        a.rect((u, v) => [u, v, -74.58], 0x87acb8, u, h * 0.42, 3.18, h * 0.798)
        a.rect((u, v) => [u, v, -74.41], 0x39647b, u, h * 0.62, 2.73, 0.9)
        a.rect((u, v) => [u, v, -74.31], 0xb5d8da, u, h * 0.663, 2.73, 0.115)
      } else a.box(0x446778, u, h * 0.79, -74.58, 3.28, 0.34, 0.41)
    }
    for (const s of [-1, 1]) {
      a.box(col, x + s * 13.72, h * 0.51, -74.79, 1.03, h, 0.83)
      a.box(ink, x + s * 9.78, h * 0.88, -74.43, 0.6, 0.32, 1.45)
      a.box(gold, x + s * 9.78, h * 0.91, -73.65, 0.6, 0.28, 0.17)
    }
    a.box(col, x, h * 0.87, -74.32, 29.2, 0.45, 1.44)
    a.box(0xd6dac5, x, h * 0.84, -73.45, 29.24, 0.14, 0.15)
    if (i === 0) {
      a.box(ink, x, 7.1, -73.64, 21, 3.14, 0.83)
      board.add(13, x, 7.1, -73.2, 20.84, 3.01)
    }
  }
  // A band of trees and smaller shrubs sits behind the apron.
  for (let i = 0; i < 44; i++) {
    const x = rand() * 352 - 176,
      z = -125 - rand() * 21
    a.add(round, fern[i % 4], x, 4, z, 26, 14 + rand() * 20, 17)
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 19; j++) {
      const x = s * (39 + rand() * 109),
        z = -59 - rand() * 9
      a.add(round, fern[j % 4], x, 1.51, z, 6, 2.8 + rand() * 2.74, 4)
    }
    for (let j = 0; j < 18; j++) {
      const x = s * (42 + rand() * 31),
        z = rand() * 67 - 14
      a.add(round, fern[(j + 1) % 4], x, 1.35, z, 7, 5, 7)
      if (j % 3) continue
      a.box(0x774c3b, x, 3, z, 0.64, 6.01, 0.63)
      a.add(round, fern[j % 4], x, 6.4, z, 9.46, 7.4, 8.72)
    }
    for (let j = 0; j < 8; j++) {
      const x = s * (3 + rand() * 29),
        z = -5.9 - rand() * 1.44
      a.add(round, fern[j % 4], x, 0.11, z, 2.49, 0.63, 1.46)
    }
  }
}
