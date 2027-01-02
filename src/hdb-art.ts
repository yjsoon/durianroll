import * as T from 'three'
import { Art, cream, ink, polygon, white } from './art'
import { area, clamp, hash, inPoly, mulberry, type Pt } from './geo'
import { deckArt } from './deck-art'
import { soffit, type VoidDeck } from './void-deck'
import type { Flat } from './housing'
import { addBlockPlate, type GableNumber } from './block-plate'
import { festive } from './festive'
import { bays, panel, strips, solidU, solidV, flatWindows } from './hdb-windows'
import { landing, precinct } from './swarm/block-stories'

// The footprints and storey records are mapped. Local paint schemes, wings,
// lift cores, drying racks and roof equipment are artistic interpretations.
// Neighbours from the same building programme share their base palette.
const pastel = [
  [0xfaf0d8, 0xdb7049, 0xf4a950],
  [0xfff6dd, 0x278e87, 0xa9cf72],
  [0xfaf1e5, 0xc15c4e, 0xe49a82],
  [0xfffff1, 0x498ca8, 0x9bc5c6],
  [0xfff6e7, 0x8c77a5, 0xd89a91],
  [0xffffe8, 0xe19a3f, 0xe45741],
  [0xfafff4, 0x248898, 0x79c7bc],
]
const tower = [
  [0xf2f5ed, 0x547986, 0x8ac097],
  [0xfff7e6, 0x916351, 0xf3a142],
  [0xf4f9f4, 0x455b76, 0x8cb4bc],
  [0xf2f0e8, 0x526872, 0xd66f4f],
  [0xfffffa, 0x797073, 0xbccc68],
]
const clothes = [0xf04443, 0xffb828, 0x2070cd, 0xf9ede1, 0xff97a1, 0x3ccac3, 0xad95dc, 0xfffdeb, 0x143d67]
const wallColor = new T.Color()
type Side = { x: number; z: number; w: number; a: number; c: number; s: number }
type Pattern = {
  base: number
  accent: number
  trim: number
  era: number
  point: boolean
  parking: boolean
  scheme: number
  roof?: number
}
export function pattern(type: string, id: number, home?: Flat): Pattern {
  const era = home?.[5] ?? (type === 'hdb-new' ? 2014 : 1986)
  const palette = era >= 2000 ? tower : pastel
  const mix = home ? hash(home[2] + ' ' + Math.floor(era / 6) + ' ' + Math.floor(parseInt(home[1]) / 45)) : id
  const [base, accent, trim] = palette[mix % palette.length]
  return {
    base,
    accent,
    trim,
    ...precinct(home),
    era,
    point: type === 'hdb-point',
    parking: type === 'carpark',
    scheme: (mix >>> 6) % 6,
  }
}

// All edges face outward. Sorting by length prevents a complicated survey
// perimeter (sometimes hundreds of short returns) dominating the work.
function edges(r: Pt[]) {
  const right = area(r) < 0
  const walls: Side[] = []
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const ax = r[j][0],
      az = r[j][1],
      bx = r[i][0],
      bz = r[i][1]
    const w = Math.hypot(bx - ax, bz - az)
    if (w < 0.001) continue
    const c = (right ? bx - ax : ax - bx) / w,
      s = (right ? az - bz : bz - az) / w
    walls.push({ x: (ax + bx) * 0.5, z: (az + bz) * 0.5, w, c, s, a: Math.atan2(s, c) })
  }
  return walls.sort((a, b) => b.w - a.w)
}
function rooftop(b: Art, p: Pattern, r: Pt[], sides: Side[], h: number, id: number) {
  if (h < 7) return
  // Require an inset pad inside the roof. A bbox centre often lies in
  // mid-air, especially in the courtyard of U-shaped blocks.
  let count = 0
  for (let i = 0; i < Math.min(sides.length, 8); i++) {
    const { x, z, w, a, c, s } = sides[i]
    if (w < 9) break
    for (let v = 0; v < (w > 51 ? 2 : 1); v++) {
      const along = w > 51 ? (v - 0.5) * w * 0.5 : 0
      const px = x + c * along - s * 4.73,
        pz = z - s * along - c * 4.73
      let fits = true
      for (const dx of [-3.33, 0, 3.33])
        for (const dz of [-2.9, 0, 2.9]) {
          if (!inPoly(px + c * dx + s * dz, pz - s * dx + c * dz, r)) fits = false
        }
      if (!fits || (count && w < 35)) continue
      if (p.parking || count) {
        b.box(0x96a6a8, px, h + 0.2, pz, 6, 0.437, 4.8, a)
        for (let row = -1; row <= 1; row++)
          for (let column = -2; column <= 2; column++) {
            const u = column * 1.13,
              q = row * 1.47
            b.ground(
              (row + column) % 2 ? 0x44647e : 0x39546f,
              px + c * u + s * q,
              h + 0.621,
              pz - s * u + c * q,
              1.042,
              1.389,
              a,
              0.19,
            )
          }
      } else {
        const modern = p.era > 2001
        const face = modern ? p.accent : p.base,
          cap = modern ? p.base : p.accent
        b.box(face, px, h + 1.24, pz, 5.49, 2.54, 4.52, a)
        b.box(cap, px, h + 2.52, pz, 5.97, 0.316, 4.99, a)
        b.box(0x87999e, px + s * 2.29, h + 1.32, pz + c * 2.29, 2.8, 1.41, 0.16, a)
        for (let k = 0; k < 4; k++)
          b.box(white, px + s * 2.42, h + 0.83 + 0.31 * k, pz + c * 2.42, 2.844, 0.156, 0.23, a)
        for (const dir of [-1, 1]) {
          const dx = px + c * dir * 1.34,
            dz = pz - s * dir * 1.34
          if (modern) {
            b.box(0x9cb3bf, dx, h + 3.66, dz, 2.55, 2.09, 3.81, a)
            b.box(0x506775, dx, h + 4.7, dz, 2.601, 0.15, 3.985, a)
          } else {
            b.cyl(id % 2 ? 0x97b7c9 : 0xc5ccca, dx, h + 3.65, dz, 2.532, 1.966)
            b.cyl(0x718a91, dx, h + 4.68, dz, 2.641, 0.17)
          }
        }
      }
      if (++count === 2) return
    }
  }
}
function wallKit(b: Art, f: Side) {
  const { x, z, a, c, s } = f
  // Flat bands meet the wall, and tall fins meet the roof and base
  // plinth. Only emit the faces that can actually be seen. A freestanding
  // element (e.g. a planter) still needs its ends and top.
  function box(col: number, u: number, y: number, q: number, w: number, h: number, d: number) {
    const front = q + d / 2
    patch(col, u, y, front, w, h)
    const thick = Math.min(d, front)
    if (q > d / 2 + 0.01) patch(col, u, y, q - d / 2, w, h, Math.PI)
    if (h > 0.2 || w < 0.45) {
      for (const sign of [-1, 1])
        patch(col, u + w * 0.5 * sign, y, front - 0.5 * thick, thick, h, (sign * Math.PI) / 2)
    }
    if (h < 3 || w > h) {
      const px = x + c * u + s * (front - 0.5 * thick),
        pz = z - s * u + c * (front - 0.5 * thick)
      b.ground(col, px, y + h / 2, pz, w, thick, a)
      if (h > 0.27 || d > 0.81) b.ground(col, px, y - h / 2, pz, w, thick, a)
    }
  }
  // A flat double-sided quad is enough for a small towel or a painted band.
  function patch(col: number, u: number, y: number, q: number, width: number, height: number, turn = 0) {
    const i = b.p.length / 3
    const sn = Math.sin(a + turn),
      cs = Math.cos(a + turn)
    const cx = x + c * u + s * q,
      cz = z - s * u + c * q
    wallColor.set(col)
    for (let j = 0; j < 4; j++) {
      const du = ((j % 2) - 0.5) * width
      b.p.push(cx + du * cs, y + (j < 2 ? -0.5 : 0.5) * height, cz - du * sn)
      b.n.push(sn, 0, cs)
      b.c.push(wallColor.r, wallColor.g, wallColor.b)
    }
    b.i.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
  }
  return { box, patch }
}

type WallKit = ReturnType<typeof wallKit>
function drying(kit: WallKit, u: number, y: number, p: Pattern, k: number) {
  const { box, patch } = kit
  // Old bamboo poles project perpendicular to the window. A separate
  // short rack against the facade is used for modern service yards.
  const traditional = p.era < 2000
  const span = traditional ? 1.92 : 0.96
  box(0x566d74, u, y - 0.084, 0.35, 2.21, 0.098, 0.171)
  for (let j = 0; j < 3; j++) {
    const dx = u + (j - 1) * 0.826
    box(j === 0 ? 0xe59249 : j === 1 ? 0x508690 : 0x90b08c, dx, y, span * 0.5, 0.065, 0.065, span)
    const turn = -1.25 + 0.113 * (j - 1)
    const shade = clothes[(k + 3 * j) % clothes.length]
    const v = span - 0.429
    const shirt = (k + j) % 3 !== 0
    patch(shade, dx, y - 0.344, v, shirt ? 0.491 : 0.669, 0.729, turn)
    if (shirt) {
      patch(shade, dx, y - 0.106, v, 0.742, 0.224, turn)
      patch(cream, dx + 0.014, y - 0.12, v - 0.005, 0.169, 0.059, turn)
    } else for (const dy of [0.483, 0.601]) patch(white, dx + 0.021, y - dy, v - 0.007, 0.664, 0.051, turn)
    if (traditional && j % 2 === 0)
      patch(clothes[(k + j + 2) % clothes.length], dx, y - 0.283, 0.72, 0.516, 0.574, turn)
  }
}
function garden(kit: WallKit, u: number, y: number, k: number) {
  const { box, patch } = kit
  box(0xe48c59, u, y, 0.479, 1.76, 0.346, 0.428)
  box(0xffce92, u, y + 0.174, 0.482, 1.82, 0.096, 0.489)
  for (let j = 0; j < 6; j++) {
    const t = (k + j) % 5
    const dx = u - 0.735 + 0.307 * j
    patch(
      [0x4ba449, 0x2b825b, 0x72ba42, 0x95c747, 0x337653][t],
      dx,
      y + 0.309 + t * 0.059,
      0.512 + (t % 3) * 0.049,
      0.376,
      0.31 + t * 0.119,
      t % 2 ? 0.249 : -0.32,
    )
    if (k % 3 === 1) patch(j % 2 ? 0xff91b5 : 0xe74775, dx, y + 0.354 + t * 0.096, 0.686, 0.16, 0.153)
  }
}
// An air-con compressor on its ledge, under the window beside the laundry.
function cooler(kit: WallKit, u: number, y: number) {
  const { box, patch } = kit
  box(0xcfd3cb, u, y, 0.26, 1.02, 0.07, 0.52)
  box(0xf3f1e6, u, y + 0.32, 0.18, 0.8, 0.56, 0.36)
  patch(0x5c6f78, u - 0.13, y + 0.32, 0.37, 0.4, 0.4)
}
function ledges(
  kit: WallKit,
  p: Pattern,
  n: number,
  w: number,
  bottom: number,
  step: number,
  corridor: boolean,
  stair: boolean,
  front: boolean,
) {
  const { box, patch } = kit
  const { accent, trim, base } = p,
    h = n * step,
    top = bottom + h
  const modern = p.era >= 2000
  const thick = modern ? 0.403 : 0.255
  box(accent, 0, top - 0.073, 0.033, w + 0.158, 0.402, 0.788)
  box(base, 0, top + 0.141, 0.062, w + 0.191, 0.138, 0.878)
  if (n < 1) return
  if (stair) {
    for (const sign of [-1, 1]) box(accent, (w / 2 - 0.28) * sign, bottom + h / 2, 0.084, 0.517, h, 0.531)
    if (w > 6.7) patch(trim, -w / 2 + 0.972, bottom + h / 2, 0.178, 0.931, h)
    return
  }
  const cadence = modern ? (p.scheme % 3) + 3 : corridor || p.parking ? 1 : p.point ? 2 : 4
  for (let j = 0; j < n; j += cadence) {
    const y = bottom + step * j
    if (corridor || p.parking) {
      patch(j % 4 === 1 ? trim : base, 0, y + 0.398, 0.031, w, 0.615)
      patch(j % 4 === 0 ? accent : white, 0, y + 0.711, 0.053, w + 0.044, 0.132)
    }
    // State flags hang from every other parapet on alternate corridors,
    // clear of the slab edge so they show from the street below.
    if (festive && corridor && j && (j + p.scheme) % 2 === 0)
      for (let u = 3.1 - w / 2 + (j % 4 < 2 ? 0 : 3.09); u < w / 2 - 1; u += 6.18) {
        patch(0xe2313c, u, y + 0.565, 0.395, 0.93, 0.31)
        patch(0xffffff, u, y + 0.255, 0.395, 0.93, 0.31)
        patch(0xffffff, u - 0.27, y + 0.575, 0.405, 0.2, 0.16)
        patch(0x9aa7a8, u, y + 0.09, 0.395, 0.93, 0.025)
      }
    if (j === 0) continue
    box(j % 2 || modern ? base : trim, 0, y, 0.109, w + 0.068, thick, modern ? 0.836 : 0.554)
  }
  const count = Math.max(1, Math.round(w / (modern ? 9.1 : p.point ? 8.6 : 22)))
  for (let j = 0; j <= count; j++) {
    const u = (j / count - 0.5) * (w - 0.331)
    const pilaster = modern && (j + p.scheme) % 3 === 1
    const size = pilaster ? 1.081 : p.point ? 0.751 : 0.375
    box(j % 2 === 0 || pilaster ? accent : base, u, bottom + h / 2, 0.061, size, h, modern ? 0.851 : 0.493)
    if (pilaster) box(trim, u, bottom + h / 2, 0.493, 0.28, h, 0.071)
  }
  if (w > 17 && (corridor || p.parking || p.point)) {
    const core = (p.scheme % 2 ? 1 : -1) * w * 0.263
    // Projecting lift stack, with a coloured rain cap and slot windows.
    box(accent, core, bottom + h / 2 + 0.255, 0.278, 2.522, h + 0.503, 0.989)
    box(trim, core, top + 0.478, 0.36, 2.84, 0.386, 1.139)
    for (let j = 0; j < n; j++) {
      patch(p.parking ? 0x435563 : ink, core, bottom + (j + 0.52) * step, 0.78, 1.139, step * 0.505)
      patch(white, core, bottom + (j + 0.385) * step, 0.796, 1.174, 0.084)
    }
    for (const side of [-1, 1])
      box(base, core + side * 1.171, bottom + h / 2 + 0.174, 0.734, 0.264, h + 0.391, 0.249)
  }
  if (modern && front && n >= 10 && w > 9) {
    const u = (p.scheme % 2 ? 1 : -1) * (w * 0.5 - 1.8)
    box(accent, u, bottom + h / 2 + 0.771, 0.221, 1.71, h + 1.704, 0.858)
    box(white, u, top + 1.543, 0.265, 2.041, 0.254, 1.062)
    for (let j = 1; j < n; j += 3) patch(trim, u, bottom + (j + 0.5) * step, 0.667, 1.728, step)
  }
}

export function estateBlock(
  height: number,
  type: string,
  id: number,
  r: number[],
  x: number,
  z: number,
  home?: Flat,
  open?: VoidDeck,
  wallTint?: number | null,
  roofTint?: number | null,
) {
  const g = new T.Group(),
    walls = new Art(),
    b = new Art()
  const flat = r.map((v, i) => v - (i % 2 ? z : x))
  const path: Pt[] = []
  for (let j = 0; j < flat.length; j += 2) path.push([flat[j], flat[j + 1]])
  const p = pattern(type, id, home)
  if (wallTint) p.base = wallTint
  const { base, accent, trim, parking } = p
  const sides = edges(path),
    main = sides[0]
  const h = Math.max(height, open ? soffit + 0.245 : 2)
  const floors = clamp(home?.[4] ?? Math.round(h / (parking ? 3 : 3.25)), 1, 60)
  const bottom = open ? soffit : Math.min(h, 3.135)
  const n = h === bottom ? 0 : Math.max(1, floors - 1)
  const step = n ? (h - bottom) / n : 0
  const seed = mulberry(id * 173 + 467)
  const roof = polygon(flat)
  b.add(roof, roofTint ?? p.roof ?? (parking ? 0x99a8ac : 0xd9d8c6), 0, h, 0)
  if (open) {
    b.add(roof, 0xe3ded2, 0, soffit, 0)
    b.add(roof, 0xc9c4b4, 0, 0.068, 0)
  }
  roof.dispose()
  const uv: number[] = []
  let end: GableNumber | undefined = open && landing(b, open, x, z, h, bottom, step)
  const modern = p.era >= 2000
  const gable =
    !end && !parking && home && h >= 9
      ? (sides.find((t) => t.w >= 7 && t.w < 24 && Math.abs(t.c * main.c + t.s * main.s) < 0.35) ??
        sides.find((t) => t.w >= 6))
      : undefined
  let racks = 0
  const maxRacks = p.era < 2000 ? 7 : 4
  for (let i = 0; i < sides.length; i++) {
    const f = sides[i],
      { c, s, w } = f
    const alignment = c * main.c + s * main.s
    const front = i < 4
    const major = w >= 6 && i < 9
    const stair =
      !parking && (w < 4.84 || (w <= 16 && Math.abs(alignment) < 0.24 && !p.point && p.era < 1997))
    const corridor = !parking && !p.point && !modern && !stair && alignment > 0.6
    const kind = parking
      ? panel.parked
      : stair
        ? w >= 9
          ? panel.gable
          : w >= 3
            ? panel.stairs
            : panel.vents
        : corridor
          ? panel.corridor
          : modern
            ? p.scheme === 1 && i % 2
              ? panel.ribbon
              : panel.tall
            : p.point || p.era >= 1990
              ? panel.casement
              : panel.kitchen
    const count = Math.max(
      1,
      Math.round(w / (parking ? 3.92 : stair ? 10 : corridor ? 3.09 : modern ? 3.56 : 3.31)),
    )
    const vary = kind <= panel.tall
    const kit = wallKit(b, f)
    const ax = f.x - (c * w) / 2,
      az = f.z + (s * w) / 2,
      bx = f.x + (c * w) / 2,
      bz = f.z - (s * w) / 2
    function row(color: number, lo: number, hi: number, k: number, offset: number, cols = count) {
      const idx = walls.p.length / 3
      walls.p.push(ax, lo, az, bx, lo, bz, ax, hi, az, bx, hi, bz)
      walls.i.push(idx, idx + 1, idx + 2, idx + 2, idx + 1, idx + 3)
      wallColor.set(color)
      for (let j = 0; j < 4; j++) {
        walls.n.push(s, 0, c)
        walls.c.push(wallColor.r, wallColor.g, wallColor.b)
      }
      if (k < 0) for (let j = 0; j < 4; j++) uv.push(solidU, solidV)
      else {
        const u = offset / bays,
          v = 1 - (k + 0.925) / strips,
          u1 = u + cols / bays,
          v1 = 1 - (k + 0.065) / strips
        uv.push(u, v, u1, v, u, v1, u1, v1)
      }
    }
    if (!open)
      row(
        base,
        0,
        bottom,
        w < 1.6 ? -1 : parking ? panel.gantry : panel.services,
        i % 8,
        Math.max(1, Math.round(w / 4.31)),
      )
    if (n && (w < 2.56 || (i >= 26 && w < 4.38) || i >= 54)) row(w < 0.99 ? accent : base, bottom, h, -1, 0)
    else
      for (let j = 0; j < n; j++) {
        const tint =
          stair && w < 6 ? (i % 3 ? trim : base) : modern && i % 4 === 3 && j % 8 === 6 ? trim : base
        row(
          tint,
          bottom + j * step,
          bottom + (j + 1) * step,
          kind + (vary && seed() > 0.5 ? 1 : 0),
          Math.floor(seed() * 8),
        )
      }
    if (w < 2) continue
    if (w >= 3.8 && h > 4.8 && i < 24) {
      kit.box(accent, 0, bottom + 0.086, 0.052, w + 0.026, 0.287, 1.208)
      if (!open && major)
        for (let j = 0, m = Math.round(w / 5.8); j <= m; j++) {
          kit.box(base, (j / Math.max(1, m) - 0.5) * (w - 0.308), bottom / 2, 0.061, 0.442, bottom, 0.368)
        }
    }
    if (major) ledges(kit, p, n, w, bottom, step, corridor, stair, front)
    else if (w > 3.5 && i < 29) kit.box(accent, 0, h - 0.087, 0, w, 0.238, 0.555)
    if (f === gable && home) {
      const width = Math.min(5.761, w * 0.826)
      const u = stair ? 0 : (p.scheme % 2 ? 1 : -1) * (w / 2 - width * 0.5 - 0.693)
      const y = Math.min(h - 1.95, Math.max(7.312, h * 0.656))
      end = { x: f.x + c * u + s * 0.98, y, z: f.z - s * u + c * 0.98, yaw: f.a, width, accent }
      kit.box(cream, u, y, 0.547, width + 0.197, width * 0.396 + 0.201, 0.834)
    }
    if (stair || !major || parking || n < 2 || step < 1.8) continue
    const across = clamp(Math.round(w / 11.3), 1, 7)
    for (let j = 0; j < across && racks < maxRacks; j++) {
      const floor = j === 0 && front ? 1 : Math.floor(seed() * (n - 1)) + 1
      const bay = clamp(Math.floor(((j + 0.5) * count) / across), 0, count - 1)
      const u = ((bay + 0.5) / count - 0.5) * w
      const y = bottom + step * floor + 0.953
      if ((corridor || p.point) && Math.abs(u - (p.scheme % 2 ? 1 : -1) * w * 0.263) < 2.6) continue
      if (f === gable && end && Math.abs(y - end.y) < 1.876) continue
      const k = Math.floor(seed() * clothes.length)
      if (corridor || (modern && k % 3 === 1)) garden(kit, u, y, k)
      else drying(kit, u, y, p, k)
      racks++
      // Flats with bedrooms on this face cool them from the next bay along.
      if (corridor || count < 3) continue
      for (const side of [-1, 1]) {
        const next = bay + side,
          level = side < 0 ? floor : ((floor + k) % (n - 1)) + 1
        if (next < 0 || next >= count) continue
        const v = ((next + 0.5) / count - 0.5) * w,
          sill = bottom + step * level + 0.3
        if (p.point && Math.abs(v - (p.scheme % 2 ? 1 : -1) * w * 0.263) < 2.6) continue
        if (f === gable && end && Math.abs(sill - end.y) < 1.876) continue
        cooler(kit, v, sill)
      }
    }
  }
  rooftop(b, p, path, sides, h, id)
  const cover = open && deckArt(g, b, open, x, z, accent, walls.i.length)
  const geo = walls.geo(b)
  const coords = new Float32Array(geo.attributes.position.count * 2)
  coords.set(uv)
  for (let j = uv.length; j < coords.length; j += 2) {
    coords[j] = solidU
    coords[j + 1] = solidV
  }
  geo.setAttribute('uv', new T.BufferAttribute(coords, 2))
  if (cover) g.userData.revealDeck = cover.reveal.bind(cover, geo)
  const block = new T.Mesh(geo, flatWindows())
  block.castShadow = block.receiveShadow = true
  g.position.set(x, 0, z)
  g.add(block)
  if (home) addBlockPlate(g, home, false, end)
  return g
}
