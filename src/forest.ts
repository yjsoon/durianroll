/** NParks trails at street scale. See /map/FOREST.txt. Only the nearby
 * street tile is decoded. Animals use the same clock and contact bodies
 * as the rest of the island. Their groups and routes are game placements. */
import { hash, mulberry, offsetLine, segDist, type Pt } from './geo'
import { makeProp, type Item, type Path } from './items'
import { motor, pathFor, patrol, position } from './motion'
import type { VergeMove } from './grounds'
import { macaque, mynah } from './neighbours'
import { keruing, petai, rhododendron, taro, trailMarker, giantTaro } from './forest-art'

export const windfall = 'wild-encounters/windfall'
export const macRitchieStart = { x: -2163.7, z: -6714.75, yaw: -0.88, d: 3.45, hall: false }
export type ForestData = {
  banks?: [x: number, z: number, u: number, v: number][]
  shore?: number[]
  parallel?: number[]
  verge?: VergeMove[]
  paths: [name: string, style: number, bank: number, ...points: number[]][]
  signs?: [x: number, z: number, yaw: number, label: string, ref: number][]
  blooms?: [x: number, z: number, palette: number][]
  taro?: [x: number, z: number][]
  trees?: [x: number, z: number, height: number, radius: number, type: number][]
  huts?: [x: number, z: number, yaw: number, ref: number][]
}
export type TrailSection = {
  id: string
  name: string
  seed: number
  style: number
  bank: number
  path: Path
  points: Pt[]
  x: number
  z: number
  junction: boolean
}
export const widths = [3.27, 2.56, 2.9, 2.78]
type Add = (x: number, z: number, make: () => Item[]) => void

function sample(path: Path, at: number, offset = 0) {
  const p = { x: 0, z: 0, yaw: 0 }
  position(path, at, p, offset)
  return p
}

// The fork has a hand-placed line of windfalls pointing up the main
// trail. An uninterrupted roll gathers just enough for the first troop.
function trailhead() {
  const { x, z, yaw } = macRitchieStart
  const f = Math.sin(yaw),
    c = Math.cos(yaw)
  const local = (along: number, across: number) => ({
    x: x + f * along + c * across,
    z: z - c * along + f * across,
  })
  const out: Item[] = []
  const fruit = [
    [2.62, 0.64, petai],
    [2.94, -0.84, taro],
    [3.3, 0.23, rhododendron],
    [3.76, 1.06, taro],
    [4.3, -0.26, keruing],
    [4.53, -1.4, rhododendron],
    [4.83, 0.45, petai],
    [5.6, -0.57, taro],
    [5.97, 1.49, keruing],
    [6.52, 1.24, taro],
    [7.22, -0.19, rhododendron],
    [7.55, -1.25, petai],
    [8.14, -0.77, taro],
    [8.29, 0.98, petai],
    [9.42, 0.29, taro],
    [9.82, -1.21, keruing],
    [10.41, 1.6, rhododendron],
  ]
  for (const [i, [a, b, k]] of fruit.entries()) {
    const p = local(a, b)
    out.push(makeProp('windfall/' + i, k, p.x, p.z, i * 2.399))
  }

  // The lead animal moves across the player's path. Leave enough
  // room to watch each of the others run before it can be rolled up.
  const group = [
    [12.9, 1.49, 14.1, -1.32, 0.65, 0.26],
    [19.7, -1.26, 24.2, -0.58, 0.87, 3.07],
    [30.9, -0.33, 32.6, -3.29, 1.07, 3.9],
    [38.8, -4.27, 42.2, -3.97, 0.79, 2.2],
    // Two scouts keep to the sides of the fork. A straight roll
    // passes safely between them while gathering the first windfalls.
    [5.4, 3.69, 2.83, 2.58, 0.56, 1.14],
    [5.02, -4.58, 2.21, -2.54, 0.79, 2.19],
  ]
  for (const [i, [u, v, w, h, speed, offset]] of group.entries()) {
    const a = local(u, v),
      b = local(w, h)
    const animal = makeProp('troop/' + i, macaque, a.x, a.z)
    animal.motion = motor(pathFor([a, b]), speed, offset, 0.76, true)
    out.push(animal)
  }
  const lunch = local(4.51, 3.15)
  out.push(makeProp(windfall, 6, lunch.x, lunch.z))
  return out
}

function railing(section: TrailSection, out: Item[]) {
  // Rail only on the water side. Leave an opening at the Prunus fork.
  const points = offsetLine(section.points, section.bank * 1.2)
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1]
    const dx = points[i][0] - x,
      dz = points[i][1] - z
    const len = Math.hypot(dx, dz)
    if (len < 0.24) continue
    const n = Math.ceil(len / 2.6)
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n
      if (section.junction && section.path.distance[i - 1] + t * len < 11) continue
      const it = makeProp(
        section.id + '/rail/' + i + '/' + j,
        41,
        x + t * dx,
        z + t * dz,
        Math.atan2(-dz, dx),
        Math.max(1.07, len / n),
      )
      it.rail = len / n
      out.push(it)
    }
  }
}

function walkers(section: TrailSection, out: Item[]) {
  const { path, id, style, seed } = section,
    rand = mulberry(seed ^ 0x2413f0)
  if (path.length < 8 || section.junction) return
  const count = +(rand() < (style === 2 ? 0.88 : style === 1 ? 0.38 : 0.32)) + +(style === 2 && rand() < 0.51)
  for (let j = 0; j < count; j++) {
    const runner = rand() < 0.63
    const look = runner ? (rand() < 0.5 ? 1 : 4) : 5
    const a = sample(path, 1.2),
      b = sample(path, path.length - 1.2)
    const hiker = patrol(
      id + '/hike/' + j,
      a,
      b,
      look,
      (runner ? 1.73 : 0.9) + rand() * 0.36,
      rand() * 2 * path.length,
      false,
    )
    const points = [a]
    for (const t of path.distance) if (t > 1.2 && t < path.length - 1.2) points.push(sample(path, t))
    points.push(b)
    hiker.motion!.path = pathFor(points, (j === 0 ? -1 : 1) * (0.34 + 0.3 * rand()))
    out.push(hiker)
  }
}

function wildlife(section: TrailSection, out: Item[]) {
  const { path, id, style, seed } = section,
    rand = mulberry(seed ^ 0x7a2b19)
  if (path.length < 12) return
  const x = section.x - macRitchieStart.x,
    z = section.z - macRitchieStart.z
  if (x * x + z * z < 54 * 54) return
  const troop = rand() < (style === 2 ? 0.036 : style === 1 ? 0.127 : 0.216)
  if (!troop && rand() > 0.18) return
  const count = troop ? 2 + Math.floor(rand() * 3) : 1 + Math.floor(rand() * 2)
  const lane = style === 1 ? 0.77 : 1.29
  for (let i = 0; i < count; i++) {
    const center = ((i + 0.5) * path.length) / count
    const spread = Math.min(1 + rand() * 1.82, path.length / (count * 2.5))
    const across = (rand() * 2 - 1) * lane
    const start = sample(path, center - spread, across),
      end = sample(path, center + spread, -across)
    const it = makeProp(id + '/wild/' + i, troop ? macaque : mynah, start.x, start.z)
    it.motion = motor(
      pathFor([start, end]),
      (troop ? 0.54 : 0.27) * (1 + rand() * 0.94),
      rand() * spread * 4,
      troop ? 0.76 : 0.23,
      true,
    )
    out.push(it)
  }
}

function onTrail(section: TrailSection) {
  const { id, path, name, seed, style } = section
  const out: Item[] = []
  const rand = mulberry(seed)
  if (style === 1 && (section.junction || seed % 7 < 2)) railing(section, out)
  if (name === 'MacRitchie Nature Trail' && section.junction) out.push(...trailhead())
  walkers(section, out)
  wildlife(section, out)
  // Windfalls gather in little clusters, with occasional clear patches.
  // Boardwalks stay relatively swept. No snacks on the reserve trails.
  const types = [
    keruing,
    petai,
    rhododendron,
    taro,
    taro,
    petai,
    name === 'Petai Trail' ? petai : name === 'Prunus Trail' ? rhododendron : keruing,
  ]
  for (let at = 1.26; at < path.length - 0.38; at += 2.15 + rand() * (style === 1 ? 4.3 : 2.05)) {
    const side = rand() < 0.5 ? -1 : 1
    const count = 1 + Math.floor(rand() * (style === 1 ? 1.33 : 2.6))
    for (let j = 0; j < count; j++) {
      const across = (j === 1 ? -side : side) * (0.12 + rand() * (style === 1 ? 0.84 : 1.46))
      const p = sample(path, Math.min(path.length - 0.18, at + j * 0.77), across)
      if (section.junction && Math.hypot(p.x - macRitchieStart.x, p.z - macRitchieStart.z) < 10.75) continue
      const k = types[Math.floor(rand() * types.length)]
      out.push(makeProp(id + '/leaf/' + out.length, k, p.x, p.z, rand() * 6.28))
    }
  }
  return out
}

type Segment = { a: Pt; b: Pt; name: string; half: number }
const cell = (x: number, z: number) => Math.floor(x / 32) * 10000 + Math.floor(z / 32)
export class Forest {
  readonly paths = new Map<string, TrailSection[]>()
  private tiles = new Map<string, Map<number, Segment[]>>()
  remove(key: string) {
    this.paths.delete(key)
    this.tiles.delete(key)
  }
  add(key: string, data: ForestData, add: Add) {
    const [west, north] = key.split('_').map((x) => Number(x) * 2048)
    const paths: TrailSection[] = []
    const cells = new Map<number, Segment[]>()
    this.paths.set(key, paths)
    this.tiles.set(key, cells)
    for (const [i, [name, style, bank, ...flat]] of data.paths.entries()) {
      const points: Pt[] = []
      for (let n = 0; n < flat.length; n += 2) points.push([west + flat[n] * 0.1, north + flat[n + 1] * 0.1])
      const path = pathFor(points.map(([x, z]) => ({ x, z })))
      const { x, z } = sample(path, path.length * 0.5)
      const id = 'reserve/' + key + '/' + i
      const junction = points.some(([x, z]) => Math.hypot(x + 2161.2, z + 6712.6) < 0.4)
      const section = { id, name, style, bank, path, points, x, z, seed: hash(id), junction }
      paths.push(section)
      add(x, z, () => onTrail(section))
      for (let j = 1; j < points.length; j++) {
        const a = points[j - 1],
          b = points[j]
        const entry = { name, a, b, half: widths[style] * 0.5 }
        for (
          let u = Math.floor((Math.min(a[0], b[0]) - 14) / 32);
          u <= Math.floor((Math.max(a[0], b[0]) + 14) / 32);
          u++
        )
          for (
            let v = Math.floor((Math.min(a[1], b[1]) - 14) / 32);
            v <= Math.floor((Math.max(a[1], b[1]) + 14) / 32);
            v++
          ) {
            const id = u * 10000 + v
            if (!cells.has(id)) cells.set(id, [])
            cells.get(id)!.push(entry)
          }
      }
    }
    for (const [u, v, yaw, label, ref] of data.signs ?? []) {
      const x = west + u * 0.1,
        z = north + v * 0.1
      add(x, z, () => {
        const post = makeProp('trailsign/' + ref, trailMarker, x, z, yaw * 0.001)
        post.stop = label
        post.r = 0.71
        return [post]
      })
    }
    for (const [u, v, yaw, ref] of data.huts ?? []) {
      const x = west + u * 0.1,
        z = north + v * 0.1
      add(x, z, () => {
        const hut = makeProp('hut/' + ref, 81, x, z, yaw * 0.001)
        hut.name = data.signs?.find((s) => s[4] === ref)?.[3] ?? hut.name
        return [hut]
      })
    }
    for (const [u, v] of data.taro ?? []) {
      const x = west + u * 0.1,
        z = north + v * 0.1
      add(x, z, () => [makeProp('taro/' + key + '/' + u + '/' + v, giantTaro, x, z, (u * 7 + v * 13) % 6.28)])
    }
    for (const [u, v, h, r, k] of data.trees ?? []) {
      const x = west + u * 0.1,
        z = north + v * 0.1
      add(x, z, () => {
        const it = makeProp(
          'rainforest/' + key + '/' + u + '/' + v,
          k === 6 ? 17 : 18,
          x,
          z,
          (u * 23 + v * 31) % 6.28,
          h,
        )
        // These samples describe crown size and cover. They cannot
        // identify individual tree species from the remote survey.
        if (k !== 6) it.name = 'Forest tree'
        it.crown = [Math.min(0.1 * r, h * 0.5, 7.6), k === 6 ? 6 : 9]
        return [it]
      })
    }
  }
  // A lookup is only needed on a loaded reserve tile. The same index
  // clears stray trunks from the path and keeps reservoir spray off it.
  onPath(x: number, z: number, margin = 0) {
    const key = cell(x, z)
    for (const cells of this.tiles.values()) {
      const nearby = cells.get(key)
      if (nearby) for (const r of nearby) if (segDist(x, z, r.a, r.b) < r.half + margin) return true
    }
    return false
  }
  place(x: number, z: number) {
    let closest = 13,
      title
    const key = cell(x, z)
    for (const cells of this.tiles.values()) {
      const nearby = cells.get(key)
      if (!nearby) continue
      for (const r of nearby) {
        const gap = segDist(x, z, r.a, r.b)
        if (gap < closest) {
          closest = gap
          title = r.name
        }
      }
    }
    return title
  }
}
