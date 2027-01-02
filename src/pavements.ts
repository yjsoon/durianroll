import { addNeighbours, gather, type Crowd } from './habitats'
import { lunchRush } from './swarm/lunch-rush'
import { walkingSigns } from './swarm/sign-trail'
import { snackTrails } from './swarm/snack-trails'
import { CityGaps } from './swarm/city-gaps'
import { Forest } from './forest'
import { FootpathFinds } from './crumbs'
import { flyerItems } from './flyer-plan'
import { beachProps } from './strand'
import { promenadeItems, merlionItems } from './promenade'
import { addFixtures } from './grounds'
import { Junctions, type JunctionData } from './junctions'
import { poles } from './wayfinding'
import { makeProp, type Item } from './items'
import { aisle, local } from './market'
import { pathFor, patrol, position } from './motion'
import { hash, mulberry } from './geo'
import type { SurveyData } from './survey'

const grid = (i: number, j: number) => 1000 * i + j
const tileAt = (x: number, z: number) => Math.floor(x / 2048) + '_' + Math.floor(z / 2048)
const cellSize = 96
type Feature = () => Item[]
type Bucket = { features: Feature[]; items?: Item[]; crowds?: Crowd[]; people?: Item[] }

// The survey is already streamed with the nearby map. Keep a spatial
// index of the raw features and only assemble the closest bits of path.
// A railing breaks up bay by bay instead of pulling up an entire street.
export class Pavements {
  readonly forest = new Forest()
  readonly crumbs = new FootpathFinds()
  readonly junctions = new Junctions()
  readonly gaps = new CityGaps()
  tiles = new Map<string, Map<number, Bucket>>()
  private night = false
  // The office crowd goes home once the lights come on. Only the walkers are
  // assembled again. Props stay where the player left them.
  setNight(night: boolean) {
    if (night === this.night) return
    this.night = night
    for (const tile of this.tiles.values()) for (const b of tile.values()) b.people = undefined
  }
  private items(b: Bucket) {
    return (b.items ??= b.features.flatMap((fn) => fn()))
  }
  private people(b: Bucket) {
    return (b.people ??= gather(b.crowds ?? [], this.night))
  }
  private mapped = new Set<string>()
  private exit?: Generator<void>
  hasNeighbours(x: number, z: number) {
    return this.mapped.has(tileAt(x, z))
  }
  // Make roadside objects available as soon as either layer arrives.
  // A slow or missing supplement never delays the kerb and road paint.
  loadHeads(poles: JunctionData['poles']) {
    this.junctions.load(poles)
    for (const key of this.tiles.keys()) this.addHeads(key)
  }
  private addHeads(key: string) {
    const tile = this.tiles.get(key)!
    for (const p of this.junctions.add(key)) {
      const i = grid(Math.floor(p.x / cellSize), Math.floor(p.z / cellSize))
      let b = tile.get(i)
      if (!b) {
        b = { features: [] }
        tile.set(i, b)
      }
      // Late arrivals can meet an already materialised cell.
      if (b.items) b.items.push(p)
      else b.features.push(() => [p])
    }
  }
  has(x: number, z: number) {
    return this.tiles.has(tileAt(x, z))
  }
  remove(id: string) {
    this.exit = undefined
    this.mapped.delete(id)
    this.crumbs.remove(id)
    this.tiles.delete(id)
    this.junctions.remove(id)
    this.forest.remove(id)
  }
  add(
    key: string,
    {
      bollard,
      rail,
      foot,
      grounds,
      habitat,
      forest,
    }: Pick<SurveyData, 'bollard' | 'rail' | 'foot' | 'grounds' | 'habitat' | 'forest'>,
  ) {
    const cells = new Map<number, Bucket>()
    this.exit = undefined
    this.tiles.set(key, cells)
    const bucket = (x: number, z: number) => {
      const i = grid(Math.floor(x / cellSize), Math.floor(z / cellSize))
      if (!cells.has(i)) cells.set(i, { features: [] })
      return cells.get(i)!
    }
    const add = (x: number, z: number, make: Feature) => void bucket(x, z).features.push(make)
    if (key === '0_-1') {
      promenadeItems(add)
      flyerItems(add, makeProp)
    }
    if (key === '-1_-1') merlionItems(add)
    if (key === '-2_-1') lunchRush(add)
    beachProps(key, add)
    walkingSigns(key, add, makeProp)
    snackTrails(key, add)
    if (forest) this.forest.add(key, forest, add)
    if (grounds) addFixtures(key, grounds, add, forest?.verge)
    for (const p of poles(key)) add(p.x, p.z, () => [p])
    this.addHeads(key)
    for (const [i, [x, z]] of bollard.entries()) add(x, z, () => [makeProp('post' + key + '/' + i, 40, x, z)])
    for (const [i, p] of rail.entries())
      for (let j = 2; j < p.length; j += 2) {
        const u = p[j - 2],
          v = p[j - 1],
          dx = p[j] - u,
          dz = p[j + 1] - v
        const l = Math.hypot(dx, dz)
        if (l < 0.23) continue
        const divisions = Math.max(1, Math.ceil(l / 2.6))
        const count = Math.ceil(divisions / 10)
        for (let group = 0; group < count; group++) {
          const n = group * 10,
            m = Math.min(divisions, n + 10),
            mid = ((n + m) * 0.5) / divisions
          add(u + dx * mid, v + dz * mid, () => {
            const parts: Item[] = []
            const yaw = Math.atan2(-dz, dx),
              len = l / divisions
            for (let k = n; k < m; k++) {
              const f = (k + 0.5) / divisions
              const section = makeProp(
                'rail' + key + '/' + i + '/' + j + '/' + k,
                41,
                u + dx * f,
                v + dz * f,
                yaw,
                Math.max(1.07, len),
              )
              section.rail = len
              parts.push(section)
            }
            return parts
          })
        }
      }
    if (habitat) {
      this.mapped.add(key)
      addNeighbours(key, habitat, (x, z, crowd) => void (bucket(x, z).crowds ??= []).push(crowd))
      return
    }
    this.mapped.delete(key)
    // Fallback for a missing or older optional region.
    // Follow the actual vertices, not a straight line across the corner.
    for (const [i, p] of foot.entries()) {
      const seed = hash(key + ':' + i)
      const path = pathFor(Array.from({ length: p.length / 2 }, (_, n) => ({ x: p[n * 2], z: p[n * 2 + 1] })))
      if (path.length < 8) continue
      const rand = mulberry(seed)
      const walkers = Math.floor(path.length / 26 + rand())
      for (let j = 0; j < walkers; j++) {
        const at = ((j + 0.5) * path.length) / walkers,
          span = Math.min(12, (0.48 * path.length) / walkers)
        const first = { x: 0, z: 0, yaw: 0 },
          last = { ...first },
          middle = { ...first }
        position(path, at - span, first)
        position(path, at + span, last)
        position(path, at, middle)
        const { f, r } = local(middle.x, middle.z)
        if (f > -16 && f < 102 && r > -70 && r < 16) continue
        const style = Math.floor(rand() * 6),
          startTime = rand() * span * 3.7
        const speed = (style === 1 || style === 4 ? 1.55 : 0.91) + rand() * 0.3
        add(middle.x, middle.z, () => {
          const person = patrol('foot' + key + '/' + i + '/' + j, first, last, style, speed, startTime, false)
          const points = [first]
          for (let k = 1; k < path.distance.length - 1; k++) {
            if (path.distance[k] <= at - span || path.distance[k] >= at + span) continue
            points.push({ x: path.line[2 * k], z: path.line[2 * k + 1], yaw: 0 })
          }
          points.push(last)
          person.motion!.path = pathFor(points, seed % 2 ? 0.28 : -0.28)
          return [person]
        })
      }
    }
  }
  // The player can turn back before leaving the hall. Cache the same
  // path objects as around() without starting any patrol or animation.
  private *prepareExit() {
    const { x, z } = aisle(32, 0)
    yield* this.crumbs.warmExit(x, z)
    const r = 151 // 114 m visibility, 17 m overlap and the length of the ramp
    for (let i = Math.floor((x - r) / cellSize); i <= Math.floor((x + r) / cellSize); i++)
      for (let j = Math.floor((z - r) / cellSize); j <= Math.floor((z + r) / cellSize); j++)
        for (const tile of this.tiles.values()) {
          const b = tile.get(grid(i, j))
          if (!b || (b.items && b.people)) continue
          this.items(b)
          this.people(b)
          yield
        }
  }
  warmExit() {
    return !(this.exit ??= this.prepareExit()).next().done
  }
  // Everything the loaded surveys hold within reach of a walk. Assembling
  // a cell only caches its walkers and props. None joins the street until
  // the player arrives, as before.
  within(x: number, z: number, r: number) {
    const items: Item[] = []
    for (let i = Math.floor((x - r) / cellSize); i <= Math.floor((x + r) / cellSize); i++)
      for (let j = Math.floor((z - r) / cellSize); j <= Math.floor((z + r) / cellSize); j++) {
        const id = grid(i, j)
        for (const tile of this.tiles.values()) {
          const b = tile.get(id)
          if (!b) continue
          items.push(...this.items(b), ...this.people(b))
        }
      }
    return items
  }
  around(x: number, z: number, d: number) {
    const items = this.gaps.around(x, z, d, this.crumbs.around(x, z, d))
    if (d >= 63) return items
    const r = Math.max(114, Math.min(d * 5 + 40, 210))
    for (let i = Math.floor((x - r - 17) / cellSize); i <= Math.floor((x + r + 17) / cellSize); i++)
      for (let j = Math.floor((z - r - 17) / cellSize); j <= Math.floor((z + r + 17) / cellSize); j++) {
        const id = grid(i, j)
        for (const tile of this.tiles.values()) {
          const b = tile.get(id)
          if (!b) continue
          if (d <= 22)
            for (const item of this.people(b)) {
              const line = item.motion!.path.line
              // Walkers are drawn to 43 m. Add half a path and the roll before
              // the next refresh, so a crowd further off costs nothing.
              if (
                item.k === -4 &&
                Math.hypot((line[0] + line[2]) / 2 - x, (line[1] + line[3]) / 2 - z) > 56 + Math.max(5, d * 0.61)
              )
                continue
              if (Math.abs(line[0] - x) < 69 && Math.abs(line[1] - z) < 69) items.push(item)
            }
          for (const item of this.items(b)) {
            if (item.motion) {
              const line = item.motion.path.line
              if (d <= 22 && Math.abs(line[0] - x) < 69 && Math.abs(line[1] - z) < 69) items.push(item)
            } else if (Math.abs(item.x - x) < r && Math.abs(item.z - z) < r && item.s >= 0.02 * d)
              items.push(item)
          }
        }
      }
    return items
  }
}
