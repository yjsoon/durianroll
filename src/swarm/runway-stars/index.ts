import * as T from 'three'
import airport from '../../changi.json'
import type { Game } from '../../game'
import { Batch } from '../../landmarks'
import { stencil } from '../../stencil'
import data from './holds.json'

/** Strip index, u, v, heading towards the runway, sign verge (-1 left, 1
 * right, 0 none) and taxiway designator, in the airport's local frame. */
export type Hold = [number, number, number, number, number, string]
export const holds = data as Hold[]

const white = 0xfff4d6,
  yellow = 0xffb72b,
  green = 0x2ff08c,
  red = 0xff4032,
  amber = 0xff9d1c,
  plate = 0xb01f2a,
  black = 0x10141f
// The unlit day boards in aerodrome.ts. Each night board encloses one.
export const boards = [
  [0, -1, -2302],
  [0, 1, 1654],
  [1, 1, 3378],
  [1, -1, -548],
  [2, -1, -624],
  [2, 1, 3380],
]
// Real lenses are under a pixel wide from the rolling camera, so they grow
// with the durian. `every` thins the row, `sign` scales the upright signs.
export const levels = [
  { from: 0, lens: 1.1, glow: 3.2, every: 1, sign: 1, low: 0.12 },
  { from: 40, lens: 3, glow: 8, every: 1, sign: 2, low: 0.16 },
  { from: 500, lens: 7, glow: 17, every: 2, sign: 0, low: 0.5 },
]
type Level = (typeof levels)[number]

// Pools of light on the ground. Every triangle starts at an inner vertex:
// WebGL blends to the clear rim, while Lite fills with that first alpha.
class Pools {
  private pos: number[] = []
  private rgba: number[] = []
  private index: number[] = []
  private tint = new T.Color()
  private put(u: number, y: number, v: number, alpha: number) {
    this.pos.push(u, y, v)
    this.rgba.push(...[this.tint.r, this.tint.g, this.tint.b, alpha].map((n) => Math.round(255 * n)))
  }
  disc(u: number, v: number, y: number, r: number, color: number) {
    this.tint.set(color)
    const o = this.pos.length / 3
    for (const [k, alpha] of [
      [0.46, 0.42],
      [0.46, 0.14],
      [1, 0],
    ])
      for (let i = 0; i < 6; i++)
        this.put(u + r * k * Math.sin((i * Math.PI) / 3), y, v + r * k * Math.cos((i * Math.PI) / 3), alpha)
    for (let i = 1; i < 5; i++) this.index.push(o, o + i, o + i + 1)
    for (let i = 0; i < 6; i++) {
      const a = o + 6 + i,
        b = o + 6 + ((i + 1) % 6)
      this.index.push(a, a + 6, b + 6, a, b + 6, b)
    }
  }
  // A bar of threshold lamps shares one pool, reaching from v to v + d.
  bar(u: number, v: number, y: number, w: number, d: number, color: number) {
    this.tint.set(color)
    const o = this.pos.length / 3
    for (const f of [0, 1]) for (const a of [-w, w]) this.put(u + a, y, v + f * d, f ? 0 : 0.3)
    this.index.push(o, o + 2, o + 3, o, o + 3, o + 1)
  }
  build() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new T.Uint8BufferAttribute(this.rgba, 4, true))
    g.setIndex(this.index)
    g.computeBoundingSphere()
    return g
  }
}
// A lens stands on the ground. Its two ends carry the colours that landing
// and departing traffic see, so the runway reads correctly from either way.
function lens(b: Batch, u: number, v: number, size: number, south: number, north: number) {
  const r = size / 2,
    top: [number, number, number] = [u, size * 0.85, v]
  b.tri([u - r, 0, v + r], [u + r, 0, v + r], top, south)
  b.tri([u + r, 0, v - r], [u - r, 0, v - r], top, north)
  const side = south === red || north === red ? green : south === north ? south : white
  b.tri([u + r, 0, v + r], [u + r, 0, v - r], top, side)
  b.tri([u - r, 0, v - r], [u - r, 0, v + r], top, side)
}
// Edge lamps every 52 m sit on the painted fixtures measured from each end.
// Where the halves meet, one lamp gives way if the pair is too close.
export function edgeLamps(v0: number, v1: number) {
  const half = Math.floor((v1 - v0) / 104),
    gap = v1 - v0 - half * 104
  const out: number[] = []
  for (let i = 1; i <= half; i++) out.push(v0 + 52 * i)
  for (let i = gap + 52 <= 60 ? half - 1 : half; i > 0; i--) out.push(v1 - 52 * i)
  return out
}
function runways(b: Batch, p: Pools, l: Level) {
  for (const { u, v0, v1 } of airport.strips) {
    edgeLamps(v0, v1).forEach((v, i) => {
      if (i % l.every) return
      for (const s of [-1, 1]) {
        // White, but yellow to traffic with less than 600 m left to run.
        const south = v < v0 + 600 ? yellow : white,
          north = v > v1 - 600 ? yellow : white
        lens(b, u + 32 * s, v, l.lens, south, north)
        p.disc(u + 32 * s, v, l.low, l.glow, south === north ? white : yellow)
      }
    })
    for (const s of [-1, 1]) {
      const end = s > 0 ? v1 : v0,
        bar = end - s * 7
      // Green outside the threshold, red to traffic running out of runway.
      const colours: [number, number] = s > 0 ? [green, red] : [red, green]
      for (let i = -4; i <= 4; i += l.every) lens(b, u + i * 5.68, bar, l.lens, ...colours)
      for (const k of [-32, 32]) lens(b, u + k, end, l.lens, ...colours)
      p.bar(u, bar, l.low, 34, s * l.glow * 1.7, green)
      p.bar(u, bar, l.low, 34, -s * l.glow, red)
    }
  }
}
type Face = (a: number, y: number) => [number, number, number]
export function runwayName(h: Hold) {
  const { ref, v0, v1 } = airport.strips[h[0]]
  const [south, north] = ref.split('/')
  // At the very end only one direction can depart. Otherwise list the
  // designators in the order their thresholds lie, left to right.
  if (h[2] > v1 - 100) return south
  if (h[2] < v0 + 100) return north
  return Math.cos(h[3]) < 0 ? south + '-' + north : north + '-' + south
}
function identifiers(b: Batch, p: Pools, l: Level) {
  for (const h of holds) {
    const [, u, v, yaw, verge, ref] = h
    const hu = Math.cos(yaw),
      hv = Math.sin(yaw)
    // Metres right of and ahead of a pilot facing the runway.
    const at = (a: number, f: number) => [u - hv * a + hu * f, v + hu * a + hv * f]
    for (const s of [-1, 1]) {
      const [x, z] = at(15.5 * s, 0)
      lens(b, x, z, l.lens, amber, amber)
      p.disc(x, z, l.low, l.glow, amber)
    }
    if (!l.sign) continue
    const flat =
      (from: number, y: number): Face =>
      (a, f) => {
        const [x, z] = at(a, from + f)
        return [x, y, z]
      }
    const mark = (text: string, from: number, w: number, d: number, back: number, ink: number) => {
      const q = flat(from, l.low * 0.8)
      b.quad(q(-w / 2, -d / 2), q(w / 2, -d / 2), q(w / 2, d / 2), q(-w / 2, d / 2), back)
      stencil(b, text, flat(from, l.low * 1.3), w * 0.92, d * 0.7, ink, 0.17)
    }
    const name = runwayName(h)
    mark(name, -7, name.length * 3.2, 7, plate, white)
    if (ref) mark(ref, -18, ref.length * 5 + 2, 11, black, yellow)
    if (!verge) continue
    // Location then runway for the waiting pilot, taxiway on the back.
    const k = l.sign,
      pitch = 1.1 * k,
      tall = 2.3 * k,
      depth = 0.5 * k
    const w1 = ref ? (ref.length + 0.6) * pitch : 0,
      w2 = (name.length + 0.6) * pitch,
      mid = verge * (18.5 + (w1 + w2) / 2)
    const left = mid - (w1 + w2) / 2
    const part = (from: number, w: number, back: number) => {
      const [x, z] = at(from + w / 2, 0)
      b.box(x, 0, z, w, tall, depth, back, yaw + Math.PI / 2)
    }
    const word = (text: string, centre: number, w: number, side: number, ink: number) =>
      stencil(
        b,
        text,
        (a, y) => {
          const [x, z] = at(centre - a * side, (side * depth * 1.12) / 2)
          return [x, y + tall / 2, z]
        },
        w * 0.94,
        tall * 0.62,
        ink,
        0.17,
      )
    part(left + w1, w2, plate)
    const back = (a: number, y: number): [number, number, number] => {
      const [x, z] = at(a, depth * 0.52)
      return [x, y, z]
    }
    const right = left + w1 + w2
    b.quad(back(left, 0), back(right, 0), back(right, tall), back(left, tall), black)
    if (ref) {
      part(left, w1, black)
      word(ref, left + w1 / 2, w1, -1, yellow)
      word(ref, mid, w1, 1, yellow)
    }
    word(name, left + w1 + w2 / 2, w2, -1, white)
  }
  if (!l.sign) return
  for (const [strip, end, v] of boards) {
    const { u, ref } = airport.strips[strip],
      k = l.sign
    for (const s of [-51, 51]) {
      b.box(u + s, 0, v, 5.2 * k, 2.5 * k, 1.3 * k, plate)
      for (const f of [-1, 1])
        stencil(
          b,
          ref.split('/')[end > 0 ? 0 : 1],
          (a, y) => [u + s + f * a, y + 1.25 * k, v + f * 0.68 * k],
          4.9 * k,
          1.7 * k,
          white,
          0.17,
        )
    }
  }
}
export function starGeometry(level: number) {
  const b = new Batch(),
    p = new Pools(),
    l = levels[level]
  runways(b, p, l)
  identifiers(b, p, l)
  const lamps = (b.build('').children[0] as T.Mesh).geometry
  // Unlit, so normals would only cost memory.
  lamps.deleteAttribute('normal')
  return { lamps, pools: p.build() }
}
/** Changi's runway lights at night. Add it to the pavement's parent, so it
 * leaves with the pavement when the airport or the island is collected. */
export class RunwayStars {
  root = new T.Group()
  private built: (T.Group | undefined)[] = []
  private lampMat?: T.MeshBasicMaterial
  private poolMat?: T.MeshBasicMaterial
  constructor(private parent: T.Object3D) {
    this.root.name = 'Changi · runway stars'
  }
  update(g: Game) {
    const night = !!(g as Game & { night?: boolean }).night
    this.root.visible = night
    if (!night) return
    if (!this.root.parent) this.parent.add(this.root)
    const at = levels.filter((l) => g.visual >= l.from).length - 1
    this.built[at] ??= this.build(at)
    this.built.forEach((o, i) => o && (o.visible = i === at))
  }
  private build(level: number) {
    this.lampMat ??= new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
    this.poolMat ??= new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    })
    const { lamps, pools } = starGeometry(level),
      o = new T.Group()
    o.add(new T.Mesh(lamps, this.lampMat), new T.Mesh(pools, this.poolMat))
    this.root.add(o)
    return o
  }
}
