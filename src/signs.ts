// Traffic sign drawings and physical dimensions adapted from
// garfield-oo7/fly-around-sg src/island/signs.ts (MIT, © 2026
// garfield-oo7 and Fly Around SG contributors). See public/notices.txt.
import * as T from 'three'
import { Art } from './art'
const SIZE: [number, number][] = [
  [0.45, 0.45],
  [0.45, 0.17],
  [0.75, 0.75],
  [0.75, 0.68],
  [0.6, 0.75],
  [0.6, 0.6],
  [0.75, 0.68],
  [0.6, 0.6],
  [0.6, 0.6],
  [0.75, 0.68],
  [0.6, 0.6],
  [0.6, 0.6],
  [0.6, 0.6],
  [0.6, 0.75],
  [0.6, 0.6],
  [0.6, 0.5],
  [0.6, 0.6],
  [0.6, 0.6],
  [0.6, 0.6],
  [0.6, 0.6],
  [0.75, 0.75],
  [0.75, 0.75],
  [0.45, 0.45],
  [0.6, 0.34],
  [0.75, 0.68],
  [1.3, 0.42],
  [0.75, 0.68],
  [0.75, 0.75],
  [0.45, 0.17],
  [0.75, 0.68],
  [0.75, 0.68],
  [0.6, 0.5],
  [0.6, 0.6],
  [0.6, 0.6],
  [0.6, 0.6],
  [0.45, 0.9],
  [0.75, 0.68],
  [0.6, 0.84],
  [0.75, 0.62],
  [0.75, 0.62],
  [0.6, 0.6],
  [0.75, 0.9],
  [0.6, 0.9],
  [0.75, 0.68],
  [0.75, 0.68],
  [0.75, 0.6],
  [0.5, 0.94],
  [0.6, 0.6],
  [0.75, 0.56],
  [0.75, 0.68],
  [0.6, 0.6],
  [0.75, 0.75],
  [0.75, 0.75],
  [0.75, 0.68],
  [0.75, 0.68],
]
const C = 192,
  PX = 128,
  COLS = 8
const RED = '#c8141c',
  BLUE = '#0b4aa2',
  INKY = '#111214',
  PAPER = '#f3f3ef',
  GOLD = '#f2bd12'
function draw(g: CanvasRenderingContext2D, k: number, W: number, H: number) {
  const S = Math.max(W, H),
    w = (W / S) * C,
    h = (H / S) * C,
    cx = C / 2,
    cy = C / 2,
    x0 = cx - w / 2,
    y0 = cy - h / 2,
    font = (p: number, b = 700) => {
      g.font = `${b} ${p}px "Arial Narrow", Arial, Helvetica, sans-serif`
    }
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineJoin = 'round'
  g.lineCap = 'butt'
  const plate = (bg: string, rim?: string, r = 10) => {
      g.fillStyle = bg
      g.beginPath()
      g.roundRect(x0 + 1, y0 + 1, w - 2, h - 2, r)
      g.fill()
      if (rim) {
        g.strokeStyle = rim
        g.lineWidth = 4
        g.beginPath()
        g.roundRect(x0 + 6, y0 + 6, w - 12, h - 12, r - 3)
        g.stroke()
      }
    },
    text = (l: string[], c: string, p: number, top = y0, hh = h, b = 700) => {
      g.fillStyle = c
      font(p, b)
      l.forEach((t, i) => g.fillText(t, cx, top + (hh * (i + 0.5)) / l.length + p * 0.04, w - 16))
    }
  const disc = (bg: string, rim?: string, lw = 20) => {
      g.fillStyle = rim ?? bg
      g.beginPath()
      g.arc(cx, cy, w / 2 - 1, 0, 7)
      g.fill()
      if (rim) {
        g.fillStyle = bg
        g.beginPath()
        g.arc(cx, cy, w / 2 - lw, 0, 7)
        g.fill()
      } else {
        g.strokeStyle = PAPER
        g.lineWidth = 3
        g.beginPath()
        g.arc(cx, cy, w / 2 - 5, 0, 7)
        g.stroke()
      }
    },
    bar = () => {
      g.strokeStyle = RED
      g.lineWidth = 17
      g.beginPath()
      const a = (w / 2 - 12) * 0.7071
      g.moveTo(cx - a, cy - a)
      g.lineTo(cx + a, cy + a)
      g.stroke()
    }
  const tri = (up = true, yel = false) => {
    const p = (q: number) => {
      const r = w / 2 - q * 1.75,
        t = up ? y0 + h - q : y0 + q,
        u = up ? y0 + q * 1.9 : y0 + h - q * 1.9
      g.beginPath()
      g.moveTo(cx - r, t)
      g.lineTo(cx + r, t)
      g.lineTo(cx, u)
      g.closePath()
    }
    p(8)
    g.fillStyle = RED
    g.strokeStyle = RED
    g.lineWidth = 14
    g.fill()
    g.stroke()
    p(27)
    g.fillStyle = yel ? GOLD : PAPER
    g.strokeStyle = yel ? GOLD : PAPER
    g.lineWidth = 3
    g.fill()
    g.stroke()
  }
  /** Arrow along a path of points, the head at its end. */ const arrow = (
    p: number[][],
    c: string,
    lw: number,
    hd = lw * 1.5,
  ) => {
    const n = p.length,
      a = p[n - 2],
      b = p[n - 1],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      dx = (b[0] - a[0]) / l,
      dy = (b[1] - a[1]) / l,
      e = [b[0] - dx * hd, b[1] - dy * hd]
    g.strokeStyle = g.fillStyle = c
    g.lineWidth = lw
    g.lineJoin = 'miter'
    g.beginPath()
    g.moveTo(p[0][0], p[0][1])
    for (let i = 1; i < n - 1; i++) g.lineTo(p[i][0], p[i][1])
    g.lineTo(e[0] + dx, e[1] + dy)
    g.stroke()
    g.beginPath()
    g.moveTo(b[0], b[1])
    g.lineTo(e[0] - dy * hd * 0.95, e[1] + dx * hd * 0.95)
    g.lineTo(e[0] + dy * hd * 0.95, e[1] - dx * hd * 0.95)
    g.fill()
  }
  const man = (x: number, y: number, s: number, c = INKY) => {
    g.fillStyle = g.strokeStyle = c
    g.lineCap = 'round'
    g.lineJoin = 'round'
    g.beginPath()
    g.arc(x + s * 0.04, y - s * 0.42, s * 0.09, 0, 7)
    g.fill()
    const l = (q: number[][], k: number) => {
      g.lineWidth = s * k
      g.beginPath()
      q.forEach((a, i) => (i ? g.lineTo(x + a[0] * s, y + a[1] * s) : g.moveTo(x + a[0] * s, y + a[1] * s)))
      g.stroke()
    }
    l(
      [
        [0.02, -0.26],
        [-0.01, 0.03],
      ],
      0.15,
    )
    l(
      [
        [0.03, -0.27],
        [0.17, -0.1],
        [0.24, -0.02],
      ],
      0.06,
    )
    l(
      [
        [0.0, -0.27],
        [-0.14, -0.12],
        [-0.17, 0.02],
      ],
      0.06,
    )
    l(
      [
        [0.0, 0.03],
        [0.12, 0.24],
        [0.2, 0.46],
      ],
      0.085,
    )
    l(
      [
        [-0.01, 0.03],
        [-0.05, 0.24],
        [-0.2, 0.44],
      ],
      0.085,
    )
    g.lineCap = 'butt'
  }
  const bold = (t: string, s: number, c = INKY, dy = 0) => {
      g.fillStyle = c
      font(s, 800)
      g.fillText(t, cx, cy + dy + s * 0.04, w - 44)
    },
    M = cy + h * 0.16
  switch (k) {
    case 0:
      disc(PAPER, RED, 15)
      g.fillStyle = '#8d9296'
      g.beginPath()
      g.moveTo(cx - 20, cy - 58)
      g.lineTo(cx + 62, cy + 4)
      g.lineTo(cx + 40, cy + 50)
      g.lineTo(cx - 52, cy - 28)
      g.fill()
      man(cx, cy, 104)
      bar()
      break
    case 1:
      plate(PAPER, INKY, 6)
      arrow(
        [
          [x0 + 26, cy],
          [x0 + w - 20, cy],
        ],
        INKY,
        15,
        24,
      )
      break
    case 28:
      plate(PAPER, INKY, 6)
      arrow(
        [
          [cx, cy],
          [x0 + w - 18, cy],
        ],
        INKY,
        14,
        22,
      )
      arrow(
        [
          [cx + 2, cy],
          [x0 + 18, cy],
        ],
        INKY,
        14,
        22,
      )
      break
    case 2: {
      const p = (q: number) => {
        g.beginPath()
        for (let i = 0; i < 8; i++) {
          const a = ((i + 0.5) * Math.PI) / 4,
            r = (w / 2 - q) / Math.cos(Math.PI / 8)
          g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
        }
        g.closePath()
      }
      p(1)
      g.fillStyle = PAPER
      g.fill()
      p(6)
      g.fillStyle = RED
      g.fill()
      bold('STOP', 74, PAPER)
      break
    }
    case 3:
      tri()
      bold('SLOW', 33, INKY, h * 0.2)
      break
    case 49:
      tri()
      bold('ERP', 44, INKY, h * 0.2)
      break
    case 44:
      tri()
      bold('4.5m', 36, INKY, h * 0.2)
      break
    case 4:
      plate(GOLD, INKY, 8)
      g.fillStyle = INKY
      g.beginPath()
      g.moveTo(x0 + 16, y0 + 14)
      g.lineTo(x0 + w * 0.5, y0 + 14)
      g.lineTo(x0 + w - 14, cy)
      g.lineTo(x0 + w * 0.5, y0 + h - 14)
      g.lineTo(x0 + 16, y0 + h - 14)
      g.lineTo(x0 + w * 0.5, cy)
      g.fill()
      break
    case 25:
      plate(GOLD, INKY, 6)
      g.fillStyle = INKY
      for (let i = 0; i < 3; i++) {
        const u = x0 + 12 + i * w * 0.31
        g.beginPath()
        g.moveTo(u, y0 + 9)
        g.lineTo(u + w * 0.12, y0 + 9)
        g.lineTo(u + w * 0.26, cy)
        g.lineTo(u + w * 0.12, y0 + h - 9)
        g.lineTo(u, y0 + h - 9)
        g.lineTo(u + w * 0.14, cy)
        g.fill()
      }
      break
    case 5:
      disc(BLUE)
      arrow(
        [
          [cx + 42, cy - 42],
          [cx - 48, cy + 48],
        ],
        PAPER,
        22,
        40,
      )
      break
    case 47:
      disc(BLUE)
      arrow(
        [
          [cx - 42, cy - 42],
          [cx + 48, cy + 48],
        ],
        PAPER,
        22,
        40,
      )
      break
    case 12:
      disc(BLUE)
      arrow(
        [
          [cx + 66, cy],
          [cx - 68, cy],
        ],
        PAPER,
        24,
        38,
      )
      break
    case 40:
      disc(BLUE)
      arrow(
        [
          [cx - 66, cy],
          [cx + 68, cy],
        ],
        PAPER,
        24,
        38,
      )
      break
    case 6:
      tri()
      g.fillStyle = INKY
      g.beginPath()
      g.moveTo(cx - 48, M + 22)
      g.quadraticCurveTo(cx - 24, M + 20, cx - 20, M + 6)
      g.quadraticCurveTo(cx, M - 16, cx + 20, M + 6)
      g.quadraticCurveTo(cx + 24, M + 20, cx + 48, M + 22)
      g.lineTo(cx + 48, M + 30)
      g.lineTo(cx - 48, M + 30)
      g.fill()
      break
    case 7:
      disc(BLUE)
      arrow(
        [
          [cx - 6, cy - 52],
          [cx - 46, cy + 48],
        ],
        PAPER,
        18,
        30,
      )
      arrow(
        [
          [cx + 6, cy - 52],
          [cx + 46, cy + 48],
        ],
        PAPER,
        18,
        30,
      )
      break
    case 8:
      disc(RED)
      g.fillStyle = PAPER
      g.fillRect(cx - 66, cy - 17, 132, 34)
      break
    case 9:
      tri(false)
      g.fillStyle = INKY
      font(31, 800)
      g.fillText('GIVE', cx, y0 + 44)
      font(27, 800)
      g.fillText('WAY', cx, y0 + 76)
      break
    case 10:
      disc(PAPER, RED, 17)
      bold('4.5m', 54)
      g.fillStyle = INKY
      for (const s of [-1, 1]) {
        g.beginPath()
        g.moveTo(cx - 15, cy + s * 68)
        g.lineTo(cx + 15, cy + s * 68)
        g.lineTo(cx, cy + s * 42)
        g.fill()
      }
      break
    case 11:
      plate(BLUE, PAPER)
      g.fillStyle = PAPER
      g.beginPath()
      g.moveTo(cx, y0 + 18)
      g.lineTo(cx + 80, y0 + h - 26)
      g.lineTo(cx - 80, y0 + h - 26)
      g.fill()
      man(cx, cy + 16, 104)
      break
    case 13:
      plate(GOLD, INKY)
      g.fillStyle = '#1f79bf'
      g.beginPath()
      g.arc(cx, y0 + 72, 56, 0, 7)
      g.fill()
      g.strokeStyle = PAPER
      g.lineWidth = 5
      g.stroke()
      g.fillStyle = PAPER
      font(92, 800)
      g.fillText('P', cx, y0 + 76)
      g.fillStyle = INKY
      font(20)
      g.fillText('CAR PARK', cx, y0 + h - 34)
      break
    case 14:
      plate(BLUE, PAPER)
      g.strokeStyle = PAPER
      g.lineWidth = 24
      g.beginPath()
      g.moveTo(cx + 38, y0 + h - 26)
      g.lineTo(cx + 38, cy - 12)
      g.arc(cx, cy - 12, 38, 0, Math.PI, true)
      g.lineTo(cx - 38, cy + 22)
      g.stroke()
      arrow(
        [
          [cx - 38, cy + 10],
          [cx - 38, y0 + h - 22],
        ],
        PAPER,
        24,
        34,
      )
      break
    case 15:
      plate(BLUE, PAPER)
      g.fillStyle = PAPER
      g.fillRect(cx - 12, cy - 36, 24, 92)
      g.fillStyle = RED
      g.fillRect(cx - 46, cy - 54, 92, 24)
      break
    case 16:
    case 17:
    case 18:
    case 19:
    case 20:
    case 21:
      disc(PAPER, RED, 22)
      bold(['50', '60', '40', '70', '90', '80'][k - 16], 88)
      break
    case 22:
      disc(BLUE, RED, 19)
      bar()
      break
    case 50:
      disc(BLUE, RED, 19)
      bar()
      g.save()
      g.translate(2 * cx, 0)
      g.scale(-1, 1)
      bar()
      g.restore()
      break
    case 23:
      plate(PAPER, INKY, 7)
      text(['Except', 'Authorised', 'Vehicles'], INKY, 28, y0 + 6, h - 12)
      break
    case 24:
      tri()
      man(cx, M - 4, 84)
      break
    case 43:
      tri()
      man(cx + 8, M - 2, 84)
      man(cx - 26, M + 16, 48)
      break
    case 26:
      tri()
      man(cx + 17, M + 2, 74)
      man(cx - 21, M + 8, 62)
      break
    case 27:
      plate(RED, PAPER)
      text(['REDUCE', 'SPEED', 'NOW'], PAPER, 48, y0 + 12, h - 24)
      break
    case 29:
      tri()
      arrow(
        [
          [cx + 16, M + 32],
          [cx + 16, M - 10],
          [cx - 26, M - 30],
        ],
        INKY,
        17,
        24,
      )
      break
    case 30:
      tri()
      arrow(
        [
          [cx - 16, M + 32],
          [cx - 16, M - 10],
          [cx + 26, M - 30],
        ],
        INKY,
        17,
        24,
      )
      break
    case 31:
      plate(PAPER, INKY)
      text(['END OF', 'SCHOOL', 'ZONE'], INKY, 44, y0 + 10, h - 20)
      break
    case 32:
      disc(PAPER, RED, 19)
      g.fillStyle = INKY
      g.fillRect(cx - 52, cy - 24, 34, 36)
      g.fillRect(cx - 14, cy - 8, 68, 20)
      for (const q of [-36, 34]) {
        g.beginPath()
        g.arc(cx + q, cy + 18, 12, 0, 7)
        g.fill()
      }
      bar()
      break
    case 33:
      disc(PAPER, RED, 19)
      arrow(
        [
          [cx - 22, cy + 52],
          [cx - 22, cy - 22],
          [cx + 48, cy - 22],
        ],
        INKY,
        22,
        30,
      )
      bar()
      break
    case 34:
      disc(PAPER, RED, 19)
      arrow(
        [
          [cx + 22, cy + 52],
          [cx + 22, cy - 22],
          [cx - 48, cy - 22],
        ],
        INKY,
        22,
        30,
      )
      bar()
      break
    case 35:
      plate(GOLD, INKY, 7)
      g.fillStyle = RED
      g.beginPath()
      g.moveTo(cx, y0 + 12)
      g.lineTo(cx + 40, y0 + 84)
      g.lineTo(cx - 40, y0 + 84)
      g.fill()
      g.fillStyle = GOLD
      g.beginPath()
      g.moveTo(cx, y0 + 27)
      g.lineTo(cx + 27, y0 + 77)
      g.lineTo(cx - 27, y0 + 77)
      g.fill()
      man(cx, y0 + 58, 38)
      text(['Raised', 'Zebra', 'Crossing'], INKY, 21, y0 + 90, h - 98)
      break
    case 36:
      tri()
      g.fillStyle = INKY
      g.beginPath()
      g.roundRect(cx - 17, M - 44, 34, 82, 14)
      g.fill()
      ;['#e0282a', '#f0b414', '#1c9c54'].forEach((c, i) => {
        g.fillStyle = c
        g.beginPath()
        g.arc(cx, M - 28 + i * 25, 10.5, 0, 7)
        g.fill()
      })
      break
    case 37:
      plate(PAPER, INKY, 8)
      g.fillStyle = RED
      g.beginPath()
      g.moveTo(cx, y0 + 12)
      g.lineTo(cx + 62, y0 + 120)
      g.lineTo(cx - 62, y0 + 120)
      g.fill()
      g.fillStyle = PAPER
      g.beginPath()
      g.moveTo(cx, y0 + 34)
      g.lineTo(cx + 43, y0 + 109)
      g.lineTo(cx - 43, y0 + 109)
      g.fill()
      arrow(
        [
          [cx + 10, y0 + 106],
          [cx + 10, y0 + 58],
        ],
        INKY,
        11,
        17,
      )
      arrow(
        [
          [cx - 26, y0 + 104],
          [cx - 3, y0 + 72],
        ],
        INKY,
        9,
        14,
      )
      g.fillStyle = INKY
      font(34, 800)
      g.fillText('MERGE', cx, y0 + h - 32, w - 18)
      break
    case 38:
    case 39:
      plate(BLUE, PAPER)
      arrow(
        k === 38
          ? [
              [cx + 66, cy - 26],
              [cx - 66, cy - 26],
            ]
          : [
              [cx - 66, cy - 26],
              [cx + 66, cy - 26],
            ],
        PAPER,
        22,
        36,
      )
      g.fillStyle = PAPER
      font(34, 800)
      g.fillText('ONE WAY', cx, cy + 46, w - 30)
      break
    case 41:
      plate(GOLD, INKY)
      text(['SCHOOL', 'ZONE', 'DRIVE', 'CAREFULLY'], INKY, 35, y0 + 12, h - 24)
      break
    case 42:
      plate(BLUE, PAPER, 8)
      text(['Speed', 'Regulating', 'Strips', 'Ahead'], PAPER, 30, y0 + 8, h - 52)
      g.strokeStyle = PAPER
      g.lineWidth = 5
      g.beginPath()
      ;[
        [-46, 0],
        [-26, 0],
        [-26, -12],
        [-10, -12],
        [-10, 0],
        [10, 0],
        [10, -12],
        [26, -12],
        [26, 0],
        [46, 0],
      ].forEach((q, i) =>
        i ? g.lineTo(cx + q[0], y0 + h - 22 + q[1]) : g.moveTo(cx + q[0], y0 + h - 22 + q[1]),
      )
      g.stroke()
      break
    case 45:
      plate(PAPER, INKY)
      text(['Concealed', 'Exit', 'Ahead'], INKY, 46, y0 + 10, h - 20)
      break
    case 48:
      plate(BLUE, PAPER)
      text(['U-Turning', 'Vehicles', 'KEEP RIGHT'], PAPER, 34, y0 + 10, h - 20)
      break
    case 46:
      plate(BLUE, PAPER, 8)
      g.fillStyle = PAPER
      g.beginPath()
      g.roundRect(cx - 32, y0 + 66, 42, 62, 8)
      g.fill()
      g.fillStyle = BLUE
      g.fillRect(cx - 27, y0 + 74, 32, 20)
      g.fillStyle = PAPER
      g.fillRect(cx - 28, y0 + 124, 9, 11)
      g.fillRect(cx - 3, y0 + 124, 9, 11)
      arrow(
        [
          [cx - 10, y0 + 62],
          [cx - 10, y0 + 44],
          [cx + 26, y0 + 18],
        ],
        PAPER,
        11,
        18,
      )
      arrow(
        [
          [cx + 28, y0 + 132],
          [cx + 28, y0 + 70],
        ],
        PAPER,
        8,
        14,
      )
      text(['Give Way To', 'Buses Exiting'], PAPER, 15, y0 + 142, 38)
      break
    case 51:
    case 52:
      plate(BLUE, PAPER)
      g.fillStyle = PAPER
      for (const s of [-1, 1]) {
        g.beginPath()
        g.moveTo(cx + s * 8, cy - 60)
        g.lineTo(cx + s * 20, cy - 60)
        g.lineTo(cx + s * 62, cy + 64)
        g.lineTo(cx + s * 12, cy + 64)
        g.fill()
      }
      g.fillStyle = BLUE
      g.fillRect(cx - 70, cy - 28, 140, 20)
      g.fillStyle = PAPER
      g.fillRect(cx - 66, cy - 24, 132, 11)
      if (k === 52) bar()
      break
    case 53:
      tri()
      for (let i = 0; i < 3; i++) {
        const a = i * 2.094 - 1.2,
          q = (t: number) => [cx + Math.cos(a + t) * 27, M + 4 + Math.sin(a + t) * 27]
        arrow([q(0), q(0.5), q(1), q(1.75)], INKY, 9, 15)
      }
      break
    case 54:
      tri()
      g.fillStyle = INKY
      g.fillRect(cx - 8, M - 34, 16, 68)
      g.fillRect(cx - 36, M - 4, 72, 16)
      break
  }
}

const cache = new Map<number, T.BufferGeometry>()
let paint: T.MeshLambertMaterial | undefined
const rows = 8
// Share the canvas between idle work in the market and a direct street
// start. Never upload a partial texture or draw the same plate twice.
let atlas: Generator<void, T.MeshLambertMaterial> | undefined
export function warmSignAtlas() {
  if (paint || typeof document === 'undefined') return false
  const part = (atlas ??= paintSigns()).next()
  if (part.done) {
    paint = part.value
    atlas = undefined
  }
  return true
}
export function signMaterial() {
  while (!paint && warmSignAtlas()) {
    /* A street jump needs the whole sheet now. */
  }
  if (!paint) throw new Error('Traffic signs need a 2D canvas')
  return paint
}
function* paintSigns() {
  const el = document.createElement('canvas')
  el.width = COLS * PX
  el.height = rows * PX
  const g = el.getContext('2d', { willReadFrequently: true })!
  for (const [k, [w, h]] of SIZE.entries()) {
    if (k && k % COLS === 0) yield
    g.save()
    g.translate((k % COLS) * PX, Math.floor(k / COLS) * PX)
    g.scale(PX / C, PX / C)
    g.beginPath()
    g.rect(0, 0, C, C)
    g.clip()
    draw(g, k, w, h)
    g.restore()
  }
  // The last row supplies a white texel for the painted metal posts.
  g.fillStyle = '#ffffff'
  g.fillRect(0, 7 * PX, COLS * PX, PX)
  const map = new T.CanvasTexture(el)
  map.anisotropy = 2
  map.colorSpace = T.SRGBColorSpace
  const m = new T.MeshLambertMaterial({ map, alphaTest: 0.46, side: T.DoubleSide, vertexColors: true })
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <alphatest_fragment>',
      '#include <alphatest_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb=vec3(0.32,0.36,0.39);',
    )
  }
  m.customProgramCacheKey = () => 'traffic-sign'
  return m
}
// The map has its own control for reflective plates. No bright posts,
// flipped lettering or atlas changes in the collection and the pile.
export function streetPlates(night: { value: number }) {
  const base = signMaterial()
  const m = base.clone()
  m.userData.afterDark = true
  m.onBeforeCompile = (shader, renderer) => {
    base.onBeforeCompile(shader, renderer)
    shader.uniforms.reflectAtNight = night
    shader.fragmentShader =
      'uniform float reflectAtNight;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'if(gl_FrontFacing && vMapUv.y>.125) outgoingLight+=diffuseColor.rgb*.61*reflectAtNight;\n#include <opaque_fragment>',
      )
  }
  m.customProgramCacheKey = () => 'reflective-sign'
  return m
}
export const signCount = SIZE.length
export const postHeight = (k: number) => SIZE[k][1] + (k === 4 || k === 25 ? 1 : 2.15)
export function signGeometry(k: number) {
  if (cache.has(k)) return cache.get(k)!
  const [w, h] = SIZE[k],
    scale = Math.max(w, h),
    height = postHeight(k)
  const a = new Art()
  for (const off of w > 1 ? [-0.41, 0.41] : [0]) {
    a.cyl(0x8c969e, off, height * 0.49, 0, 0.081, height * 0.98)
    a.cyl(0x5f6562, off, 0.11, 0, 0.116, 0.22)
    a.box(0x677682, off, height - h * 0.5, 0, 0.145, 0.06, 0.087)
  }
  const first = a.p.length / 3
  const uv: number[] = []
  for (let i = 0; i < first; i++) uv.push(0.5, 0.0625)
  for (const [side, y] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    a.p.push((w * side) / 2, height - h * 0.5 + h * y * 0.5, 0.067)
    a.n.push(0, 0, 1)
    a.c.push(1, 1, 1)
    uv.push(
      ((k % COLS) + 0.5 + (side * w * 0.496) / scale) / COLS,
      1 - (Math.floor(k / COLS) + 0.5 - (y * h * 0.496) / scale) / rows,
    )
  }
  a.i.push(first, first + 1, first + 2, first, first + 2, first + 3)
  const geo = a.geo()
  geo.userData.closed = false
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.scale(1 / height, 1 / height, 1 / height)
  cache.set(k, geo)
  return geo
}
