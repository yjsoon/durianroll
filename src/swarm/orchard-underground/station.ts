import * as T from 'three'
import { Art, cream, gem, gold, white } from '../../art'
import { mrtColours } from '../../mrt-data'
import { smooth } from '../../geo'
import {
  aisle,
  centres,
  doors,
  gates,
  height,
  liftX,
  partition,
  pillarX,
  pillars,
  posts,
  ramps,
  screens,
  type Route,
  type Service,
} from './route'

const jade = 0x009986,
  steel = 0x76949e,
  silver = 0xccdddb,
  dark = 0x152c43,
  sky = 0x91e9ee,
  yellow = 0xffce43
const both = [-1, 1],
  half = Math.PI / 2
const ns = mrtColours.NS,
  te = mrtColours.TE
const colour = (s: number) => (s < 56 ? ns : s > 78 ? te : jade)
const line = (s: number) => (s < 67 ? 'NS22' : 'TE14')
const groups = [
  [-4, 4],
  [10, 26],
  [32, 50],
  [56, 78],
  [84, 102],
  [108, 124],
  [130, 138],
]

// Public signs are our own lettering. Rendering to canvas also works with Lite's mip sampler.
class Boards {
  plane = new T.PlaneGeometry(1, 1)
  materials = new Map<string, T.MeshBasicMaterial>()
  put(
    root: T.Group,
    x: number,
    y: number,
    z: number,
    yaw: number,
    w: number,
    badge: string,
    text: string,
    tint: number,
    sub = '',
  ) {
    const key = [badge, text, tint, sub].join('/')
    let m = this.materials.get(key)
    if (!m) {
      const c = document.createElement('canvas')
      c.width = 512
      c.height = 128
      const a = c.getContext('2d')!
      a.fillStyle = '#112e43'
      a.fillRect(0, 0, 512, 128)
      a.textAlign = 'center'
      a.textBaseline = 'middle'
      a.fillStyle = '#' + tint.toString(16).padStart(6, '0')
      a.beginPath()
      a.roundRect(10, 14, 112, 100, 20)
      a.fill()
      a.fillStyle = tint === yellow ? '#132f3f' : '#fffef4'
      a.font = '900 50px Nunito,sans-serif'
      a.fillText(badge, 66, 68, 98)
      a.fillStyle = '#fffef4'
      a.font = '900 54px Nunito,sans-serif'
      a.fillText(text, 316, sub ? 43 : 68, 360)
      if (sub) {
        a.fillStyle = '#ffe4a2'
        a.font = 'bold 31px sans-serif'
        a.fillText(sub, 316, 94, 356)
      }
      const map = new T.CanvasTexture(c)
      map.colorSpace = T.SRGBColorSpace
      map.anisotropy = 4
      m = new T.MeshBasicMaterial({ map })
      this.materials.set(key, m)
    }
    const sign = new T.Mesh(this.plane, m)
    sign.position.set(x, y, z)
    sign.rotation.y = yaw
    sign.scale.set(w, w * 0.232, 1)
    root.add(sign)
    return sign
  }
}

function tiles(a: Art, length: number, tone: number, train: boolean) {
  a.box(0xa7baba, 0, -0.1, 0, 12, 0.18, length)
  const count = Math.round(length / 1.1)
  for (let j = 0; j < count; j++) {
    const z = length * ((j + 0.5) / count - 0.5)
    for (let col = -5; col <= 5; col++) {
      const tile = Math.abs(col) === 4 ? 0xb8d8d8 : (col + j) % 2 ? 0xeff0de : 0xe2e7db
      a.ground(tile, (col * 12) / 11, 0, z, 12 / 11 - 0.015, length / count - 0.017)
    }
    a.ground(yellow, 0, 0.006, z, 0.44, length / count - 0.016)
    for (const x of [-0.14, 0, 0.14]) a.ground(0xffe47a, x, 0.011, z, 0.058, length / count - 0.08)
  }
  const ceil = tone === te ? 0xffdfaf : 0xe8eeee
  a.box(ceil, 0, 4.25, 0, 12.6, 0.27, length)
  for (const h of both) {
    if (!train) {
      a.box(tone === te ? 0xf4c285 : 0x7fcdd0, h * 6.1, 2, 0, 0.22, 4.2, length)
      a.box(dark, h * 5.97, 0.27, 0, 0.1, 0.54, length)
      a.box(tone, h * 5.96, 2.45, 0, 0.12, 0.29, length)
    }
    for (let j = 0; j < 4; j++)
      a.box(j === 0 ? tone : steel, h * (4.2 + j * 0.36), 3.89, 0, 0.13, 0.41, length)
    for (const x of [1.4, 3.72]) {
      a.box(steel, x * h, 3.99, 0, 0.42, 0.23, length)
      a.box(0xfffbd3, x * h, 3.85, 0, 0.29, 0.09, length)
    }
  }
  for (let z = -length / 2 + 1; z < length / 2; z += 3.5) {
    a.box(silver, 0, 3.8, z, 12, 0.27, 0.29)
    for (const h of both) a.box(0xfffbe2, h * 2.46, 3.63, z, 1.4, 0.06, 0.23)
  }
}

function pillar(a: Art, x: number, z: number, tone: number) {
  a.box(0x9ebabe, x, 0.017, z, 1.05, 0.012, 1.05)
  a.box(cream, x, 2, z, 0.74, 4, 0.74)
  for (const [y, h, c] of [
    [0.22, 0.44, steel],
    [1.52, 0.38, tone],
    [1.82, 0.06, gold],
    [3.6, 0.42, tone],
  ])
    a.box(c, x, y, z, 0.76, h, 0.76)
  a.box(dark, x, 3.81, z, 1.07, 0.29, 1.07)
}

function hall(a: Art, root: T.Group, b: Boards, s: number, leaves: T.Group[]) {
  const tint = colour(s)
  for (const x of posts) {
    a.box(steel, x, 0.48, 0, 0.44, 0.94, 1.6)
    a.box(silver, x, 0.63, 0, 0.46, 0.64, 1.61)
    a.box(dark, x, 0.992, 0, 0.44, 0.12, 1.59)
    for (const h of both) {
      a.box(jade, x, 0.68, h * 0.82, 0.34, 0.38, 0.035)
      a.box(0x9affac, x, 0.68, h * 0.848, 0.057, 0.18, 0.014)
      for (const k of both)
        a.box(0x9affac, x + k * 0.045, 0.735, h * 0.848, 0.126, 0.045, 0.015, 0, -k * 0.78)
      a.box(yellow, x, 1.07, h * 0.5, 0.32, 0.04, 0.33)
      a.box(sky, x, 1.1, h * 0.5, 0.2, 0.021, 0.13)
    }
  }
  for (const x of [-5.35, -1.65, 1.65, 5.35]) a.box(dark, x, 0.53, 0, Math.abs(x) > 5 ? 1.5 : 0.6, 1.06, 0.15)
  for (const h of both) {
    const flap = new Art()
    for (const x of aisle) {
      flap.box(0x25cbcb, x, 0.55, 0, 1.04, 0.79, 0.09)
      flap.box(0x1f6982, x, 0.95, 0, 1.04, 0.047, 0.115)
      flap.box(0xe4ffdd, x, 0.65, 0, 1.04, 0.09, 0.11)
    }
    const panel = new T.Group()
    panel.add(flap.mesh(false))
    root.add(panel)
    leaves.push(panel)
    const inbound = s < 67 === h > 0
    b.put(
      root,
      0,
      2.67,
      h * 0.14,
      h > 0 ? 0 : Math.PI,
      3.64,
      inbound ? line(s) : '7',
      inbound ? 'Tap in  ↑' : 'Exit  ↑',
      inbound ? tint : yellow,
      inbound ? 'Masuk  ·  进站' : 'Keluar  ·  出口',
    )
    for (const x of [-1.5, 1.5]) a.cyl(dark, x, 3.45, 0, 0.055, 1.48)
    for (const side of both) {
      const z = h * 4.85,
        x = side * 5.43
      if (h === side) {
        a.box(0xf4975d, x, 1.58, z, 1.22, 3.16, 4.8)
        a.box(0x236172, side * 4.8, 1.64, z, 0.06, 1.85, 4.4)
        a.box(0xffd18d, side * 4.76, 0.96, z, 0.16, 0.14, 4.6)
        for (let i = -5; i <= 5; i++) {
          a.box(i % 2 ? cream : 0xf05548, side * 4.68, 2.46, z + i * 0.42, 0.43, 0.34, 0.418)
          a.cyl(i % 2 ? jade : 0xffc455, side * 4.72, 1.16, z + i * 0.36, 0.18, 0.27)
          a.cyl(cream, side * 4.72, 1.31, z + i * 0.36, 0.2, 0.04)
        }
        b.put(
          root,
          side * 4.73,
          2.97,
          z,
          -side * half,
          2.94,
          '☼',
          s < 67 ? 'Kopi Kiosk' : 'Pandan & Co',
          jade,
          'Kopi   •   Teh   •   Kaya',
        )
      } else {
        a.box(0x267b91, x, 1.53, z, 1.18, 3.06, 4.8)
        for (const offset of [-1.4, 0, 1.4]) {
          a.box(silver, x, 1, z + offset, 1.25, 2, 1.24)
          a.box(dark, side * 4.79, 1.33, z + offset, 0.06, 0.86, 1)
          a.box(sky, side * 4.75, 1.36, z + offset, 0.05, 0.57, 0.71)
          a.box(gold, side * 4.74, 0.67, z + offset, 0.07, 0.17, 0.55)
        }
        b.put(root, side * 4.77, 2.49, z, -side * half, 3.38, '$', 'Tickets', tint, 'Tiket  ·  车票')
      }
    }
  }
  a.box(dark, 0, 2.67, 0, 3.7, 0.88, 0.24)
}

// Orchard began with nutmeg, pepper and fruit. An original ribbon of fruit and leaves runs through B4.
function orchard(a: Art, root: T.Group, b: Boards, belts: T.Mesh[]) {
  for (const side of both) {
    for (let j = -5; j <= 5; j++) {
      const z = j * 2,
        y = 1.74 + Math.sin(j) * 0.4
      a.add(gem, j % 2 ? 0xff7974 : yellow, 5.92 * side, y, z, 0.37, 1.13, 1.12)
      for (const h of both)
        a.add(
          gem,
          h < 0 ? jade : 0x559c42,
          5.89 * side,
          y + 0.64,
          z + 0.39 * h,
          0.28,
          0.37,
          0.97,
          0,
          0,
          h * 0.57,
        )
      a.add(gem, cream, 5.7 * side, y + 0.15, z + 0.21, 0.08, 0.23, 0.19)
      a.box(0xf7f0c3, side * 4.22, 3.39, z, 3.6, 0.19, 0.18, 0, side * 0.24)
    }
    const dir = side === 1
    b.put(
      root,
      0,
      2.78,
      side * 0.08,
      dir ? 0 : Math.PI,
      3.9,
      dir ? 'TE14' : 'NS22',
      dir ? 'Thomson-East Coast ↑' : 'North South ↑',
      dir ? te : ns,
      'Tukar laluan  ·  换乘',
    )
    const x = dir ? 0 : -2.8
    a.box(steel, x, 0.014, 0, 2.78, 0.025, 17)
    const moving = new Art()
    for (let i = -20; i <= 20; i++) {
      moving.ground(0x96abb1, 0, 0.033, i * 0.4, 2.67, 0.33)
      if (i % 5 === 0)
        for (const h of both) moving.ground(yellow, h * 0.16, 0.036, i * 0.4, 0.41, 0.12, side * h * -0.5)
    }
    const m = moving.mesh(false)
    m.position.x = x
    belts.push(m)
    root.add(m)
  }
  for (const x of [-4.2, -1.4, 1.4]) {
    a.box(jade, x, 0.22, 0, 0.18, 0.44, 17)
    a.box(dark, x, 0.96, 0, 0.17, 0.13, 17)
    a.box(0x44ecce, x, 0.87, 0, 0.14, 0.05, 17)
    for (let j = -8; j <= 8; j += 2) a.box(silver, x, 0.59, j, 0.1, 0.74, 0.08)
  }
  for (const x of [-1.52, 1.52]) a.cyl(steel, x, 3.4, 0, 0.04, 1.3)
}

function stairs(a: Art, root: T.Group, b: Boards, s: number, steps: T.Mesh[]) {
  const grade = s < 67 ? -0.43 : 0.43,
    angle = Math.atan(grade)
  for (const [x, w] of partition) {
    a.box(x < 0 ? colour(s) : steel, x, 1.6, 0, w, 6.2, 6)
    for (const h of both) {
      a.box(cream, x, 1.68 - h * grade * 3, h * 3.01, w, 3.35, 0.04)
      for (let i = 0; i < Math.floor(w / 0.3); i++)
        a.box(
          x < 0 ? colour(s) : jade,
          x - w / 2 + 0.15 + i * 0.3,
          1.75 - h * grade * 3,
          h * 3.05,
          0.1,
          3.28,
          0.09,
        )
    }
  }
  const treads = new Art()
  for (let i = 0; i < 20; i++) {
    const u = 2.85 - i * 0.3
    treads.box(steel, 0, -u * grade - 0.09, u, 2.48, 0.17, 0.303)
    treads.box(yellow, 0, -u * grade - 0.008, u + Math.sign(grade) * 0.12, 2.45, 0.025, 0.053)
  }
  const m = treads.mesh(false)
  root.add(m)
  steps.push(m)
  a.box(dark, 0, -0.2, 0, 2.48, 0.24, 6.94, 0, 0, angle)
  a.box(silver, 0, 3.72, 0, 2.5, 0.23, 6.86, 0, 0, angle)
  for (const h of both) {
    a.box(dark, h * 1.16, 0.89, 0, 0.13, 0.13, 6.6, 0, 0, angle)
    a.box(sky, h * 1.18, 0.41, 0, 0.09, 0.87, 6.55, 0, 0, angle)
    a.box(0xfffee4, h * 0.85, 3.5, 0, 0.18, 0.09, 6.6, 0, 0, angle)
    const up = grade * h > 0,
      street = up && (s === 7 || s === 127),
      link = !up && (s === 53 || s === 81)
    const destination = street ? 'ION Orchard' : link ? 'Transfer' : 'Orchard'
    const badge = street ? '7' : link ? (s === 53 ? 'TE14' : 'NS22') : line(s)
    const y = -3 * h * grade,
      yaw = h === 1 ? 0 : Math.PI
    b.put(
      root,
      0,
      y + 2.72,
      3.12 * h,
      yaw,
      3.15,
      badge,
      destination + ' ↑',
      street ? yellow : link ? (s === 53 ? te : ns) : colour(s),
      street ? 'Keluar  ·  出口' : link ? 'Tukar laluan  ·  换乘' : 'Orchard  ·  乌节',
    )
    b.put(root, liftX, y + 2.52, 3.13 * h, yaw, 2.4, up ? '↑' : '↓', 'Lift', jade, 'Lif  ·  电梯')
    a.box(dark, liftX, y + 2.91, 3 * h, 2.29, 1.29, 0.24)
    a.box(steel, liftX, y - 0.07, h * 1.98, 2.2, 0.14, 2.05)
    a.box(0x317080, liftX, y + 1.15, h * 0.95, 2.21, 2.3, 0.08)
    for (const k of both) a.box(silver, liftX + k * 0.52, y + 1.12, h, 1.01, 2.24, 0.04)
  }
}

function doorsAt(x: number, tint: number, car: boolean) {
  const a = new Art()
  for (const u of doors) {
    a.box(car ? cream : steel, x, 0.44, u, 0.085, 0.88, 0.9)
    a.box(tint, x, 0.76, u, 0.097, 0.12, 0.9)
    for (const h of both) a.box(dark, x, 1.39, u + h * 0.411, 0.084, 1.11, 0.066)
    a.box(car ? white : dark, x, 1.98, u, 0.104, 0.25, 0.9)
    a.box(car ? cream : sky, x, 1.12, u, 0.09, 0.038, 0.86)
  }
  return a.mesh(false)
}

class Train {
  platform = new T.Group()
  car = new T.Group()
  leaves: T.Mesh[] = []
  platformSign: T.Mesh
  stopSign: T.Mesh
  ends: T.Mesh[] = []
  cabinSigns: T.Mesh[] = []
  constructor(
    readonly t: Service,
    b: Boards,
  ) {
    const { centre, side, edge, letter, stop } = t,
      tint = colour(centre)
    const a = new Art(),
      car = new Art()
    this.platform.position.set(side * edge, height(centre), -centre)
    this.car.position.copy(this.platform.position)
    for (const h of both) {
      const panel = doorsAt(0, tint, false),
        leaf = doorsAt(side * 0.137, tint, true)
      this.leaves.push(panel, leaf)
      this.platform.add(panel)
      this.car.add(leaf)
    }
    a.box(dark, 0, 2.92, 0, 0.24, 1.69, 18)
    a.box(tint, 0, 2.6, 0, 0.32, 0.63, 18)
    a.box(yellow, -side * 0.42, 0.018, 0, 0.28, 0.016, 18)
    for (const [z, w] of screens) {
      a.box(0x33667c, 0, 0.44, z, 0.16, 0.88, w)
      a.box(sky, 0, 0.88, z, 0.19, 0.1, w)
      for (let i = -1; i <= 1; i++) a.box(dark, 0, 1.23, z + i * (w / 2 - 0.06), 0.2, 2.46, 0.1)
      for (const h of both) {
        const x = (1.6 + h * 1.27) * side
        car.box(silver, x, 0.22, z, 0.56, 0.44, w - 0.2)
        car.box(centre === 41 ? 0xf28a5b : 0x3294ba, x, 0.45, z, 0.54, 0.1, w - 0.23)
        car.box(h > 0 ? 0x85cde6 : 0xfed384, x + h * 0.21 * side, 0.72, z, 0.13, 0.51, w - 0.22)
        for (const end of both)
          car.cyl(steel, x - h * side * 0.21, 1.19, z + end * (w / 2 - 0.18), 0.055, 2.36)
      }
    }
    for (const z of doors) {
      for (const sign of both) {
        a.ground(jade, -side * 1.32, 0.025, z + sign * 0.86, 1.28, 0.09, sign * side * 0.34)
        a.ground(0xff764b, -side * 1.11, 0.025, z + sign * 0.13, 0.38, 0.11, sign * side * 0.8)
      }
      car.box(0x305065, side * 3.1, 0.43, z, 0.14, 0.86, 2)
      car.box(tint, side * 3.1, 1.96, z, 0.15, 0.28, 2)
      for (const h of both) car.box(dark, side * 3.1, 1.35, z + h, 0.17, 1.25, 0.07)
    }
    this.platformSign = b.put(
      this.platform,
      -side * 0.17,
      2.58,
      0,
      -side * half,
      3.68,
      letter,
      stop.terminus,
      tint,
      `Next  ·  ${stop.code} ${stop.next}`,
    )
    this.stopSign = b.put(
      this.platform,
      -side * 0.18,
      2.58,
      0,
      -side * half,
      3.68,
      stop.code,
      stop.next,
      tint,
      'Return  ·  Orchard',
    )
    for (const z of [-5.5, 5.5]) {
      this.ends.push(
        b.put(
          this.platform,
          -side * 0.17,
          2.58,
          z,
          -side * half,
          3.34,
          t.line.code,
          'Orchard',
          tint,
          '乌节  ·  ' + letter,
        ),
      )
      const end = this.stopSign.clone()
      end.position.z = z
      this.platform.add(end)
      this.ends.push(end)
    }
    for (const h of both) {
      car.box(0x287081, side * 1.6, 1.12, h * 8.55, 3.1, 2.24, 0.13)
      car.box(dark, side * 1.6, 1.16, h * 8.46, 1.45, 2.22, 0.09)
      car.box(sky, side * 1.6, 1.4, h * 8.4, 1.2, 0.94, 0.055)
      for (const [code, name] of [
        [t.line.code, 'Orchard'],
        [t.stop.code, t.stop.next],
      ])
        this.cabinSigns.push(
          b.put(this.car, side * 1.6, 2.04, h * 8.36, h < 0 ? 0 : Math.PI, 1.93, code, name, tint),
        )
      const x = side * (1.6 + h * 0.78)
      car.box(0xfff5ca, x, 2.28, 0, 0.42, 0.08, 17)
      car.box(steel, x, 2.04, 0, 0.04, 0.04, 17)
      for (let i = -9; i <= 9; i++) {
        const z = i * 0.88
        car.box(tint, x, 1.94, z, 0.028, 0.22, 0.036)
        car.box(yellow, x, 1.77, z, 0.055, 0.05, 0.19)
        for (const k of both) car.box(yellow, x, 1.82, z + k * 0.054, 0.047, 0.16, 0.038, 0, 0, -k * 0.58)
      }
    }
    for (const x of [0.16, 3.1]) {
      car.box(cream, side * x, 2.19, 0, 0.11, 0.25, 17)
      car.box(tint, side * x, 2.15, 0, 0.12, 0.063, 17)
      for (const [z, w] of screens) {
        car.box(cream, side * x, 0.47, z, 0.1, 0.94, w)
        car.box(0x295678, side * x, 1.94, z, 0.1, 0.29, w)
        for (const k of both) car.box(steel, side * x, 1.37, z + k * (w / 2 - 0.06), 0.11, 0.97, 0.105)
      }
    }
    car.box(0x8fbbc3, side * 1.6, -0.043, 0, 3.17, 0.096, 17.2)
    car.box(cream, side * 1.6, 2.41, 0, 3.2, 0.19, 17.2)
    car.box(0x1a4454, side * 3.7, 1.26, 0, 0.12, 3, 20)
    this.platform.add(a.mesh(false))
    this.car.add(car.mesh(false))
  }
  update(r: Route) {
    const t = this.t,
      riding = r.ride === t,
      away = !!r.away
    const other = (r.ride || r.away) && !riding && r.away !== t
    this.car.visible = !other && Math.abs(r.s - t.centre) < 18
    this.platform.visible = (!r.ride || riding) && Math.abs(r.s - t.centre) < 18
    if (!this.platform.visible) return
    const atStop = riding && r.progress > 0.5 ? !away : away
    this.platformSign.visible = !other && !atStop
    this.stopSign.visible = !other && atStop
    this.ends.forEach((board, i) => (board.visible = !other && (i % 2 === 1) === atStop))
    this.cabinSigns.forEach((board, i) => (board.visible = (i % 2 === 1) === !away))
    this.car.position.z = -t.centre + (riding ? 0 : t.shift * (away ? -1 : 1))
    this.platform.position.z = -t.centre
    if (riding) {
      const dist = r.progress < 0.5 ? r.progress : r.progress - 1
      this.platform.position.z -= t.side * (away ? -1 : 1) * dist * 72
      this.platform.visible = Math.abs(dist) < 0.25
    }
    const open = other || riding ? 0 : t.open
    for (let j = 0; j < 4; j++) this.leaves[j].position.z = (j < 2 ? -1 : 1) * (0.45 + 0.9 * open)
  }
}

export class Station {
  root = new T.Group()
  boards = new Boards()
  private sections: { at: number; radius: number; room: T.Group }[] = []
  private leaves: T.Group[] = []
  private belts: T.Mesh[] = []
  private steps: T.Mesh[] = []
  private trains: Train[] = []
  private tunnel = new T.Group()
  private lift = new T.Group()
  private liftDoors: T.Mesh[] = []
  private endcaps = new T.Group()
  private orchardSigns: T.Group[] = []
  private returnSigns: T.Group[] = []
  constructor(r: Route) {
    const b = this.boards
    for (const [from, to] of groups) {
      const s = (from + to) / 2,
        len = to - from
      const a = new Art(),
        room = new T.Group(),
        train = centres.includes(s)
      room.position.set(0, height(s), -s)
      tiles(a, len, colour(s), train)
      for (const p of pillars)
        if (p > from && p < to) for (const h of both) pillar(a, h * pillarX(p), s - p, colour(s))
      if (gates.includes(s)) hall(a, room, b, s, this.leaves)
      if (s === 67) orchard(a, room, b, this.belts)
      if (train) {
        const signs = new T.Group()
        room.add(signs)
        this.orchardSigns.push(signs)
        for (const h of both) {
          const teSide = s > 67,
            onward = h > 0 !== teSide
          b.put(
            signs,
            0,
            2.91,
            h * 2.2,
            h > 0 ? 0 : Math.PI,
            3.76,
            onward ? (teSide ? 'NS22' : 'TE14') : '7',
            onward ? 'Transfer ↑' : 'Exit ↑',
            onward ? (teSide ? ns : te) : yellow,
            onward ? 'B4   ·   Tukar laluan' : 'ION Orchard  ·  Keluar',
          )
          const t = r.services.find((t) => t.centre === s && t.side === h)!
          const back = new T.Group()
          room.add(back)
          this.returnSigns[t.id - 1] = back
          for (const side of both) {
            const angle = side > 0 ? 0 : Math.PI
            b.put(
              signs,
              h * 3.8,
              2.54,
              side * 0.025,
              angle,
              2.68,
              t.letter,
              t.stop.next,
              colour(s),
              t.stop.terminus,
            )
            b.put(
              back,
              h * 3.8,
              2.54,
              side * 0.025,
              angle,
              2.68,
              t.letter,
              'Orchard',
              colour(s),
              'Return train',
            )
            b.put(
              back,
              0,
              2.91,
              side * 2.2,
              angle,
              3.76,
              t.letter,
              side === h ? 'Orchard  →' : '←  Orchard',
              colour(s),
              t.stop.next,
            )
          }
          a.box(dark, h * 3.8, 2.54, 0, 2.72, 0.66, 0.04)
          a.box(steel, h * 3.8, 3.36, 0, 0.07, 1.06, 0.06)
          a.ground(yellow, h * 2.7, 0.009, 0, 5, 0.31)
          a.box(0x173653, 9.26 * h, 1.6, 0, 0.14, 4.8, 21)
        }
      }
      if (s === 0 || s === 134) {
        const side = s === 0 ? 1 : -1
        a.box(sky, 0, 1.9, side * 3.9, 12, 4, 0.2)
        b.put(
          room,
          0,
          2.04,
          3.4 * side,
          s === 0 ? Math.PI : 0,
          3.8,
          '7',
          'ION Orchard',
          yellow,
          'Orchard Turn  ·  Keluar',
        )
      }
      room.add(a.mesh(false))
      this.root.add(room)
      this.sections.push({ at: s, radius: len / 2, room })
    }
    for (const at of ramps) {
      const a = new Art(),
        room = new T.Group()
      room.position.set(0, height(at + 3), -at - 3)
      stairs(a, room, b, at + 3, this.steps)
      room.add(a.mesh(false))
      this.root.add(room)
      this.sections.push({ at: at + 3, radius: 3, room })
    }
    for (const service of r.services) {
      const t = new Train(service, b)
      this.trains.push(t)
      this.root.add(t.car, t.platform)
    }
    const tunnel = new Art(),
      cab = new Art(),
      caps = new Art()
    for (const h of both) {
      caps.box(0x269097, 0, 1.9, 8.47 * h, 12, 4, 0.14)
      tunnel.box(dark, h * 1.93, 1, 0, 0.15, 4, 44)
      for (let i = -5; i <= 5; i++) {
        tunnel.box(steel, h * 1.82, 1, i * 4, 0.07, 4, 0.18)
        tunnel.box(0xffd681, h * 1.78, 1.44, i * 4, 0.035, 0.31, 1.25)
        tunnel.box(jade, h * 1.8, 0.8, i * 4, 0.06, 0.13, 3.98)
      }
      cab.box(0x7eb8c6, h * 1.1, 1.2, 0, 0.06, 2.4, 2.18)
      cab.box(gold, h * 1.02, 0.81, 0, 0.08, 0.06, 2)
      const a = new Art()
      for (const k of both) {
        a.box(silver, 0, 1.16, k * 1.03, 1.09, 2.32, 0.09)
        a.box(steel, 0, 1.46, k * 1.03, 0.54, 0.84, 0.1)
      }
      const m = a.mesh(false)
      this.lift.add(m)
      this.liftDoors.push(m)
    }
    cab.box(white, 0, -0.04, 0, 2.2, 0.1, 2.18)
    cab.box(cream, 0, 2.36, 0, 2.2, 0.1, 2.18)
    this.tunnel.add(tunnel.mesh(false))
    this.lift.add(cab.mesh(false))
    this.endcaps.add(caps.mesh(false))
    this.root.add(this.tunnel, this.lift, this.endcaps)
  }
  update(r: Route) {
    const l = r.lift
    this.lift.visible = !!l
    if (l) {
      this.lift.position.set(liftX, r.floor(liftX), -r.s)
      const gap = 1 - smooth(0, 0.4, Math.min(l.time, 2.34 - l.time))
      this.liftDoors.forEach((d, i) => (d.position.x = (i ? 1 : -1) * (0.55 + gap * 1.1)))
    }
    for (const { at, radius, room } of this.sections) {
      room.visible =
        !(l && l.time > 0.4 && l.time < 1.95) &&
        Math.abs(at - r.s) < radius + 20 &&
        (!r.away || at === r.away.centre) &&
        !r.ride
    }
    this.endcaps.visible = !!r.away && !r.ride
    for (const group of this.orchardSigns) group.visible = !r.away
    this.returnSigns.forEach((group, i) => (group.visible = r.away?.id === i + 1))
    if (r.away) this.endcaps.position.set(0, height(r.away.centre), -r.away.centre)
    this.leaves.forEach((m, i) => (m.position.x = (i % 2 ? 1 : -1) * (0.52 + 1.04 * r.gate[i >> 1])))
    this.belts.forEach((m, i) => {
      m.rotation.y = r.reverse ? Math.PI : 0
      m.position.z = ((r.time * 1.35) % 0.4) * (i ? -1 : 1) * (r.reverse ? -1 : 1)
    })
    for (const [i, m] of this.steps.entries()) {
      m.position.z = -((r.time * 1.1) % 0.3) * r.belt
      m.position.y = m.position.z * (i < 3 ? 0.43 : -0.43)
    }
    for (const t of this.trains) t.update(r)
    const ride = r.ride
    this.tunnel.visible = !!ride
    if (ride)
      this.tunnel.position.set(
        ride.side * (ride.edge + 1.6),
        height(ride.centre),
        -ride.centre - ride.side * (r.away ? -1 : 1) * ((r.progress * 88) % 4),
      )
  }
}
