import * as T from 'three'
import { Art, polygon } from './art'
import { DeckView } from './deck-art'
import { area, type Pt } from './geo'
import type { Passage } from './passages'
import { finish, schemes } from './row-palette'
import { tileLevel, streetWall, type RowHouse } from './rows'
import { tileReader } from './relief'

const plaster = 0xfffae7,
  white = 0xffffff
const wall = new T.PlaneGeometry()
type Wall = ReturnType<typeof streetWall>
type Colour = ReturnType<typeof finish>
let shared: T.MeshLambertMaterial | undefined
let loading = false
let retry = 0
/** One sheet shared by all the streets. Keep the same texture object for
 * sightline cutouts already in use while the art downloads. */
export function rowMaterial() {
  if (!shared) {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const p = c.getContext('2d')!
    p.fillStyle = '#fff'
    p.fillRect(0, 0, 128, 128)
    // Keep distant windows and coloured pilasters legible during a
    // slow initial load, even if this optional image is unavailable.
    for (let j = 0; j < 60; j++) {
      const x = (j % 8) * 16,
        y = Math.floor(j / 8) * 16
      const [tone, frame, , base] = schemes[j % 8]
      p.fillStyle = '#' + tone.toString(16).padStart(6, '0')
      p.fillRect(x + 1, y + 1, 14, 14)
      p.fillStyle = '#' + frame.toString(16).padStart(6, '0')
      for (const u of [2, 6, 10]) p.fillRect(x + u, y + 3, 3, 8)
      p.fillStyle = '#' + base.toString(16).padStart(6, '0')
      p.fillRect(x + 1, y + 12, 14, 2)
    }
    const map = new T.CanvasTexture(c)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    shared = new T.MeshLambertMaterial({ vertexColors: true, map, side: T.DoubleSide })
  }
  const map = shared.map!
  if (!loading && performance.now() >= retry) {
    loading = true
    void tileReader
      .read('rows')
      .then((img) => {
        const c = map.image as HTMLCanvasElement
        c.width = c.height = 2048
        c.getContext('2d')!.drawImage(img, 0, 0)
        // A preloaded material may already own an immutable 8x8 GPU allocation.
        map.dispose()
        map.needsUpdate = true
      })
      .catch(() => {
        loading = false
        retry = performance.now() + 6000
      })
  }
  return shared
}

type Patch = { at: number; cell: number }
class Painting {
  a = new Art()
  panels: Patch[] = []
  constructor(readonly color: Colour) {}
  panel(cell: number) {
    this.panels.push({ at: (this.a.p.length / 3) * 2, cell })
  }
  geo() {
    const geo = this.a.geo()
    const uv = new Float32Array(geo.attributes.position.count * 2)
    for (const { at, cell } of this.panels) {
      const sign = cell - 64
      const x = sign >= 0 ? 1024 + (sign >> 2) * 256 + (sign % 2) * 128 + 4 : (cell % 8) * 256 + 8
      const y = sign >= 0 ? 1280 + ((sign >> 1) % 2) * 128 + 4 : Math.floor(cell / 8) * 256 + 8
      const span = sign >= 0 ? 120 : 240
      for (let i = 0; i < 4; i++) {
        uv[at + i * 2] = (x + (i % 2) * span) / 2048
        uv[at + i * 2 + 1] = 1 - (y + (i < 2 ? 0 : span)) / 2048
      }
    }
    geo.setAttribute('uv', new T.BufferAttribute(uv, 2))
    return geo
  }
  // Positive depth faces the street. Flush pieces are two triangles rather
  // than six-sided boxes so long rows stay inexpensive on the CPU renderer.
  facade(f: Wall) {
    const { x, z, c, s, yaw } = f
    const a = this.a
    const strip = (tint: number, u: number, y: number, q: number, w: number, h: number, cell = -1) => {
      if (w <= 0.002 || h <= 0.002) return
      if (cell >= 0) this.panel(cell)
      a.add(wall, tint, x + c * u + s * q, y, z - s * u + c * q, w, h, 1, yaw)
    }
    const bar = (tint: number, u: number, y: number, q: number, w: number, h: number, d: number) => {
      a.box(tint, x + c * u + s * q, y, z - s * u + c * q, w, h, d, yaw)
    }
    return { strip, bar }
  }
}

function tiles(p: Painting, edge: Wall, base: number, depth: number, slots: number) {
  const { x, z, c, s, yaw, w } = edge
  const a = p.a
  const inset = Math.min(0.38, w * 0.065)
  const rise = Math.min(0.74, depth * 0.087)
  const half = depth * 0.5,
    span = (w - inset * 2) / slots
  const slant = Math.atan2(half, rise)
  const rim = 0xffdbab,
    clay = p.color.roof
  for (let j = 0; j < slots; j++) {
    const u = (j + 0.5 - slots * 0.5) * span
    for (const side of [-1, 1]) {
      const offset = -half + half * 0.5 * side
      p.panel(62)
      a.add(
        wall,
        clay,
        x + c * u + s * offset,
        base + rise * 0.5 + 0.015,
        z - s * u + c * offset,
        span + 0.037,
        Math.hypot(half, rise) + 0.071,
        1,
        yaw + (side === 1 ? 0 : Math.PI),
        0,
        -slant,
      )
    }
  }
  // The parapets cap each party wall, including the end of a row.
  const len = Math.hypot(half, rise) + 0.03
  for (let j = 0; j <= slots; j++) {
    const u = (j - slots * 0.5) * span
    for (const side of [-1, 1]) {
      const q = -half + half * 0.5 * side
      const ax = x + c * u + s * q,
        az = z - s * u + c * q
      a.box(rim, ax, base + rise * 0.5, az, 0.135, 0.182, len, yaw, 0, side * (Math.PI / 2 - slant))
    }
  }
  // Close the exposed gables. Each end is just one triangle, sharing
  // the same slope and eaves as the two roof panels.
  const cream = new T.Color(plaster)
  for (const side of [-1, 1]) {
    const u = side * (w * 0.5 - inset)
    const i = a.p.length / 3
    for (const q of [-half + half * side, -half, -half - half * side]) {
      a.p.push(x + c * u + s * q, base + (q === -half ? rise : 0), z - s * u + c * q)
      a.n.push(side * c, 0, -side * s)
      a.c.push(cream.r, cream.g, cream.b)
    }
    a.i.push(i, i + 1, i + 2)
  }
  const { bar } = p.facade(edge)
  bar(0xf2a46c, 0, base + rise + 0.062, -half, w - inset * 2 + 0.16, 0.191, 0.224)
  bar(0x983928, 0, base - 0.048, 0, w + 0.11, 0.15, 0.43)
  bar(clay, 0, base + 0.043, 0.135, w + 0.14, 0.085, 0.36)
}

function upper(
  p: Painting,
  home: RowHouse,
  f: Wall,
  low: number,
  top: number,
  bays: number,
  primary: boolean,
) {
  const { a, color } = p
  const { wall: base, scheme, style, frame, shade, tile } = color
  const { strip, bar } = p.facade(f)
  const { x, z, w, c, s, yaw } = f
  const levels = home.order !== undefined && top < 12.7 ? 1 : Math.max(1, Math.round((top - low) / 3.64))
  const lift = (top - low) / levels
  const bay = w / bays
  const fancy = style === 2
  const chosen = primary ? style : style === 2 ? 1 : style
  for (let i = 0; i < levels; i++) {
    const sill = low + lift * i
    for (let j = 0; j < bays; j++) {
      const u = (j + 0.5 - bays * 0.5) * bay
      const cell = chosen * 8 + ((scheme + j * 3) % (chosen === 5 ? 4 : 8))
      strip(primary ? white : 0xeee6d8, u, sill + lift * 0.5, 0, bay + 0.002, lift + 0.002, cell)
      if (!primary) continue
      // Hinged louvres stand off the plaster to catch the sun. Vary how
      // far each pair opens. The leaves can't hang down into the arcade.
      if (chosen >= 1 && chosen <= 3 && j < 4) {
        const span = chosen === 1 ? bay * 0.218 : bay * 0.19
        const extended = home.street === 'Koon Seng Road' || home.id % 3 === 0
        const h = (chosen === 1 ? 0.592 : 0.462) * lift
        const n = chosen === 1 ? 2 : 3
        const centre = sill + (chosen === 1 ? 0.477 : chosen === 2 ? 0.505 : 0.523) * lift
        for (let index = 0; index < n; index++) {
          if (!extended && index !== home.id % n) continue
          const v = u + ((index - (n - 1) * 0.5) * (n === 3 ? 70 : 104) * bay) / 240
          const half = span * 0.437
          const angle = (extended ? 0.9 : 0.54) + ((j + index) % 3) * 0.23
          for (const side of [-1, 1]) {
            const at = v + side * (span * 0.48 - Math.cos(angle) * half * 0.5)
            const out = 0.038 + Math.sin(angle) * half * 0.5
            p.panel(63)
            a.add(
              wall,
              frame,
              x + at * c + out * s,
              centre,
              z - at * s + out * c,
              half,
              h,
              1,
              yaw + side * angle,
            )
          }
        }
      }
      if (primary && fancy) bar(plaster, u, sill + 0.135 * lift, 0.058, bay * 0.925, 0.074, 0.22)
    }
    if (i) {
      if (primary) bar(plaster, 0, sill, 0.062, w, 0.144, 0.255)
      else strip(plaster, 0, sill, 0.032, w, 0.158)
    }
  }
  if (!primary) {
    strip(plaster, 0, top - 0.105, 0.018, w, 0.17)
    return
  }
  bar(plaster, 0, top - 0.155, 0.081, w + 0.11, 0.168, 0.306)
  bar(style === 4 ? frame : base, 0, low + 0.166, 0.088, w + 0.06, 0.156, 0.335)
  bar(plaster, 0, low + 0.028, 0.067, w + 0.07, 0.105, 0.45)
  strip(shade, 0, low - 0.093, 0.025, w, 0.107)
  for (let j = 0; j <= bays; j++) {
    const u = ((j - bays * 0.5) * (w - 0.17)) / bays
    bar(plaster, u, (top + low) * 0.5, 0.04, 0.176, top - low, 0.211)
    if (fancy || style === 4) {
      strip(tile, u, (top + low) * 0.5, 0.151, 0.043, top - low - 0.31)
      bar(plaster, u, top - 0.407, 0.075, 0.266, 0.169, 0.268)
    }
  }
  // Stepped parapet over the Deco bays.
  if (style === 4) {
    bar(base, 0, top - 0.023, 0.072, w * 0.55, 0.47, 0.211)
    strip(plaster, 0, top + 0.122, 0.189, w * 0.565, 0.076)
  }
}

function doorway(
  p: Painting,
  house: RowHouse,
  f: Wall,
  h: number,
  bays: number,
  front: boolean,
  shop: boolean,
) {
  const { w } = f
  const { strip, bar } = p.facade(f)
  const { scheme, frame, tile, wall: paint } = p.color
  if (shop && w < 6.95) {
    // The separate sign and display batch sits flush against this wall.
    strip(paint, 0, h * 0.5, 0, w, h)
    return
  }
  const span = w / bays
  const shopStyle = house.trading
  for (let j = 0; j < bays; j++) {
    const u = (j + 0.5 - bays * 0.5) * span
    const cell = shopStyle ? 56 + ((house.id + j * 13) % 4) : 48 + ((scheme + j * 3) % 8)
    strip(front ? white : 0xf5ebdd, u, h * 0.5, 0, span + 0.001, h + 0.001, cell)
    if (!front || shop) continue
    if (!shopStyle) {
      const gateHeight = h * 0.46
      const full = house.street === 'Koon Seng Road' || house.district === 'EMERALD HILL'
      for (const side of [-1, 1]) {
        const v = u + side * span * 0.387
        const t = u + side * span * 0.208
        bar(paint, v, gateHeight * 0.47, 0.032, 0.25 * span, gateHeight * 0.94, 0.21)
        strip(plaster, v, gateHeight * 0.508, 0.142, 0.197 * span, gateHeight * 0.59)
        strip(tile, v, gateHeight * 0.508, 0.156, 0.166 * span, gateHeight * 0.457, 61)
        bar(plaster, v, gateHeight * 0.937, 0.036, 0.279 * span, 0.132, 0.273)
        bar(paint, t, gateHeight * 0.592, 0.091, 0.391, gateHeight * 1.184, 0.353)
        strip(plaster, t, gateHeight * 0.559, 0.273, 0.314, gateHeight * 1.07)
        strip(paint, t, gateHeight * 0.559, 0.28, 0.228, gateHeight * 0.958)
        bar(plaster, t, gateHeight * 1.167, 0.06, 0.476, 0.111, 0.43)
        if (full)
          p.a.box(
            tile,
            f.x + f.c * t + f.s * 0.08,
            gateHeight * 1.293,
            f.z - f.s * t + f.c * 0.08,
            0.334,
            0.334,
            0.37,
            f.yaw,
            Math.PI / 4,
          )
      }
      if (full) {
        strip(0x403837, u, gateHeight * 0.483, 0.06, span * 0.33, gateHeight * 0.966)
        for (let n = -4; n <= 4; n++)
          strip(0x957857, u + n * span * 0.037, gateHeight * 0.49, 0.065, 0.042, gateHeight * 0.925)
      }
    } else {
      strip(frame, u, h * 0.9, 0.066, span - 0.06, 0.26)
      bar(0xd3b38c, u, 0.095, 0.045, span - 0.036, 0.165, 0.175)
      if (house.id % 3 !== 2) {
        const x = (house.id % 2 ? 0.372 : -0.372) * span + u
        bar(0xf7b546, x, 1.03, 0.08, 0.275, 0.043, 0.208)
      }
    }
  }
}

/** The physics plan supplies both the trimmed polygon and the posts.
 * Split only the obstructing sections out of the index buffer for the
 * close camera. Don't hide the floor or change collision against a post. */
function sheltered(p: Painting, home: RowHouse, arch: Passage, f: Wall, x: number, z: number) {
  const { a, color } = p
  const h = arch.clearance
  const screen = new DeckView(0)
  const { w, c, s, yaw } = f
  for (const [k, part] of arch.parts.entries()) {
    const first = a.i.length
    if (k) {
      const u = (part.x0 + part.x1) / 2 - x,
        v = (part.z0 + part.z1) / 2 - z
      a.box(color.wall, u, h * 0.5, v, 0.34, h, 0.35, yaw)
      a.box(plaster, u, h - 0.255, v, 0.52, 0.233, 0.461, yaw)
      a.box(color.tile, u, 0.12, v, 0.414, 0.24, 0.46, yaw)
      a.box(plaster, u, 1.246, v, 0.408, 0.111, 0.415, yaw)
      for (const side of [-1, 1]) {
        const plane = p.facade({ ...f, x: u, z: v })
        plane.strip(plaster, 0, 0.706, 0.18 * side, 0.261, 0.908)
        plane.strip(color.tile, 0, 0.708, 0.188 * side, 0.184, 0.793)
        // Three decorative majolica tiles on each inner reveal.
        if (k === 1) {
          const inner = p.facade({
            ...f,
            x: u,
            z: v,
            yaw: yaw + side * Math.PI * 0.5,
            c: -s * side,
            s: c * side,
          })
          inner.strip(plaster, 0, 0.697, 0.176, 0.306, 0.854)
          for (const y of [0.438, 0.707, 0.976]) inner.strip(color.tile, 0, y, 0.179, 0.23, 0.23, 60)
        }
      }
      screen.record({ x: u + x, z: v + z, a: yaw, w: 0.34, d: 0.35, lift: false }, first, a.i.length)
      continue
    }
    const loop = part.wall
    const face = area(loop) < 0 ? 1 : -1
    for (let k = 0; k < loop.length; k++) {
      const wall = streetWall(loop, k, face)
      if (wall.w < 0.001) continue
      const first = a.i.length
      const x0 = wall.x,
        z0 = wall.z
      wall.x -= x
      wall.z -= z
      const w = wall.w
      const out = (wall.x - f.x) * s + (wall.z - f.z) * c
      const front = wall.c * c + wall.s * s > 0.999 && Math.abs(out + 2.28) < 0.055
      if (front || (w > 2.73 && wall.c * c + wall.s * s < -0.8))
        doorway(p, home, wall, h, Math.max(1, Math.round(w / 6.2)), front, false)
      else {
        const { strip } = p.facade(wall)
        strip(color.wall, 0, h * 0.5, 0, w, h)
        strip(color.tile, 0, 0.258, 0.021, w, 0.516)
      }
      screen.record({ x: x0, z: z0, a: wall.yaw, w, d: 0.19, lift: false }, first, a.i.length)
    }
  }
  // The tile field is inset from the street. A border of flowers runs
  // down the edge of the walkway, interrupted only by the bays.
  const mats = Math.max(1, Math.round(w / 4))
  for (let j = 0; j < mats; j++) {
    const u = ((j + 0.5) / mats - 0.5) * w
    const out = -1.165
    p.panel(60 + (home.id % 2))
    a.add(
      wall,
      white,
      f.x + c * u + s * out,
      tileLevel,
      f.z - s * u + c * out,
      w / mats + 0.006,
      2.26,
      1,
      yaw,
      0,
      -Math.PI * 0.5,
    )
  }
  const { bar } = p.facade(f)
  bar(plaster, 0, h - 0.114, -1, w + 0.006, 0.227, 2.27)
  // A column line, bright ceiling and narrow dark trim make the depth
  // of the five-foot way legible at knee height.
  bar(color.frame, 0, h - 0.234, -0.179, w, 0.109, 0.33)
  bar(0xffedb5, 0, h - 0.252, -1.315, w * 0.373, 0.097, 0.205)
  // Short projecting signboards are easy to see from the pavement.
  // Paint each face separately so the text reads in both directions.
  const ix = Math.imul(home.id, 2654435761) >>> 0
  const signs =
    home.district === 'LITTLE INDIA'
      ? [12, 13, 14, 15, 12, 11, 3, 14]
      : home.district === 'KAMPONG GLAM'
        ? [8, 9, 10, 11, 10, 11, 0, 9]
        : home.district === 'JOO CHIAT'
          ? [0, 2, 3, 4, 6, 11, 2, 10]
          : [0, 1, 2, 3, 4, 5, 6, 7]
  const style =
    home.id === 108523
      ? 0
      : home.id === 108550
        ? 1
        : home.id === 108581
          ? 2
          : home.id === 108644
            ? 6
            : signs[(ix >>> 19) % signs.length]
  const left = ix & 2 ? 1 : -1
  const u = left * Math.min(w * 0.32, 2.6),
    q = -1.839
  const foot = Math.min(h - 0.91, 2.013)
  bar(color.shade, u, foot + 0.313, q, 0.081, 0.68, 0.663)
  bar(0xffb642, u, foot + 0.738, -1.912, 0.085, 0.052, 0.781)
  bar(color.shade, u, foot + 0.698, -1.65, 0.03, 0.126, 0.038)
  bar(color.shade, u, foot + 0.698, -2.03, 0.03, 0.126, 0.038)
  for (const side of [-1, 1]) {
    const dx = u + 0.044 * side
    p.panel(64 + style)
    a.add(
      wall,
      white,
      f.x + c * dx + s * q,
      foot + 0.32,
      f.z - s * dx + c * q,
      0.647,
      0.64,
      1,
      yaw + side * Math.PI * 0.5,
    )
  }
  // Window ledge and louvred sunbreak. Thin sections are kept flush
  // where an open door could otherwise block travel down the row.
  const v = (ix & 8 ? 1 : -1) * Math.min(1.23, w * 0.292)
  const width = Math.min(w * 0.281, 1.54)
  bar(plaster, v, 0.858, -2.202, width, 0.095, 0.205)
  bar(color.frame, v, 0.799, -2.221, width * 0.899, 0.039, 0.15)
  if (style === 0 || style === 1 || style === 6 || style === 2 || style === 11 || style === 12) {
    const tones =
      style === 0 ? [0xed514d, 0xffdd7c, 0x88d463, 0xff96ae] : [0x823934, 0xe79032, 0x39937d, 0xca4c35]
    const sign = ix & 1 ? 1 : -1
    for (let i = 0; i < 5; i++) {
      const x = v + sign * (i - 2) * width * 0.18
      const tint = tones[(i + style) % tones.length]
      const shape = style === 0 || style === 6
      const y = 0.908 + (shape ? 0 : 0.104 + 0.052 * (i % 2))
      if (shape) {
        bar(plaster, x, 0.932, -2.18, width * 0.169, 0.047, 0.178)
        bar(tint, x, 1.016, -2.18, width * 0.127, 0.126, 0.135)
        bar(i === 1 ? plaster : 0x8ad049, x, 1.046, -2.18, width * 0.13, 0.024, 0.14)
      } else {
        bar(tint, x, (y + 0.92) * 0.5, -2.18, 0.1, y - 0.92, 0.088)
        bar(plaster, x, 0.958, -2.18, 0.104, 0.052, 0.093)
        bar(0xffc74e, x, y, -2.18, 0.113, 0.03, 0.102)
      }
    }
  }
  return screen
}

export function rowBuilding(
  home: RowHouse,
  height: number,
  path: number[],
  x: number,
  z: number,
  arch?: Passage,
) {
  const result = new T.Group()
  const color = finish(home)
  const p = new Painting(color),
    a = p.a
  const points: Pt[] = []
  for (let i = 0; i < path.length; i += 2) points.push([path[i] - x, path[i + 1] - z])
  const face = area(points) < 0 ? 1 : -1
  const [first, bays] = home.elevations[0]
  const primary = streetWall(points, first, face)
  const low = arch ? arch.clearance : Math.min(3.62, height * 0.545)
  const levels = height >= 5.65
  const pitched = home.roof && color.style < 4 ? home.roof : 0
  const h = height - (pitched ? Math.min(0.415, pitched * 0.043) : 0)
  const cap = polygon(points.flat())
  a.add(cap, pitched ? color.roof : 0xebdfce, 0, h, 0)
  if (arch) a.add(cap, 0xf4e6cf, 0, low, 0)
  cap.dispose()
  for (let i = 0; i < points.length; i++) {
    const f = streetWall(points, i, face)
    if (f.w < 0.001) continue
    const primary = i === first,
      elevation = home.elevations.find((e) => e[0] === i)
    if (!elevation) {
      const { strip } = p.facade(f)
      const b = arch ? low : 0
      strip(primary ? color.wall : 0xf7ebd0, 0, (h + b) * 0.5, 0, f.w, h - b)
      if (f.w >= 3) {
        strip(plaster, 0, h - 0.15, 0.014, f.w, 0.22)
        if (!arch) strip(color.tile, 0, 0.371, 0.016, f.w, 0.742)
      }
      continue
    }
    if (levels) upper(p, home, f, low, h, elevation[1], primary)
    if (!arch) doorway(p, home, f, levels ? low : h, elevation[1], primary, !!elevation[2])
  }
  if (pitched) tiles(p, primary, h, home.roof, bays)
  else p.facade(primary).bar(plaster, 0, h, 0.09, primary.w + 0.035, 0.161, 0.464)
  const screen = arch && sheltered(p, home, arch, primary, x, z)
  const geometry = p.geo()
  const mesh = new T.Mesh(geometry, rowMaterial())
  mesh.castShadow = true
  mesh.receiveShadow = true
  result.add(mesh)
  result.position.set(x, 0, z)
  if (screen) {
    result.userData.passage = arch
    result.userData.revealPiers = screen.reveal.bind(screen, geometry)
  }
  return result
}
