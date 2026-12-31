// Optional, tile-local coordinates in decimetres, angles in milliradians.
// See /map/GROUNDS.txt and build_grounds.py for the source filters.
import { patrol } from './motion'
import type { Art } from './art'
import { white, cream } from './art'
import { makeProp, type Item } from './items'
import { passengerCar } from './fleet'

export type Fixture = [x: number, z: number, kind: number, angle: number, plate?: string]
// Original survey key and replacement location on the forest verge.
type FixtureRef = [index: number, kind: number, fromX: number, fromZ: number]
export type VergeMove = FixtureRef | [...FixtureRef, toX: number, toZ: number, angle: number]
export type Grounds = {
  w?: [kind: number, width: number, ...line: number[]][]
  p?: [kind: number, ...rings: number[][]][]
  m?: [x: number, z: number, game: number, angle: number, length: number, width: number, palette: number][]
  l?: [x: number, z: number, angle: number, length: number, width: number, parking: number][]
  g?: Fixture[]
  t?: [x: number, z: number, height: number, radius: number, kind: number][]
  r?: [x: number, z: number, toX: number, toZ: number, style: number, seed: number][]
}

export function fixture(x: number, z: number, [, , k, h, board]: Fixture) {
  const id = 'yard/' + k + '/' + Math.round(10 * x) + '/' + Math.round(10 * z)
  const t = makeProp(id, k, x, z, h * 0.001)
  if (k === 76) t.stop = board
  if (k === 76 || k === 77) t.r = 0.12
  if (k === 70 || k === 75) t.r = 0.22
  if (passengerCar(k) || k === 85 || k === 86 || k === 84) t.r = t.s * 0.486
  return t
}

export function addFixtures(
  key: string,
  data: Grounds,
  add: (x: number, z: number, fn: () => Item[]) => void,
  verge?: VergeMove[],
) {
  const [a, b] = key.split('_').map((n) => Number(n) * 2048)
  const moves = verge && new Map(verge.map((v) => [v[0], v]))
  for (const [index, entry] of (data.g ?? []).entries()) {
    const x = a + 0.1 * entry[0],
      z = b + 0.1 * entry[1]
    const row = moves?.get(index)
    if (row && row[1] === entry[2] && row[2] === entry[0] && row[3] === entry[1]) {
      if (row.length === 4) continue // Replaced by a named NParks hut.
      // Keep the original identity when a nearby reserve trail is loaded.
      const u = a + 0.1 * row[4],
        v = b + 0.1 * row[5]
      add(u, v, () => [Object.assign(fixture(x, z, entry), { x: u, z: v, yaw: row[6] * 0.001 })])
    } else add(x, z, () => [fixture(x, z, entry)])
  }
  for (const [u, v, h, r, kind] of data.t ?? []) {
    const x = a + 0.1 * u,
      z = b + 0.1 * v
    add(x, z, () => {
      const t = makeProp(
        'shade/' + x + '/' + z,
        kind === 6 ? 17 : 18,
        x,
        z,
        ((17 * x + 7 * z) % 131) * 0.154,
        h,
      )
      t.crown = [Math.min(0.1 * r, 7.4, h * 0.61), kind]
      return [t]
    })
  }
  for (const [u, v, p, q, style, seed] of data.r ?? []) {
    const from = { x: a + 0.1 * u, z: b + 0.1 * v },
      to = { x: a + 0.1 * p, z: b + 0.1 * q }
    add((from.x + to.x) * 0.5, (from.z + to.z) * 0.5, () => [
      patrol(
        'local/' + key + '/' + u + '/' + v,
        from,
        to,
        style,
        0.83 + (seed % 17) * 0.04,
        seed * 0.073,
        false,
      ),
    ])
  }
}

type Bake = (a: Art) => void
type Locate = (x: number, z: number, f: Bake) => void
type Span = (points: number[], f: Bake) => void
type Fill = (a: Art, rings: number[][], colour: number, y: number) => void

// Build everything flat in the existing pavement cells. There is no
// object, draw or shadow map entry per painted line or parking bay.
export function groundsPaint(key: string, data: Grounds, group: Locate, span: Span, fill: Fill) {
  const [a, b] = key.split('_').map((n) => Number(n) * 2048)
  const world = (r: number[]) => r.map((p, k) => p * 0.1 + (k % 2 ? b : a))
  for (const [style, width, ...line] of data.w ?? []) {
    const p = world(line)
    span(p, (art) => footway(art, p, width * 0.1, style))
  }
  const colours = [0, 0x23a0a4, 0x368f88, 0x55ae5a, 0x34856d, 0xbb7458, 0x90989f]
  for (const [k, ...rings] of data.p ?? []) {
    const r = rings.map(world)
    span(r[0], (art) => fill(art, r, colours[k], k === 6 ? -0.023 : k === 3 ? -0.077 : -0.026))
  }
  for (const [u, v, mode, h, l, w, seed] of data.m ?? []) {
    const x = a + 0.1 * u,
      z = b + 0.1 * v
    group(x, z, (art) => court(art, x, z, h * 0.001, l * 0.1, w * 0.1, mode, seed))
  }
  for (const [u, v, h, l, w, kind] of data.l ?? []) {
    const x = a + 0.1 * u,
      z = b + 0.1 * v
    group(x, z, (art) => bay(art, x, z, h * 0.001, l * 0.1, w * 0.1, kind))
  }
}

function footway(a: Art, p: number[], w: number, kind: number) {
  const colour = [0xe7d6bb, 0xbc6661, 0xcfc6b0, 0xebdcc0, 0xb5b6ae, 0xdecba4][kind]
  for (let i = 2; i < p.length; i += 2) {
    const x = (p[i] + p[i - 2]) * 0.5,
      z = (p[i + 1] + p[i - 1]) * 0.5
    const dx = p[i] - p[i - 2],
      dz = p[i + 1] - p[i - 1],
      l = Math.hypot(dx, dz)
    if (l < 0.1) continue
    const h = Math.atan2(-dz, dx)
    const y = [-0.053, -0.04, -0.034, -0.019, -0.018, -0.025][kind]
    if (kind === 3) {
      // Tiled red apron, a flush lip for wheels and two courses of
      // contrasting pavers leading into the open ground floor.
      a.ground(0xb76446, x, y - 0.004, z, l + 0.35, w + 1.08, h)
      a.ground(0xf5efe2, x, y - 0.002, z, l + 0.27, w + 0.24, h)
      for (let t = 0.36; t < l - 0.1; t += 0.94) {
        a.ground(0xcdbd9d, p[i - 2] + (t * dx) / l, y + 0.004, p[i - 1] + (t * dz) / l, 0.027, w, h)
      }
    }
    if (kind === 1 || kind === 2)
      a.ground(kind === 1 ? 0xeee1cd : 0xa99f8b, x, y - 0.003, z, l + 0.41, w + 0.32, h)
    a.ground(colour, x, y, z, l + 0.27, w, h)
  }
}

function bay(a: Art, x: number, z: number, h: number, l: number, w: number, kind: number) {
  const c = Math.cos(h),
    s = Math.sin(h)
  const line = (dx: number, dz: number, length: number, width: number, tint: number, y: number) =>
    a.ground(tint, x + dx * c + dz * s, y, z + dz * c - dx * s, length, width, h)
  // Let surveyed lane paint and the kerb win at a shared edge.
  const paint = kind === 2 ? 0xf24a3c : white
  if (kind === 0) line(0, 0, l + 0.18, w + 0.14, 0x868d97, -0.011)
  for (const r of [-1, 1]) {
    line(0, r * w * 0.5, l, 0.099, paint, 0.011)
    line(r * l * 0.5, 0, 0.105, w + 0.09, paint, 0.011)
  }
  if (kind !== 0) {
    line(-l * 0.5 - 0.05, 0, 0.28, w + 0.14, 0xd9cfb8, 0.013)
    line(-l * 0.5 + 0.05, 0, 0.09, w + 0.14, 0xf3d564, 0.014)
  }
}

// Paint within measured boundaries. Unit rectangles and rings map onto
// the same frame that decided where to put the physical goals and nets.
export function court(
  a: Art,
  x: number,
  z: number,
  h: number,
  l: number,
  w: number,
  game: number,
  seed: number,
) {
  const c = Math.cos(h),
    s = Math.sin(h)
  const stripe = game === 3 ? 0.18 : 0.089
  const paint = (u: number, v: number, len: number, width: number, color = white, y = 0.008, heading = 0) =>
    a.ground(color, x + c * u + s * v, y, z - s * u + c * v, len, width, h + heading)
  const arc = (
    u: number,
    v: number,
    r: number,
    start = 0,
    end = 2 * Math.PI,
    col = white,
    stroke = stripe,
    y = 0.008,
    count = 26,
  ) => {
    const step = (end - start) / count
    const segment = 2 * Math.abs(Math.sin(step * 0.5)) * r + stroke * 0.15
    for (let i = 0; i < count; i++) {
      const b = start + (i + 0.5) * step
      paint(u + r * Math.cos(b), v + r * Math.sin(b), segment, stroke, col, y, Math.PI * 0.5 - b)
    }
  }
  const cx = 0.5 * l,
    cz = 0.5 * w
  const tint = [0x379a88, 0x39879b, 0xdf795b, 0x4389ba, 0x459786][seed]
  if (game === 8 || game === 9) {
    const m = Math.min(w, l, 16),
      step = Math.min(m * 0.082, 0.71)
    const floor = game === 8 ? 0xffaf40 : 0xe8e4be
    arc(
      -l * 0.078,
      0.04 * w,
      m * 0.214,
      0,
      2 * Math.PI,
      game === 8 ? 0xf88756 : 0x218077,
      0.176 * m,
      -0.016,
      19,
    )
    arc(-l * 0.078, 0.04 * w, m * 0.31, 0, 2 * Math.PI, floor, 0.023 * m, -0.014, 21)
    for (let i = 0; i < 5; i++) {
      const offset = Math.floor((i + 1) * 0.5)
      const u = 0.112 * l + step * offset
      paint(u, 0, step * 0.94, step * 0.93, i % 2 === 0 ? floor : cream, -0.012)
      if (i === 1 || i === 3)
        paint(u, -step * 0.96, step * 0.94, step * 0.93, i === 1 ? 0xd9e19a : 0xff8561, -0.012)
    }
    return
  }
  const floor = game === 1 ? 0x3a83af : game === 3 ? 0x66bd5f : game === 2 ? 0x519f79 : tint
  if (game === 3) {
    for (let i = 0; i < 10; i++)
      paint(((i + 0.5) / 10 - 0.5) * l, 0, l * 0.1, w, i % 2 ? floor : 0x5eb45c, -0.015)
  } else paint(0, 0, l, w, floor, -0.015)
  const lines = (u: number, v: number, len: number, width: number) => paint(u, v, len, width, white)
  for (const f of [-1, 1]) {
    lines(f * cx, 0, stripe, w)
    lines(0, f * cz, l, stripe)
  }
  lines(0, 0, stripe, w)
  if (game === 0 || game === 5) {
    const ratio = l / 28
    arc(0, 0, ratio * 1.83)
    for (const f of [-1, 1]) {
      if (game === 5) {
        lines((f * l) / 6, 0, stripe, w)
        arc(f * cx, 0, ratio * 4.9, Math.PI * (f * 0.5), Math.PI * (f * 0.5 + 1))
        continue
      }
      const ox = f * (cx - ratio * 2.85)
      paint(ox, 0, ratio * 5.69, ratio * 4.8, seed === 2 ? 0x2d8f93 : 0xe7805c, -0.009)
      for (const j of [-1, 1]) {
        lines(ox, j * ratio * 2.4, ratio * 5.7, stripe)
        lines(f * (cx - ratio * 0.75), j * ratio * 6.57, ratio * 1.5, stripe)
      }
      lines(f * (cx - ratio * 5.7), 0, stripe, ratio * 4.8)
      const from = f * Math.PI * 0.5
      arc(f * (cx - ratio * 5.7), 0, ratio * 1.77)
      arc(f * (cx - ratio * 1.5), 0, ratio * 6.57, from, from + Math.PI, white, stripe, 0.008, 20)
      arc(f * (cx - ratio * 1.5), 0, ratio * 1.2, from, from + Math.PI, cream, stripe, 0.008, 10)
    }
  } else if (game === 1 || game === 2 || game === 6) {
    const tennis = game === 1,
      pickle = game === 6
    for (const f of [-1, 1]) {
      const inner = tennis ? 0.747 : pickle ? 1 : 0.852
      if (!pickle) lines(0, f * inner * cz, l, stripe)
      const sx = (tennis ? 0.539 : pickle ? 0.319 : 0.294) * cx
      lines(sx * f, 0, stripe, tennis ? inner * w : w)
      if (!pickle && !tennis) lines(f * cx * 0.884, 0, stripe, w)
      if (tennis) lines(f * sx * 0.5, 0, sx, stripe)
      else lines(f * (sx + cx) * 0.5, 0, cx - sx, stripe)
    }
  } else if (game === 3 || game === 4) {
    const size = game === 4 ? 0.135 : 0.093
    arc(0, 0, l * size)
    for (const f of [-1, 1]) {
      const d = l * 0.155
      for (const j of [-1, 1]) lines(f * (cx - d * 0.5), j * 0.299 * w, d, stripe)
      lines(f * (cx - d), 0, stripe, w * 0.6)
      if (game === 3) {
        for (const j of [-1, 1]) lines(f * (cx - d * 0.16), j * 0.139 * w, d * 0.32, stripe)
        lines(f * (cx - d * 0.32), 0, stripe, w * 0.28)
        lines(f * (cx - d * 0.68), 0, stripe * 3, stripe * 3)
      }
    }
  } else if (game === 7) for (const f of [-1, 1]) lines((f * l) / 6, 0, stripe, w)
}
