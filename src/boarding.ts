import type { Game } from './game'
import { type Item, makeProp } from './items'
import { clamp, hash, smooth } from './geo'
import { doorFraction, exitDoor } from './bus-body'
import { firstRider } from './neighbours'

// Passengers have stable identities, including during a trip through
// a door. Camera culling must never decide who can be picked up.
export type Passenger = {
  item: Item
  style: number
  visible: boolean
  along: number
  across: number
  deck: number
  yaw: number
  stride: number
}

export class PlatformQueue {
  readonly waiting: Passenger[] = []
  readonly line: Passenger
  readonly exit: Passenger
  boarding = false
  arrived = -Infinity
  left = -Infinity
  x = 0
  z = 0
  active = false
  private readonly salt: number

  constructor(public stop: Item) {
    this.salt = hash(stop.id)
    this.line = this.passenger(5, 0, 0)
    this.exit = this.passenger(2, -0.34, 0.07)
    if (stop.platform?.[0] !== 0) {
      this.passenger(this.salt % 2 ? 0 : 3, -1.51, 0.5)
      if (this.salt % 3 !== 1) this.passenger(this.salt % 2 ? 3 : 4, -2.64, 0.26)
    }
  }
  private passenger(style: number, along: number, across: number) {
    const id = this.stop.id + '/passenger' + this.waiting.length
    const item = makeProp(id, firstRider + style, 0, 0)
    item.r = 0.232
    const p = { item, style, along, across, deck: 0.14, visible: true, yaw: 0, stride: 0 }
    this.waiting.push(p)
    return p
  }
  tick(g: Game, parked: Item[]) {
    const t = g.streetTime
    const stop = this.stop
    const u = stop.platform?.[2] ?? 0,
      v = stop.platform?.[3] ?? 0
    const s = Math.sin(stop.yaw),
      c = Math.cos(stop.yaw)
    this.x = stop.x - c * u + s * v
    this.z = stop.z + s * u + c * v
    const shift = t + (this.salt % 75)
    const m = this.line
    const sheltered = stop.platform?.[0] !== 0
    const startX = sheltered ? 1.59 : 2.24
    const startZ = sheltered ? 0.132 : Math.max(0.76, -v + 0.82)
    m.along = startX
    m.across = startZ
    m.deck = 0.14
    m.yaw = -2.25 + 0.25 * Math.sin(shift * 1.7)
    m.stride = 0
    m.visible = this.left < t && !g.taken.has(m.item.id)
    this.boarding = false

    // Wait for the bus to pull away, then stroll to the other end
    // of the platform. The alighter stays life-size at every step.
    const depart = this.exit
    const off = clamp((t - this.arrived - 2.1) / 2.55, 0, 1)
    depart.visible = this.arrived > -Infinity
    depart.along = -0.34 + off * 3.48
    depart.across = 0.07
    depart.deck = 0.14
    depart.stride = off > 0 && off < 1 ? off * 3.48 : 0
    depart.yaw = -1.02 * (1 - smooth(0, 0.08, off) + smooth(0.91, 1, off))
    for (const bus of parked) {
      if (!bus.route || !stop.placard || Math.cos(bus.yaw - stop.yaw) < 0.9) continue
      const x = bus.x - this.x,
        z = bus.z - this.z
      const behind = x * c - z * s,
        across = x * s + z * c
      if (Math.abs(behind) > 2 || across < 2.5 || across > 7.6) continue
      // The highlighted number is only one service. A through bus can
      // call here too, e.g. 123 at the 33 shelters on Tiong Bahru Road.
      if (stop.placard[2] !== bus.route && !stop.placard[1].split(' ').includes(bus.route)) continue
      const phase = bus.motion!.boarding!
      const tx = behind + bus.s * 0.411,
        tz = across - bus.s * 0.113
      this.boarding = doorFraction(phase) > 0.01
      if (phase > 0.11) {
        const p = clamp((phase - 0.11) / 0.608, 0, 1)
        const x0 = behind + exitDoor(bus.route),
          z0 = tz + 0.053
        depart.visible = true
        depart.along = x0 + (-0.34 - x0) * p * p
        depart.deck = 0.14 + 0.231 * (1 - smooth(0, 0.26, p))
        depart.across = z0 + (0.07 - z0) * p
        depart.stride = p < 1 ? p * z0 : 0
        depart.yaw = p < 1 ? Math.atan2(z0, (-0.34 - x0) * 2 * p) : -1.02
        this.arrived = t
      }
      if (!m.visible) break
      if (phase >= 0.84) {
        this.left = t + 9
        m.visible = false
        break
      }
      const p = clamp((phase - 0.046) / 0.792, 0, 1)
      const deltaX = tx - startX,
        deltaZ = tz - startZ
      const turn = sheltered ? 0.95 : 0.14
      const curve = turn * p * (1 - p),
        tangent = turn * (1 - 2 * p)
      m.yaw = -Math.atan2(deltaZ * (1 - tangent), deltaX * (1 + tangent))
      if (p > 0) {
        m.along += deltaX * (p + curve)
        m.across += deltaZ * (p - curve) + 0.094 * smooth(0.9, 1, p)
        m.deck -= 0.055 * smooth(0, 0.14, p)
        m.deck += 0.29 * smooth(0.8, 1, p)
        m.stride = Math.hypot(deltaX, deltaZ) * p
      }
      break
    }
    for (const [i, p] of this.waiting.entries()) {
      if (i === 2) p.yaw = -2.07 + 0.26 * Math.sin(1.29 * shift)
      if (i === 3) p.yaw = -1.59 + 0.51 * Math.sin(shift * 0.76)
      p.visible = (i >= 2 || p.visible) && !g.taken.has(p.item.id)
      p.item.x = this.x + c * p.along + s * p.across
      p.item.z = this.z - s * p.along + c * p.across
      p.item.yaw = stop.yaw + p.yaw
    }
  }
}
export class Queues {
  readonly nearby = new Map<string, PlatformQueue>()
  private readonly buses: Item[] = []
  private stops: Item[] = []
  refresh(items: Item[]) {
    this.stops = items.filter((it) => it.k === 35)
  }
  advance(g: Game) {
    if (!this.stops.length || g.indoors || g.tunnel || g.d > 22) {
      this.nearby.clear()
      return
    }
    this.buses.length = 0
    for (const it of g.actors) {
      if (it.k === 19 && it.motion?.boarding !== undefined && !g.taken.has(it.id)) this.buses.push(it)
    }
    for (const q of this.nearby.values()) q.active = false
    for (const stop of this.stops) {
      if (g.taken.has(stop.id) || Math.hypot(stop.x - g.x, stop.z - g.z) > 42) continue
      let q = this.nearby.get(stop.id)
      if (!q) this.nearby.set(stop.id, (q = new PlatformQueue(stop)))
      q.stop = stop
      q.active = true
      q.tick(g, this.buses)
    }
    for (const [key, q] of this.nearby) if (!q.active) this.nearby.delete(key)
  }
  touch(g: Game) {
    for (const q of this.nearby.values()) {
      if (g.taken.has(q.stop.id)) continue
      for (const p of q.waiting) {
        const it = p.item
        if (!p.visible || Math.hypot(it.x - g.x, it.z - g.z) > g.visual * 0.535 + it.r || !g.eligible(it))
          continue
        g.take(it)
        p.visible = false
      }
    }
  }
}
