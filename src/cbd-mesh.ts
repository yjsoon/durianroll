/** Build the curved, chamfered and stepped towers as one indexed mesh each.
 * All design coordinates are world metres. The buffer is local to the
 * corresponding map entry, so a souvenir can share the same buffers. */
import * as T from 'three'
import { area, centroid, dist, inPoly, lerp, mulberry, type Pt } from './geo'
import {
  cbdMaterial,
  entrance,
  flat,
  letters,
  pane,
  roofUv,
  type Roof,
  type Lettering,
  type Patch,
  type Skin,
} from './cbd-atlas'
import { plans, pairs } from './cbd-plans'
import type { CbdTower } from './cbd'

type V = [number, number, number]
type Finish = Skin | number
type Heights = number | number[]
export type Band = Finish | ((edge: number, angle: number) => Finish)
export const white = 0xfffcf0,
  ice = 0xdcf2f4,
  blue = 0x184b63,
  dark = 0x18374d,
  zinc = 0x91aab7,
  steel = 0x647a83,
  cream = 0xf2e5ce,
  bronze = 0xb77d5c
const tint = new T.Color()
const point = ([x, z]: Pt, y: number): V => [x, y, z]
const level = (y: Heights, i: number) => (typeof y === 'number' ? y : y[i])
export const clockwise = (ring: Pt[]) => (area(ring) > 0 ? ring : ring.slice().reverse())
export const inset = (ring: Pt[], factor: number, [cx, cz] = centroid(ring)): Pt[] =>
  ring.map(([x, z]) => [lerp(cx, x, factor), lerp(cz, z, factor)])
export const move = ([x, z]: Pt, r: number, angle: number): Pt => [
  x + Math.cos(angle) * r,
  z + Math.sin(angle) * r,
]
export const line = ([ax, az]: Pt, [bx, bz]: Pt, t: number): Pt => [lerp(ax, bx, t), lerp(az, bz, t)]
/** The angle follows a building's long edge on a plan, clockwise from east. */
export function frame([cx, cz]: Pt, angle: number) {
  const c = Math.cos(angle),
    s = Math.sin(angle)
  return (x: number, z: number): Pt => [cx + c * x - s * z, cz + s * x + c * z]
}
export function rect(center: Pt, w: number, d: number, angle = 0, cut = 0): Pt[] {
  const pt = frame(center, angle)
  const x = w / 2,
    z = d / 2
  if (!cut) return [pt(-x, -z), pt(x, -z), pt(x, z), pt(-x, z)]
  return [
    pt(-x + cut, -z),
    pt(x - cut, -z),
    pt(x, -z + cut),
    pt(x, z - cut),
    pt(x - cut, z),
    pt(-x + cut, z),
    pt(-x, z - cut),
    pt(-x, -z + cut),
  ]
}
export function ellipse(center: Pt, w: number, d: number, n = 12, angle = 0): Pt[] {
  const pt = frame(center, angle)
  return Array.from({ length: n }, (_, i) =>
    pt(Math.cos((i * Math.PI * 2) / n) * w * 0.5, Math.sin((i * Math.PI * 2) / n) * d * 0.5),
  )
}
export function edge(a: Pt, b: Pt) {
  const span = dist(a, b)
  const dx = (b[0] - a[0]) / span,
    dz = (b[1] - a[1]) / span
  // Angles for wall selection run clockwise from north.
  const dir = Math.atan2(dz, dx)
  const along = (t: number, standOff = 0): Pt => [
    a[0] + t * dx * span + standOff * dz,
    a[1] + t * dz * span - standOff * dx,
  ]
  return { span, dx, dz, dir, along }
}
export class Tower {
  private p: number[] = []
  private c: number[] = []
  private uv: number[] = []
  private triangles: number[] = []
  readonly ring: Pt[]
  readonly base: Pt[]
  readonly h: number
  readonly plaza: number
  readonly center: Pt
  readonly random: () => number
  constructor(
    readonly site: CbdTower,
    readonly far: boolean,
  ) {
    const [plaza, p, q] = plans[site.index]
    this.h = site.height
    this.plaza = plaza
    this.ring = clockwise(pairs(p))
    this.base = q ? clockwise(pairs(q)) : this.ring
    this.center = centroid(this.ring)
    this.random = mulberry(site.index)
  }
  private vertex([x, y, z]: V, u: number, v: number) {
    this.p.push(x - this.site.x, y, z - this.site.z)
    this.uv.push(u / 2048, 1 - v / 2048)
    this.c.push(tint.r, tint.g, tint.b)
  }
  quad(a: V, b: V, c: V, d: V, colour: number, patch: Patch = flat) {
    const i = this.p.length / 3
    tint.setHex(colour)
    this.vertex(a, patch[0], patch[1])
    this.vertex(b, patch[2], patch[1])
    this.vertex(c, patch[2], patch[3])
    this.vertex(d, patch[0], patch[3])
    this.triangles.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  triangle(a: V, b: V, c: V, colour: number) {
    const i = this.p.length / 3
    tint.setHex(colour)
    this.vertex(a, flat[0], flat[1])
    this.vertex(b, flat[0], flat[1])
    this.vertex(c, flat[0], flat[1])
    this.triangles.push(i, i + 1, i + 2)
  }
  /** A variable-height roof also covers sloping crowns and split fins. */
  cap(r: Pt[], y: Heights, color: number | Roof, under = false) {
    const idx = this.p.length / 3
    tint.setHex(typeof color === 'number' ? color : 0xffffff)
    if (typeof color === 'number') {
      r.forEach((p, i) => this.vertex(point(p, level(y, i)), flat[0], flat[1]))
    } else {
      // Orient roof gardens and cooling plant to the longest building edge.
      let face = edge(r[0], r[1])
      for (let i = 1; i < r.length; i++) {
        const other = edge(r[i], r[(i + 1) % r.length])
        if (other.span > face.span) face = other
      }
      const { dx, dz } = face
      const u = r.map(([x, z]) => x * dx + z * dz),
        v = r.map(([x, z]) => z * dx - x * dz)
      const x = Math.min(...u),
        z = Math.min(...v)
      const w = Math.max(...u) - x,
        h = Math.max(...v) - z
      r.forEach((p, i) => {
        const [a, b] = roofUv(color, (u[i] - x) / w, (v[i] - z) / h)
        this.vertex(point(p, level(y, i)), a, b)
      })
    }
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(
      r.map(([x, z]) => new T.Vector2(x, z)),
      [],
    ))
      this.triangles.push(idx + a, idx + (under ? b : c), idx + (under ? c : b))
  }
  walls(lo: Pt[], hi: Pt[], base: Heights, top: Heights, wall: Band, levels?: number) {
    for (let i = 0; i < lo.length; i++) {
      const j = (i + 1) % lo.length
      const w = dist(lo[i], lo[j])
      if (w < 0.005) continue
      const p = point(lo[j], level(base, j)),
        q = point(lo[i], level(base, i)),
        r = point(hi[i], level(top, i)),
        s = point(hi[j], level(top, j))
      const h = (r[1] + s[1] - p[1] - q[1]) / 2
      if (h < 0.001) continue
      const face =
        typeof wall === 'function' ? wall(i, Math.atan2(lo[j][1] - lo[i][1], lo[j][0] - lo[i][0])) : wall
      if (typeof face === 'number') this.quad(p, q, r, s, face)
      else this.quad(p, q, r, s, 0xffffff, pane(face, w, h, levels))
    }
  }
  block(
    ring: Pt[],
    lo: number,
    hi: Heights,
    wall: Band,
    roof: number | Roof = this.site.roof,
    levels?: number,
  ) {
    this.walls(ring, ring, lo, hi, wall, levels)
    this.cap(ring, hi, roof)
    if (!lo) this.cap(ring, lo, dark, true)
    return ring
  }
  box(
    c: Pt,
    w: number,
    d: number,
    lo: number,
    hi: number,
    wall: Band,
    roof: number | Roof = this.site.roof,
    angle = 0,
  ) {
    return this.block(rect(c, w, d, angle), lo, hi, wall, roof)
  }
  stripe(ring: Pt[], y: number, h: number, colour: number, scale = 1.013) {
    const edge = inset(ring, scale)
    this.walls(edge, edge, y, y + h, colour)
    // Close the narrow rim rather than burying a polygon inside the tower.
    const inner = inset(ring, 0.995)
    for (let i = 0; i < edge.length; i++) {
      const j = (i + 1) % edge.length
      this.quad(
        point(edge[j], y + h),
        point(edge[i], y + h),
        point(inner[i], y + h),
        point(inner[j], y + h),
        colour,
      )
    }
  }
  /** Plane facing outward from a clockwise boundary segment. */
  plaque(a: Pt, b: Pt, y: number, key: Lettering, w: number, h: number, offset = 0.4, t = 0.5) {
    const { along, span } = edge(a, b)
    const left = along(t + w / (2 * span), offset),
      right = along(t - w / (2 * span), offset)
    this.quad(
      point(left, y - h / 2),
      point(right, y - h / 2),
      point(right, y + h / 2),
      point(left, y + h / 2),
      0xffffff,
      letters(key),
    )
  }
  word(r: Pt[], bearing: number, y: number, key: Lettering, w: number, h: number, offset = 0.4) {
    let score = -Infinity,
      best = 0
    for (let i = 0; i < r.length; i++) {
      const { span, dir } = edge(r[i], r[(i + 1) % r.length])
      const s = Math.cos(dir - bearing) + Math.min(1, span / w) * 1.55 + Math.min(0.1, span / 500)
      if (s > score) {
        best = i
        score = s
      }
    }
    const a = r[best],
      b = r[(best + 1) % r.length],
      fit = Math.min(1, (0.93 * dist(a, b)) / w)
    this.plaque(a, b, y, key, w * fit, h * Math.sqrt(fit), offset)
  }
  /** Cantilevered mullions between different points of a lofted wall. */
  fin(p: Pt, q: Pt, y0: number, y1: number, dx: number, dz: number, color: number) {
    this.quad(
      [p[0] + dx, y0, p[1] + dz],
      [p[0] - dx, y0, p[1] - dz],
      [q[0] - dx, y1, q[1] - dz],
      [q[0] + dx, y1, q[1] + dz],
      color,
    )
  }
  /** Low-poly foliage, shared by terrace pockets and roof gardens. */
  shrub(c: Pt, y: number, w: number, h: number, colour: number) {
    const [x, z] = c,
      r = w * 0.5
    const sides: V[] = [
      [x - r, y + h * 0.34, z],
      [x, y + h * 0.34, z - r],
      [x + r, y + h * 0.34, z],
      [x, y + h * 0.34, z + r],
    ]
    const top: V = [x, y + h, z],
      bottom: V = [x, y, z]
    for (let i = 0; i < 4; i++) {
      const a = sides[i],
        b = sides[(i + 1) % 4]
      this.triangle(top, b, a, colour)
      this.triangle(bottom, a, b, 0x317243)
    }
  }
  garden(r: Pt[], y: number, size = 2.6, step = 4) {
    if (this.far) {
      for (let j = 0; j < r.length; j += 2) this.shrub(r[j], y, size * 2.5, size * 1.31, 0x76a83b)
      return
    }
    const greens = [0x49852e, 0x79b93c, 0x549c41, 0x74ac36, 0x8ab53b]
    for (let j = 0; j < r.length; j++) {
      const a = r[j],
        b = r[(j + 1) % r.length]
      const n = Math.max(1, Math.floor(dist(a, b) / step))
      for (let i = 0; i < n; i++) {
        const k = this.random()
        this.shrub(
          line(a, b, (i + 0.5) / n),
          y,
          size * (1.3 + k * 0.53),
          size * (0.65 + k),
          greens[Math.floor(k * 5)],
        )
      }
    }
  }
  roofUnits(r: Pt[], y: number, angle = 0, width = 14) {
    const center = centroid(r)
    this.box(center, width, width * 0.57, y, y + 2.4, zinc, cream, angle)
    if (this.far) return
    const at = frame(center, angle)
    for (const x of [-0.28, 0, 0.28]) {
      const p = at(x * width, 0)
      this.block(ellipse(p, width * 0.237, width * 0.237, 8), y + 2.4, y + 2.94, steel, blue)
      this.block(ellipse(p, width * 0.12, width * 0.12, 6), y + 2.94, y + 3.1, steel, zinc)
    }
  }
  /** Cut the covered drive out of the ground floor. Keep the upper
   * storeys continuous and put doors on the new walls of the recess.
   * The lamps and illuminated entrance use the shared tower sheet. */
  driveway(title: Lettering, skin: Skin, bearing: number, trim: number) {
    const { parts, clearance: h } = this.site.arcade!
    this.cap(this.base, h, 0xc0bcae, true)
    for (const { wall } of parts) {
      const ring = clockwise(wall)
      this.walls(ring, ring, 0, h, skin, 1)
      let best = -Infinity,
        back = -Infinity
      let door = -1,
        dropoff = -1
      for (let i = 0; i < ring.length; i++) {
        const { span, dir, along } = edge(ring[i], ring[(i + 1) % ring.length])
        if (span < 4.7) continue
        const q = along(0.5, 1)
        if (inPoly(...q, this.base) && !parts.some((p) => inPoly(...q, p.wall)) && span > back) {
          dropoff = i
          back = span
        }
        const score = Math.min(1, span / 16) * 2 + Math.cos(dir - bearing)
        if (score > best) {
          best = score
          door = i
        }
      }
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i],
          b = ring[(i + 1) % ring.length]
        const { span, along } = edge(a, b)
        if (span < 1.28) continue
        const panel = (
          left: number,
          right: number,
          low: number,
          high: number,
          depth: number,
          tone: number,
          patch: Patch = flat,
        ) => {
          const u = along(left / span, depth),
            v = along(right / span, depth)
          this.quad(point(v, low), point(u, low), point(u, high), point(v, high), tone, patch)
        }
        panel(0, span, 0, 0.24, 0.025, dark)
        panel(0, span, h - 0.61, h, 0.041, trim)
        if (span < 3.4) continue
        panel(0.14, span - 0.14, h - 0.29, h - 0.2, 0.052, 0xffe6ab)
        const bay = along(0.5, 0.95)
        const covered = inPoly(...bay, this.base) && !parts.some((p) => inPoly(...bay, p.wall))
        if (covered) {
          // Recessed soffit strips and a low row of safety markers. Lay
          // flat fixtures against the ceiling instead of hanging obstacles
          // into the usable height of the lane.
          const n = Math.ceil(span / 5.8)
          for (let j = 0; j < n; j++) {
            const u = (span * (j + 0.5)) / n
            const light = (half: number, depth: number, y: number, tone: number) => {
              const corners = [
                along((u - half) / span, 1 - depth),
                along((u + half) / span, 1 - depth),
                along((u + half) / span, 1 + depth),
                along((u - half) / span, 1 + depth),
              ]
              if (corners.every((q) => inPoly(...q, this.base)))
                this.quad(
                  point(corners[3], y),
                  point(corners[2], y),
                  point(corners[1], y),
                  point(corners[0], y),
                  tone,
                )
            }
            light(0.88, 0.177, h - 0.018, 0x4a5b6e)
            light(0.79, 0.131, h - 0.04, 0xfff2c7)
            panel(u - 0.116, u + 0.116, 0.13, 0.25, 0.044, 0xffda79)
          }
        }
        if (i !== door && i !== dropoff) continue
        const c = span * 0.5,
          w = Math.min(3.4, span * 0.32)
        panel(c - w, c + w, 0, h - 0.8, 0.084, 0xffffff, entrance(this.site.index % 4))
        panel(c - w - 0.12, c + w + 0.12, h - 0.91, h - 0.17, 0.1, 0x143448)
        this.plaque(a, b, h - 0.54, title, Math.min(5.5, w * 1.91), 0.65, 0.146)
        for (const side of [-1, 1]) {
          const u = c + side * w
          panel(u - 0.093, u + 0.093, 0, h - 0.16, 0.121, trim)
          panel(u - 0.028, u + 0.028, 0.29, h - 0.51, 0.131, 0xffefc6)
        }
      }
    }
  }
  /** A ground-level lobby with a shaded entry on the longest public edge. */
  lobby(r: Pt[], top: number, title: Lettering, skin: Skin = 'marble', bearing = 1.5) {
    if (this.far) {
      this.block(r, 0, top, skin, 'service')
      return
    }
    const h = Math.min(7.7, top)
    this.block(r, this.site.arcade?.clearance ?? 0, h, skin, zinc, 1)
    if (top > h) this.block(inset(r, 0.993), h, top, 'mall', 'service')
    const choices = r.map((p, i) => ({ ...edge(p, r[(i + 1) % r.length]), i }))
    const variant = this.site.index % 4
    const trim = [cream, 0xe0b279, 0x9fcdc1, 0x9fbccf][variant]
    if (this.site.arcade) {
      const y = (this.site.arcade.clearance + h) / 2
      const capH = Math.min(1.75, (h - this.site.arcade.clearance) * 0.75)
      this.driveway(title, skin, bearing, trim)
      for (const dir of [bearing, bearing + Math.PI]) this.word(r, dir, y, title, 13, capH, 0.24)
      return
    }
    for (const side of [0, 1]) {
      const facing = bearing + Math.PI * side
      const score = (f: (typeof choices)[number]) => Math.cos(f.dir - facing) + Math.min(f.span / 20, 1)
      choices.sort((a, b) => score(b) - score(a))
      const { span, along, dir, i } = choices[0]
      const w = Math.min(side ? 14 : 21, span * 0.82)
      if (w < 4.1) continue
      // Fit the nameplate and entrance onto the same edge of the building.
      this.plaque(
        r[i],
        r[(i + 1) % r.length],
        h * 0.65,
        title,
        Math.min(w * 0.93, 16.5),
        Math.min(2.15, h * 0.3),
        0.24,
      )
      const high = h * 0.457
      this.box(along(0.5, 0.54), w, 0.98, high, high + 0.29, side ? steel : trim, ice, dir)
      const left = along(0.5 + (0.252 * w) / span, 0.13),
        right = along(0.5 - (0.252 * w) / span, 0.13)
      this.quad(
        point(left, 0),
        point(right, 0),
        point(right, high),
        point(left, high),
        0xffffff,
        entrance(variant),
      )
      for (const sign of [-1, 1]) {
        const pos = 0.5 + (sign * 0.464 * w) / span
        this.box(along(pos, 0.49), 0.43, 0.62, 0, high, trim, ice, dir)
        if (side) continue
        const planter = along(0.5 + (sign * 0.353 * w) / span, 0.62)
        this.box(planter, w * 0.166, 0.92, 0, 0.61, trim, dark, dir)
        const n = Math.max(1, Math.round(w * 0.133))
        for (let j = 0; j < n; j++)
          this.shrub(
            along(0.5 + (sign * (0.28 + (0.15 * (j + 0.5)) / n) * w) / span, 0.64),
            0.61,
            1.45,
            0.95 + j * 0.14,
            j % 2 ? 0x4e963a : 0x83bc42,
          )
      }
    }
  }
  finish() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setAttribute(
      'color',
      new T.Uint8BufferAttribute(
        this.c.map((v) => Math.round(v * 255)),
        3,
        true,
      ),
    )
    g.setIndex(this.triangles)
    g.computeVertexNormals()
    return new T.Mesh(g, cbdMaterial())
  }
}
