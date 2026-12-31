/**
 * Buddha Tooth Relic Temple, South Bridge Road. Tang-style grey tiles, gilt
 * eave ends, bracket sets and roof ornaments on the model's original massing.
 * One roof profile makes both the street model and the distant one, so the
 * silhouette holds still when they swap. Metres, +u towards the gate.
 * Sources: tools/swarm/temple-roofs/README.md.
 */
import type { Batch } from '../../landmarks'

type V = [number, number, number]
type Place = (u: number, y: number, v: number) => V
type Roof = {
  u: number
  v: number
  y: number
  w: number // eave to eave along u, then along v
  d: number
  rise: number
  top: [number, number] // where the slope stops: a wall, a ridge or a point
  wall: [number, number]
  lift: number
  low?: boolean // the front eave is tucked under the gate roof
}

const { abs, cos, sin, min, max, round, PI } = Math
const lacquer = 0xc93a30,
  oxblood = 0x8f2b2a,
  rafter = 0xe0574a,
  plaster = 0xffe8c4,
  stone = 0xe4f0ec,
  pan = 0x4d6076,
  barrel = 0x8a9caf,
  ridge = 0x3d4e63,
  gilt = 0xffc03a,
  bronze = 0x5f8f80,
  lattice = 0x23705c,
  lawn = 0x62bb62
const signs = [-1, 1]
const yaw = 0.497
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const at: Place = (u, y, v) => [-2 + cos(yaw) * u - sin(yaw) * v, y, sin(yaw) * u + cos(yaw) * v]

const tiers = [0, 1, 2].map((i) => ({ w: 46 - 4 * i, d: 32 - 4 * i, y: 1 + 6.2 * i }))
const deck = 21.1
/** Every roof on the temple, from the lowest hall to the five on the terrace. */
export const roofs: Roof[] = [
  ...tiers.map(({ w, d, y }) => ({
    u: 0, v: 0, y: y + 5.4, w: w + 6, d: d + 6, rise: 2.2,
    top: [w - 4, d - 4] as [number, number], wall: [w, d] as [number, number], lift: 1.6, low: y === 1,
  })),
  { u: 29, v: 0, y: 7, w: 11, d: 36, rise: 3.1, top: [0, 9], wall: [8, 32], lift: 1.4 },
  ...signs.map((s): Roof => ({ u: 29, v: 11 * s, y: 12, w: 9, d: 11, rise: 2.8, top: [0, 3.6], wall: [7, 8], lift: 1 })),
  { u: 0, v: 0, y: 24.2, w: 15, d: 15, rise: 3, top: [0, 0], wall: [9.4, 9.4], lift: 1.1 },
  ...signs.flatMap((s) => signs.map((e): Roof => (
    { u: 13 * s, v: 6.1 * e, y: 23.3, w: 7.8, d: 7.8, rise: 2, top: [0, 0], wall: [4.6, 4.6], lift: 0.8 }
  ))),
]

/** Point on one of the four slopes: t runs along the eave, s from eave to top. */
function slope(r: Roof, face: number, t: number, s: number): V {
  const a = mix(r.w, r.top[0], s) / 2,
    c = mix(r.d, r.top[1], s) / 2
  const [u, v] = [[a, t * c], [-t * a, c], [-a, -t * c], [t * a, -c]][face]
  // Corners tucked behind the gate stay level instead of breaking through it.
  const lift = r.low && (face === 0 || (face === 1 ? t < 0 : face === 3 && t > 0)) ? 0 : r.lift
  const h = r.y + r.rise * s * (0.6 + 0.4 * s) + lift * (1 - s) ** 2 * abs(t) ** 3
  return at(r.u + u, h, r.v + v)
}
/** Underside, climbing from the lip back to the wall plate. */
function soffit(r: Roof, face: number, t: number, s: number): V {
  return slope(under.get(r)!, face, t, s)
}
const under = new Map(roofs.map((r) => [r, { ...r, top: r.wall, rise: 0.55, y: r.y - 0.34 }]))
const raise = ([x, y, z]: V, h: number): V => [x, y + h, z]
const length = (r: Roof, face: number, s = 0, top = r.top) =>
  face % 2 ? mix(r.w, top[0], s) : mix(r.d, top[1], s)

/** Tiles run straight downhill, so the ones near a corner stop at the hip. */
function courses(r: Roof, face: number, top: [number, number], step: number) {
  const eave = length(r, face) / 2,
    end = length(r, face, 1, top) / 2
  const n = round((2 * eave) / step)
  return Array.from({ length: n }, (_, i) => {
    const x = ((i + 0.5) / n - 0.5) * 2 * eave
    const stop = min(1, (eave - abs(x)) / max(0.01, eave - end))
    return { x, stop, along: (s: number, side = 0) => (x + side) / max(0.01, mix(eave, end, s)) }
  })
}

function tiledRoof(b: Batch, r: Roof, far: boolean) {
  const small = r.w < 16 && r.d < 16
  const span = far ? (small ? [-1, 0, 1] : [-1, -0.62, 0.62, 1]) : [-1, -0.76, -0.42, 0.42, 0.76, 1]
  // Skirts are nearly straight. Only the gate, towers and pagoda show a sag.
  const sag = r.top[0] === 0 && r.w > 8
  const rows = far || !sag ? [0, 1] : [0, 0.5, 1]
  for (let face = 0; face < 4; face++) {
    for (let i = 1; i < span.length; i++) {
      const [t, q] = [span[i - 1], span[i]]
      for (let j = 1; j < rows.length; j++)
        b.quad(
          slope(r, face, t, rows[j - 1]), slope(r, face, t, rows[j]),
          slope(r, face, q, rows[j]), slope(r, face, q, rows[j - 1]), far ? 0x5f7389 : pan,
        )
      const lip = [slope(r, face, t, 0), slope(r, face, q, 0)]
      if (!far || !small)
        b.quad(soffit(r, face, t, 0), lip[0], lip[1], soffit(r, face, q, 0), far ? gilt : oxblood)
      if (!far)
        b.quad(soffit(r, face, t, 1), soffit(r, face, t, 0), soffit(r, face, q, 0), soffit(r, face, q, 1), oxblood)
    }
    if (far) continue
    const hidden = r.low && face === 0
    const step = small ? 1.35 : 1.65
    const half = step * 0.29
    const a = (face * PI) / 2 + yaw
    for (const { x, stop, along } of courses(r, face, r.top, step)) {
      const cut = (s: number) => {
        const w = min(half, max(0, length(r, face, s) / 2 - abs(x)))
        return [
          raise(slope(r, face, along(s, -w), s), 0.02),
          raise(slope(r, face, along(s), s), 0.32),
          raise(slope(r, face, along(s, w), s), 0.02),
        ]
      }
      const bends = sag && stop > 0.6 ? [0, 0.5, stop] : [0, stop]
      for (let i = 1; i < bends.length; i++) {
        const low = cut(bends[i - 1]),
          high = cut(bends[i])
        b.quad(low[0], high[0], high[1], low[1], barrel)
        b.quad(low[1], high[1], high[2], low[2], barrel)
      }
      if (hidden) continue
      // A round gilt cap closes every barrel at the lip.
      const [cx, cy, cz] = slope(r, face, along(0), 0)
      const cap = Array.from({ length: 6 }, (_, i): V => {
        const q = (i * PI) / 3, w = half * 1.02 * cos(q)
        return [
          cx + 0.09 * cos(a) - w * sin(a),
          cy + 0.02 + half * 1.02 * sin(q),
          cz + 0.09 * sin(a) + w * cos(a),
        ]
      })
      b.cap(cap, gilt)
    }
    // Rafters, left out on the terrace where nobody can get below them.
    if (!hidden && r.v ** 2 !== 6.1 ** 2)
    for (const { stop, along } of courses(r, face, r.wall, step)) {
      const w = step * 0.17
      const rib = (s: number) => [
        soffit(r, face, along(s, -w), s),
        raise(soffit(r, face, along(s), s), -0.24),
        soffit(r, face, along(s, w), s),
      ]
      const low = rib(0.03),
        high = rib(max(0.04, stop))
      b.quad(low[1], high[1], high[0], low[0], rafter)
      b.quad(low[2], high[2], high[1], low[1], rafter)
    }
    // Hip ridge with an upturned gilt end and a wind bell under the corner.
    const hip = (small ? [0, 0.4, 1] : [0, 0.34, 0.67, 1]).map((s) => raise(slope(r, face, 1, s), 0.3))
    for (let i = 1; i < hip.length; i++) b.rod(hip[i - 1], hip[i], small ? 0.3 : 0.42, ridge, 3)
    if (r.low && (face === 0 || face === 3)) continue
    const tip = hip[0]
    b.orb(tip[0], tip[1] + 0.12, tip[2], half, half, half, gilt, 4, 3)
    bell(b, soffit(r, face, 1, 0.05), small ? 0.8 : 1.1)
  }
  if (r.top[0] === 0 && r.top[1] > 0 && !far) {
    const y = r.y + r.rise + 0.2,
      e = r.top[1] / 2
    b.rod(at(r.u, y, r.v - e), at(r.u, y, r.v + e), 0.46, ridge)
    for (const s of signs) dragon(b, r.u, y + 0.2, r.v + s * e, -s, r.d > 20 ? 1.3 : 0.85)
  }
}

function bell(b: Batch, [x, y, z]: V, size: number) {
  const rim = [0, 1, 2, 3].map((i): V => [x + 0.3 * size * cos((i * PI) / 2), y - size, z + 0.3 * size * sin((i * PI) / 2)])
  const top: V = [x, y - 0.3 * size, z]
  for (let i = 0; i < 4; i++) b.tri(rim[i], top, rim[(i + 1) % 4], bronze)
  b.tri([x - 0.05, y, z], [x + 0.05, y, z], [x, y - 0.4 * size, z], bronze)
}

/** Gilt chiwei: a fish-tailed dragon biting the ridge and curling inwards. */
function dragon(b: Batch, u: number, y: number, v: number, inward: number, size: number) {
  const back = [[-0.25, -0.3], [-0.5, 0.65], [-0.35, 1.4], [0.3, 1.95], [1.25, 1.9]]
  const belly = [[1.2, -0.3], [0.7, 0.55], [0.65, 1.05], [0.9, 1.35], [1.35, 1.5]]
  const p = ([x, h]: number[], side: number) =>
    at(u + side * 0.24 * size, y + h * size, v + inward * x * size)
  for (let i = 1; i < back.length; i++) {
    for (const s of signs) b.quad(p(back[i - 1], s), p(back[i], s), p(belly[i], s), p(belly[i - 1], s), gilt)
    b.quad(p(back[i - 1], -1), p(back[i], -1), p(back[i], 1), p(back[i - 1], 1), 0xe59a2b)
    b.quad(p(belly[i - 1], 1), p(belly[i], 1), p(belly[i], -1), p(belly[i - 1], -1), 0xe59a2b)
  }
}

/** The nine-ringed spire, tied to the four corners by chains of small bells. */
function spire(b: Batch, r: Roof) {
  const y = r.y + r.rise
  const [x, , z] = at(0, 0, 0)
  b.box(x, y - 0.35, z, 1.7, 0.6, 1.7, gilt, yaw)
  b.drum(x, y + 0.25, z, 0.72, 0.36, gilt, 8, 0.4)
  b.drum(x, y + 0.6, z, 0.3, 0.26, gilt, 8, 0.74)
  b.rod([x, y + 0.5, z], [x, y + 3, z], 0.1, gilt)
  for (let i = 0; i < 9; i++) b.drum(x, y + 0.98 + i * 0.17, z, 0.62 - i * 0.035, 0.08, gilt, 5, 0.5 - i * 0.035)
  for (const a of [yaw, yaw + PI / 2]) {
    const q = (w: number, h: number): V => [x + w * cos(a), y + h, z + w * sin(a)]
    b.quad(q(-0.12, 2.5), q(-0.42, 2.72), q(0, 3.2), q(0, 2.5), gilt)
    b.quad(q(0.12, 2.5), q(0.42, 2.72), q(0, 3.2), q(0, 2.5), gilt)
  }
  b.orb(x, y + 3.33, z, 0.24, 0.27, 0.24, 0xfff3c9, 6, 4)
  for (let face = 0; face < 4; face++) {
    const end = raise(slope(r, face, 1, 0.03), 0.6)
    const top: V = [x, y + 2.5, z]
    const sag: V = [mix(x, end[0], 0.5), mix(top[1], end[1], 0.5) - 0.45, mix(z, end[2], 0.5)]
    b.rod(top, sag, 0.045, gilt, 3)
    b.rod(sag, end, 0.045, gilt, 3)
    bell(b, sag, 0.6)
  }
}

function pearl(b: Batch, r: Roof) {
  const [x, , z] = at(r.u, 0, r.v),
    y = r.y + r.rise
  b.box(x, y - 0.3, z, 0.95, 0.42, 0.95, gilt, yaw)
  b.drum(x, y + 0.12, z, 0.22, 0.2, gilt, 6, 0.42)
  b.orb(x, y + 0.72, z, 0.42, 0.46, 0.42, 0xfff3c9, 6, 4)
  b.drum(x, y + 1.12, z, 0.13, 0.42, gilt, 4, 0.01)
}

/** Red posts, green lattice windows and a bracket set under each beam. */
function bays(b: Batch, u: number, v: number, w: number, d: number, y: number, h: number, count: [number, number], sill: number, first = 0) {
  for (let face = first; face < 4; face++) {
    const across = face % 2 ? w : d,
      out = (face % 2 ? d : w) / 2,
      n = count[face % 2]
    const a = (face * PI) / 2
    const q = (t: number, h: number, o: number) =>
      at(u + (out + o) * cos(a) - t * across * sin(a), h, v + (out + o) * sin(a) + t * across * cos(a))
    for (let i = 0; i <= n; i++) {
      const t = i / n - 0.5
      if (i || face % 2) b.rod(q(t, y, 0.12), q(t, y + h - 1.1, 0.12), 0.38, lacquer)
      // Bracket set: narrow on the post, spreading to carry the eave.
      const block = (w: number, h: number) =>
        [[-w, -w], [w, -w], [w, w], [-w, w]].map(([c, o]) => q(t + c / across, h, 0.35 + o))
      b.skin(block(0.26, y + h - 1.4), block(0.78, y + h - 0.35), lacquer)
      if (i === n) continue
      const c = t + 0.5 / n,
        e = 0.27 / n
      b.quad(q(c - e, sill, 0.06), q(c - e, y + h - 1.6, 0.06), q(c + e, y + h - 1.6, 0.06), q(c + e, sill, 0.06), lattice)
      b.quad(q(c - 0.012, sill, 0.1), q(c - 0.012, y + h - 1.6, 0.1), q(c + 0.012, y + h - 1.6, 0.1), q(c + 0.012, sill, 0.1), plaster)
    }
  }
}

function walls(b: Batch, u: number, v: number, w: number, d: number, y: number, top: number, color: number) {
  const ring = (h: number) =>
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => at(u + (a * w) / 2, h, v + (c * d) / 2))
  b.skin(ring(y), ring(top), color)
  return ring(top)
}

export function temple(b: Batch, far = false) {
  // From a distance, posts, windows and plaster blur into one warm tone.
  const wall = far ? 0xf3c6a4 : plaster
  b.box(-1, 0, 0, 65, 1, 35, stone, yaw)
  tiers.forEach(({ w, d, y }, i) => {
    const sill = i ? y + 2.1 : y + 0.6
    walls(b, 0, 0, w, d, y, y + 6.2, wall)
    walls(b, 0, 0, w + (far ? 0.2 : 0.7), d + (far ? 0.2 : 0.7), far ? y + 3.5 : y + 4.2, y + 5.2, lacquer)
    if (!far) bays(b, 0, 0, w, d, y, 6.2, [6, 8], sill, i ? 0 : 1)
  })
  // Orchid terrace, with the pagoda and one pavilion for each quarter.
  b.cap(walls(b, 0, 0, 34, 20, 19.6, deck, plaster), far ? 0xbcc484 : 0xdcc79a)
  if (!far)
    for (const s of signs)
      for (const e of signs) {
        const [x, , z] = at(8.4 * s, 0, 6.9 * e)
        b.box(x, deck, z, 3.4, 0.8, 5.2, lawn, yaw)
      }
  walls(b, 29, 0, 8, 32, 0, 7.4, wall)
  walls(b, 29, 0, far ? 8.2 : 8.7, far ? 32.2 : 32.7, far ? 5.1 : 5.6, 6.9, lacquer)
  for (const s of signs) walls(b, 29, 11 * s, 7, 8, 8, 12.4, wall)
  for (const r of roofs.slice(6)) walls(b, r.u, r.v, r.wall[0], r.wall[1], deck, r.y + 0.5, wall)
  for (const r of roofs) tiledRoof(b, r, far)
  const crown = roofs[6]
  if (far) {
    for (const r of roofs.slice(4)) walls(b, r.u, r.v, r.wall[0] + 0.2, r.wall[1] + 0.2, r.y - 0.9, r.y + 0.4, lacquer)
    b.quad(at(33.1, 1, -6.4), at(33.1, 5.1, -6.4), at(33.1, 5.1, 6.4), at(33.1, 1, 6.4), lacquer)
    const [x, , z] = at(0, 0, 0)
    b.skin(
      [0, 1, 2].map((i): V => [x + 0.8 * cos(2.1 * i), crown.y + crown.rise - 0.4, z + 0.8 * sin(2.1 * i)]),
      [0, 1, 2].map((): V => [x, crown.y + crown.rise + 3.6, z]),
      gilt,
    )
    return
  }
  bays(b, 29, 0, 8, 32, 1, 6, [7, 2], 1.7)
  for (const s of signs) bays(b, 29, 11 * s, 7, 8, 8.2, 4.3, [2, 2], 9.3)
  for (const r of roofs.slice(6)) bays(b, r.u, r.v, r.wall[0], r.wall[1], deck, r.y + 0.5 - deck, r.w > 9 ? [3, 3] : [1, 1], deck + 0.4)
  // The mountain gate's three studded doors, under the pair of gilt dragons.
  for (const i of [-1, 0, 1]) {
    const v = (i * 32) / 7
    const q = (dv: number, y: number, o: number) => at(33 + o, y, v + dv)
    b.quad(q(-1.75, 1, 0.2), q(-1.75, 5.3, 0.2), q(1.75, 5.3, 0.2), q(1.75, 1, 0.2), oxblood)
    for (const s of signs) {
      b.quad(q(s * 0.9 - 0.75, 1.15, 0.26), q(s * 0.9 - 0.75, 5.1, 0.26), q(s * 0.9 + 0.75, 5.1, 0.26), q(s * 0.9 + 0.75, 1.15, 0.26), lacquer)
      for (let k = 0; k < 6; k++) {
        const y = 1.7 + (k >> 1) * 1.3, c = s * 0.9 + (k % 2 ? 0.36 : -0.36)
        b.quad(q(c - 0.13, y, 0.32), q(c, y + 0.13, 0.32), q(c + 0.13, y, 0.32), q(c, y - 0.13, 0.32), gilt)
      }
    }
  }
  spire(b, crown)
  for (const r of roofs.slice(7)) pearl(b, r)
}

/** Building outline for the camera's sightline test. The game's 41.5 m
 * contact circle stays the only thing the durian can touch. */
export const outline = [[-26, -19], [34.5, -19], [34.5, 19], [-26, 19]].map(([u, v]): [number, number] => {
  const [x, , z] = at(u, 0, v)
  return [x, z]
})
export const height = 30.8
