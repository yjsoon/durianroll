import { walkingLimit, type RowHouses } from './rows'
import type { SizeRally } from './size-rally'
import { Encounters } from './swarm/wild-encounters/encounters'
import { KampongFlock } from './swarm/kampong-flock/flock'
import { WallHold } from './swarm/lost-turn/wall-hold'
import type { CableRide } from './cable-ride'
import { CableTraffic, gondola, touchesCabin } from './ropeway'
import { Shunt } from './shunt'
import { stoolStack, gateId, tapeHit, inLane } from './breakfast-lane'
import { Service } from './swarm/wok-hei/service'
import { Meal } from './swarm/chope-chain/order'
import { Delivery } from './spill'
import { Flick } from './flick'
import { Shore } from './water'
import { bookOut, tekongProps } from './tekong'
import { recessStart, recessProps } from './recess'
import { supperStart, supperProps } from './satay'
import { Buoyancy } from './buoyancy'
import { lotusPools } from './lotus-pools'
import { Traction } from './traction'
import { Play, isMatchBall } from './kick'
import type { Walk } from './walks'
import type { Roar } from './roar'
import type { AfterSchool } from './after-school'
import { SlideRide } from './slide-ride'
import { Scramble } from './scramble'
import { Squeeze } from './swarm/street-stalls/squeeze'
import { beneath, lofted, pressed } from './swarm/lofted'
import { SecondHelping, returnBonus } from './second-helping'
import { cargoManifest, type PortRun } from './port-run'
import type { Groves } from './groves'
import { flyerHeadroom, flyerLift, flyerPool } from './flyer-plan'
import { aboveWater, walkways, type Street } from './bay-paths'
import { linkBay } from './swarm/city-gaps'
import { underWildlife } from './footbridges'
import { erp, frames, crossedERP, type Gantry } from './erp'
import { Passages, passageContacts, type Passage, type PassageRow } from './passages'
import { deckContacts, deckLimit, planDeck, type VoidDeck } from './void-deck'
import busCanopies from './bus-canopies.json'
import { setFlatHeights, type Housing } from './housing'
import type { Corners } from './corners'
import { trees, byTrunk } from './heritage'
import type { Shopfronts } from './shopfronts'
import { overhead, overpasses } from './wayfinding'
import type { TrialGhost } from './ghost'
import { canPull, goldenKopi, kopiDuration, Streak, pullRadius } from './combo'
import { type Harbour, ship } from './harbour'
import { AirTraffic, isAir } from './aviation'
import { SetProgress } from './sets'
import { fillFraction } from './estate'
import { Trail } from './trail'
import { Queues } from './boarding'
import { aboard, isAnimal, walkerHeight } from './neighbours'
import { box, polygon, support, surfaces, yields, pressedHeight, type Contact } from './contact'
import { malls, mallSkip, setMallHeights } from './malls'
import { cbdWings, cbd, cbdBase, cbdTower, cbdSkip, setCbdHeights } from './cbd'
import { cityItems, cityReplacements, keepsake, isFind, souvenirKey, isSite } from './districts'
import { isMrt, MRT, type RailItem } from './mrt-data'
import { rollUp, touchesCar } from './swarm/mrt-snake/rail'
import { measureIsland, landingRadius, islandGain, finalSize, type Island } from './islands'
import { Pavements } from './pavements'
import { postHeight } from './signs'
import { kindOf, type Order } from './order-slip'
import { celebration } from './finale'
import { clamp, segDist, inPoly, offsetLine, type Pt } from './geo'
import { makeProp, type Item } from './items'
import { opening } from './stock'
import { moveTraffic, giveWay } from './lanes'
import { orderBuses } from './swarm/junction-priority'
import { drive, roadContact, level, separated, portalDistance, inRoad } from './road-level'
import type { ExpressTraffic } from './express-traffic'
import type { Expressways, RoadPoint, Choice } from './expressways'
import type { Traffic } from './traffic'
export { opening, makeProp, type Item }
import { marketOutline } from './market-shell'
import { marketLimit, heading, start, world, local, aisle, hallLocal } from './market'
export type Sky = [number, number, number, number, number, number, number, number, number?]
export type Overview = {
  land: number[][]
  green: number[][]
  water: number[][]
  islands: string[]
  chunks: string[]
}
export type Chunk = {
  b: [number, string, string, number[], number][]
  r: Street[]
  sign?: [number, number, number, number][]
  paint?: [number, number, number, number][]
  l: [number, number][]
  t: [number, number, number][]
}
export const rollLimit = 240
export type Goal = { title: string; time: number; target: number }
export const trials: Goal[] = [
  { title: 'Market rush', time: 90, target: 3 },
  { title: 'Catch the bus', time: 210, target: 48 },
  { title: 'Skyline sprint', time: 360, target: 1200 },
]
export const format = (d: number) =>
  d < 1
    ? Math.round(d * 100) + ' cm'
    : d < 10
      ? d.toFixed(2) + ' m'
      : d < 1000
        ? Math.floor(d) + ' m'
        : (Math.floor(d + 1e-7) / 1000).toFixed(3).replace(/0$/, '') + ' km'
// Round a requirement up to the next display unit. Rounding a size
// down would promise the player a pickup before it is physically possible.
export function requirement(metres: number) {
  if (metres < 1) return Math.ceil(metres * 100 - 1e-6) + ' cm'
  if (metres < 1000) return Math.ceil(metres * 100 - 1e-6) / 100 + ' m'
  return Math.ceil(metres - 1e-6) / 1000 + ' km'
}
export const spots: [string, number, number][] = [
  ['Tiong Bahru', start.x, start.z],
  ['Chinatown', -1370, 228],
  ['Marina Bay', -420, 210],
  ['Orchard', -2710, -2157],
  ['Sentosa', -3961, 3781],
  ['Little India', -712, -2425],
  ['Toa Payoh', -963, -5306],
  ['Queenstown', -8984, -1102],
  ['Bukit Timah', -8720, -6240],
  ['Kallang', 2004, -2189],
  ['Geylang', 3430, -3700],
  ['East Coast', 6672, -2389],
  ['Bedok', 8192, -4392],
  ['Changi', 15226, -8157],
  ['Tampines', 9872, -7664],
  ['Pasir Ris', 10309, -9776],
  ['Punggol', 5261, -13342],
  ['Ang Mo Kio', -593, -9476],
  ['Bishan', -895, -7322],
  ['Woodlands', -7742, -16945],
  ['Sembawang', -4179, -18204],
  ['Yishun', -2343, -15994],
  ['Bukit Batok', -11852, -7087],
  ['Jurong East', -12647, -5371],
  ['Jurong West', -17724, -6255],
  ['Tuas', -23650, -4144],
  ['Jurong Island', -17809, 2316],
  ['Pulau Ubin', 11344, -14287],
  ['Pulau Tekong', 21674, -13045],
  ['Southern Islands', -919, 7036],
  ['Bukit Merah', -4578, 725],
  ['Hougang', 3992, -9450],
  ['Serangoon', 1920, -7284],
  ['Clementi', -10170, -3415],
  ['Choa Chu Kang', -12350, -11333],
  ['Mandai', -6800, -13240],
  ['Central Catchment', -5130, -8943],
]
export const ring = (a: number[]) =>
  Array.from({ length: a.length / 2 }, (_, i): Pt => [a[2 * i], a[2 * i + 1]])
export function bounds(a: number[]) {
  let l = Infinity,
    b = Infinity,
    r = -Infinity,
    t = -Infinity
  for (let i = 0; i < a.length; i += 2) {
    l = Math.min(l, a[i])
    r = Math.max(r, a[i])
    b = Math.min(b, a[i + 1])
    t = Math.max(t, a[i + 1])
  }
  return { x: (l + r) / 2, z: (b + t) / 2, w: r - l, d: t - b }
}
export const canTake = (d: number, size: number) => size * 4 <= d + 1e-7
export const growth = (d: number, size: number) =>
  (d < 22 ? 0.43 : 0.225) * size * Math.min(1, (4 * size) / d) ** 0.91
const gridKey = (x: number, z: number) => Math.floor(x / 256) * 1e5 + Math.floor(z / 256)
// Use numeric lookups in the physics and camera loops. Keep the original
// string IDs for saves, tests and the collection, with one source of truth.
class Inventory extends Set<string> {
  portRevision = 0
  restored = 0
  buildings = new Uint8Array(0)
  private mark(id: string, value: number) {
    if (id[0] === 'b' && /^b(0|[1-9]\d*)$/.test(id)) this.buildings[Number(id.slice(1))] = value
    if (id[0] === 'i' || (id[0] === 'h' && /^h[msucf]\d/.test(id))) this.portRevision++
  }
  indexBuildings(count: number) {
    this.buildings = new Uint8Array(count)
    for (const id of this) this.mark(id, 1)
  }
  override add(id: string) {
    this.mark(id, 1)
    return super.add(id)
  }
  override delete(id: string) {
    this.restored++
    this.mark(id, 0)
    return super.delete(id)
  }
  override clear() {
    this.restored++
    this.portRevision++
    this.buildings.fill(0)
    super.clear()
  }
}
export class Game {
  rows?: RowHouses
  shops?: Shopfronts
  corners?: Corners
  passages = new PassageIndex()
  openings = new Passages()
  underLink?: Passage
  pavements = new Pavements()
  bank = 0
  soundwalk?: import('./swarm/soundwalk/walk').Walk
  x = start.x
  z = start.z
  vx = 0
  vz = 0
  yaw = heading
  d = 0.6
  count = 0
  elapsed = 0
  // Seconds the player has held a direction.
  pressed = 0
  moving = false
  readonly taken = new Inventory()
  private blockRadius = new Float64Array(0)
  // x and z of every building, side by side. Each physics step tests hundreds.
  private blockAt = new Float64Array(0)
  book = new Map<string, number>()
  // Saved with the roll, so a reloaded Countdown result keeps its chit.
  order: Order = {}
  islands: Island[] = []
  special: Item[] = []
  traffic?: Traffic
  groves?: Groves
  express?: Expressways
  footbridges = overpasses
  gantries: Gantry[] = []
  toll = (_gate: Gantry) => {}
  private lastToll = -99
  motorwayTraffic?: ExpressTraffic
  carriage?: RoadPoint
  cruise = false
  cruiseSpeed = 0
  turnOff?: Choice
  get highwayY() {
    const r = this.carriage
    return r ? level(r.road, r.at, r.lateral) : 0
  }
  get tunnel() {
    const r = this.carriage
    return !!r && r.road.span(r.at).grade < 0
  }
  // Cruise keeps the durian on the carriageway even at street level.
  get highwayOnly() {
    return !!this.carriage && (this.cruise || separated(this.carriage))
  }
  // A bridge crosses another road without putting the two streams of
  // traffic in contact. The same applies to the tube under the river.
  reachable(t: Item, highwayOnly?: boolean) {
    const car = t.motion?.highway
    if (car) {
      if (car.route.span(car.at).grade < 0 || this.tunnel) return this.carriage?.road === car.route
      return Math.abs(car.y - this.highwayY) < Math.max(0.82, this.d * 0.56)
    }
    return !(highwayOnly ?? this.highwayOnly)
  }
  readonly delivery = new Delivery()
  readonly meal = new Meal()
  readonly shunt = new Shunt()
  readonly flick = new Flick()
  readonly traction = new Traction()
  fresh?: import('./swarm/fresh-momentum/surge').Fresh
  readonly play = new Play()
  orchard?: import('./swarm/orchard-underground/route').Route
  grove?: import('./swarm/supertrees/grove').Grove
  counter = false
  rally?: import('./swarm/junction-rally/rally').Rally
  tekka?: import('./swarm/little-india/market').Market
  tricks?: import('./swarm/trick-lines').Tricks
  cableRide?: CableRide
  cables?: CableTraffic
  afterSchool?: AfterSchool
  walk?: Walk
  roar?: Roar
  readonly queues = new Queues()
  actors: Item[] = []
  readonly kampong = new KampongFlock()
  readonly wild = new Encounters()
  stock: Item[] = opening()
  readonly service = new Service(this.stock)
  private objects: Item[] = []
  set items(items: Item[]) {
    this.objects = items
    this.play.refresh(items)
    this.queues.refresh(items)
    this.afterSchool?.refresh(items)
    this.actors = items.filter((it) => it.motion)
    this.wild.bind(this)
    this.moveActors(0)
  }
  get items() {
    return this.objects
  }
  streetTime = 0
  buoyancy?: Buoyancy
  waterContact = false
  waterSpeed = 0
  lastSplash = -100
  lastShower = -100
  splashPower = 0
  onDeck = true
  showcase = 0
  constructor() {
    this.items = this.stock
  }
  get indoors() {
    if (!this.onDeck || this.d >= 9) return false
    const { u, v } = hallLocal(this.x, this.z)
    return u >= -8 && u < 49.7 && Math.abs(v) < 10
  }
  moveActors(dt: number) {
    const inside = this.indoors
    const exiting = inside && hallLocal(this.x, this.z).u >= 23
    // Streaming a fresh set of vehicles must also work when the ball
    // has stopped rolling and the map itself can stay unchanged.
    if (
      dt &&
      (!inside || exiting) &&
      this.d < 150 &&
      this.traffic &&
      this.streetTime >= this.traffic.nextTraffic
    ) {
      const stream = this.traffic.rescan(this.x, this.z, this.d, this.streetTime - dt, this.taken)
      this.objects = this.objects.filter((t) => t.motion?.road === undefined).concat(stream)
      this.actors = this.actors.filter((t) => t.motion?.road === undefined).concat(stream)
    }
    if (dt && !inside && this.motorwayTraffic && this.streetTime >= this.motorwayTraffic.next) {
      const stream = this.motorwayTraffic.around(this)
      this.objects = this.objects.filter((t) => !t.motion?.highway).concat(stream)
      this.actors = this.actors.filter((t) => !t.motion?.highway).concat(stream)
    }
    if (dt && (!inside || exiting)) giveWay(this.actors, this)
    for (const it of this.actors) {
      if ((!!it.indoor !== inside && !exiting) || this.taken.has(it.id)) continue
      if (it.motion?.highway) this.motorwayTraffic?.move(it, this, dt)
      else moveTraffic(it, this.streetTime, dt, this)
    }
    if (!inside || exiting) orderBuses(this.actors, this.streetTime, this)
    this.wild.update(this, dt)
    this.queues.advance(this)
  }
  // Where the street list was last built with every nearby tile loaded.
  // It lags a rolling durian, and a gap elsewhere proves nothing.
  listed = { x: Infinity, z: Infinity }
  refresh(chunks: Chunk[], complete = true) {
    this.listed = complete ? { x: this.x, z: this.z } : { x: Infinity, z: Infinity }
    if (this.indoors && hallLocal(this.x, this.z).u < 20) {
      this.items = this.stock
      return
    }
    if (this.d >= 150) {
      // Surveyed linkway roofs outlast the street list until they are too small to see.
      this.items = this.pavements.gaps.around(this.x, this.z, this.d)
      return
    }
    const { x, z, d } = this
    this.pavements.setNight(this.night)
    const traffic = this.traffic?.around(x, z, d, this.streetTime, this.taken) || []
    const groves = this.groves?.around(x, z, d) ?? []
    const forest = this.pavements.forest
    const onTrail = (t: Item) => forest.onPath(t.x, t.z, 1.86)
    const under: Item[] = []
    if (d < 16 && this.housing) {
      this.nearby(x, z, 184, (i) => {
        if (this.taken.buildings[i]) return
        const h = this.housing!.byIndex.get(i)
        if (!h?.[11] || Math.hypot(x - h[6], z - h[7]) > 78 + h[11]) return
        const floor = this.deck(i)
        if (!floor) return
        for (const item of floor.goods) {
          if (!item.motion && Math.max(Math.abs(item.x - x), Math.abs(item.z - z)) > 65) continue
          if (item.motion && d > 6) continue
          under.push(item)
        }
      })
    }
    this.items = this.stock.concat(
      extras(x, z, d, chunks).filter((t) => {
        if ((t.k === 17 || t.k === 18) && onTrail(t)) return false
        if (!this.express || (t.k !== 17 && t.k !== 18 && t.k !== 20 && t.k !== 39)) return true
        // A surveyed lamp at ground level may poke through a flyover.
        // Allow for the cross arm as well as the post. Check all decks,
        // since the nearest centre line could be on a different level.
        if (t.k === 20) {
          let clear = true
          this.express.around(
            t.x,
            t.z,
            18,
            ({ road }, at, _, gap) => {
              if (!clear || gap > road.width(at) + 2.43) return
              if (road.span(at).grade < 0 ? portalDistance(road, at) < 98 : level(road, at) < t.s + 1.66)
                clear = false
            },
            true,
          )
          return clear
        }
        const canopy = t.k === 17 || t.k === 18
        const spot = this.express.nearest(
          t.x,
          t.z,
          16,
          (r, at) => (r.span(at).grade >= 0 ? level(r, at) < t.s + 1 : portalDistance(r, at) < 98),
          true,
        )
        return (
          !spot || Math.abs(spot.lateral) > spot.road.width(spot.at) + (canopy ? Math.min(4, t.s * 0.3) : 0.3)
        )
      }),
      forest.paths.size ? groves.filter((t) => !onTrail(t)) : groves,
      this.motorwayTraffic?.around(this) ?? [],
      under,
      this.pavements.around(x, z, d).filter((it) => {
        if (!this.express || (it.k !== 40 && it.k !== 41 && it.k !== 59 && it.k !== 60 && it.k !== 69))
          return true
        let clear = true
        this.express.around(
          it.x,
          it.z,
          18,
          ({ road }, at, lateral, gap) => {
            if (!clear || road.span(at).grade < 0) return
            const height = it.rail ? 1.08 : it.s
            if (gap > road.width(at) + 0.68 || level(road, at, lateral) > height + 0.35) return
            if (!it.rail || inRoad(road, it.x, it.z, at, it.s, height)) clear = false
          },
          true,
        )
        return clear
      }),
      this.corners?.around(x, z, d) ?? [],
      this.shops?.goods(this) ?? [],
      this.rows?.goods(this) ?? [],
      this.tekka?.nearby(this) ?? [],
      traffic.filter((it) => {
        if (!it.motion || !it.id.startsWith('edge')) return true
        if (it.k === -4) return !this.pavements.has(it.x, it.z)
        return !isAnimal(it.k) || !this.pavements.hasNeighbours(it.x, it.z)
      }),
    )
  }
  // Give a held reverse input a clear way back into the aisle. The camera
  // normally faces away from the rear wall, so the obstruction is off screen.
  rearSince = Infinity
  constrainHall() {
    let { u, v } = hallLocal(this.x, this.z)
    if (u > 49.48 || this.d >= 9) {
      this.onDeck = false
      this.message(
        this.d < 2.24
          ? 'Turn left · Bump the fruit crates!'
          : 'Seng Poh Road · Turn left for Tiong Bahru Road',
      )
      return
    }
    // The aisle opens into a broad descending travelator. Bevel the corners
    // so a growing ball rolls through the gate rather than jamming on rails.
    // The travelator has 4.76 m between the inside faces of its rails.
    const r = Math.min(2.23, this.d * 0.49)
    const approach = clamp((u - 30) / 5, 0, 1)
    const back = -6.84 + r
    if (u < back) this.rearSince = Math.min(this.rearSince, this.elapsed)
    else if (u > back + 0.18) this.rearSince = Infinity
    u = Math.max(back, u)
    if (u < 45) v = clamp(v, -3.32 + r + (3.32 - 2.381) * approach, 6.62 - r - (6.62 - 2.381) * approach)
    const p = aisle(u, v)
    this.x = p.x
    this.z = p.z
  }
  // The tape around the breakfast row belongs to the stool stack. It
  // stops a small fruit like the stack does, and brushing any part of it
  // at two metres takes the stack, which clears the whole line.
  private gate?: Item
  private gateStock?: Item[]
  private visitCordon() {
    if (this.gateStock !== this.stock) {
      this.gateStock = this.stock
      this.gate = this.stock.find((t) => t.id === gateId)
    }
    const t = this.gate
    if (!t || this.taken.has(t.id)) return
    const hit = tapeHit(this.x, this.z)
    if (hit.distance >= this.visual * 0.49) return
    if (canTake(this.d, t.s)) this.take(t)
    else if (!inLane(this.x, this.z)) this.resolve(t, hit)
  }
  blocks = new Map<number, number[]>()
  // A separate, shrinking contact index at district scale. Map queries
  // still see all footprints. The order within each cell matches nearby.
  // Key the cache by the cell itself. Another set of footprints at the
  // same coordinates must not inherit an empty contact list.
  private activeBlocks = new WeakMap<number[], number[]>()
  private rebuiltAt = -1
  private visitLargeArea(x: number, z: number, reach: number) {
    if (this.rebuiltAt !== this.taken.restored) {
      this.activeBlocks = new WeakMap()
      this.rebuiltAt = this.taken.restored
    }
    const u0 = Math.floor((x - reach) / 256),
      u1 = Math.floor((x + reach) / 256)
    const v0 = Math.floor((z - reach) / 256),
      v1 = Math.floor((z + reach) / 256)
    const gone = this.taken.buildings
    for (let u = u0; u <= u1; u++) {
      const base = u * 1e5
      for (let v = v0; v <= v1; v++) {
        const source = this.blocks.get(base + v)
        if (!source) continue
        let list = this.activeBlocks.get(source)
        if (!list) this.activeBlocks.set(source, (list = source.slice()))
        let active = 0
        for (let n = 0; n < list.length; n++) {
          const t = list[n]
          if (gone[t]) continue
          this.blockHit(t)
          if (!gone[t]) list[active++] = t
        }
        if (list.length !== active) list.length = active
      }
    }
  }
  sky: Sky[] = []
  footprints = new Map<number, Pt[]>()
  names = new Map<number, string>()
  housing?: Housing
  underBlock?: VoidDeck
  // The view can reuse the solid faces already found by the last physics
  // substep. Rendering never feeds a correction back into the controller.
  cargoWalls?: {
    begin(): void
    wall(hit: Contact, x: number, z: number): void
  }
  deck(i: number) {
    return planDeck(this.housing?.byIndex.get(i), this.footprints.get(i))
  }
  deckAt(x: number, z: number, d: number) {
    if (d > deckLimit || !this.housing) return
    let active: VoidDeck | undefined
    this.nearby(x, z, 188, (i) => {
      if (active || this.taken.buildings[i]) return
      const [u, v, w, l] = this.sky[i]
      if (Math.abs(x - u) > w * 0.5 + 2 || Math.abs(z - v) > l * 0.5 + 2) return
      const plan = this.deck(i)
      if (plan && polygon(x, z, this.footprints.get(i)!, 0).distance <= d * 0.5 + 0.16) active = plan
    })
    return active
  }
  loadOpenings(rows: PassageRow[]) {
    this.openings = new Passages(
      rows.filter(([i]) => !this.omitted.has(i) && !cbd.has(i)),
      this.sky,
    )
  }
  opening(i: number) {
    const site = cbd.get(i)
    return site ? site.arcade : this.openings.get(i)
  }
  // Used before the first movement and just before a pickup crosses the
  // width limit. Street contacts normally run after the loose food.
  arcadeAt(x: number, z: number, d: number) {
    if (!this.rows || d > walkingLimit + 1e-7 || this.indoors) return
    let current: Passage | undefined
    this.nearby(x, z, 190, (i) => {
      if (current || this.taken.buildings[i] || !this.rows!.tint[i]) return
      const [u, v, w, b] = this.sky[i]
      if (Math.abs(x - u) > w * 0.5 + 2 || Math.abs(z - v) > b * 0.5 + 2) return
      const path = this.footprints.get(i)
      const link = path && this.opening(i)
      if (link?.source.startsWith('five/') && polygon(x, z, path!, 0).distance <= d * 0.5 + 0.16)
        current = link
    })
    return current
  }
  // Upper floors only intervene when there isn't room for the entire ball.
  // Always keep the actual edges of the ground-floor walls and piers solid.
  private visitPassage(t: Item, d: number) {
    if (t.idx === undefined || !t.points) return false
    const plan = this.opening(t.idx)
    // Some road endpoints are flush with a wall. Only an actual portal
    // or void deck lets the ball pass into the footprint.
    if (!plan) return false
    if (d + this.baseHeight > plan.limit + 1e-7) return false
    if (polygon(this.x, this.z, t.points, 0).distance <= d * 0.5 + 0.16) {
      if (!this.underLink || plan.limit < this.underLink.limit) this.underLink = plan
      // The first wheel or kerb we touched this frame may already have
      // attempted a step. Don't use that step to climb into the ceiling.
      this.stepHeight = Math.min(this.stepHeight, Math.max(0, plan.limit - d))
    }
    passageContacts(plan, this.x, this.z, d * 0.5, (hit) => this.resolve(t, hit, true))
    return true
  }
  private visitDeck(t: Item, d: number) {
    if (d > deckLimit || this.baseHeight > 3 || t.idx === undefined || !t.points) return false
    const plan = this.deck(t.idx)
    if (!plan) return false
    const reach = polygon(this.x, this.z, t.points, 0).distance
    if (reach <= d * 0.5 + 0.16) {
      this.underBlock = plan
      deckContacts(plan, this.x, this.z, d * 0.5, (hit) => this.resolve(t, hit))
    }
    return true
  }
  winTime = 0
  trial?: Goal
  ghost?: TrialGhost
  steady = false
  night = false
  result = ''
  won = false
  sea = false
  collectedIslands = 0
  landmarks = 0
  pickup = (_item: Item) => {}
  message = (_s: string) => {}
  trail = new Trail()
  roof = 0
  quick = false
  countdown = false
  rallyClock?: SizeRally
  // Player-chosen map jumps on this page. Never saved: it only tells the
  // save guard that the roll moved while its clock stood still.
  hops = 0
  spotting = false
  portRun?: PortRun
  outing = false
  get remaining() {
    return Math.max(0, (this.trial?.time ?? rollLimit) - this.elapsed)
  }
  get jetCount() {
    return this.finds.filter((i) => i.k === -9).length
  }
  get timedOut() {
    return this.result !== '' && !this.trial && !this.won && this.countdown && this.remaining <= 0
  }
  freePlay() {
    if (this.timedOut) this.result = ''
    this.countdown = false
    this.quick = false
  }
  cinematic = false
  boosting = false
  get fast() {
    return this.quick || !!this.trial || !!this.roar
  }
  port?: Harbour
  air?: AirTraffic
  mrt?: MRT
  omitted = new Set<number>()
  large: number[] = []
  sets = new SetProgress()
  finds: Item[] = []
  findsRevision = 0
  private known = new Set<string>()
  lastFind = -10
  lastSite = -10
  lastSands = -10
  lastPickup = -10
  lastHit = -10
  lastImpact?: Item
  hitPower = 0
  hitSide = 0
  hitX = 0
  hitZ = 0
  slide = new SlideRide()
  scramble = new Scramble()
  squeeze = new Squeeze()
  readonly wallHold = new WallHold()
  second = new SecondHelping()
  streak = new Streak()
  get chain() {
    return this.streak.count
  }
  points = 0
  kopiEnd = 0
  get kopiLeft() {
    return this.onDeck && this.d < 9 ? clamp(this.kopiEnd - this.elapsed, 0, kopiDuration) : 0
  }
  bestChain = 0
  bump = (_t: Item, _energy: number) => {}
  private seaX = Infinity
  private seaZ = Infinity
  private seaD = 0
  private tick = 0
  private baseHeight = 0
  private stepHeight = 0
  private floatHeight = 0
  private maxStep = Infinity
  private climb = 0
  get visual() {
    // In strait view the city stays on its survey grid. Ease the marker's
    // growth to keep the coastline legible even at planetary sizes.
    return this.d <= 1900 ? this.d : 1900 * (1 + Math.log(this.d / 1900))
  }
  focusIsland?: string
  get targetIsland() {
    const id = this.focusIsland
    return (id && !this.taken.has(id) && this.islands.find((a) => a.id === id)) || this.nextIsland
  }
  get nextIsland() {
    return this.islands.find((i) => !this.taken.has(i.id))
  }
  configure(data: Overview, sky: Sky[], special: Item[]) {
    if (data.land.length) this.buoyancy = new Buoyancy(new Shore(data, [...lotusPools, flyerPool]))
    setCbdHeights(sky)
    setMallHeights(sky)
    setFlatHeights(sky)
    // Use the same height adjustment for the local shell, cargo,
    // collision and skyline as the underpass clearance in the map.
    for (const id of busCanopies) if (sky[id]) sky[id][4] = Math.max(sky[id][4], 4.96)
    this.sky = sky
    this.mrt = new MRT(sky)
    this.air = new AirTraffic()
    this.cables = new CableTraffic()
    this.omitted = new Set([57235, 57247, ...cbdSkip, ...mallSkip, ...cityReplacements, ...this.mrt.replaced])
    const sites = cityItems()
    const provided = new Set(special.map((t) => t.id))
    this.special = special.map((t) => sites.find((s) => s.id === t.id) ?? t)
    if (special.some((t) => t.id === 'LMarina Bay Sands'))
      this.special.push(...sites.filter((s) => !provided.has(s.id)))
    this.taken.indexBuildings(sky.length)
    this.blocks.clear()
    this.activeBlocks = new WeakMap()
    this.blockRadius = new Float64Array(sky.length)
    this.blockAt = new Float64Array(sky.length * 2)
    this.large = []
    sky.forEach(([x, z, w, b, , l, depth], i) => {
      this.blockAt[i * 2] = x
      this.blockAt[i * 2 + 1] = z
      if (this.omitted.has(i)) return
      this.blockRadius[i] = Math.max(Math.hypot(w, b), Math.hypot(l || w, depth || b)) * 0.5 + 1
      if (this.blockRadius[i] > 180) this.large.push(i)
      const k = gridKey(x, z)
      if (!this.blocks.has(k)) this.blocks.set(k, [])
      this.blocks.get(k)!.push(i)
    })
    for (const tower of [...cbd.values(), ...malls.values()])
      if (sky[tower.index]) this.names.set(tower.index, tower.name)
    this.islands = []
    for (let i = 0; i < data.islands.length; i++) {
      if (data.islands[i]) this.islands.push(measureIsland(ring(data.land[i]), i, data.islands[i]))
    }
    this.islands.sort((a, b) => a.s - b.s)
  }
  nearby(x: number, z: number, range: number, fn: (i: number) => void) {
    for (let i = Math.floor((x - range) / 256); i <= Math.floor((x + range) / 256); i++)
      for (let j = Math.floor((z - range) / 256); j <= Math.floor((z + range) / 256); j++) {
        const list = this.blocks.get(i * 1e5 + j)
        if (list) for (let n = 0; n < list.length; n++) fn(list[n])
      }
  }
  eligible(t: Item) {
    if (t.k === -4) {
      const style = t.motion?.walk
      if (style === undefined || walkerHeight(style) !== t.s) return false
    }
    if (t.toss?.airborne || this.taken.has(t.id)) return false
    if (t.k !== -3) return canTake(this.d, t.s)
    const island = this.islands.find((i) => i.id === t.id)
    return (
      !!island &&
      this.sea &&
      canTake(this.d, island.s) &&
      (island.idx !== 0 || this.collectedIslands === this.islands.length - 1)
    )
  }
  hasFind(t: Item) {
    return this.known.has(souvenirKey(t))
  }
  remember(t: Item) {
    if (!isFind(t)) return
    const id = souvenirKey(t)
    if (this.known.has(id)) return
    this.known.add(id)
    this.finds.unshift(keepsake(t))
    this.sets.add(t.name, this.elapsed)
    this.findsRevision++
    this.lastFind = this.elapsed
  }
  take(t: Item) {
    if (!this.eligible(t)) return
    if (t.k === -4) t = aboard(t)
    if (t.k === -3) t = this.islands.find((i) => i.id === t.id)!
    if (this.second.target && this.second.claim(this, t)) this.points += returnBonus
    if (t.toss?.drink) this.delivery.catchDrink(this, t)
    if (t === this.service.lime || t === this.service.dish) t.toss = undefined
    this.taken.add(t.id)
    if (t.indoor) this.meal.pick(t.id)
    this.walk?.pick(this, t)
    this.roar?.pick(this, t)
    this.count++
    if (this.flick.running) this.flick.collect(this, t)
    this.book.set(t.name, (this.book.get(t.name) || 0) + 1)
    const kind = kindOf(t, isSite(t))
    if (kind) this.order[kind] = (this.order[kind] ?? 0) + 1
    if (isSite(t)) {
      this.landmarks++
      this.lastSite = this.elapsed
    }
    if (this.spotting && t.k === -9 && !this.hasFind(t) && this.jetCount === 2) {
      this.message(
        'All three planes! ' +
          (!this.taken.has('LChangi Control Tower')
            ? 'Go for the control tower.'
            : !this.taken.has('LJewel Changi Airport')
              ? 'Next stop, Jewel.'
              : 'Changi, cleared!'),
      )
    }
    this.remember(t)
    if (
      this.portRun &&
      t.k <= -12 &&
      this.book.get(t.name) === 1 &&
      this.portRun.count(this) === 4 &&
      cargoManifest.includes(t.name)
    )
      this.message('Manifest complete! Keep going for the ocean carriers.')
    if (t.k === goldenKopi) this.kopiEnd = this.elapsed + kopiDuration
    const notable = isSite(t) || t.k === -3 || t.k === goldenKopi || t.k === erp
    if ((!this.sea && t.s > this.d * 0.03) || notable) {
      this.points += this.streak.hit(t, this.elapsed, notable)
      this.bestChain = Math.max(this.chain, this.bestChain)
      this.lastPickup = this.elapsed
    }
    if (!this.sea) {
      const add = growth(this.d, t.s) * fillFraction(t.k) * (t.share ?? 1) * (this.fast ? 1 : this.d < 1.65 ? 0.84 : 0.815)
      if (this.d < 1.65) {
        // Keep instant small pickups without growing through the end of
        // a row and being ejected through the wall before the next tick.
        const height = this.d + this.roof
        if (
          height <= walkingLimit + 1e-7 &&
          height + add > walkingLimit &&
          this.arcadeAt(this.x, this.z, this.d)
        ) {
          const used = Math.max(0, walkingLimit - height)
          this.bank += add - used
          this.d += used
        } else this.d += add
      } else {
        const cap = this.d * (this.d < 22 ? 0.63 : 0.26)
        this.fresh?.spill(this, t, add, this.bank + add - cap)
        this.bank = Math.min(this.bank + add, cap)
      }
    }
    if (t.id === 'LMarina Bay Sands') {
      this.lastSands = this.elapsed
      if (this.cinematic) {
        this.showcase = 6.4
        this.vx = this.vz = 0
      }
      if (this.cinematic) this.message('Marina Bay Sands · Got the whole SkyPark!')
    }
    if (!this.sea && this.taken.has('LMarina Bay Sands')) this.bank = Math.max(this.bank, 1600 - this.d)
    if (t.k === -3) {
      this.collectedIslands++
      if (t.idx !== 0) {
        this.bank += islandGain((t as Island).area)
      } else {
        this.d = finalSize
        this.bank = 0
        this.won = true
        this.vx = this.vz = 0
      }
    }
    this.pickup(t)
  }
  // Opaque structures deflect the normal component of velocity while
  // leaving tangential steering intact. A hit has a cooldown for feedback,
  // never for collision detection.
  private resolve(t: Item, hit: Contact, pier = false) {
    const d = this.visual,
      r = d * 0.49,
      { distance, nx, nz, top } = hit
    if (distance > r * 1.58 || this.baseHeight + d <= (hit.bottom || 0)) return
    // A floating toy gives under load. Its exposed rim can lift the fruit,
    // but it cannot supply the rigid floor that switches off swimming.
    if (t.afloat !== undefined && this.buoyancy) {
      const rim = Math.max(0, top + (t.lift ?? 0))
      this.floatHeight = Math.max(this.floatHeight, support(distance, r, rim))
      return
    }
    if (t.k === 30) this.delivery.strike(this, t, distance, nx, nz)
    if (t.k === 12 || t.k === 36) this.delivery.cast(this, t, nx, nz, distance)
    const step = top - this.baseHeight
    const small = t.k >= 0
    const mobile = isAir(t) || (t.k === ship && 'moving' in t) || (t.motion && !isAnimal(t.k))
    // The fixed seats are close enough to the table to form a wedge.
    // A durian tall enough to reach the seat can roll up it. It must
    // still grow past 1.8 metres before the seat actually comes away.
    const rise = small
      ? this.boosting
        ? 0.86
        : t.k === 36
          ? 0.748
          : t.k === 8
            ? 0.51
            : 0.57
      : this.boosting
        ? 1.12
        : 0.81
    // The previous frame's grounded height lets the body travel from roof
    // to roof without treating its own lift up a wall as a fresh step.
    const fromSeat = t.k === 12 && this.baseHeight > 0.32 && step <= d * 0.59
    // Don't let a boost climb the furniture through a block's soffit.
    // Allow an already-supported sphere to roll down off a step.
    const ceiling = Math.min(
      d <= deckLimit && (this.underBlock || t.id.startsWith('vd')) ? deckLimit : Infinity,
      this.underLink?.limit ?? Infinity,
    )
    const headroom = top + d <= ceiling || step <= 0
    // Nested stools are no step. Until the stack comes away, it and its
    // tape turn the fruit back at any height, with or without a boost.
    const stacked = t.k === stoolStack
    let canMount =
      !pier &&
      !stacked &&
      headroom &&
      (top <= d * rise || fromSeat || (this.baseHeight > 0 && step <= d * 0.32))
    // Let a sustained push bridge a narrow gap between adjacent low
    // steps. Keep the surface, speed, support and headroom rules intact.
    if (
      !canMount &&
      !stacked &&
      headroom &&
      !pier &&
      !mobile &&
      distance <= r + 0.0001 &&
      (t.k === -1 || t.k === -2 || (small && !t.motion && !yields(t, d))) &&
      top <= d * (small ? 0.86 : 1.12)
    )
      canMount = this.scramble.push(t, this.elapsed, nx, nz)
    // Transfer the incoming motion even when the player rolls up
    // over the prop. Resolve the collision at the contact point first.
    if (small && distance < r && step > d * 0.078)
      this.shunt.strike(this, t, nx, nz, -(nx * this.vx + nz * this.vz))
    if (canMount) {
      // Growing into climbing range halfway through a contact must not
      // teleport the ball to the roof. While climbing, only advance as
      // far as the sphere can fit around the upper corner of the step.
      const lift = Math.min(this.maxStep, support(distance, r, top))
      this.stepHeight = Math.max(this.stepHeight, lift)
      if (lift === this.maxStep && lift < top && distance < r) {
        const h = Math.min(r, top - lift)
        const shift = Math.sqrt(h * (2 * r - h)) - distance
        if (shift > 0) {
          this.x += shift * nx
          this.z += shift * nz
        }
      }
      return
    }
    if (t.k === -1 && !pier && this.underBlock?.home[0] !== t.idx && !this.sea && step > d * 0.58)
      this.cargoWalls?.wall(hit, this.x, this.z)
    if (distance >= r) return
    const force = Math.max(0, -(nx * this.vx + nz * this.vz))
    const speed = Math.max(1.6, Math.pow(d, 0.77) * 2.1)
    const power = force / speed
    const soft = small && yields(t, d) && d + pressedHeight(d, top) <= ceiling
    if (soft) {
      this.stepHeight = Math.max(this.stepHeight, support(distance, r, pressedHeight(d, top)))
      if (force > 0) {
        this.vx += nx * force * 0.021
        this.vz += nz * force * 0.021
      }
    } else {
      const penetration = r - distance
      const shift = mobile ? Math.min(penetration, r * 0.29) : penetration
      if (!mobile) {
        this.squeeze.push(this.elapsed, nx, nz)
        if (!t.motion && !pier && force > 0) this.wallHold.contact(nx, nz)
        pressed(this)
      }
      this.x += nx * shift
      this.z += nz * shift
      const dash = this.flick.running
      if (dash) this.flick.hit(this.elapsed, power)
      this.traction.impact(power)
      this.fresh?.impact(power)
      const bounce = force * (1 + (power > 0.33 ? (dash ? 0.45 : 0.32) : 0.0))
      this.vx += nx * bounce
      this.vz += nz * bounce
    }
    if (
      power > 0.3 &&
      this.elapsed - this.lastHit > 0.48 &&
      (this.lastImpact?.id !== t.id || this.elapsed - this.lastHit > 1.15)
    ) {
      this.lastImpact = t
      this.hitPower = Math.min(1.25, power) * (soft ? 0.52 : 1)
      this.hitSide = nx * Math.cos(this.yaw) + nz * Math.sin(this.yaw)
      this.hitX = nx
      this.hitZ = nz
      this.lastHit = this.elapsed
      if (!soft && !pier) this.second.bump(this, t)
      this.bump(t, this.hitPower)
    }
  }
  reach(t: Item) {
    const d = this.visual
    const assist = t.k >= 0 && t.s <= 0.4 && canTake(d, t.s) ? clamp((1.66 - d) * 0.22, 0, 0.225) : 0
    return d * (t.k >= 0 ? 0.65 : 0.535) + t.r + assist
  }
  contact(t: Item) {
    if (
      t.toss?.airborne ||
      (t.motion && t.motion.fade < 0.27) ||
      this.taken.has(t.id) ||
      (t.lift && t.lift > this.d + this.baseHeight + 0.042 && !isMrt(t)) ||
      (t.table && this.taken.has(t.table))
    )
      return
    const d = this.visual
    const dist = Math.hypot(t.x - this.x, t.z - this.z)
    if (t.k === -4) {
      // Before the four-times threshold they make room on the path.
      // Afterwards the same centre and physical body radius drive the catch.
      if (dist <= this.reach(t) && canTake(this.d, t.s) && !beneath(this, t, this.baseHeight)) this.take(t)
      return
    }
    if (t.lift && (t.motion?.flight !== undefined || t === this.wild.scout || t === this.wild.fruit)) {
      const y = (t.pavingY ?? 0.039) + t.lift + t.s * 0.41 - this.baseHeight - d * 0.5
      if (canTake(this.d, t.s) && Math.hypot(dist, y) <= d * 0.5 + t.r) this.take(t)
      return
    }
    if (t.k === gondola) {
      if (touchesCabin(dist, this.baseHeight, d, t)) this.take(t)
      return
    }
    if (t.k === -8 && this.eligible(t)) {
      if (touchesCar(t as RailItem, this)) this.take(t)
      return
    }
    if (isAir(t) && (t.lift || 0) > d + this.baseHeight) return
    if (t.k === -3) {
      if (dist <= landingRadius(t, d)) this.take(t)
      return
    }
    if (dist > Math.max(this.reach(t), d * 0.8 + t.r * 1.6 + 1) && !this.kopiLeft) return
    if (t.k >= 0 && t.k !== overhead && t.k !== erp && canTake(this.d, t.s)) {
      if (t.toss?.drink && t.lift) {
        const height = t.lift + t.s * 0.49 - this.baseHeight - d * 0.5
        if (Math.hypot(dist, height) <= 0.53 * d + t.s * 0.51) this.take(t)
        return
      }
      if ((dist <= this.reach(t) || canPull(this, t, dist)) && !beneath(this, t, this.baseHeight)) this.take(t)
      return
    }
    if (t.table) return
    if (isMatchBall(t.k)) {
      this.play.kick(t, this, dist)
      return
    }
    if (t.k === 72 && this.d <= 0.718) {
      const height = this.slide.support(t, this, this.tick)
      if (height !== undefined) {
        this.stepHeight = Math.max(this.stepHeight, height)
        return
      }
    }
    if (t.id === 'market' && this.d < 5) {
      const { u, v } = hallLocal(this.x, this.z)
      if (u > 45.7 && Math.abs(v) < 2.48) return
    }
    if (t.k === -1 && t.idx !== undefined && malls.has(t.idx)) {
      this.blockHit(t.idx)
      return
    }
    if (t.k === -1 && (this.visitDeck(t, d) || this.visitPassage(t, d))) return
    const hits = surfaces(t, this.x, this.z, d + this.baseHeight)
    if (canTake(this.d, t.s)) {
      // Meet a viaduct and the train above it with the same rolling sphere.
      // A flat pickup disc would remove the track before the train touches.
      const spherical = t.k === -7 || isAir(t)
      const r = d * (spherical ? 0.5 : 0.545)
      // At the apron the ball can be riding the lip of a low terminal
      // while a wing passes just beneath it. Let the hanging cargo brush
      // the ground without extending reach upwards into passing flights.
      const fringe = isAir(t) && (t.lift ?? 0) < 1 ? Math.min(this.baseHeight, d * 0.093) : 0
      const y = this.baseHeight + d * 0.5
      if (
        hits.some((h) =>
          spherical
            ? Math.hypot(Math.max(0, h.distance), Math.max(0, (h.bottom || 0) - y, y - h.top - fringe)) <= r
            : h.distance <= r && !lofted(this, this.baseHeight, h.top),
        )
      )
        this.take(t)
      return
    }
    if (t.id === 'LSingapore Flyer') {
      // The slabs, masts and wheel share one footprint. A large body
      // sometimes reaches all of them on the same step. Discount any
      // outward motion already provided by a previous contact normal.
      const x = this.x,
        z = this.z
      for (const hit of hits) {
        hit.distance += Math.max(0, (this.x - x) * hit.nx + (this.z - z) * hit.nz)
        this.resolve(t, hit)
      }
      return
    }
    for (const hit of hits) this.resolve(t, hit)
  }
  buildingSize(i: number) {
    const [, , w, b, h, width, depth] = this.sky[i]
    return Math.max(3, h, width || w, depth || b)
  }
  building(i: number): Item {
    const [x, z, , , height, , , angle] = this.sky[i]
    const flat = this.housing?.byIndex.get(i)
    const house = this.rows?.byIndex.get(i)
    const fallback = house
      ? house.trading
        ? 'Shophouse'
        : 'Terrace house'
      : height > 35
        ? 'Tower block'
        : 'Building'
    const name = this.names.get(i)
    return {
      x,
      z,
      r: this.blockRadius[i],
      s: this.buildingSize(i),
      height,
      k: -1,
      id: 'b' + i,
      idx: i,
      points: cbdBase(i) ?? malls.get(i)?.points ?? this.footprints.get(i),
      yaw: ((angle || 0) * Math.PI) / 180,
      name:
        cbd.get(i)?.name ??
        malls.get(i)?.name ??
        (flat ? 'Blk ' + flat[1] : name && name !== 'Building' ? name : fallback),
      address: flat ? flat[2] + ' · ' + flat[5] : house?.street || undefined,
    }
  }
  // Bound the search once, at launch. A loose ball cannot travel more
  // than 30 m from its starting point before settling or returning.
  courtWalls(x: number, z: number) {
    const walls: Item[] = []
    this.nearby(x, z, 212, (i) => {
      if (
        !this.taken.buildings[i] &&
        Math.hypot(this.sky[i][0] - x, this.sky[i][1] - z) <= this.blockRadius[i] + 31
      )
        walls.push(this.building(i))
    })
    return walls
  }
  private blockHit = (i: number) => {
    if (this.taken.buildings[i]) return
    const d = this.visual,
      r = this.blockRadius[i]
    const dx = Math.abs(this.blockAt[i * 2] - this.x),
      dz = Math.abs(this.blockAt[i * 2 + 1] - this.z)
    if (dx > r + d * 0.78 || dz > r + d * 0.78) return
    if (dx * dx + dz * dz > (r + d * 0.78) ** 2) return
    const block = this.sky[i]
    const size = this.buildingSize(i)
    // A block far beneath a durian on the rooftops is neither food nor floor.
    const under = lofted(this, this.baseHeight, block[4])
    if (canTake(this.d, size) && dx * dx + dz * dz < (d * 0.545) ** 2) {
      if (!under) this.take(this.building(i))
      return
    }
    const tower = cbd.get(i),
      mall = malls.get(i)
    const top = block[4]
    // A large roll sweeps past hundreds of blocks a step, all of them food.
    // Measure the plain ones before describing them as an item.
    if (d > 58 && !tower && !mall && canTake(this.d, size)) {
      const passage = this.openings.get(i)
      if (!passage || d + this.baseHeight > passage.limit + 1e-7) {
        const yaw = ((block[7] || 0) * Math.PI) / 180
        const body = box(this.x, this.z, block[0], block[1], yaw, block[5] || block[2], block[6] || block[3], top)
        if (body.distance <= d * 0.545 && !under) this.take(this.building(i))
        return
      }
    }
    const t = this.building(i)
    if ((!tower && this.visitDeck(t, d)) || this.visitPassage(t, d)) return
    const body =
      t.points && (d <= 58 || tower || mall)
        ? polygon(this.x, this.z, t.points, tower?.podiumHeight || mall?.podium || top)
        : box(this.x, this.z, t.x, t.z, t.yaw, block[5] || block[2], block[6] || block[3], top)
    if (canTake(this.d, size)) {
      if (body.distance <= d * 0.545 && !under) this.take(t)
      return
    }
    this.resolve(t, body)
    if (mall && (d * 1.12 >= mall.podium || this.baseHeight > 0)) {
      for (const part of mall.sections) this.resolve(t, polygon(this.x, this.z, part.points, part.height))
    }
    if (tower?.podiumHeight) {
      this.resolve(t, polygon(this.x, this.z, cbdTower(i)!, top))
      for (const wing of cbdWings(i) ?? []) this.resolve(t, polygon(this.x, this.z, wing.points, wing.height))
    }
  }
  private touchDoor = (t: Item, hit: Contact) => this.resolve(t, hit)
  private touchVehicle = (t: Item) => this.contact(t)
  private streets(oldX: number, oldZ: number) {
    const d = this.visual
    this.air?.near(this.x, this.z, d * 0.74 + 80, this.touchVehicle)
    this.cables?.contact(this.streetTime, this.taken, this.x, this.z, d, this.touchVehicle)
    this.port?.nearMoving(this.x, this.z, d * 0.56, this.taken, this.touchVehicle)
    // Avoid searching an entire city every 1/60 second in strait view.
    if (this.sea) {
      if (Math.hypot(this.x - this.seaX, this.z - this.seaZ) < d * 0.045 && this.d < this.seaD * 1.035) return
      this.seaX = this.x
      this.seaZ = this.z
      this.seaD = this.d
    }
    this.port?.near(this.x, this.z, d * 0.56, this.taken, this.touchVehicle)
    for (const t of this.special) {
      // Most landmarks are kilometres away. Outside this square contact()
      // would only measure the distance and leave.
      const far = d * 0.8 + t.r * 1.6 + 1
      if (t.k === -2 && !this.kopiLeft && (Math.abs(t.x - this.x) > far || Math.abs(t.z - this.z) > far)) continue
      this.contact(t)
      if (this.showcase > 0) return
    }
    if (!this.sea)
      for (const br of this.footbridges)
        if (Math.abs(br.x - this.x) < d + br.r && Math.abs(br.z - this.z) < d + br.r) this.contact(br)
    if (!this.sea) this.shops?.contact(this, this.touchDoor)
    if (d >= 150)
      for (const tree of trees)
        if (Math.abs(tree.x - this.x) < d * 0.61 && Math.abs(tree.z - this.z) < d * 0.61) this.contact(tree)
    const rail = this.mrt?.near(this.x, this.z, d * 0.78 + 90)
    if (rail) {
      rollUp(this, rail, oldX, oldZ)
      for (const t of rail) if (t.k !== -8) this.contact(t)
    }
    const reach = d * 0.78 + 180
    const { x, z } = this
    if (this.sea || d >= 500) this.visitLargeArea(x, z, reach)
    else this.nearby(x, z, reach, this.blockHit)
    const u0 = Math.floor((x - reach) / 256),
      u1 = Math.floor((x + reach) / 256),
      v0 = Math.floor((z - reach) / 256),
      v1 = Math.floor((z + reach) / 256)
    for (const i of this.large) {
      const u = Math.floor(this.blockAt[i * 2] / 256),
        v = Math.floor(this.blockAt[i * 2 + 1] / 256)
      if (u < u0 || u > u1 || v < v0 || v > v1) this.blockHit(i)
    }
  }
  grow(dt: number, inside: boolean) {
    if (this.bank <= 0) return
    const rates = this.fast ? [0.102, 0.168, 0.048, 0.48] : [0.068, 0.085, 0.025, 0.25]
    const rate = rates[this.sea ? 3 : inside ? 0 : this.d < 22 ? 1 : 2]
    const cap = Math.min(
      this.soundwalk?.ceiling ?? Infinity,
      inside ? marketLimit : this.sea ? finalSize : 1600,
      this.tunnel ? 4.5 - this.roof : Infinity,
      this.underBlock ? deckLimit - this.roof : Infinity,
      this.underLink ? this.underLink.limit - this.roof : Infinity,
      flyerHeadroom(this.x, this.z, this.d, this.roof),
    )
    const step = Math.min(this.bank, this.d * rate * dt, Math.max(0, cap - this.d))
    this.d += step
    this.bank -= step
    if (this.bank < 0.00001 || (this.d >= cap && this.sea)) this.bank = 0
  }
  step(dt: number, side: number, forward: number, boost = false) {
    const previousHold = this.wallHold.begin()
    if (this.won) {
      this.winTime += dt
      if (this.winTime > celebration) this.result = 'Win liao lor!'
      return
    }
    if (this.result) return
    if (this.cableRide) return this.cableRide.step(this, dt, side, forward, boost)
    if (this.showcase > 0) {
      this.showcase = Math.max(0, this.showcase - dt)
      return
    }
    this.cargoWalls?.begin()
    this.streetTime += dt
    if (!this.indoors && !this.orchard?.inside) {
      this.mrt?.schedule(this.streetTime, this.taken)
      this.air?.update(this.streetTime, this.taken)
      this.port?.update(this.streetTime)
    }
    if (this.d < 150 && !this.orchard?.inside) this.moveActors(dt)
    this.kampong.step(this, dt)
    if (this.cruise && (!this.carriage || this.d > 3.9 || forward < -0.3)) {
      this.cruise = false
      this.turnOff = undefined
      this.vx = this.vz = 0
    }
    const flick = this.flick
    if (flick.held || flick.drawing || flick.running || flick.blocked) flick.advance(this, dt, side, forward)
    this.boosting = flick.running || (!flick.drawing && !!(boost && (side || forward || this.cruise)))
    if (side || forward || flick.drawing || flick.running) this.moving = true
    if (!this.moving) {
      if (!this.indoors) this.buoyancy?.update(this)
      return
    }
    this.elapsed += dt
    if (side || forward) this.pressed += dt
    this.streak.expire(this.elapsed)
    if (this.countdown && !this.trial && this.elapsed >= rollLimit) {
      this.elapsed = rollLimit
      this.result = 'Time’s up!'
      return
    }
    if (this.trial && this.elapsed > this.trial.time) {
      this.result = 'Time’s up!'
      return
    }
    this.roar?.update(this)
    if (this.result) return
    const d = this.visual
    const oldX = this.x,
      oldZ = this.z
    this.tick = dt
    if (this.service.lime.toss) this.service.advance(this.elapsed)
    if (this.delivery.moving) this.delivery.advance(this)
    if (this.shunt.moving) this.shunt.advance(this)
    this.slide.begin(this.elapsed, dt)
    if (this.play.moving.size) this.play.step(this, dt)
    this.climb *= Math.exp(-dt * 5)
    const input = Math.hypot(side, forward)
    const speed =
      (this.sea
        ? 3275
        : this.indoors
          ? Math.min(3.45, 1.08 + 0.94 * d)
          : Math.max(1.85, Math.pow(d, 0.77) * 2.1)) *
      (boost && !flick.running ? 1.8 : 1) *
      (this.fast ? 1 : this.sea ? 0.58 : 0.75) *
      (1 - this.climb * 0.21)
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw)
    const aimX = side * c + forward * s,
      aimZ = side * s - forward * c
    const load = this.traction
    const reversing = aimX * this.vx + aimZ * this.vz < -0.1 * speed
    if (flick.running || flick.drawing || this.cruise || reversing) load.momentum = 0
    const immersed = this.buoyancy?.resistance ?? 0
    const drag = 1 - immersed * (boost ? 0.053 : 0.102)
    const pace = this.fresh?.pace(this, dt, boost, input) ?? load.pace(this.indoors, this.sea, boost, input)
    const sp = (speed * drag * pace) / Math.max(1, input)
    // Carry through a turn on water. Reversing remains a deliberate brake.
    const response = reversing
      ? 11.5
      : input > 0.08
        ? 8 - immersed * 2.79
        : (8 - 2.26 * load.momentum) * (1 - 0.579 * immersed)
    const f = 1 - Math.exp(-dt * response)
    if (this.cruise && this.carriage) drive(this, side, boost, dt)
    else {
      if (flick.drawing) {
        const brake = Math.exp(-dt * 21)
        this.vx *= brake
        this.vz *= brake
      } else if (flick.running) {
        const pace = speed * (1.24 + 1.53 * flick.strength)
        const thrust = 1 - Math.exp(-dt * 32)
        this.vx += (flick.x * pace - this.vx) * thrust
        this.vz += (flick.z * pace - this.vz) * thrust
      } else {
        this.vx += (aimX * sp - this.vx) * f
        this.vz += (aimZ * sp - this.vz) * f
      }
      this.slide.push(this, dt, forward < -0.2)
      this.x = clamp(this.x + this.vx * dt, -29800, 27500)
      this.z = clamp(this.z + this.vz * dt, -21900, 15000)
      if (this.grove || this.orchard?.resolve(this, dt)) {
        this.grove?.resolve(dt, oldX, oldZ)
        if (!this.orchard?.frameChanged && dt > 0) {
          const dx = this.x - oldX,
            dz = this.z - oldZ
          if (!flick.running && !flick.drawing) load.run(dt, aimX, aimZ, dx, dz, speed)
          load.sample(this.elapsed, dt, d, dx, dz, 0, false, !!this.grove && this.waterContact)
        }
        return
      }
      if (this.express && this.d <= 6.3) roadContact(this)
      else this.carriage = undefined
    }
    this.scramble.aim(this.elapsed, flick.drawing ? 0 : aimX, flick.drawing ? 0 : aimZ)
    this.trail.stamp(this.x, this.z, d)
    this.underBlock = undefined
    this.underLink = undefined
    this.baseHeight = this.roof
    this.maxStep = this.baseHeight + dt * d * (this.boosting ? 3.85 : 2.16)
    this.stepHeight = 0
    this.floatHeight = 0
    const { u, v } = hallLocal(this.x, this.z)
    if (!this.onDeck && !this.taken.has('market') && this.d < 5 && u < 48.6 && u > 45 && Math.abs(v) < 2.34)
      this.onDeck = true
    const hall = this.indoors
    const highway = this.highwayOnly
    if (!hall && !highway && !this.sea && !flick.drawing && !flick.running)
      this.wallHold.aim(aimX, aimZ, input)
    if (!hall && !highway && this.d >= 6.23 && this.d <= 22) this.queues.touch(this)
    const extent = this.kopiLeft ? Math.max(d * 0.8 + 1, pullRadius(d)) : d * 0.8 + 1
    if (d < 150 || this.items.length)
      for (const t of this.items) {
        // Distance rules out nearly every item, at every step. Test it first.
        if (
          Math.abs(t.x - this.x) > t.r * 1.6 + extent ||
          Math.abs(t.z - this.z) > t.r * 1.6 + extent ||
          (d >= 150 && !linkBay(t)) ||
          !!t.indoor !== hall ||
          (t.k === -4 && !canTake(this.d, t.s))
        )
          continue
        if (this.reachable(t, highway)) this.contact(t)
      }
    if (hall) {
      this.visitCordon()
      this.constrainHall()
      this.meal.pass(this, input > 0.08 ? dt : 0)
    } else {
      this.onDeck = false
      if (!highway) {
        this.streets(oldX, oldZ)
        // Surrounded by walls it has outgrown, the durian wades out.
        this.squeeze.settle(this, oldX, oldZ, dt, aimX * sp, aimZ * sp)
        // The garden lift adds support after solid walls and before
        // gravity so a fruit that outgrows the gate can roll off the roof.
        this.stepHeight = Math.max(this.stepHeight, flyerLift(this.x, this.z, this.d, this.baseHeight, dt))
      }
      if (!this.sea && !this.tunnel)
        for (const gate of this.gantries) {
          if (
            this.taken.has(gate.id) ||
            Math.abs(gate.x - this.x) > d + gate.r + 2 ||
            Math.abs(gate.z - this.z) > d + gate.r + 2
          )
            continue
          if (!highway) this.contact(gate)
          if (
            this.d <= 3.9 &&
            this.elapsed - this.lastToll > 2 &&
            Math.abs(gate.clearance - frames[gate.idx].h - this.highwayY) < 1.6 &&
            crossedERP(gate, oldX, oldZ, this.x, this.z)
          ) {
            this.lastToll = this.elapsed
            this.toll(gate)
          }
        }
      if (this.carriage) roadContact(this)
      if (this.showcase > 0) return
      if (this.tricks) {
        const lift = this.tricks.support(this, oldX, oldZ, dt, this.stepHeight)
        this.stepHeight = Math.max(this.stepHeight, Math.min(this.maxStep, lift))
      }
    }
    if (this.stepHeight > this.roof + 0.0001)
      this.climb = Math.min(1, this.climb + ((this.stepHeight - this.roof) / d) * 3.5)
    this.roof = this.slide.supported ? this.stepHeight : Math.max(this.stepHeight, this.roof - d * dt * 1.48)
    if (!this.squeeze.wading && !this.slide.supported && this.roof <= this.baseHeight + 0.0001)
      this.wallHold.finish(previousHold, dt, this.x - oldX, this.z - oldZ, sp * input * dt)
    if (dt > 0 && !this.cruise && !flick.running && !flick.drawing) {
      load.run(dt, aimX, aimZ, this.x - oldX, this.z - oldZ, speed)
    }
    if (!hall || this.buoyancy?.wet) this.buoyancy?.update(this, this.floatHeight)
    this.traction.sample(
      this.elapsed,
      dt,
      d,
      this.x - oldX,
      this.z - oldZ,
      this.roof - this.baseHeight,
      this.slide.supported,
      this.sea || this.waterContact,
    )
    this.grow(dt, hall)
    this.rallyClock?.step(dt, this.d, this.quick, this.elapsed)
    if (this.second.target) this.second.update(this)
    this.afterSchool?.update(this)
    this.tekka?.update(this)
    this.rally?.update(this)
    if (this.sea) {
      for (const t of this.islands)
        if (this.eligible(t) && Math.hypot(this.x - t.x, this.z - t.z) <= landingRadius(t, d)) {
          this.take(t)
          break
        }
    } else if (this.d >= 1600 && this.taken.has('LMarina Bay Sands')) {
      this.sea = true
      this.bank = 0
      this.roof = 0
      this.message('Island time! Follow the gold compass.')
    }
    if (this.trial && this.d >= this.trial.target) this.result = 'Steady lah!'
  }
}
export function extras(x: number, z: number, diam: number, chunks: Chunk[]) {
  const p: Item[] = [],
    range = Math.min(550, Math.max(35, diam * 9))
  const outskirts = (x: number, z: number) => {
    const { f, r } = local(x, z)
    return f < -14 || f > 100 || r < -70 || r > 11
  }
  const near = (u: number, v: number, d = range) => Math.abs(x - u) < d && Math.abs(z - v) < d
  if (near(bookOut.x, bookOut.z, range + 100)) tekongProps(p, makeProp)
  if (near(recessStart.x, recessStart.z, range + 13)) recessProps(p, makeProp)
  if (near(supperStart.x, supperStart.z, range + 40)) supperProps(p, makeProp)
  for (const tree of trees) if (near(tree.x, tree.z, Math.max(range, 168))) p.push(tree)
  for (const chunk of chunks) {
    if (diam < 74)
      for (const [u, v, bearing, kind] of chunk.sign || []) {
        if (!near(u, v, Math.max(135, diam * 5))) continue
        // LTA's bearing is clockwise from north. Chevron bearings give
        // the direction of their arrow, perpendicular to the reader.
        const angle = (-bearing * Math.PI) / 128 + (kind === 4 || kind === 25 ? Math.PI / 2 : 0)
        const sign = makeProp(
          'sgn' + u + '/' + v + '/' + kind + '/' + bearing,
          39,
          u,
          v,
          angle,
          postHeight(kind),
        )
        sign.sign = kind
        p.push(sign)
      }
    for (const [u, v, h] of chunk.t || [])
      if (near(u, v, Math.max(range, 120)) && outskirts(u, v) && !byTrunk(u, v) && !underWildlife(u, v, 2.3))
        p.push(makeProp('t' + u + '/' + v, h < 8 ? 17 : 18, u, v, 0, clamp(h, 5, 21)))
    for (const [u, v] of chunk.l || [])
      if (near(u, v, Math.max(range, 100)) && outskirts(u, v) && !underWildlife(u, v, 2))
        p.push(makeProp('l' + u + '/' + v, 20, u, v))
  }
  return p
}

// The glazed stairwells cut across the near corners of both walk-ups.
// Use the same chamfers for the camera and collision, including the ramp exit.
function sengPohFlat(f: number, id: string): Item {
  const r = 24.3,
    w = 57,
    h = 25
  const points = [
    [0, 3.4],
    [0, h],
    [w, h],
    [w, 3.4],
    [w - 3.4, 0],
    [3.4, 0],
  ].map(([a, b]) => {
    const { x, z } = world(f + a - w * 0.5, r + b - h * 0.5)
    return [x, z] as Pt
  })
  return { id, name: 'Block ' + id, k: -2, ...world(f, r), s: w, r: Math.hypot(w, h) * 0.51, yaw: 0, points }
}
export const marketSites = (): Item[] => [
  {
    id: 'market',
    name: 'Tiong Bahru Market',
    k: -2,
    ...world(46, -40),
    s: 109,
    r: 71,
    yaw: 0,
    points: marketOutline.map(([f, r]) => {
      const p = world(f, r)
      return [p.x, p.z] as Pt
    }),
  },
  sengPohFlat(17.85, '71'),
  sengPohFlat(84.2, '58'),
]

// Roads over water mask the wake. Walkable openings have their own
// geometry so an adjacent road never disables a building collision.
const pavementCell = 32
type PavementStrip = {
  id: string
  x: number
  z: number
  c: number
  s: number
  along: number
  across: number
  corners?: Pt[]
}

export class PassageIndex {
  cells = new Map<number, PavementStrip[]>()
  private sources = new Map<string, Set<number>>()
  remove(id: string) {
    for (const k of this.sources.get(id) || []) {
      const keep = this.cells.get(k)!.filter((part) => part.id !== id)
      if (keep.length) this.cells.set(k, keep)
      else this.cells.delete(k)
    }
    this.sources.delete(id)
  }
  add(roads: Chunk['r'], id = '') {
    if (id && !this.sources.has(id)) this.sources.set(id, new Set())
    const source = this.sources.get(id)
    walkways(id, roads)
    for (const road of roads) {
      if (aboveWater(road)) continue
      const [width, , line] = road
      // Footways follow the same mitred bends as promenade.footway.
      // The far more numerous roads are simple rectangles including
      // the 1.18 m verge and 0.5 m end overlap in map.strip.
      let left: Pt[] | undefined, right: Pt[] | undefined
      if (road.foot) {
        const path: Pt[] = []
        for (let i = 0; i < line.length; i += 2) path.push([line[i], line[i + 1]])
        left = offsetLine(path, -width / 2)
        right = offsetLine(path, width / 2)
      }
      for (let i = 2; i < line.length; i += 2) {
        const dx = line[i] - line[i - 2],
          dz = line[i + 1] - line[i - 1]
        const length = Math.sqrt(dx * dx + dz * dz)
        if (length < 0.2 && !road.foot) continue
        const x = line[i - 2] + dx * 0.5,
          z = line[i - 1] + dz * 0.5
        const c = dx / (length || 1),
          s = dz / (length || 1)
        const along = length * 0.5 + 0.5,
          across = width * 0.5 + 1.18
        let radiusX = Math.abs(c) * along + Math.abs(s) * across
        let radiusZ = Math.abs(s) * along + Math.abs(c) * across
        let corners: Pt[] | undefined
        if (left && right) {
          const j = i / 2
          corners = [left[j - 1], left[j], right[j], right[j - 1]]
          for (const p of corners) {
            radiusX = Math.max(radiusX, Math.abs(x - p[0]))
            radiusZ = Math.max(radiusZ, Math.abs(z - p[1]))
          }
        }
        const part = { id, x, z, c, s, along, across, corners }
        for (
          let u = Math.floor((x - radiusX) / pavementCell);
          u <= Math.floor((x + radiusX) / pavementCell);
          u++
        )
          for (
            let v = Math.floor((z - radiusZ) / pavementCell);
            v <= Math.floor((z + radiusZ) / pavementCell);
            v++
          ) {
            const key = u * 1e4 + v
            const list = this.cells.get(key)
            if (list) list.push(part)
            else this.cells.set(key, [part])
            source?.add(key)
          }
      }
    }
  }
  has(x: number, z: number) {
    const list = this.cells.get(Math.floor(x / pavementCell) * 1e4 + Math.floor(z / pavementCell))
    if (!list) return false
    for (let i = 0; i < list.length; i++) {
      const part = list[i]
      if (part.corners) {
        if (inPoly(x, z, part.corners)) return true
        continue
      }
      const dx = x - part.x,
        dz = z - part.z
      if (
        Math.abs(dx * part.s - dz * part.c) <= part.across &&
        Math.abs(dx * part.c + dz * part.s) <= part.along
      )
        return true
    }
    return false
  }
}
