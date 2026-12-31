import { Earcut } from 'three/src/extras/Earcut.js'
import { area, clamp, inPoly, type Pt } from './geo'
import { pattern } from './hdb-art'
import { Roof } from './roof-data'
import { Swatch, letters } from './roof-paint'
import { schemes } from './row-palette'
import type { Sky } from './game'
import type { Flat } from './housing'

// Positions in the snapshot grid. Keep the datums and the exact wall
// orientation shared with collision. Only the trim and roof fittings rise
// above the given height. All triangles face outwards, including the lids.
export type BlockMesh = {
  p: Float32Array
  n: Int8Array
  c: Uint8Array
  uv: Float32Array
  index: Uint16Array
}

type Panel = [left: number, bottom: number, right: number, top: number]
const swatches: Panel[] = Array.from({ length: 16 }, (_, k) => [
  512 * (k % 4) + 459,
  512 * (k >> 2) + 149,
  512 * (k % 4) + 509,
  512 * (k >> 2) + 99,
])
const glyphs: Panel[] = Array.from(letters, (_, i) => {
  const left = Math.floor(i / 12) * 512 + 456 + (i % 2) * 28
  const top = 158 + Math.floor((i % 12) / 2) * 48
  return [left + 1, top + 43, left + 27, top + 5]
})
const solid = swatches[Swatch.White]
const paper = 0xfff9e9
const white = 0xffffff
const linear = Float32Array.from({ length: 256 }, (_, i) => 255 * Math.pow(i / 255, 2.2))
const slate = [0xb6c2c6, 0xd9cdbb, 0xa9bfbe, 0xc0c2be, 0xd3d4c9]
const clay = [0xb75340, 0xd96739, 0xcc654d, 0xe28845, 0xd56037, 0xa64c37]
const paint = [0xffedca, 0xb1d6d3, 0xf2a06b, 0xe5bd86, 0x569898, 0xbeced9, 0x688eaa]
const tint = [0xfaf2df, 0xfaf8eb, 0xf6e0c7, 0xe8f5ef, 0xeff2fa, 0xfffbff, 0xfcf7ed]
const bright = [0xeedfce, 0x86b6ba, 0xaac481, 0xdf7355, 0x6593b1]
function tone(c: number, light: number) {
  return (
    (Math.min(255, ((c >> 16) & 255) * light) << 16) |
    (Math.min(255, ((c >> 8) & 255) * light) << 8) |
    Math.min(255, (c & 255) * light)
  )
}
type Side = { x: number; z: number; dx: number; dz: number; w: number }

// This scratch builder is reused across the neighbourhood. It writes a
// single small local index array for each block. No scene nodes per fitting.
export class BlockPainter {
  private p: number[] = []
  private n: number[] = []
  private c: number[] = []
  private uv: number[] = []
  private indices: number[] = []
  private corners: number[] = []
  private walls: Side[] = []
  private vertex(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    colour: number,
    u: number,
    v: number,
    light = 1,
  ) {
    this.p.push(x, y, z)
    this.n.push(nx * 127, ny * 127, nz * 127)
    this.c.push(
      linear[(colour >> 16) & 255] * light,
      linear[(colour >> 8) & 255] * light,
      linear[colour & 255] * light,
    )
    this.uv.push(u / 2048, 1 - v / 2048)
  }
  private quad(i: number) {
    this.indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
  }
  private panel(
    x: number,
    y: number,
    z: number,
    dx: number,
    dz: number,
    w: number,
    h: number,
    color: number,
    uv = solid,
    shade = 1,
  ) {
    const i = this.p.length / 3,
      [l, b, r, t] = uv
    const left = x - dx * w * 0.5,
      right = x + dx * w * 0.5,
      a = z - dz * w * 0.5,
      q = z + dz * w * 0.5
    this.vertex(left, y, a, -dz, 0, dx, color, l, b, shade)
    this.vertex(right, y, q, -dz, 0, dx, color, r, b, shade)
    this.vertex(left, y + h, a, -dz, 0, dx, color, l, t)
    this.vertex(right, y + h, q, -dz, 0, dx, color, r, t)
    this.quad(i)
  }
  private lid(
    x: number,
    y: number,
    z: number,
    dx: number,
    dz: number,
    w: number,
    len: number,
    color: number,
    swatch = Swatch.White,
  ) {
    const i = this.p.length / 3,
      [l, b, r, t] = swatches[swatch]
    const a = dx * w * 0.5,
      c = dz * w * 0.5,
      e = -dz * len * 0.5,
      f = dx * len * 0.5
    this.vertex(x - a + e, y, z - c + f, 0, 1, 0, color, l, b)
    this.vertex(x + a + e, y, z + c + f, 0, 1, 0, color, r, b)
    this.vertex(x - a - e, y, z - c - f, 0, 1, 0, color, l, t)
    this.vertex(x + a - e, y, z + c - f, 0, 1, 0, color, r, t)
    this.quad(i)
  }
  private box(
    x: number,
    y: number,
    z: number,
    dx: number,
    dz: number,
    w: number,
    len: number,
    h: number,
    colour: number,
    cap = paper,
    top = Swatch.White,
    sides = Swatch.White,
  ) {
    const tx = swatches[sides]
    this.panel(x - dz * len * 0.5, y, z + dx * len * 0.5, dx, dz, w, h, colour, tx, 0.77)
    this.panel(x + dz * len * 0.5, y, z - dx * len * 0.5, -dx, -dz, w, h, colour, tx, 0.77)
    this.panel(x + dx * w * 0.5, y, z + dz * w * 0.5, dz, -dx, len, h, colour, tx, 0.77)
    this.panel(x - dx * w * 0.5, y, z - dz * w * 0.5, -dz, dx, len, h, colour, tx, 0.77)
    this.lid(x, y + h, z, dx, dz, w, len, cap, top)
  }
  private plate(side: Side, id: string, height: number, accent: number) {
    const { x, z, dx, dz, w } = side
    const width = Math.min(0.62 * w, 2.3 * id.length, 0.53 * height)
    const h = Math.min(height * 0.24, (width * 1.45) / id.length)
    if (h < 1 || width < 2.6 || !id) return
    const y = height * 0.8 - h * 0.5
    this.panel(x - dz * 0.88, y - 0.32, z + dx * 0.88, dx, dz, width + 1.4, h + 0.64, accent)
    const unit = width / id.length
    for (let j = 0; j < id.length; j++) {
      const tile = glyphs[letters.indexOf(id[j])]
      if (!tile) continue
      const u = (j + 0.5) * unit - width * 0.5
      this.panel(x + dx * u - dz * 0.92, y, z + dz * u + dx * 0.92, dx, dz, unit + 0.01, h, white, tile)
    }
  }
  private flatTop(ring: Pt[], h: number, color: number, swatch: Swatch, side: Side) {
    const i = this.p.length / 3,
      coords = this.corners
    const { x, z, dx, dz } = side
    coords.length = 0
    let min = Infinity,
      max = -Infinity,
      near = Infinity,
      far = -Infinity
    for (const pt of ring) {
      const a = pt[0] - x,
        b = pt[1] - z
      const u = dx * a + dz * b,
        v = -dz * a + dx * b
      min = Math.min(u, min)
      max = Math.max(u, max)
      near = Math.min(v, near)
      far = Math.max(v, far)
      coords.push(pt[0], pt[1])
    }
    const [l, b, r, t] = swatches[swatch]
    const uScale = (r - l) / (max - min || 1),
      vScale = (b - t) / (far - near || 1)
    for (const p of ring) {
      const ax = p[0] - x,
        az = p[1] - z
      this.vertex(
        p[0],
        h,
        p[1],
        0,
        1,
        0,
        color,
        l + (dx * ax + dz * az - min) * uScale,
        t + (-dz * ax + dx * az - near) * vScale,
      )
    }
    if (ring.length === 4) {
      // A convex quadrilateral avoids triangulation allocations on most
      // terrace houses, with all rings normalised to negative signed area.
      const [a, b, c, d] = ring
      if (
        (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0 &&
        (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]) < 0
      ) {
        this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
        return
      }
    }
    const triangles = Earcut.triangulate(coords)
    for (let j = 0; j < triangles.length; j += 3)
      this.indices.push(i + triangles[j], i + triangles[j + 2], i + triangles[j + 1])
  }
  // Build a pitched profile on the original corners of a four-sided roof.
  // The two end faces remain vertical on gables and slope inwards on hips.
  private pitch(
    r: Pt[],
    first: number,
    h: number,
    shape: number,
    across: boolean,
    roof: number,
    wall: number,
    metal: boolean,
    shop: boolean,
  ) {
    const at = (first + (across ? 1 : 0)) % 4
    const a = r[at],
      b = r[(at + 1) % 4],
      c = r[(at + 2) % 4],
      d = r[(at + 3) % 4]
    const ex = b[0] - a[0],
      ez = b[1] - a[1],
      sx = c[0] - b[0],
      sz = c[1] - b[1]
    const w = Math.hypot(ex, ez),
      depth = Math.hypot(sx, sz)
    if (
      w < 1.8 ||
      depth < 1.8 ||
      Math.abs(ex * sx + ez * sz) > 0.32 * w * depth ||
      ex * (c[0] - d[0]) + ez * (c[1] - d[1]) < 0.48 * w * w ||
      sx * (d[0] - a[0]) + sz * (d[1] - a[1]) < 0.48 * depth * depth
    )
      return false
    const rise = Math.min(h * 0.22, shop ? 1.7 : 3.6, depth * 0.22)
    const inset = shape === Roof.Pyramid ? 0.5 : shape === Roof.Hip ? Math.min(0.42, (0.42 * depth) / w) : 0
    const t = shape === Roof.LeanTo ? 0.94 : 0.5
    const lx = a[0] + t * (d[0] - a[0]),
      lz = a[1] + t * (d[1] - a[1])
    const rx = b[0] + t * (c[0] - b[0]),
      rz = b[1] + t * (c[1] - b[1])
    const apexX = lx + (rx - lx) * inset,
      apexZ = lz + (rz - lz) * inset
    const endX = rx - (rx - lx) * inset,
      endZ = rz - (rz - lz) * inset
    const [u0, v0, u1, v1] = swatches[metal ? Swatch.Steel : Swatch.Clay]
    for (let j = 0; j < 4; j++) {
      const p = r[(at + j) % 4],
        q = r[(at + j + 1) % 4]
      const px = q[0] - p[0],
        pz = q[1] - p[1]
      const ax = j === 0 || j === 3 ? apexX : endX,
        az = j === 0 || j === 3 ? apexZ : endZ
      const bx = j === 0 ? endX : apexX,
        bz = j === 0 ? endZ : apexZ
      const nx = -pz * rise,
        nz = px * rise,
        ny = pz * (ax - p[0]) - px * (az - p[1])
      const inv = 1 / (Math.sqrt(nx * nx + nz * nz + ny * ny) || 1)
      const face = j & 1 && !inset ? wall : roof
      const i = this.p.length / 3
      this.vertex(p[0], h, p[1], nx * inv, ny * inv, nz * inv, face, u0, v0, 0.7)
      this.vertex(q[0], h, q[1], nx * inv, ny * inv, nz * inv, face, u1, v0, 0.7)
      this.vertex(ax, h + rise, az, nx * inv, ny * inv, nz * inv, face, j & 1 ? (u0 + u1) * 0.5 : u0, v1)
      this.indices.push(i, i + 1, i + 2)
      if (j % 2 === 0 && inset < 0.5) {
        this.vertex(bx, h + rise, bz, nx * inv, ny * inv, nz * inv, face, u1, v1)
        this.indices.push(i + 2, i + 1, i + 3)
      }
    }
    return true
  }

  private cylinder(x: number, y: number, z: number, r: number, h: number) {
    const top = y + h,
      sides = 8
    let a = x + r,
      b = z
    const [l, v, u, t] = swatches[Swatch.Tank]
    for (let j = 0; j < sides; j++) {
      const q = ((j + 1) * Math.PI) / 4,
        c = x + r * Math.cos(q),
        d = z + r * Math.sin(q)
      const nx = (a + c - 2 * x) / (r * 1.848),
        nz = (b + d - 2 * z) / (r * 1.848)
      const start = this.p.length / 3
      this.vertex(a, y, b, nx, 0, nz, 0xb9ccd1, l, v, 0.72)
      this.vertex(c, y, d, nx, 0, nz, 0xb9ccd1, u, v, 0.72)
      this.vertex(a, top, b, nx, 0, nz, 0xe7f1ec, l, t)
      this.vertex(c, top, d, nx, 0, nz, 0xe7f1ec, u, t)
      this.indices.push(start, start + 2, start + 1, start + 2, start + 3, start + 1)
      a = c
      b = d
    }
    const i = this.p.length / 3
    for (let j = 0; j < sides; j++) {
      const q = (j * Math.PI) / 4
      this.vertex(x + r * Math.cos(q), top, z + r * Math.sin(q), 0, 1, 0, 0x91a6ae, solid[0], solid[1])
      if (j >= 2) this.indices.push(i, i + j, i + j - 1)
    }
  }

  // Courtyards and U-shaped blocks can leave the centre of the extent
  // outside the roof. Test the corners and midpoints on an inset pad,
  // and reject any edge crossing it before adding machinery.
  private fits(ring: Pt[], x: number, z: number, dx: number, dz: number, w: number, d: number) {
    if (!inPoly(x, z, ring)) return false
    const u = w * 0.5 + 0.25,
      v = d * 0.5 + 0.25
    let a = ring[ring.length - 1][0] - x,
      b = ring[ring.length - 1][1] - z
    let p = dx * a + dz * b,
      q = -dz * a + dx * b
    for (let i = 0; i < ring.length; i++) {
      a = ring[i][0] - x
      b = ring[i][1] - z
      const r = dx * a + dz * b,
        s = -dz * a + dx * b
      if (
        Math.min(p, r) < u &&
        Math.max(p, r) > -u &&
        Math.min(q, s) < v &&
        Math.max(q, s) > -v &&
        Math.abs(p * s - q * r) < u * Math.abs(s - q) + v * Math.abs(r - p)
      )
        return false
      p = r
      q = s
    }
    return true
  }

  private plant(
    ring: Pt[],
    h: number,
    k: number,
    id: number,
    flags: number,
    colour: number,
    accent: number,
    era: number,
  ) {
    const office = k >= 8 && k <= 10,
      hdb = k >= 4 && k <= 6,
      old = k === 7
    const large = office || k === 11 || k === 13 || k === 14
    const apartment = hdb || old || k === 12
    const roofY = h + 0.03
    let count = 0,
      lastX = 0,
      lastZ = 0
    const garden = flags & Roof.Green
    const equipment = flags & (Roof.Pool | Roof.Solar | Roof.Pitch)
    for (let j = 0; j < Math.min(this.walls.length, 7); j++) {
      const { x, z, dx, dz, w } = this.walls[j]
      if (w < 6 || (count && w < 27)) break
      const split = w > 40 ? 2 : 1
      for (let part = 0; part < split; part++) {
        const along = (part - 0.5 * (split - 1)) * w * 0.48
        const span = Math.min(w * 0.62, large ? 18 : old ? 6.8 : 11),
          depth = Math.min(large ? 11 : 7.4, span * 0.72)
        for (let attempt = 0; attempt < 2; attempt++) {
          const bw = span * (attempt ? 0.66 : 1),
            bd = depth * (attempt ? 0.63 : 1)
          const inset = bd * 0.6 + (attempt ? 1 : 2.3)
          const ax = x + dx * along + dz * inset,
            az = z + dz * along - dx * inset
          if (count && (ax - lastX) ** 2 + (az - lastZ) ** 2 < (bw + 8) ** 2) continue
          if (!this.fits(ring, ax, az, dx, dz, bw, bd)) continue
          const off = bd * 0.09
          this.lid(ax + off * 0.6, roofY, az + off * 0.33, dx, dz, bw * 0.99, bd * 0.98, tone(colour, 0.73))
          const y = h + 0.05
          if ((equipment && !count) || (count && (id % 3 !== 0 || k === 11)) || k === 13 || k === 11) {
            const tile =
              flags & Roof.Pool
                ? Swatch.Pool
                : flags & Roof.Pitch
                  ? Swatch.Pitch
                  : k === 11 && id % 3 === 2 && !equipment
                    ? Swatch.Skylight
                    : Swatch.Solar
            this.box(
              ax,
              y,
              az,
              dx,
              dz,
              bw * 0.86,
              bd * 0.82,
              tile === Swatch.Solar ? 0.58 : 0.34,
              0x97a9af,
              white,
              tile,
            )
          } else if (office || k === 12) {
            const high = clamp(h * 0.049, 1.3, 5.4)
            this.box(
              ax,
              y,
              az,
              dx,
              dz,
              bw * 0.87,
              bd * 0.83,
              high,
              white,
              0xc6d5d3,
              Swatch.Slab,
              Swatch.Louvres,
            )
            if (h > 38) {
              this.box(ax, y + high, az, dx, dz, bw * 0.66, bd * 0.66, high * 0.37, accent, 0xe7efee)
              const size = bd * 0.54
              for (const s of [-1, 1]) {
                const u = bw * s * 0.152
                this.lid(
                  ax + u * dx,
                  y + high * 1.37 + 0.035,
                  az + u * dz,
                  dx,
                  dz,
                  bw * 0.25,
                  size,
                  white,
                  Swatch.Fan,
                )
              }
            }
          } else if (garden) {
            this.box(ax, y, az, dx, dz, bw * 0.86, bd * 0.83, 0.7, 0xb8c58b, white, Swatch.Lawn)
          } else if (apartment) {
            const high = old ? 1.75 : Math.min(3.4, h * 0.092)
            this.box(ax, y, az, dx, dz, bw * 0.86, bd * 0.84, high, paper, old ? 0x528d81 : accent)
            if (hdb && era < 1988 && !count && bw > 7.8) {
              for (const s of [-1, 1]) {
                const u = bw * s * 0.187
                this.cylinder(ax + u * dx, y + high, az + u * dz, 0.147 * bw, 1.95)
              }
            } else if (!old || id % 3 === 0) {
              this.box(
                ax,
                y + high,
                az,
                dx,
                dz,
                bw * 0.62,
                bd * 0.59,
                old ? 0.89 : 2.08,
                white,
                0xa5b9c1,
                Swatch.Slab,
                Swatch.Tank,
              )
            }
          } else {
            this.box(
              ax,
              y,
              az,
              dx,
              dz,
              bw * 0.83,
              bd * 0.8,
              Math.min(h * 0.12, 2.64),
              paper,
              paper,
              Swatch.Slab,
            )
            this.lid(
              ax,
              y + Math.min(h * 0.12, 2.64) + 0.04,
              az,
              dx,
              dz,
              bw * 0.61,
              bd * 0.63,
              white,
              Swatch.Louvres,
            )
          }
          count++
          if (count === 2 || w < 30) return
          lastX = ax
          lastZ = az
          break
        }
      }
    }
  }

  paint(
    id: number,
    sky: Sky,
    points: Pt[],
    home?: Flat,
    row = 0,
    flags = 0,
    roofHue = -1,
    wallHue = -1,
  ): BlockMesh | undefined {
    if (points.length < 3 || points.length > 512) return
    const A = area(points)
    if (Math.abs(A) < 3) return
    const ring = A > 0 ? points.slice().reverse() : points
    const [, , , , h, , , , base = 0] = sky
    const k = row ? 15 : base
    const n = Math.imul(id, 2654435761) >>> 11
    const hdb = k >= 4 && k <= 6,
      office = k >= 8 && k <= 10,
      house = k >= 1 && k <= 3
    const shop = k === 15,
      old = k === 7,
      industrial = k === 11
    const school = k === 14 || !!(flags & (Roof.Hospital | Roof.Campus))
    const estate = hdb || k === 13 || !!(flags & Roof.Estate)
    const design = pattern(hdb && h > 64 ? 'hdb-new' : 'hdb-slab', id, home)
    const storeys =
      home?.[4] || Math.max(1, Math.round(h / (shop ? 4.15 : office ? 3.86 : industrial ? 4.8 : 3.15)))
    const kind = hdb ? (design.era >= 2000 ? 5 : 4 + (design.scheme % 3)) : school ? 14 : k
    if (design.roof !== undefined && roofHue < 0) roofHue = design.roof
    const tintColor = old
      ? white
      : wallHue >= 0
        ? wallHue
        : row
          ? schemes[row - 1][0]
          : hdb
            ? design.base
            : tint[n % 7]
    const accent = old
      ? 0x478978
      : estate
        ? design.accent
        : school
          ? flags & Roof.Hospital
            ? 0x45899c
            : 0xd76c55
          : office
            ? [0x93b2ca, 0x617e8e, 0x335576][k - 8]
            : paint[n % 7]
    const shape =
      flags & Roof.Shape ||
      (flags & (Roof.Green | Roof.Solar | Roof.Pitch | Roof.Pool)
        ? Roof.Flat
        : shop
          ? Roof.Gable
          : house
            ? k === 2
              ? Roof.Hip
              : Roof.Gable
            : flags & Roof.Clay
              ? Roof.Hip
              : Roof.Flat)
    const pitched = shape > Roof.Flat
    const metal = !!(flags & Roof.Metal) || industrial
    const green = !!(flags & Roof.Green)
    const roof = green
      ? white
      : roofHue >= 0
        ? roofHue === 0xff3333
          ? clay[n % clay.length]
          : roofHue
        : old
          ? 0xe1ddd0
          : metal
            ? 0x93b2c7
            : pitched
              ? k === 2 && !shop
                ? 0x607589
                : clay[n % clay.length]
              : slate[n % 5]
    const sw = green
      ? Swatch.Lawn
      : k === 13
        ? Swatch.Parking
        : metal
          ? Swatch.Steel
          : pitched
            ? Swatch.Tile
            : Swatch.Slab
    this.p.length = this.n.length = this.c.length = this.uv.length = this.indices.length = 0
    this.walls.length = 0
    let widest = 0,
      first = 0
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i],
        b = ring[(i + 1) % ring.length]
      const vx = b[0] - a[0],
        vz = b[1] - a[1]
      const w = Math.sqrt(vx * vx + vz * vz)
      if (w < 0.025) continue
      const dx = vx / w,
        dz = vz / w
      const x = (a[0] + b[0]) * 0.5,
        z = (a[1] + b[1]) * 0.5
      if (w > widest) {
        widest = w
        first = i
      }
      const side = { x, z, dx, dz, w }
      this.walls.push(side)
      if (w < 1.58 && !office && !old) {
        this.panel(x, 0, z, dx, dz, w, h, estate ? (i % 3 === 0 ? design.trim : accent) : paper, solid, 0.59)
        continue
      }
      const bayWidth = shop ? 4.7 : office ? 3.18 : house ? 4.12 : 4.26
      const bays = clamp(Math.round(w / bayWidth), 1, 16)
      const shift = (n + i * 3) % (17 - bays)
      const left = (kind % 4) * 512 + 4 + shift * 28
      const top = (kind >> 2) * 512
      let floor = 0
      while (floor < storeys) {
        const base = floor ? 1 : 0,
          rows = Math.min(storeys - floor, 21 - base)
        const y = (h * floor) / storeys
        const color = !office && !shop && w < 3.1 && h > 16 && i % 3 === 0 ? accent : tintColor
        const bottom = top + 509 - 20 * base
        this.panel(
          x,
          y,
          z,
          dx,
          dz,
          w,
          (h * rows) / storeys,
          color,
          [left, bottom, left + bays * 28, bottom - 20 * rows + 1],
          floor ? 0.93 : 0.65,
        )
        floor += rows
      }
    }
    if (!this.walls.length) return
    this.walls.sort((a, b) => b.w - a.w)
    const major = this.walls[0]
    const across =
      !!(flags & Roof.Across) ||
      shop ||
      (house && !(flags & Roof.Shape) && widest > 1.8 * Math.min(sky[5], sky[6]))
    const tent =
      pitched && ring.length === 4 && this.pitch(ring, first, h, shape, across, roof, tintColor, metal, shop)
    if (!tent) {
      this.flatTop(ring, h, roof, sw, major)
      if (!pitched && h >= 6 && Math.abs(A) > 94) this.plant(ring, h, k, id, flags, roof, accent, design.era)
    }

    // A few broad silhouettes matter more than hundreds of individual
    // balcony rails at this scale. Accent the ends and deep gallery bands.
    if (!house && !shop && h > 5.5) {
      let plates = 0
      let end: Side | undefined
      for (let j = 0; j < Math.min(this.walls.length, 10); j++) {
        const side = this.walls[j],
          { x, z, dx, dz, w } = side
        if (w < 5.3) break
        const transverse = Math.abs(dx * major.dx + dz * major.dz) < 0.54
        if (!end && transverse) end = side
        if (!tent) {
          const offset = old ? 0.23 : 0.11
          const lip = h > 36 ? 0.88 : 0.43
          const tint = old || hdb ? accent : office ? [0x94b6ba, 0xccdee1, 0x9bb3c4][k - 8] : paper
          this.panel(x - dz * offset, h - lip, z + dx * offset, dx, dz, w, lip, tint)
          this.lid(x + dz * 0.25, h + 0.038, z - dx * 0.25, dx, dz, w, 0.62, paper)
        }
        if (old && w > 8) {
          for (let floor = 1; floor < storeys; floor++) {
            this.panel(x - dz * 0.22, (h * floor) / storeys - 0.31, z + dx * 0.22, dx, dz, w, 0.38, 0x599889)
          }
        } else if (hdb || (estate && !school && k !== 13)) {
          if (w > 9 && j < 4) {
            const u = w * (0.27 - (n % 4) * 0.181)
            const bw = Math.min(3.1, w * 0.18)
            const height = Math.min(h + 0.9, h * 1.04)
            this.box(
              x + dx * u - dz * 0.15,
              0,
              z + dz * u + dx * 0.15,
              dx,
              dz,
              bw,
              1.26,
              height,
              accent,
              paper,
            )
            if (h > 15 && !transverse) {
              const step = h / storeys
              for (let f = 2; f < storeys; f += 5) {
                this.panel(
                  x + dx * u - dz * 0.82,
                  step * f,
                  z + dz * u + dx * 0.82,
                  dx,
                  dz,
                  bw * 0.58,
                  step * 0.42,
                  0x395468,
                )
              }
            }
          }
          if (!plates && home && w > 12) {
            this.plate(side, home[1], h, accent)
            plates++
          }
        } else if (office || k === 12) {
          if (w > 11 && j < 5) {
            const fins = office ? (k === 9 ? 4 : 2) : n % 3 === 0 ? 3 : 2
            const cap = office ? 0xcbd8da : bright[n % 5]
            for (let f = 0; f < fins; f++) {
              const u = w * ((0.9 * f) / (fins - 1) - 0.45)
              const span = Math.min(1.24, w * 0.037)
              this.panel(x + dx * u - dz * 0.13, 0, z + dz * u + dx * 0.13, dx, dz, span, h, cap, solid, 0.76)
            }
            if (storeys > 9 && (office || n % 3 === 1)) {
              const y = (Math.round(0.59 * storeys) / storeys) * h
              this.panel(
                x - dz * 0.17,
                y,
                z + dx * 0.17,
                dx,
                dz,
                w,
                (h / storeys) * 0.87,
                office ? white : 0xabdbcf,
                swatches[Swatch.Balcony],
              )
            }
          }
        } else if ((school || k === 13) && j < 4) {
          this.panel(x - dz * 0.12, h * 0.6, z + dx * 0.12, dx, dz, w, Math.min(1.18, h * 0.077), accent)
        }
      }
      if (home && end && end.w > 5.8) this.plate(end, home[1], h, accent)
    }
    if (!this.p.length || this.p.length / 3 > 65534) return
    return {
      p: Float32Array.from(this.p),
      n: Int8Array.from(this.n),
      uv: Float32Array.from(this.uv),
      c: Uint8Array.from(this.c),
      index: Uint16Array.from(this.indices),
    }
  }
}
