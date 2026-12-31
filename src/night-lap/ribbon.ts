import * as T from 'three'
import { at, length, finish, turns, pit, pitEntry, pitExit } from './course'
import { circuitMaps, paintBox } from './ribbon-art'

export const laneWidth = 7

type XYZ = [number, number, number]
type Board = keyof typeof paintBox

const sides = [-1, 1]
const white = 0xffffff
const concrete = 0xc1cadd
const edge = 5.89
const cells = 41
const span = length / cells
const bay = span / 20
const bends = turns.map((s, i) => {
  const dy = at(s + 23).yaw - at(s - 23).yaw
  return { s, side: Math.sign(Math.sin(dy)), number: i + 1 }
})

const markedBends = new Set([1, 3, 5, 7, 8, 9, 10, 11, 13, 14, 16, 17, 18])
const braking = new Set([1, 5, 7, 8, 9, 10, 13, 14, 16, 18])
const shade = new T.Color()

// The software path and the GPU share the same indexed buffers. Pack
// multiplicative colours into linear RGB bytes. All geometry is unlit.
class Batch {
  p: number[] = []
  c: number[] = []
  uv: number[] = []
  index: number[] = []

  quad(
    a: XYZ, b: XYZ, c: XYZ, d: XYZ,
    tint = white, u0 = 0.93, v0 = 0.04, u1 = 0.97, v1 = 0.19,
  ) {
    const i = this.p.length / 3
    this.p.push(...a, ...b, ...c, ...d)
    this.uv.push(u0, v0, u1, v0, u1, v1, u0, v1)
    shade.setHex(tint)
    const r = Math.round(255 * shade.r), g = Math.round(255 * shade.g), blue = Math.round(255 * shade.b)
    for (let j = 0; j < 4; j++) this.c.push(r, g, blue)
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }

  // Interpolate the same print over successive short quads on a corner.
  sign(
    art: Board, a: XYZ, b: XYZ, c: XYZ, d: XYZ, start = 0, end = 1, tint = white,
  ) {
    const [x, y, w, h] = paintBox[art]
    const left = (x + 3) / 1024, width = (w - 6) / 1024
    this.quad(a, b, c, d, tint,
      left + start * width, 1 - (y + h - 3) / 512, left + end * width, 1 - (y + 3) / 512)
  }

  build(material: T.MeshBasicMaterial, name: string) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('color', new T.Uint8BufferAttribute(this.c, 3, true))
    g.setIndex(this.index)
    g.computeBoundingSphere()
    const m = new T.Mesh(g, material)
    m.name = name
    m.matrixAutoUpdate = false
    return m
  }
}

class Frame {
  x: number
  z: number
  c: number
  t: number
  wear: number

  constructor(readonly s: number) {
    const p = at(s)
    this.x = p.x
    this.z = p.z
    this.c = Math.cos(p.yaw)
    this.t = Math.sin(p.yaw)
    // Warp the tyre marks only. The edge paint and walls follow the
    // measured cross-section regardless of the line through a bend.
    this.wear = 0
    for (const bend of bends) {
      const d = Math.abs(s - bend.s)
      if (d < 62) this.wear += bend.side * 1.25 * (1 + Math.cos(Math.PI * d / 62))
    }
  }

  pt(x: number, y = 0, forward = 0): XYZ {
    return [this.x + this.c * x + this.t * forward, y, this.z + this.t * x - this.c * forward]
  }
}

function stripe(batch: Batch, a: Frame, b: Frame, left: number, right: number, y: number, colour: number) {
  batch.quad(a.pt(left, y), a.pt(right, y), b.pt(right, y), b.pt(left, y), colour)
}

function paint(batch: Batch, s: number, end: number, left: number, right: number, colour = white) {
  stripe(batch, new Frame(s), new Frame(end), left, right, 0.017, colour)
}

const tracks = [0, 0.36, 0.64, 1]

function surface(road: Batch, a: Frame, b: Frame) {
  // The inner strip carries both wheel tracks without stretching them
  // at the apex. Use complete UV periods across the start-line seam.
  const v0 = a.s / (bay * 4), v1 = b.s / (bay * 4)
  for (let i = 0; i < 3; i++) {
    const w = tracks
    const l = w[i] * 14 - laneWidth, r = w[i + 1] * 14 - laneWidth
    road.quad(
      a.pt(l + (i ? a.wear : 0)), a.pt(r + (i < 2 ? a.wear : 0)),
      b.pt(r + (i < 2 ? b.wear : 0)), b.pt(l + (i ? b.wear : 0)),
      white, w[i], v0, w[i + 1], v1,
    )
  }
}

function campaign(index: number, side: number): Board {
  const slot = (index + (side < 0 ? 9 : 0)) % 32
  if (slot === 5 || slot === 6 || slot === 7) return 'sg'
  if (slot === 15 || slot === 16) return 'roll'
  if (slot === 23 || slot === 24) return 'wings'
  if (slot === 28) return 'stripe'
  return Math.floor(slot / 2) % 2 ? 'blue' : 'pearl'
}

function wall(
  panels: Batch, wire: Batch, a: Frame, b: Frame, side: number, u0: number, u1: number,
  design: Board, showNet: boolean, lamp: boolean,
) {
  const x = side * laneWidth
  const h = 1.06
  const lit = lamp ? white : 0xd3dbee
  panels.sign(design,
    a.pt(x, -0.025), b.pt(x, -0.025), b.pt(x, h), a.pt(x, h),
    side > 0 ? 1 - u0 : u0, side > 0 ? 1 - u1 : u1, lit)
  stripe(panels, a, b, x, x + side * 0.44, h, lamp ? 0xf3f6ff : concrete)
  // Looking across an inner hairpin you see the rear of the opposite
  // advertising wall. Give the steel backing its own blank outer face.
  if ((a.s>2825 && a.s<3004) || (a.s>3410 && a.s<3530) || (a.s>1802 && a.s<1953)) {
    const rear=x+side*.44
    panels.quad(a.pt(rear,-.19),b.pt(rear,-.19),b.pt(rear,h),a.pt(rear,h),0x4f6081)
  }
  if (!showNet) return
  const rail = x + side * 0.22
  const crest = 3.38
  wire.quad(a.pt(rail, h), b.pt(rail, h), b.pt(rail, crest), a.pt(rail, crest),
    white, u0 * 20, 0, u1 * 20, 6)
  panels.quad(a.pt(rail, 2.22), b.pt(rail, 2.22), b.pt(rail, 2.249), a.pt(rail, 2.249), 0x8193aa)
  panels.quad(a.pt(rail, crest), b.pt(rail, crest), b.pt(rail, crest + 0.067), a.pt(rail, crest + 0.067),
    lamp ? 0x9db2c4 : 0x74839c)
  if (u0 !== 0) return
  // One steel mast at each joint. Two crossed faces retain a silhouette
  // when looking down a straight almost parallel to the net.
  const foot = rail - side * 0.07
  panels.quad(a.pt(foot, h), a.pt(foot + side * 0.14, h),
    a.pt(foot + side * 0.14, crest + 0.1), a.pt(foot, crest + 0.1), 0x6a7891)
  panels.quad(a.pt(foot, h, -0.064), a.pt(foot, h, 0.064),
    a.pt(foot, crest + 0.1, 0.064), a.pt(foot, crest + 0.1, -0.064), 0xaab9c9)
  panels.quad(a.pt(foot, crest), a.pt(foot + side * 0.12, crest),
    a.pt(foot - side * 0.22, crest + 0.43), a.pt(foot - side * 0.34, crest + 0.43), 0x7087a0)
}

function access(m: number) {
  return (m > pitEntry && m < pitEntry + 103) || (m > pitExit - 54 && m < pitExit)
}

function roadCell(index: number, road: Batch, panels: Batch, wire: Batch) {
  for (let local = 0; local < 20; local++) {
    const j = index * 20 + local, start = j * bay, m = start + bay / 2
    const turn = bends.reduce((p, q) => Math.abs(q.s - m) < Math.abs(p.s - m) ? q : p)
    const d = m - turn.s
    const apex = Math.abs(d) < 27
    const points = apex ? 5 : Math.abs(d) < 62 || access(m) ? 3 : 1
    let a = new Frame(start)
    for (let part = 0; part < points; part++) {
      const u = part / points, v = (part + 1) / points
      const b = new Frame(start + v * bay)
      surface(road, a, b)
      for (const side of sides) {
        const pitSide = side < 0
        const pitWall = pitSide && (m > length - 212 || m < 167)
        const split = pitSide && access(m)
        const inner = side === turn.side
        const kerb = apex && inner && !split && markedBends.has(turn.number)
        const light = j % 4 === 0 || j % 4 === 3
        if (!split || !((part + j) % 2)) {
          stripe(panels, a, b, side * edge, side * (edge + 0.16), 0.011, light ? white : 0xd9e0e8)
        }
        if (kerb) {
          const tint = (part + j) % 2 ? 0xef3b40 : 0xfffbec
          panels.quad(a.pt(side * 6.05, 0.012), a.pt(side * 6.83, 0.078),
            b.pt(side * 6.83, 0.078), b.pt(side * 6.05, 0.012), tint)
        }
        if (split) {
          // Keep the blue apron visible through the split but close the
          // non-playable lane with a striped, ribbed divider at x = -7.
          stripe(panels, a, b, -7, -6.11, 0.007, 0x187fc1)
          stripe(panels, a, b, -6.95, -6.82, 0.016, 0xffd83d)
          const colour = (part + j) % 2 ? 0x244062 : 0xffcd39
          panels.quad(a.pt(-7), b.pt(-7), b.pt(-7, 0.24), a.pt(-7, 0.24), colour)
          stripe(panels, a, b, -7.31, -7, 0.24, colour)
          stripe(panels, a, b, -7.25, -7.20, 0.245, 0x192b47)
          if (!part) {
            const f = new Frame(start + 1.55)
            panels.quad(a.pt(-6.22, 0.013), a.pt(-6.46, 0.013),
              f.pt(-6.84, 0.013), f.pt(-6.60, 0.013), 0xfff4d0)
          }
          continue
        }
        const arrow = !inner && d >= -8 && d <= 18 && markedBends.has(turn.number)
        const art = arrow ? (turn.side > 0 ? 'right' : 'left') : campaign(j, side)
        wall(panels, wire, a, b, side, u, v, art, !pitWall, light)
        if (pitSide && ((!part && access(m - bay)) || (part === points - 1 && access(m + bay)))) {
          const f = access(m - bay) ? a : b
          panels.quad(f.pt(-7.44, -0.025), f.pt(-7, -0.025),
            f.pt(-7, 1.07), f.pt(-7.44, 1.07), 0xffc842)
          if (access(m - bay)) {
            panels.sign('pit', f.pt(-9.2, 3.73), f.pt(-7.05, 3.73), f.pt(-7.05, 4.96), f.pt(-9.2, 4.96))
            panels.quad(f.pt(-7.31, 1.07), f.pt(-7.19, 1.07), f.pt(-7.19, 3.74), f.pt(-7.31, 3.74), concrete)
          }
        }
      }
      a = b
    }
  }
}

function brakingBoards(panels: Batch, start: number, end: number) {
  for (const turn of bends) {
    if (!braking.has(turn.number)) continue
    const side = -turn.side
    for (const [j, art] of (['oneFifty', 'hundred', 'fifty'] as const).entries()) {
      // Nudge away from lamp masts spaced at 24 m, otherwise a 150
      // board can disappear behind the floodlight on the pit straight.
      const distance = turn.s - (150 - 50 * j)
      const pastLamp = distance - 24 * Math.floor(distance / 24)
      // On Anderson Bridge the usual freestanding boards would sit
      // inside granite and steel. Attach the first to the portal face,
      // and suspend the second from the bow above driving clearance.
      const portal = turn.number === 13 && j === 0
      const s = portal ? distance - 0.35 : pastLamp < 1.9 ? distance - pastLamp - 0.65 : distance
      if (s < start || s >= end) continue
      const f = new Frame(s)
      if (portal) {
        panels.sign(art, f.pt(7.22, 3.81), f.pt(8.68, 3.81), f.pt(8.68, 5.04), f.pt(7.22, 5.04))
        continue
      }
      if (turn.number === 13 && j === 1) {
        panels.sign(art, f.pt(5.39, 5.56), f.pt(7.27, 5.56), f.pt(7.27, 7.11), f.pt(5.39, 7.11))
        panels.quad(f.pt(7.26, 6.60), f.pt(7.93, 6.60), f.pt(7.93, 6.73), f.pt(7.26, 6.73), 0x989eaa)
        continue
      }
      const left = side * 7.97 - 0.94, right = left + 1.88
      panels.sign(art, f.pt(left, 3.67), f.pt(right, 3.67), f.pt(right, 5.22), f.pt(left, 5.22))
      panels.quad(f.pt(side * 7.38, 1.02), f.pt(side * 7.5, 1.02),
        f.pt(side * 7.5, 3.72), f.pt(side * 7.38, 3.72), 0x657c90)
    }
  }
}

function straight(panels: Batch, start: number, end: number) {
  if (!start) paint(panels, -0.22, 0.22, -edge, edge)
  if (start <= finish && finish < end) {
    const a = new Frame(finish - 0.68), b = new Frame(finish + 0.68)
    for (let i = -1; i <= 0; i++) {
      const x = edge * i, y = x + edge
      panels.sign('check', a.pt(x, 0.02), a.pt(y, 0.02), b.pt(y, 0.02), b.pt(x, 0.02))
    }
  }
  // Stagger the grid by eight metres and leave the two timing lines free.
  for (let i = 0; i < 22; i++) {
    const s = length - 5 - 8 * i
    if (s < start || s >= end || Math.abs(s - finish) < 4) continue
    const x = i % 2 ? -3.16 : 3.16
    paint(panels, s - 0.16, s, x - 1.39, x + 1.39)
    for (const k of sides) {
      paint(panels, s - 4.73, s - 0.16, x + k * 1.39, x + k * 1.27)
      paint(panels, s - 1.34, s - 1.16, x + k * 1.15, x + k * 1.56, 0xffcc50)
    }
  }
}

// Pit access follows the independent 27-node way. Its court sits just below
// the racing surface so the shared entry and exit never depth-fight it.
function pitPath(road: Batch, panels: Batch) {
  const directions = pit.slice(1).map(([x, z], i) => Math.atan2(x - pit[i][0], pit[i][1] - z))
  const offsets = pit.map((_, i) => {
    const a = directions[i - 1] ?? directions[0]
    const b = directions[i] ?? a
    const k = 1 / Math.cos((a - b) / 2)
    return [k * Math.cos((a + b) / 2), k * Math.sin((a + b) / 2)]
  })
  let s = 0
  for (let i = 1; i < pit.length; i++) {
    const a = pit[i - 1], b = pit[i], l = offsets[i - 1], r = offsets[i]
    const d = Math.hypot(b[0] - a[0], b[1] - a[1])
    const divisions = Math.ceil(d / 14)
    const point = (u: number, side: number, h = -0.028): XYZ => [
      (a[0] + side * l[0]) * (1 - u) + (b[0] + side * r[0]) * u,
      h,
      (a[1] + side * l[1]) * (1 - u) + (b[1] + side * r[1]) * u,
    ]
    for (let j = 0; j < divisions; j++) {
      const u = j / divisions, v = (j + 1) / divisions
      road.quad(point(u, -4.54), point(u, 4.54), point(v, 4.54), point(v, -4.54),
        concrete, 0.1, (s + u * d) / 24, 0.9, (s + v * d) / 24)
      for (const k of sides) {
        panels.quad(point(u, k * 3.9, -0.018), point(u, k * 4.06, -0.018),
          point(v, k * 4.06, -0.018), point(v, k * 3.9, -0.018), 0xffd546)
      }
    }
    s += d
  }
}

export class CircuitRoad {
  readonly root = new T.Group()
  private readonly maps = circuitMaps()
  private readonly materials = Object.values(this.maps).map((map, i) => new T.MeshBasicMaterial({
    map,
    side: T.DoubleSide,
    vertexColors: true,
    alphaTest: i === 2 ? 0.44 : 0,
    toneMapped: false,
    fog: false,
  }))
  private readonly view = new T.Matrix4()
  private readonly frustum = new T.Frustum()

  constructor() {
    this.root.name = 'Marina Bay circuit'
    for (let i = 0; i <= cells; i++) {
      const road = new Batch(), panels = new Batch(), wire = new Batch()
      if (i === cells) pitPath(road, panels)
      else {
        roadCell(i, road, panels, wire)
        brakingBoards(panels, i * span, (i + 1) * span)
        straight(panels, i * span, (i + 1) * span)
      }
      const cell = new T.Group()
      cell.name = i === cells ? 'Pit lane' : 'Road ' + (i + 1)
      cell.add(road.build(this.materials[0], 'Asphalt'), panels.build(this.materials[1], 'Circuit graphics'))
      if (wire.index.length) cell.add(wire.build(this.materials[2], 'Catch net'))
      cell.matrixAutoUpdate = false
      this.root.add(cell)
    }
  }

  update(camera: T.PerspectiveCamera, station: number, lite: boolean) {
    camera.updateMatrixWorld()
    station = ((station % length) + length) % length
    this.frustum.setFromProjectionMatrix(this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const range = lite ? 260 : 475
    for (let i = 0; i < this.root.children.length; i++) {
      const group = this.root.children[i]
      const sphere = (group.children[1] as T.Mesh).geometry.boundingSphere!
      const dist = camera.position.distanceTo(sphere.center) - sphere.radius
      const ds = Math.abs((i + 0.5) * span - station)
      const near = i < cells && Math.min(ds, Math.abs(ds - length)) < span
      group.visible = near || (dist < range && this.frustum.intersectsSphere(sphere))
      if (group.children.length > 2) group.children[2].visible = dist < (lite ? 42 : 110)
    }
  }

  dispose() {
    this.root.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose()
    })
    for (const material of this.materials) material.dispose()
    for (const map of Object.values(this.maps)) map.dispose()
    this.root.clear()
  }
}
