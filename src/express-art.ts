import { aisle } from './market'
import { underWildlife } from './footbridges'
import * as T from 'three'
import { boardsFor, underRail, type Board } from './board-layout'
import type { MRT } from './mrt-data'
import { Art, white, ink, gem } from './art'
import type { Carriageway, Expressways } from './expressways'
import { gantry, speedBoard, portal } from './express-signs'
import { level, portalDistance, structures, openEdges, stacked } from './road-level'
import type { Game } from './game'

const slice = 120,
  cool = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
// Clear only the rectangular mouth in the surface depth buffer. This
// lets traffic and the lining occlude streets above a tunnel without
// removing any scenery outside the opening. The software path uses the
// same two triangles and the same draw order.
const mouthMaterial = new T.MeshBasicMaterial({
  colorWrite: false,
  depthFunc: T.AlwaysDepth,
})
mouthMaterial.userData.mouth = true
mouthMaterial.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader.replace(
    '#include <project_vertex>',
    '#include <project_vertex>\n gl_Position.z = gl_Position.w;',
  )
}
const col = new T.Color()
type Section = {
  edge?: (x: number) => number
  x: number
  y: number
  z: number
  c: number
  s: number
  w: number
  at: number
}
function cross(r: Carriageway, at: number) {
  const p = r.point(at)
  const edge = r.merge?.road.arterial && r.length - at < 110 ? (x: number) => level(r, at, x) : undefined
  return { edge, x: p.x, z: p.z, y: level(r, at), c: Math.cos(p.yaw), s: Math.sin(p.yaw), w: r.width(at), at }
}
function curve(
  art: Art,
  p: Section,
  q: Section,
  color: number,
  lo: number,
  hi: number,
  bottom: number,
  top: number,
  lo2 = lo,
  hi2 = hi,
) {
  const i = art.p.length / 3
  const x = p.x + p.c * lo,
    z = p.z + p.s * lo
  const u = q.x + q.c * lo2,
    v = q.z + q.s * lo2
  const y00 = (p.edge?.(lo) ?? p.y) + bottom,
    y01 = (p.edge?.(hi) ?? p.y) + top,
    y10 = (q.edge?.(lo2) ?? q.y) + bottom,
    y11 = (q.edge?.(hi2) ?? q.y) + top
  const dx = p.c * (hi - lo),
    dz = p.s * (hi - lo),
    dy = y01 - y00
  const a = u - x,
    b = y10 - y00,
    c = v - z
  const nx = dy * c - dz * b,
    ny = dz * a - dx * c,
    nz = dx * b - dy * a
  const normal = Math.hypot(nx, ny, nz) || 1
  art.p.push(x, y00, z, x + dx, y01, z + dz, u, y10, v, q.x + q.c * hi2, y11, q.z + q.s * hi2)
  col.set(color)
  for (let j = 0; j < 4; j++) {
    art.c.push(col.r, col.g, col.b)
    art.n.push(nx / normal, ny / normal, nz / normal)
  }
  art.i.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
}
function lamp(a: Art, p: Section, yaw: number, sign: number) {
  const x = p.x + (p.w + 0.95) * p.c * sign,
    z = p.z + (p.w + 0.95) * p.s * sign,
    h = p.y
  a.box(0x4c6064, x, h + 0.63, z, 0.28, 1.26, 0.28, -yaw)
  a.box(0x8d9fa2, x, h + 5.3, z, 0.16, 10.6, 0.16, -yaw)
  a.box(
    0xa1acad,
    x - 1.18 * sign * p.c,
    h + 10.52,
    z - 1.18 * sign * p.s,
    2.77,
    0.14,
    0.16,
    -yaw,
    -sign * 0.33,
  )
  a.box(0x4b5e64, x - 2.89 * sign * p.c, h + 10.95, z - 2.89 * sign * p.s, 1.44, 0.18, 0.56, -yaw)
  a.box(0xffedbf, x - 2.89 * sign * p.c, h + 10.83, z - 2.89 * sign * p.s, 1.21, 0.08, 0.48, -yaw)
}
function structure(a: Art, p: Section, q: Section, side: number) {
  const wall = (color: number, offset: number, bottom: number, top: number, far = offset) =>
    curve(
      a,
      p,
      q,
      color,
      (p.w + offset) * side,
      (p.w + far) * side,
      bottom,
      top,
      (q.w + offset) * side,
      (q.w + far) * side,
    )
  wall(0xb0b8b7, 0.34, 0, 0.24, 0.43)
  wall(0xd6d6c9, 0.43, 0.24, 0.89, 0.63)
  wall(0xeae8d9, 0.63, 0.89, 0.89, 0.97)
  wall(0x98a2a0, 0.97, 0.89, -0.28)
  wall(0x435158, 0.94, -0.28, -0.92)
  wall(0xf4e3bd, 0.45, 0.42, 0.48, 0.52)
  wall(0x4b626a, 0.7, 1.06, 1.19, 0.79)
}
// Bougainvillea spill over the planter boxes on Singapore's flyovers.
// Build a run at a time into the deck mesh. Keep the sightline over
// the rail clear, especially at merges and along the bay.
function planter(a: Art, r: Carriageway, at: number, sign: number) {
  const tone = Math.floor(at / 47 + r.id) % 4
  const light = [0xff91bc, 0xff7ca9, 0xff8969, 0xffb5e1][tone]
  const flower = [0xde347c, 0xe23273, 0xf45b43, 0xd65eaa][tone]
  const pos = r.point(at, sign * (r.width(at) + 0.91))
  const h = level(r, at)
  const yaw = -pos.yaw
  a.box(0xa89583, pos.x, h + 0.82, pos.z, 0.84, 0.48, 5.9, yaw)
  a.box(0xe6daca, pos.x, h + 1.02, pos.z, 0.93, 0.115, 5.97, yaw)
  for (let i = -1; i <= 1; i++) {
    const t = at + i * 1.97,
      seed = Math.abs(Math.sin(t * 4.711 + r.id))
    const p = r.point(t, sign * (r.width(t) + 0.89))
    const y = level(r, t) + 1.11
    a.add(gem, seed > 0.45 ? 0x489150 : 0x347850, p.x, y, p.z, 1.06, 0.54 + 0.13 * seed, 2.95, yaw)
    if (seed < 0.16) continue
    const off = -sign * (0.24 + seed * 0.11)
    const x = p.x + Math.cos(yaw) * off,
      z = p.z - Math.sin(yaw) * off
    a.add(gem, flower, x, y + 0.15, z, 0.75, 0.5, 1.36 + seed * 0.8, yaw)
    a.add(gem, light, x + Math.sin(yaw) * 0.44, y + 0.34, z + Math.cos(yaw) * 0.44, 0.41, 0.28, 0.81, yaw)
  }
}
const open = (mask: number, sign: number) => !!(mask & (sign === -1 ? 1 : 2))
function tube(a: Art, p: Section, q: Section, at: number, mask: number) {
  const code = Math.floor(at / 8)
  curve(a, p, q, 0x354555, -p.w - 0.98, p.w + 0.98, 6.82, 6.82, -q.w - 0.98, q.w + 0.98)
  for (const sign of [-1, 1]) {
    if (open(mask, sign)) continue
    const wall = (color: number, offset: number, bottom: number, top: number, far = offset) =>
      curve(
        a,
        p,
        q,
        color,
        (p.w + offset) * sign,
        (p.w + far) * sign,
        bottom,
        top,
        (q.w + offset) * sign,
        (q.w + far) * sign,
      )
    wall(0x3b505c, 0.2, 0, 0.25)
    wall(0x9aacae, 0.2, 0.25, 0.25, 1.04)
    wall(0x58727c, 1.02, 0.24, 1.13)
    wall(0x219682, 1.02, 1.13, 1.64)
    wall(code % 5 ? 0xe3e7d9 : 0xd4dbd6, 1.02, 1.64, 4.75)
    wall(0xf9c153, 1.02, 4.75, 4.94)
    wall(0x9baeb0, 1.02, 4.94, 5.8)
    wall(0x455767, 1.02, 5.8, 6.84, -0.44)
    wall(0x253d50, -1.05, 6.8, 6.54, -1.34)
    wall(0xadc1bb, -1.34, 6.54, 6.54, -1.47)
    wall(0x253d50, -1.47, 6.54, 6.8, -1.75)
  }
}
function fittings(a: Art, r: Carriageway, s: number, mask: number) {
  const p = cross(r, s),
    angle = -Math.atan2(p.s, p.c)
  for (const sign of [-1, 1]) {
    if (open(mask, sign)) continue
    const offset = (p.w - 1.22) * sign,
      x = p.x + offset * p.c,
      z = p.z + offset * p.s
    a.box(0x243744, x, p.y + 6.47, z, 0.61, 0.25, 4.2, angle)
    a.box(0xfffada, x, p.y + 6.3, z, 0.44, 0.13, 3.85, angle)
    const edge = (p.w + 1) * sign
    a.box(0x789295, p.x + edge * p.c, p.y + 3.18, p.z + edge * p.s, 0.066, 5.54, 0.1, angle)
  }
  if (!open(mask, -1) && s % 48 === 0) {
    const x = p.x - (p.w + 0.88) * p.c,
      z = p.z - (p.w + 0.88) * p.s
    a.box(0x415d65, x, p.y + 1.83, z, 0.14, 3.06, 1.67, angle)
    a.box(0x128771, x + 0.09 * p.c, p.y + 1.78, z + 0.09 * p.s, 0.1, 2.94, 1.32, angle)
    a.box(0xb7ffc1, x + 0.1 * p.c, p.y + 3.68, z + 0.1 * p.s, 0.24, 0.41, 1.64, angle)
    a.box(0xc34336, x - 2.4 * p.s, p.y + 1.43, z + 2.4 * p.c, 0.16, 1.53, 1.19, angle)
    a.box(
      0xfffbe8,
      x - 2.4 * p.s + 0.09 * p.c,
      p.y + 1.76,
      z + 2.4 * p.c + 0.09 * p.s,
      0.105,
      0.4,
      0.86,
      angle,
    )
  }
  if (!mask && s % 96 === 0) {
    const lanes = r.span(s).lanes
    for (let k = 0; k < lanes; k++) {
      const lane = p.w * (((k + 0.5) * 2) / lanes - 1),
        x = p.x + p.c * lane,
        z = p.z + p.s * lane
      a.box(ink, x, p.y + 6.15, z, 1.38, 1.29, 0.28, angle)
      for (const side of [-1, 1])
        a.box(
          0x59fa8b,
          x + side * p.c * 0.21 - p.s * 0.17,
          p.y + 5.99,
          z + side * p.s * 0.21 + p.c * 0.17,
          0.68,
          0.114,
          0.114,
          angle,
          side * 0.78,
        )
      a.box(0x5aff91, x - p.s * 0.17, p.y + 6.24, z + p.c * 0.17, 0.142, 0.75, 0.13, angle)
    }
  }
}

function deck(
  root: T.Group,
  r: Carriageway,
  start: number,
  end: number,
  data: Expressways,
  boards: Board[],
  rally: boolean,
  mrt?: MRT,
) {
  // Use the same plan and headroom as the rail collision boxes. Keep
  // the arms of tall lamps clear of passing trains at shared viaducts.
  const mid = r.point((start + end) * 0.5)
  const rails =
    mrt?.near(mid.x, mid.z, (end - start) * 0.5 + 100, false).filter((t) => t.k === -7 || t.k === -6) ?? []
  // A portal, viaduct or adjacent main road can pass directly below
  // the span. Check the entire support footprint, including the slip roads.
  const occupied = (x: number, z: number, top: number) => {
    let blocked = false
    data.around(
      x,
      z,
      15,
      ({ road }, at, _, gap) => {
        if (blocked || road === r || gap > road.width(at) + 1.85) return
        const y = level(road, at)
        if (y > -1.4 && y < top + 0.8) blocked = true
      },
      true,
    )
    return blocked
  }
  const cuts = [start, end],
    a = new Art(),
    inner = new Art()

  // Include the exact fork and smaller samples around barriers.
  for (const f of r.forks) {
    const a = Math.max(start, f.at + Math.min(0, f.length * f.direction))
    const b = Math.min(end, f.at + Math.max(0, f.length * f.direction))
    for (let s = a; s < b; s += 2) cuts.push(s)
    if (a < b) cuts.push(b)
  }
  if (r.merge?.road.arterial) {
    for (let at = Math.max(start, r.length - 38); at < end; at += 1.5) cuts.push(at)
  }
  for (let i = r.index(start); i < r.distance.length && r.distance[i] < end; i++)
    if (r.distance[i] > start) cuts.push(r.distance[i])
  for (let f = Math.floor(start / 9) * 9; f < end; f += 9) {
    if (f > start) cuts.push(f)
    if (f + 3 > start && f + 3 < end) cuts.push(f + 3)
  }
  for (const s of structures(r))
    if (s.tunnel) {
      for (const [at, reverse] of [
        [s.start, false],
        [s.end, true],
      ] as const) {
        if (at >= start && at < end) portal(root, a, r, at, reverse)
      }
    }
  for (const board of boards)
    if (board.at >= start && board.at < end) gantry(root, a, r, board.at, board.exit)
  for (let i = Math.ceil((start - 44) / 425); i * 425 + 44 < end; i++) {
    const s = i * 425 + 44
    if (r.arterial && (s > r.length - 61 || level(r, s) < 1)) continue
    if (!openEdges(r, s) && Math.abs(portalDistance(r, s)) > 14) speedBoard(root, a, r, s, r.span(s).speed)
  }
  for (let s = Math.ceil(start / 12) * 12; s < end; s += 12) {
    const mask = openEdges(r, s)
    if (mask === 3) continue
    if (r.span(s).grade < 0) {
      // KPE 2B is within a metre of a row of hanging lane arrows.
      if (rally && boards.some((b) => Math.abs(b.at - s) < 4)) continue
      fittings(inner, r, s, mask)
      continue
    }
    const p = cross(r, s),
      yaw = r.point(s).yaw
    const post = p.w + 0.95
    if (
      !open(mask, 1) &&
      s % 36 === 0 &&
      !underWildlife(p.x + p.c * post, p.z + p.s * post, 4.45) &&
      !occupied(p.x + p.c * post, p.z + p.s * post, p.y + 9) &&
      !underRail(rails, p.x + p.c * post, p.z + p.s * post, p.y)
    ) {
      lamp(a, p, yaw, 1)
      ;(root.userData.lamps ??= []).push({ road: r, at: s })
    }
    if (p.y > 5.6 && s % 36 === 0) {
      const h = p.y - 1.16
      a.box(0x87918e, p.x, h - 0.24, p.z, p.w * 1.63, 0.95, 1.6, -yaw)
      for (const side of [-1, 1]) {
        const off = side * p.w * 0.47
        if (occupied(p.x + off * p.c, p.z + off * p.s, h)) continue
        a.box(0xa6a9a0, p.x + off * p.c, h * 0.5 - 0.21, p.z + off * p.s, 1.54, h + 0.44, 1.6, -yaw)
      }
    }
    if (!r.arterial && !open(mask, 1) && p.y < 0.2 && s % 24 === 0) {
      const off = p.w + 1.22
      a.add(
        gem,
        s % 48 === 0 ? 0x5da749 : 0x7ab348,
        p.x + off * p.c,
        0.58,
        p.z + off * p.s,
        1.58,
        0.88,
        3.6,
        -yaw,
      )
    }
  }
  if (!r.link || r.link.mode !== 'exit') {
    for (let s = Math.ceil((start - 3) / 6) * 6 + 3; s < end && s + 3 < r.length; s += 6) {
      if (r.span(s).grade <= 0 || level(r, s) < 5.8 || openEdges(r, s)) continue
      if (r.code === 'ECP' || s % 48 < 29) planter(a, r, s, -1)
    }
  }
  cuts.sort((a, b) => a - b)
  let p = cross(r, start)
  for (const at of cuts) {
    if (at <= p.at + 0.001) continue
    const q = cross(r, at),
      middle = (p.at + at) * 0.5,
      span = r.span(middle)
    const tunnel = span.grade < 0,
      fly = !tunnel && Math.max(p.y, q.y) > 0.2
    const art = tunnel ? inner : a
    const band = (color: number, offset: number, w: number, y: number, offset2 = offset) =>
      curve(art, p, q, color, offset - w / 2, offset + w / 2, y, y, offset2 - w / 2, offset2 + w / 2)
    curve(art, p, q, tunnel ? 0x46545e : 0x747e85, -p.w - 0.59, p.w + 0.59, 0, 0, -q.w - 0.59, q.w + 0.59)
    const mask = openEdges(r, middle)
    if (tunnel) tube(inner, p, q, middle, mask)
    if (fly) {
      curve(a, p, q, 0x77807e, -p.w - 0.97, p.w + 0.97, -0.92, -0.92, -q.w - 0.97, q.w + 0.97)
      for (const side of [-1, 1]) if (!open(mask, side)) structure(a, p, q, side)
    }
    for (const side of [-1, 1]) {
      if (open(mask, side)) continue
      const edge = (sign: number, w: number) => sign * (w - 0.25)
      band(white, edge(side, p.w), 0.142, 0.027, edge(side, q.w))
      band(tunnel ? 0x34444b : 0x555f65, (p.w + 0.2) * side, 0.59, 0.018, (q.w + 0.2) * side)
      if (!fly && !tunnel) {
        const x = side * (p.w + 0.66),
          z = side * (q.w + 0.66)
        if (!r.arterial && side === 1) {
          curve(a, p, q, 0xb2b9ae, x, x, 0, 0.52, z, z)
          curve(a, p, q, 0xdddcca, x, x + 0.47, 0.52, 0.52, z, z + 0.47)
          curve(a, p, q, 0x647780, x + 0.12, x + 0.12, 0.63, 0.78, z + 0.12, z + 0.12)
        }
      }
    }
    if (mask !== 3 && middle % 9 < 3) {
      for (let lane = 1; lane < span.lanes; lane++) {
        const factor = (lane * 2) / span.lanes - 1
        band(tunnel ? 0xfffbe4 : white, p.w * factor, 0.155, 0.033, q.w * factor)
      }
    }
    p = q
  }
  if (a.i.length) root.add(a.mesh(false))
  if (inner.i.length) {
    const dark = new T.Mesh(inner.geo(), cool)
    root.add(dark)
  }
}

type Patch = { root: T.Group; road: Carriageway; start: number; end: number; tube: boolean; built: boolean }
const marketExit = aisle(50, 0)
export class ExpressView {
  root = new T.Group()
  private openings = new T.Group()
  private portals: { mesh: T.Mesh; road: Carriageway; at: number; sign: number }[] = []
  private boards = new Map<Carriageway, Board[]>()
  private patches = new Map<string, Patch>()
  private wanted = new Map<string, Patch>()
  private x = Infinity
  private z = Infinity
  constructor(
    private data: Expressways,
    scene: T.Scene,
    private game: Game,
  ) {
    this.openings.renderOrder = 1
    this.root.add(this.openings)
    for (const road of data.all)
      for (const span of structures(road)) {
        if (!span.tunnel) continue
        for (const sign of [1, -1]) {
          const at = sign === 1 ? span.start : span.end
          if (at < 0 || at > road.length) continue
          const p = road.point(at)
          const mesh = new T.Mesh(new T.PlaneGeometry(road.width(at) * 2 + 1.91, 6.69), mouthMaterial)
          mesh.rotation.y = -p.yaw + (sign === 1 ? 0 : Math.PI)
          mesh.position.set(p.x, level(road, at) + 3.3, p.z)
          this.portals.push({ mesh, road, at, sign })
          this.openings.add(mesh)
        }
      }
    scene.add(this.root)
  }
  get hasOpening() {
    return this.root.visible && this.openings.visible
  }
  prepareLens(g: Game) {
    this.openings.visible = false
    if (!this.root.visible) return
    const active = g.carriage
    for (const { mesh, road, at, sign } of this.portals) {
      const distance = active?.road === road ? (at - active.at) * sign : Infinity
      const beside =
        active &&
        !road.link &&
        !g.tunnel &&
        road.code === active.road.code &&
        Math.hypot(g.x - mesh.position.x, g.z - mesh.position.z) < 155
      mesh.visible = (distance > -55 && distance < 200) || !!beside
      if (mesh.visible) this.openings.visible = true
    }
  }
  private select(x: number, z: number) {
    this.x = x
    this.z = z
    const selected = this.wanted
    selected.clear()
    this.data.around(
      x,
      z,
      414,
      ({ road }, at, _, dist) => {
        const reach = Math.sqrt(414 ** 2 - dist ** 2) + 9
        const start = Math.floor(Math.max(0, at - reach) / slice),
          end = Math.floor(Math.min(road.length, at + reach) / slice)
        for (let j = start; j <= end; j++) {
          const key = road.id + ':' + j
          if (selected.has(key)) continue
          const a = slice * j,
            b = Math.min(road.length, a + slice)
          if (b - a < 0.01) continue
          let block = this.patches.get(key)
          if (!block) {
            const root = new T.Group()
            root.renderOrder = 2
            const tube = portalDistance(road, (a + b) * 0.5) > (b - a) * 0.5 + 2
            block = { road, start: a, end: b, root, tube, built: false }
            this.root.add(root)
          }
          selected.set(key, block)
        }
      },
      true,
    )
    for (const [key, item] of this.patches)
      if (!selected.has(key)) {
        item.root.removeFromParent()
        item.root.traverse((c) => {
          if (!(c instanceof T.Mesh)) return
          c.geometry.dispose()
          if (c.material.map) {
            c.material.map.dispose()
            c.material.dispose()
          }
        })
      }
    this.wanted = this.patches
    this.patches = selected
    this.wanted.clear()
  }
  private assemble(p: Patch, warm = false) {
    let boards = this.boards.get(p.road)
    if (!boards) {
      boards = boardsFor(p.road, this.data, this.game)
      this.boards.set(p.road, boards)
      // Scanning a long main line for exit signs is a job of its own.
      if (warm) return
    }
    deck(p.root, p.road, p.start, p.end, this.data, boards, !!this.game.rally, this.game.mrt)
    // At a stacked split the parent bore disappears when the fruit turns,
    // but the chase camera is still behind the fork for several frames.
    if (this.game.rally && !p.start && p.road.span(0).grade < 0 && stacked(p.road)) {
      const q = cross(p.road, 0),
        lining = new Art()
      const back = { ...q, x: q.x - 32 * q.s, z: q.z + 32 * q.c }
      curve(lining, back, q, 0x46545e, -q.w - 0.59, q.w + 0.59, 0, 0)
      tube(lining, back, q, 0, 0)
      p.root.add(new T.Mesh(lining.geo(), cool))
    }
    p.built = true
  }
  // A player leaving the hawker centre always passes the same ramp.
  // Prepare a single section at a time with the entire layer hidden.
  private warmed = false
  warmExit() {
    if (this.warmed || !this.game.indoors) return false
    if (Math.hypot(marketExit.x - this.x, marketExit.z - this.z) > 33) this.select(marketExit.x, marketExit.z)
    for (const patch of this.patches.values()) {
      if (patch.built || patch.tube) continue
      this.assemble(patch, true)
      return true
    }
    this.warmed = true
    return false
  }
  update(g: Game) {
    const { x, z, d } = g
    this.root.visible = !g.indoors && !g.sea && d <= 120
    if (!this.root.visible) return
    if (Math.hypot(x - this.x, z - this.z) > 33) {
      this.select(x, z)
      this.warmed = false
    }
    const active = g.carriage
    const trunk = active?.road.link
    const shared = (road: Carriageway, at: number, other: Carriageway) =>
      road.forks.some((f) => f.other === other && Math.abs(at - f.at) < f.length + 310)
    for (const patch of this.patches.values()) {
      const { root, road, start, end, tube } = patch
      // The KPE bore crosses the surface slip well before its portal.
      // Don't draw the receiving tunnel through the open-air approach.
      if (
        g.rally &&
        tube &&
        active?.road.merge?.road === road &&
        !g.tunnel &&
        active.road.length - active.at > 175
      ) {
        root.visible = false
        continue
      }
      // On tightly stacked slip roads only the bore containing
      // the camera is visible. Keep the street behind the portal.
      if (
        g.tunnel &&
        active &&
        active.road !== road &&
        ((stacked(active.road) && active.road.link?.from?.road === road) ||
          (stacked(road) && road.link?.from && road.span(start).grade < 0))
      ) {
        root.visible = false
        continue
      }
      const connected =
        active &&
        (active.road === road ||
          active.road.next === road ||
          active.road.prev === road ||
          active.road.merge?.road === road ||
          active.road.link?.from?.road === road ||
          g.turnOff?.road === road ||
          shared(active.road, active.at, road) ||
          (trunk?.from && shared(trunk.from.road, trunk.from.at + active.at, road)) ||
          (trunk?.into && shared(trunk.into.road, trunk.into.at + active.at - active.road.length, road)))
      root.visible =
        (!tube ||
          !!connected ||
          (active?.road.code === road.code &&
            !g.tunnel &&
            portalDistance(road, (start + end) * 0.5) < 235)) &&
        (!g.tunnel || !!connected)
      if (root.visible && !patch.built) this.assemble(patch)
    }
  }
}
