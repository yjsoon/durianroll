import * as T from 'three'
import { Batch } from './landmarks'
import { stencil } from './stencil'
import { airportAngle, changi, terminalName } from './changi'
import type { CivicLandmark } from './civic'
import airport from './changi.json'

const colors = [0xe84953, 0x60be67, 0x418cd1, 0xbb5795]
const ivory = 0xfffdf2,
  glass = 0x539eb8,
  pool = 0x8ad2dc,
  ink = 0x1d405c,
  cool = 0xd9eeed,
  steel = 0x8aaab9
type Terminal = (typeof airport.terminals)[number]
const replacement = [
  [128940, 128941, 128943, 128944, 128945, 128946],
  [128872, 128949, 128950],
  [128742, 128864, 128865, 128866, 128868, 128871],
  [128757],
]
const stories = [
  'Changi’s original terminal opened in 1981. Look for the long C and D piers flanking the apron and the rooftop pool.',
  'E and F gates frame the eastern side of Airport Boulevard. The Skytrain crosses Jewel on the way to Terminal 3.',
  'A field of skylights brings daylight into the departure hall. Its A and B piers stretch over a kilometre.',
  'The southern terminal sits apart from the first three. Its petal motif is a nod to Singapore’s national flower, the orchid.',
]
// u and v in the runway-aligned map frame. Pier walls and bridges come
// directly from OSM. Roof designs are simplified for a rolling camera.
const roofs = [
  [-4, -196, 222, 133],
  [144, 545, 164, 297],
  [-162, 548, 196, 304],
  [306, 2529, 145, 310],
]
function build(t: Terminal, far: boolean) {
  const i = t.number - 1,
    b = new Batch(),
    [x, z, w, d] = roofs[i],
    a = colors[i]
  const outline = t.outline.map(([u, v]) => new T.Vector2(u, v))
  const top = 15
  const roof = (p: T.Vector2): [number, number, number] => [p.x, top, p.y]
  for (const [l, j, k] of T.ShapeUtils.triangulateShape(outline, []))
    b.tri(roof(outline[l]), roof(outline[j]), roof(outline[k]), cool)
  for (let n = 0; n < outline.length; n++) {
    const p = outline[n],
      q = outline[(n + 1) % outline.length],
      l = p.distanceTo(q)
    if (!l) continue
    const tile = (h: number, m: number, c: number) =>
      b.quad([p.x, h, p.y], [q.x, h, q.y], [q.x, m, q.y], [p.x, m, p.y], c)
    if (far) tile(0, top, glass)
    else {
      tile(0, 3.6, steel)
      tile(3.6, 4.7, ivory)
      tile(4.7, 7.2, ink)
      tile(7.2, 8, cool)
      tile(8, 12.6, glass)
      tile(12.6, 13.2, a)
      tile(13.2, 15, ivory)
      if (l > 6) {
        const count = Math.ceil(l / 6.6)
        for (let j = 0; j < count; j++) {
          const f = j / count
          b.box(p.x + (q.x - p.x) * f, 3.4, p.y + (q.y - p.y) * f, 0.44, 10.6, 0.44, cool)
        }
      }
      if (l > 54) {
        const angle = Math.atan2(q.y - p.y, q.x - p.x)
        b.box((p.x + q.x) / 2, 14.1, (p.y + q.y) / 2, l, 0.9, 2.1, ivory, angle)
      }
    }
  }
  // Dedicated departure halls with deliberately different roof rhythms.
  b.box(x, 13, z, w, 14, d, ink)
  b.box(x, 16, z, w + 0.55, 7, d, glass)
  b.box(x, 23, z, w + 1, 1, d + 1, a)
  b.box(x, 25.2, z, w + 6, 2, d + 6, ivory)
  if (!far) {
    for (let j = 0; j < w; j += 7)
      for (const dir of [-1, 1]) b.box(x + j - w / 2, 14, z + (dir * d) / 2, 0.43, 11, 0.9, cool)
    for (let j = 0; j < d; j += 7)
      for (const dir of [-1, 1]) b.box(x + (dir * w) / 2, 14, z + j - d / 2, 0.9, 11, 0.43, cool)
  }
  if (i === 0) {
    for (let j = -4; j <= 4; j++) b.box(x + j * 23, 27, z, 20, 2, d - 7, j % 2 === 0 ? cool : 0xbbd5dc)
    b.box(-16, 29, -197, 113, 1, 46, steel)
    b.box(-16, 30, -197, 104, 0.4, 41, ivory)
    b.box(-76, 29.2, -224, 36, 1, 17, 0xb48f67)
    b.box(-76, 30.2, -224, 27, 0.34, 12, 0x1bc8f4)
    if (!far) for (let j = 0; j < 5; j++) b.drum(-88 + j * 6, 31, -216, 1.95, 0.84, j % 2 ? a : ivory, 7, 0.2)
  } else if (i === 1) {
    for (let j = -2; j <= 2; j++) {
      b.box(x + j * 30, 27, z, 27, 1.8, d - 12, cool)
      b.box(x + j * 30, 28.8, z, 8, 0.5, d - 18, glass)
    }
    for (const sign of [-1, 1]) {
      b.box(x - 15, 29.4, z + sign * 80, 92, 0.5, 55, 0x70ae57)
      if (!far)
        for (let j = 0; j < 26; j++)
          b.orb(
            x - 15 + 37 * Math.sin(j * 1.7),
            30,
            z + sign * 80 + 20 * Math.cos(j * 2.13),
            4,
            3,
            4,
            j % 2 ? 0x2d906e : 0x93cb52,
            6,
            3,
          )
    }
  } else if (i === 2) {
    for (let row = 0; row < (far ? 10 : 25); row++) {
      const v = z - d / 2 + ((row + 0.5) * d) / (far ? 10 : 25)
      b.box(x, 27, v, w + 4, 1, 9, steel)
      if (!far)
        for (let j = 0; j < 16; j++) {
          const u = x + (j - 7.5) * 12
          b.quad(
            [u - 5, 28, v - 4],
            [u + 5, 28, v - 4],
            [u + 5, 30.8, v + 3],
            [u - 5, 30.8, v + 3],
            j % 4 ? ivory : pool,
          )
          b.quad([u - 5, 30.8, v + 3], [u + 5, 30.8, v + 3], [u + 5, 28, v + 3], [u - 5, 28, v + 3], glass)
        }
    }
  } else {
    b.box(x, 27, z, w, 1, d, 0xb1cbd6)
    for (let j = -3; j <= 3; j++) {
      const v = z + j * 42
      for (const r of [-1, 1])
        b.orb(x + r * 29, 27, v, 32, 5, 18, j % 2 ? cool : ivory, far ? 6 : 12, far ? 3 : 6)
      b.orb(x, 28, v, 11, 4, 18, pool, 8, 4)
    }
  }
  // Tall terminal identifiers, readable from both sides of Airport Boulevard.
  const side = i === 0 ? 0 : i === 2 ? 1 : -1
  const sx = x + side * (w / 2 + 1.4),
    sz = z + (side ? 0 : d / 2 + 1.4)
  const ax = side ? 0 : 1,
    az = side ? -side : 0
  const label = 'T' + t.number
  b.box(sx, 17, sz, side ? 3 : 48, 16, side ? 48 : 3, a)
  stencil(
    b,
    label,
    (u, h) => [sx + ax * u + side * 1.65, 25 + h, sz + az * u + (side ? 0 : 1.65)],
    22,
    11,
    ivory,
  )
  b.box(x, 32.3, z, 55, 1, 35, ink)
  stencil(b, label, (u, h) => [x + u, 33.45, z - h], 37, 23, ivory)
  if (!far) {
    for (const path of t.bridges) {
      for (let j = 1; j < path.length; j++) {
        const [p, q] = path[j - 1],
          [r, s] = path[j],
          l = Math.hypot(r - p, s - q),
          theta = Math.atan2(s - q, r - p)
        if (l < 0.3) continue
        for (const [h, k, c] of [
          [4.2, 0.45, steel],
          [4.65, 1.1, cool],
          [5.75, 1.2, glass],
          [6.95, 0.6, ivory],
        ])
          b.box((p + r) / 2, h, (q + s) / 2, l + 0.35, k, 3.3, c, theta)
        b.drum(r, 0, s, 0.6, 5, steel, 6)
      }
      const [p, q] = path.at(-1)!
      b.drum(p, 3.9, q, 2.15, 3.8, ink, 8)
      b.drum(p, 7.7, q, 2.28, 0.32, cool, 8)
      b.box(p, 0.2, q, 3.7, 0.65, 1.45, ink)
    }
    for (const {
      at: [p, q],
      ref,
    } of t.gates) {
      if (!ref) continue
      b.box(p, 15.2, q, 9, 0.6, 5.6, ink)
      stencil(b, ref, (u, v) => [p + u, 15.96, q - v], 7.4, 4, 0xffdf42)
    }
  }
  const g = b.build(terminalName(t.number))
  const geo = (g.children[0] as T.Mesh).geometry
  geo.translate(-t.center[0], 0, -t.center[1])
  geo.rotateY(-airportAngle)
  return g
}
export const terminals: CivicLandmark[] = airport.terminals.map((t) => {
  const [x, z] = changi(t.center[0], t.center[1]),
    points = t.outline.map(([u, v]) => changi(u, v)),
    i = t.number - 1
  return {
    name: terminalName(t.number),
    short: 'Terminal ' + t.number,
    accent: '#' + colors[i].toString(16),
    story: stories[i],
    x,
    z,
    points,
    angle: airportAngle,
    replace: replacement[i],
    height: 30,
    size: t.size,
    radius: Math.max(...points.map(([u, v]) => Math.hypot(x - u, z - v))),
    make: () => build(t, false),
    makeFar: () => build(t, true),
  }
})
