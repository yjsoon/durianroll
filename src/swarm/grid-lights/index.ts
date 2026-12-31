import * as T from 'three'
import { Art, cream, gold, ink, pipe, red, teal } from '../../art'
import { columns, finish as finishPicture, go, rows, singapore, type Rect } from './led'

// Metres, ground at y=0, road towards −Z. Drivers read the +Z face.
const tower = 8.35,
  beamLow = 6.35,
  beamHigh = 8.05
const pitch = 2.5,
  lampRows = [7.62, 6.76],
  lampRadius = 0.36
const cell = 0.09,
  boardY = 9.74,
  boardWidth = columns * cell,
  boardHeight = rows * cell
const night = 0x14233a,
  steel = 0x8fa6b8
const boardName = 'Grid LED board',
  lampName = 'Grid red lamps'

// Unlit triangles. Three tapers a vertex alpha and Lite shades a whole face,
// so every face keeps one colour and one alpha to look the same in both.
class Light {
  private p: number[] = []
  private c: number[] = []
  private color = new T.Color()
  constructor(private channels: 3 | 4) {}
  get count() {
    return this.p.length / 3
  }
  face(color: number, points: number[], alpha = 1) {
    this.color.set(color)
    this.p.push(...points)
    for (let i = 0; i < points.length; i += 3) {
      this.c.push(this.color.r, this.color.g, this.color.b)
      if (this.channels === 4) this.c.push(alpha)
    }
  }
  rect(color: number, x: number, y: number, z: number, w: number, h: number) {
    const a = x - w / 2,
      b = x + w / 2,
      c = y - h / 2,
      d = y + h / 2
    this.face(color, [a, c, z, b, c, z, b, d, z, a, c, z, b, d, z, a, d, z])
  }
  ring(color: number, x: number, y: number, z: number, inner: number, outer: number, alpha = 1, n = 16) {
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n,
        b = ((i + 1) * 2 * Math.PI) / n
      const p = (r: number, t: number) => [x + r * Math.cos(t), y + r * Math.sin(t), z]
      this.face(color, [...p(inner, a), ...p(outer, a), ...p(outer, b)], alpha)
      if (inner) this.face(color, [...p(inner, a), ...p(outer, b), ...p(inner, b)], alpha)
    }
  }
  mesh(name: string, material: T.Material) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, this.channels))
    const m = new T.Mesh(g, material)
    m.name = name
    return m
  }
}
// Paint on a solid box: only the front of it can ever show.
const decal = new T.PlaneGeometry()
decal.userData.closed = true
const boardMaterial = new T.MeshBasicMaterial({ vertexColors: true })
const lampMaterial = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })

function solid(points: number[], depth: number) {
  const outline: T.Vector2[] = []
  for (let i = 0; i < points.length; i += 2) outline.push(new T.Vector2(points[i], points[i + 1]))
  const g = new T.ExtrudeGeometry(new T.Shape(outline), { depth, bevelEnabled: false })
  g.userData.closed = true
  return g
}

function structure() {
  const a = new Art()
  const rod = (color: number, x: number, y: number, z: number, u: number, v: number, width: number) =>
    a.box(color, (x + u) / 2, (y + v) / 2, z, width, Math.hypot(u - x, v - y), width, 0, Math.atan2(x - u, v - y))

  // Open box beam, with a maintenance deck and handrail behind.
  for (const z of [-0.5, 0.2]) {
    for (const y of [beamLow, beamHigh]) a.box(cream, 0, y, z, tower * 2, 0.17, 0.17)
    for (let i = 0; i < 12; i++) {
      const x = -7.5 + i * 1.25
      rod(steel, x, i % 2 ? beamLow : beamHigh, z, x + 1.25, i % 2 ? beamHigh : beamLow, 0.09)
    }
  }
  a.box(steel, 0, beamHigh + 0.1, -0.68, 15.4, 0.07, 0.86)
  a.box(gold, 0, 9.1, -1.06, 15.4, 0.06, 0.06)
  for (let i = 0; i < 9; i++) a.box(steel, -7.6 + i * 1.9, 8.62, -1.06, 0.06, 0.96, 0.06)

  // The chequers are painted panels on the beam and light up at the finish.
  a.box(ink, 0, 5.94, 0.2, 14.7, 0.6, 0.5)
  a.box(red, 0, 5.94 + 0.34, 0.24, 14.7, 0.08, 0.58)
  chequers((x, y, w) => a.add(decal, 0xaebccb, x, y, 0.475, w))

  const hood: number[] = []
  for (const [radius, back] of [[0.45, false], [0.385, true]] as const)
    for (let i = 0; i <= 8; i++) {
      const t = ((back ? 8 - i : i) / 8) * Math.PI * 1.12 - Math.PI * 0.06
      hood.push(radius * Math.cos(t), radius * Math.sin(t))
    }
  const visor = solid(hood, 0.3)
  for (let i = -2; i <= 2; i++) {
    const x = i * pitch
    a.box(cream, x, 7.19, 0.5, 1.2, 1.94, 0.3)
    a.box(night, x, 7.19, 0.62, 1.06, 1.8, 0.2)
    a.box(red, x, 8.2, 0.55, 1.2, 0.1, 0.42)
    a.box(steel, x, 7.2, 0, 0.3, 1.5, 0.5)
    for (const y of lampRows) {
      a.add(pipe, steel, x, y, 0.735, 0.86, 0.05, 0.86, 0, 0, Math.PI / 2)
      a.add(pipe, 0x4a1420, x, y, 0.765, 0.74, 0.05, 0.74, 0, 0, Math.PI / 2)
      a.add(pipe, 0x7d2430, x - 0.1, y + 0.1, 0.785, 0.26, 0.05, 0.26, 0, 0, Math.PI / 2)
      a.add(visor, 0x2b405c, x, y, 0.72)
    }
  }

  // Deep board case: cream frame, red eyebrow and a ribbed service back.
  a.box(cream, 0, boardY, 0.18, boardWidth + 0.62, boardHeight + 0.62, 0.5)
  a.box(0x0b1424, 0, boardY, 0.25, boardWidth + 0.42, boardHeight + 0.42, 0.42)
  a.box(red, 0, boardY + boardHeight / 2 + 0.37, 0.27, boardWidth + 0.9, 0.14, 0.76)
  a.box(gold, 0, boardY + boardHeight / 2 + 0.48, 0.22, boardWidth * 0.62, 0.09, 0.5)
  a.box(ink, 0, boardY, -0.1, boardWidth + 0.3, boardHeight + 0.3, 0.12)
  for (let i = -4; i <= 4; i++) a.box(i % 2 ? steel : teal, i * 1.2, boardY, -0.19, 0.16, 2.6, 0.1)

  // A paddle leaf split along its midrib, inspired by the traveller's palm.
  const half = (side: number) => solid([0, 0, side * 0.19, 0.3, side * 0.25, 0.85, side * 0.16, 1.35, 0, 1.66], 0.07)
  const leaves = [half(-1), half(1)]
  for (const side of [-1, 1]) {
    const x = side * tower
    a.box(ink, x, 0.22, 0, 1.75, 0.44, 1.9)
    a.box(red, x, 0.48, 0, 1.5, 0.1, 1.65)
    a.box(cream, x, 1.98, 0, 1.12, 2.9, 1.1)
    a.box(gold, x, 3.48, 0, 1.3, 0.14, 1.28)
    tiles(a, x)
    // Tapering open shaft around the light column.
    for (const z of [-0.36, 0.36]) {
      for (const s of [-1, 1]) rod(cream, x + s * 0.45, 3.5, z, x + s * 0.32, 9.1, 0.15)
      for (let j = 0; j < 5; j++) {
        const y = 3.62 + j * 1.08,
          s = j % 2 ? -1 : 1
        rod(steel, x - s * 0.4, y, z, x + s * 0.4, y + 1.08, 0.075)
      }
    }
    a.box(night, x, 6.3, 0, 0.24, 5.6, 0.24)
    for (const y of [beamLow, beamHigh]) a.box(red, x, y, 0, 1.16, 0.24, 1.16)
    a.box(gold, x, 9.12, 0, 1.06, 0.16, 1)
    a.add(pipe, red, x, 9.36, 0.02, 0.62, 0.34, 0.5)
    for (let j = -4; j <= 4; j++) {
      const angle = -j * 0.32,
        z = (j % 2 ? 0.1 : -0.06) - 0.02
      const u = x - Math.sin(angle) * 0.72,
        v = 9.4 + Math.cos(angle) * 0.72
      rod(gold, x, 9.4, z, u, v, 0.08)
      a.add(leaves[0], j % 2 ? 0x1b9e86 : teal, u, v, z - 0.035, 1, 1, 1, 0, angle)
      a.add(leaves[1], j % 2 ? 0x7fd070 : 0x4fbd7e, u, v, z - 0.035, 1, 1, 1, 0, angle)
    }
  }
  const m = a.mesh()
  m.name = 'Grid gantry frame'
  return m
}

function chequers(paint: (x: number, y: number, size: number) => void) {
  const size = 0.25
  for (let i = 0; i < 58; i++) paint((i - 28.5) * size, 5.94 + (i % 2 ? 0.5 : -0.5) * size, size)
}

// Ten glazed tiles on each tower foot. The four-petal pattern is original.
function tiles(a: Art, x: number) {
  for (let j = 0; j < 5; j++)
    for (const s of [-1, 1]) {
      const u = x + s * 0.24,
        v = 0.98 + j * 0.49,
        swap = (j + (s > 0 ? 1 : 0)) % 2
      a.add(decal, swap ? 0x9fdccf : 0xffc9bd, u, v, 0.575, 0.45)
      for (let k = 0; k < 4; k++) {
        const t = (k * Math.PI) / 2
        a.add(decal, swap ? red : teal, u - Math.sin(t) * 0.11, v + Math.cos(t) * 0.11, 0.595, 0.12, 0.12, 1, 0, Math.PI / 4)
      }
      a.add(decal, gold, u, v, 0.615, 0.09)
    }
}

// Three complete pictures, one visible at a time. Lite ignores the start of a
// draw range, so they cannot share a buffer.
function boards() {
  const left = -boardWidth / 2,
    top = boardY + boardHeight / 2
  const draw = (picture: Rect[], glow: number, tip: number, chequered = false) => {
    const light = new Light(3)
    for (const [color, x, y, w, h] of picture)
      light.rect(color, left + (x + w / 2) * cell, top - (y + h / 2) * cell, 0.5, w * cell, h * cell)
    // Marquee bulbs around the picture.
    for (let i = 0; i < 28; i++)
      for (const s of [-1, 1])
        light.rect(i % 2 ? glow : tip, (i - 13.5) * 0.4, boardY + s * (boardHeight / 2 + 0.11), 0.5, 0.11, 0.09)
    for (const side of [-1, 1]) {
      const x = side * tower
      light.rect(glow, x, 6.3, 0.15, 0.15, 5.4)
      light.rect(tip, x, 6.3, 0.17, 0.05, 5.4)
      for (let j = -4; j <= 4; j++) {
        const t = -j * 0.32
        light.ring(tip, x - Math.sin(t) * 2.44, 9.4 + Math.cos(t) * 2.44, 0.12, 0, 0.085, 1, 6)
      }
    }
    if (chequered) chequers((x, y, size) => light.rect(0xffffff, x, y, 0.51, size, size))
    return light.mesh('Grid LED picture', boardMaterial)
  }
  const panel = new T.Group()
  panel.name = boardName
  panel.add(
    draw(singapore(), 0xff6a4d, 0xffe0a0),
    draw(go(), 0x2fd999, 0xd8ffe6),
    draw(finishPicture(), 0xffb52e, 0xffffff, true),
  )
  return panel
}

// Pairs run left to right, so a draw range can light the first few.
function lamps() {
  const light = new Light(4)
  for (let i = -2; i <= 2; i++)
    for (const y of lampRows) {
      const x = i * pitch
      light.ring(0xff2418, x, y, 0.84, 0.27, lampRadius)
      light.ring(0xff4a33, x, y, 0.84, 0.15, 0.27)
      light.ring(0xffd9b8, x, y, 0.84, 0, 0.15)
      for (const [inner, outer, alpha] of [[0.36, 0.5, 0.42], [0.5, 0.66, 0.25], [0.66, 0.84, 0.13], [0.84, 1.06, 0.06]])
        light.ring(0xff3020, x, y, 1.04, inner, outer, alpha)
    }
  const mesh = light.mesh(lampName, lampMaterial)
  mesh.geometry.userData.pair = light.count / 5
  return mesh
}

/** A new gantry owns its buffers. Clones share the lamp state; build one per site. */
export function gantry() {
  const root = new T.Group()
  root.name = 'Singapore grid lights'
  root.add(structure(), boards(), lamps())
  lights(root, 0, false)
  return root
}

/** Lights the first `reds` pairs from the left (0–5). At zero the board says GO. */
export function lights(root: T.Group, reds: number, finish: boolean) {
  const lamp = root.getObjectByName(lampName) as T.Mesh,
    pictures = root.getObjectByName(boardName)!.children
  lamp.visible = reds > 0
  lamp.geometry.setDrawRange(0, reds * lamp.geometry.userData.pair)
  const shown = finish ? 2 : reds ? 0 : 1
  for (const [i, picture] of pictures.entries()) picture.visible = i === shown
}
