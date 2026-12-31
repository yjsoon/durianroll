import { cableLines, spot, type Line } from './ropeway'
import { clamp, lerp, smooth } from './geo'
import { makeProp, type Item } from './items'
import type { Game } from './game'

export const chime = 91
export type Ring = { item: Item; lane: number; s: number; y: number; index: number }
export function chosenLine(id: string | null) {
  return cableLines.find((a) => a.id === id)
}
function bells(line: Line) {
  const result: Ring[] = []
  // Trios give the player enough time to learn a move, hold it, then
  // transfer across the gap. Break the rhythm at a station for the view.
  const runs: [number, string][] =
    line.id === 'faber'
      ? [
          [34, 'LLL'],
          [152, 'RRR'],
          [270, 'LL'],
          [363, 'RRL'],
          [489, 'RLL'],
          [613, 'LRR'],
          [806, 'RRL'],
          [925, 'LLR'],
          [1048, 'LRL'],
          [1176, 'RRL'],
          [1316, 'LLR'],
          [1436, 'LRR'],
          [1556, 'LLRL'],
        ]
      : [
          [34, 'RR'],
          [110, 'LLR'],
          [257, 'RLL'],
          [372, 'RRL'],
          [488, 'LRL'],
          [616, 'RLRL'],
          [765, 'LRR'],
        ]
  const step = line.id === 'faber' ? 32 : 27
  for (const [at, seq] of runs) {
    for (const [i, letter] of [...seq].entries()) {
      const lane = letter === 'L' ? -1 : 1,
        s = at + i * step
      const p = spot(line, s, line.half * lane, true)
      const index = result.length
      const item = makeProp('ring' + line.id + '-' + index, lane < 0 ? chime : chime + 1, p.x, p.z, p.angle)
      item.lift = p.y + 0.69
      result.push({ item, lane, s, index, y: p.y })
    }
  }
  return result
}
const hopSeconds = 0.305
export class CableRide {
  readonly rings: Ring[]
  readonly intro = 'Tap either side or press ← → to hop between wires.'
  readonly start
  s = 0
  velocity = 0
  lane: number
  cursor = 0
  streak = 0
  longest = 0
  best = 0
  newBest = false
  last = -10
  missed = -10
  private from: number
  private want: number
  private airborne = 0
  private ringingAt = -Infinity
  private changed = false
  private braking = false
  constructor(readonly line: Line) {
    this.rings = bells(line)
    this.lane = this.from = this.want = this.rings[0].lane
    const p = spot(line, 0, this.lane * line.half, true)
    this.start = { x: p.x, z: p.z, yaw: p.angle, d: 2.4, hall: false }
  }
  get key() {
    return 'sgRidge-' + this.line.id
  }
  get next() {
    return this.rings[this.cursor]
  }
  get ratio() {
    return this.s / this.line.end
  }
  get transfer() {
    return this.airborne ? Math.sin(this.airborne * Math.PI) * (this.to - this.from) : 0
  }
  get lift() {
    return this.airborne ? 4 * this.airborne * (1 - this.airborne) * 1.35 : 0
  }
  get progress() {
    return this.braking ? 'Slowing' : this.velocity > 41 ? 'Boost' : ''
  }
  get stage() {
    if (this.line.id === 'sentosa')
      return this.s < 156 ? 'Sensoryscape' : this.s < 430 ? 'Imbiah Lookout' : 'Siloso Point'
    return this.s < 493
      ? 'Mount Faber'
      : this.s < 810
        ? 'HarbourFront'
        : this.s < 1510
          ? 'Keppel Harbour'
          : 'Sentosa'
  }
  get finish() {
    return this.line.id === 'sentosa' ? 'Siloso Point' : 'Sentosa'
  }
  get other() {
    return this.line === cableLines[0] ? cableLines[1] : cableLines[0]
  }
  get session() {
    return this.line.title + ' · ' + (this.line.end * 0.001).toFixed(2) + ' km'
  }
  press(side: number) {
    this.want = side < 0 ? -1 : 1
    this.changed = true
  }
  place(g: Game) {
    // Cable placement bypasses IslandMap.jump, even while waiting to launch.
    if (this.s === 0) g.squeeze.reset()
    const p = spot(this.line, this.s, this.line.half * this.lane, true)
    g.x = p.x
    g.z = p.z
    g.onDeck = false
    g.roof = p.y + 0.135 + this.lift
    const a = spot(this.line, Math.max(0, this.s - 8), 0, true),
      b = spot(this.line, Math.min(this.line.end, this.s + 15), 0, true)
    g.yaw = Math.atan2(b.x - a.x, a.z - b.z)
  }
  step(g: Game, dt: number, side: number, forward: number, boost: boolean) {
    g.streetTime += dt
    if (Math.abs(side) > 0.28) this.press(side)
    if (Math.abs(forward) > 0.15 || this.changed || boost) g.moving = true
    if (!g.moving || !dt) {
      this.place(g)
      return
    }
    this.changed = false
    g.elapsed += dt
    g.streak.expire(g.elapsed)
    this.braking = forward < -0.23
    const long = this.line.id === 'faber'
    g.boosting = !this.braking && boost
    const limit = this.braking
      ? 14
      : boost
        ? long
          ? 50
          : 42
        : forward > 0.23
          ? long
            ? 43
            : 36
          : long
            ? 34
            : 28
    this.velocity = lerp(this.velocity, limit, 1 - Math.exp(-4.3 * dt))
    const x = g.x,
      z = g.z
    const prev = this.s
    this.s = Math.min(this.line.end, this.s + this.velocity * dt)
    // A tap during a jump queues the next wire without rewinding the arc.
    if (!this.airborne && Math.abs(this.lane - this.want) > 0.001) {
      this.from = this.lane
      this.to = this.want
      this.airborne = 1e-6
    }
    if (this.airborne) {
      this.airborne = Math.min(1, this.airborne + dt / hopSeconds)
      this.lane = lerp(this.from, this.to, smooth(0, 1, this.airborne))
      if (this.airborne === 1) this.airborne = 0
    }
    this.place(g)
    g.vx = (g.x - x) / dt
    g.vz = (g.z - z) / dt
    const ring = this.next
    if (ring) {
      const r = g.visual * 0.5 + ring.item.s * 0.43
      // Distance to the swept ball, including height. A late change can
      // still graze the side of the bell. A hop over the gap cannot.
      const ahead = Math.max(0, ring.s - this.s, prev - ring.s)
      const sideways = Math.abs(this.lane - ring.lane) * this.line.half
      const above = Math.max(0, g.roof + g.visual * 0.5 - ring.y - 0.99)
      if (ahead <= r && Math.hypot(ahead, sideways, above) <= r) {
        this.streak++
        this.longest = Math.max(this.streak, this.longest)
        this.cursor++
        this.last = g.elapsed
        this.ringingAt = ring.s
        g.take(ring.item)
      } else if (this.s > ring.s + r) {
        this.cursor++
        this.streak = 0
        this.missed = g.elapsed
      }
    }
    // The ridge route has a fixed gauge. Keep room for lane changes.
    g.bank = Math.min(g.bank, Math.max(0, 3.6 - g.d))
    g.grow(dt, false)
    if (this.s >= this.line.end) {
      g.vx = g.vz = 0
      g.boosting = false
      this.newBest = g.count > this.best
      this.best = Math.max(g.count, this.best)
      g.result = g.count === this.rings.length ? 'Every bell, lah!' : 'Made it to ' + this.finish + '!'
    }
  }
  private to = 0
  get impact() {
    return clamp(1 - (this.s - this.ringingAt) * 0.115, 0, 1)
  }
}
