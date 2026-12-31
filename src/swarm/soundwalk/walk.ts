import type { Game, Item } from '../../game'
import { polygonCuts, smooth, type Pt } from '../../geo'
import { aisle, heading, local, start, world } from '../../market'
import { rail, spots, speeds } from '../kopi-detail'
import { mynah } from '../../neighbours'
import { crossing, lampState, poles, signalPhase } from '../../wayfinding'

export const entry = { ...start, yaw: heading, d: 0.6, hall: true }
const fans = spots.map((u) => aisle(u, rail.v))
const gate = world(57.7, 12.1)
const light = poles('-2_-1').find((p) => p.id === 'light/-2_-1/219')!
const way = 'edge5862/303/0'
const stop = 'stop10149'
const audible = new Set([13, 28, 35, 38, crossing, mynah, -4])
type Point = { x: number; z: number }
export const clues = {
  fan: ['Whirr · whirr', 'Food centre', 'Ceiling fan'],
  gate: ['Ka-cha · clang', 'Blk 58 stairs', 'Sliding gate'],
  tick: ['Tik tik tik', 'Crossing', 'Green man'],
  echo: ['Tok · tok', 'Covered way', 'Roof echo'],
  air: ['Psssh · thump', 'Blk 1 · 10149', 'Bus 33'],
} as const
export type Find = keyof typeof clues
export type Sound = Find | 'myna' | 'tray' | 'bike' | 'steps' | 'engine'
export type Voice = {
  id: string
  sound: Sound
  gain: number
  pan: number
  cutoff: number
  beat: number
  rate: number
}
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
const bearing = (g: Game, p: Point) => Math.atan2(p.x - g.x, g.z - p.z) - g.yaw

// The shelter roof, not the centre of the road or the stop's search radius.
function beneath(g: Game, p: Item) {
  const length = p.k === 35 ? (p.platform?.[0] ?? 9) : p.s
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw),
    dx = g.x - p.x,
    dz = g.z - p.z
  return (
    length > 0 &&
    Math.abs(c * dx - s * dz) < length / 2 &&
    Math.abs(s * dx + c * dz) < (p.k === 35 ? 1.34 : 1.27) &&
    g.roof + g.d < (p.k === 35 ? 2.92 : 2.55)
  )
}

export function blocked(g: Game, p: Point) {
  const a: Pt = [g.x, g.z],
    b: Pt = [p.x, p.z],
    cuts: number[] = []
  for (const t of g.special) {
    if (t.id !== 'market' && t.id !== '58' && t.id !== '71') continue
    if (!g.taken.has(t.id) && t.points) polygonCuts(a, b, t.points, cuts)
    if (cuts.length) return true
  }
  const reach = distance(g, p)
  g.nearby(g.x, g.z, 180 + reach, (i) => {
    if (cuts.length || g.taken.buildings[i] || g.omitted.has(i)) return
    const [x, z, w, h, height] = g.sky[i]
    if (height < g.roof + g.d / 2 || Math.abs(x - g.x) > reach + w / 2 || Math.abs(z - g.z) > reach + h / 2)
      return
    const footprint = g.footprints.get(i)
    if (!footprint || (g.deck(i) && g.underBlock)) return
    const opening = g.opening(i)
    if (opening && g.d <= opening.limit) {
      for (const part of opening.parts) polygonCuts(a, b, part.wall, cuts)
    } else polygonCuts(a, b, footprint, cuts)
  })
  return cuts.length > 0
}

export class Walk {
  readonly intro =
    'Follow five beats. Roll close to each sound, under the walkway and beside the bus as its doors open. Growth waits at 2.1 m until you finish.'
  readonly order: Find[]
  count = 0
  foundAt = -10
  angle = 0
  metres = 0
  pulse = 0
  hint = ''
  room = 0
  voices: Voice[] = []
  private scanAt = -1
  private nearby: Item[] = []
  private walls = new Map<string, boolean>()
  constructor(reverse = false) {
    this.order = reverse ? ['fan', 'gate', 'tick', 'air', 'echo'] : ['fan', 'gate', 'tick', 'echo', 'air']
  }
  get done() {
    return this.count === this.order.length
  }
  get ceiling() {
    return this.done ? Infinity : 2.1
  }
  get target() {
    return this.order[this.count]
  }

  update(g: Game) {
    const t = g.streetTime
    this.voices.length = 0
    this.room = 0
    if (g.d >= 60 || (this.done && distance(g, start) > 350)) return
    // Rebuild only from the streamed street window. Track actors by reference
    // between refreshes, and check removal on every update, even mid-beat.
    if (t >= this.scanAt) {
      this.scanAt = t + 0.15
      this.walls.clear()
      this.nearby = g.items.filter((p) => audible.has(p.k) && distance(g, p) < 40)
    }
    const target = this.target
    const focus = this.order[3] === 'air' ? 2 : 1
    let goal: Point = {
      fan: fans[focus],
      gate,
      tick: light,
      echo: { x: -2555.15, z: -88.22 },
      air: { x: -2560.73, z: -112.45 },
    }[target]
    let caught = false
    this.hint = target ? clues[target][1] : ''
    // A faint preview while searching. In earshot the real event drives it.
    this.pulse = 0.35 * (1 - smooth(0, 0.18, t % 1))
    const inside = g.indoors
    const { f, r } = local(g.x, g.z)
    if (inside) this.room = 1 - smooth(-21, -8, r)
    else if (g.underBlock || g.underLink) this.room = 0.65
    const sound = (
      kind: Sound,
      id: string,
      p: Point,
      cycle: number,
      level: number,
      range: number,
      rate = 1,
    ) => {
      const d = distance(g, p)
      if (d > range || g.taken.has(id)) return
      const large = smooth(3, kind === 'engine' || kind === 'air' ? 60 : 14, g.d)
      if (large === 1) return
      const angle = bearing(g, p)
      if (!this.walls.has(id)) this.walls.set(id, !inside && blocked(g, p))
      const wall = this.walls.get(id)
      const gain = ((level * (1 - large) * (1 - smooth(1, range, d))) / (1 + d * 0.08)) * (wall ? 0.18 : 1)
      if (gain < 0.002) return
      this.voices.push({
        sound: kind,
        id,
        gain,
        rate,
        beat: Math.floor(cycle),
        pan: 0.94 * Math.sin(angle) * smooth(0, 1, d),
        cutoff: wall ? 620 : 6800 + 2400 * Math.cos(angle),
      })
      if (
        target === kind &&
        (kind !== 'fan' || id === 'fan' + focus) &&
        (kind !== 'air' || distance(p, goal) < 9)
      ) {
        const beat = cycle % 1
        const second =
          kind === 'gate' ? 0.31 / 2.3 : kind === 'echo' ? 0.184 / 0.82 : kind === 'air' ? 0.57 / 1.8 : 1
        this.pulse = 1 - smooth(0, second === 1 ? 0.55 : 0.13, beat >= second ? beat - second : beat)
      }
    }
    if (inside) {
      // Five blades, alternating motor speeds (Hall.draw). Keep the target
      // fan slightly loose on its spindle so it stands out above the aisle.
      for (let i = 0; i < fans.length; i++) {
        const cycle = (t * speeds[i % 2] * 5) / (Math.PI * 2)
        if (i === focus) sound('fan', 'fan' + i, fans[i], cycle, 0.34, 17)
        else sound('fan', 'fan' + i, fans[i], cycle, 0.065, 6)
      }
      if (target === 'fan') caught = distance(g, goal) < 2.6
      else if (target) {
        goal = world(50, -3)
        this.hint = 'Down the ramp'
      }
    } else {
      if (target === 'fan') {
        goal = world(50, -10)
        this.hint = 'Up the ramp'
      }
      if (target === 'tick' && f < 98 && r > -10) {
        goal = world(102, 0)
        this.hint = 'Along Seng Poh Rd'
      }
      if (!g.taken.has('58')) {
        sound('gate', '58', gate, t / 2.3, 0.29, 24)
        if (target === 'gate') caught = distance(g, gate) < 6 && r < 12
      }
    }
    for (const p of this.nearby) {
      if (g.taken.has(p.id) || !!p.indoor !== inside) continue
      if (p.k === 28) sound('tray', p.id, p, t / 1.8, 0.25, 13)
      if (p.k === 13 && Math.hypot(g.vx, g.vz) > 0.4) sound('bike', p.id, p, t / 2.8, 0.13, 7)
      if (p.k === mynah && p.motion)
        sound('myna', p.id, p, (t + p.motion.offset) / 2.7, p.lift ? 0.33 : 0.23, 20)
      if (p.k === -4 && p.motion && p.motion.velocity > 0.1)
        sound('steps', p.id, p, p.motion.phase / Math.PI, 0.09, 7)
      if (p.id === light.id) {
        const green = lampState(p.yaw, t, true) === 2
        sound('tick', p.id, p, signalPhase(p.yaw, t) * (green ? 4 : 1), green ? 0.24 : 0.12, 32)
        if (target === 'tick') {
          caught = distance(g, p) < 5
          this.hint = green ? 'Green man' : 'Crossing · red'
        }
      }
      if (p.k === 38 || p.k === 35) {
        const under = beneath(g, p)
        if (under) this.room = 0.85
        if (p.id === way) {
          sound('echo', p.id, p, t / 0.82, under ? 0.33 : 0.18, 24)
          if (target === 'echo') {
            // From the bus, approach the open end rather than aiming
            // through the guard rail along the north side of the roof.
            goal = g.z < p.z - 1 && g.x < p.x + 14 ? { x: -2546, z: -86 } : p
            caught = under
            if (goal !== p) this.hint = 'Round the railing'
            else if (distance(g, p) < 10) this.hint = 'Roll under the roof'
          }
        }
        if (p.id === stop && target === 'air') {
          // Steer around the east end, not down the boarding lane. Buses
          // yield to the fruit there and would never reach the platform.
          goal = g.z > p.z + 1 ? { x: p.x + 6, z: p.z - 2 } : { x: p.x + 1, z: p.z - 2.5 }
          if (distance(g, p) < 10) this.hint = 'Wait off road · 33'
        }
      }
    }
    if (!inside)
      for (const bus of g.actors) {
        if (bus.k !== 19 || !bus.motion || g.taken.has(bus.id) || bus.motion.fade < 0.2) continue
        const phase = bus.motion.boarding
        const speed = phase === undefined ? bus.motion.velocity : 0
        sound('engine', bus.id, bus, t * 2, 0.14, 39, 0.81 + speed * 0.041)
        const wanted = target === 'air' && bus.stop === '10149' && bus.route === '33'
        if (wanted && distance(g, goal) < 3 && distance(bus, goal) < 150 && phase === undefined)
          this.hint = 'Bus 33 · ' + Math.round(distance(bus, goal)) + ' m away'
        if (phase === undefined) continue
        sound('air', 'air/' + bus.id, bus, phase * 2, 0.36, 36)
        if (wanted && distance(bus, goal) < 9 && distance(g, goal) < 8) caught = true
      }
    this.voices.sort((a, b) => b.gain - a.gain)
    this.voices.length = Math.min(this.voices.length, 6)
    if (!target) return
    this.metres = Math.round(distance(g, goal))
    this.angle = bearing(g, goal)
    if (caught) {
      this.foundAt = t
      this.count++
    }
  }
}
