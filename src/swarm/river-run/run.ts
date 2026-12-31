import { Game, makeProp, type Item } from '../../game'
import { Buoyancy } from '../../buoyancy'
import { Shore } from '../../water'
import { box, circle, type Contact } from '../../contact'
import { clamp } from '../../geo'
import { firstRider } from '../../neighbours'
import { River, bearing, gap, local, paving, shift, type Pose } from './river'
import { Launch, Service, fleetNames, kinds } from './boats'

export const cargo = ['Robertson pepper sack', 'Clarke tea chest', 'Boat Quay silk', 'Fullerton letter']
export const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export type Obstacle = Pose & { length: number; width: number; name: string }
class Quays extends Shore {
  constructor(private river: River) {
    super(river.water)
  }
  override contactAt(g: Game, x: number, z: number) {
    return g.roof < 0.025 && this.wet(x, z, g.taken) && this.river.ground({ x, z }).y < 0.025
  }
}

export class Run extends Game {
  fleet: Launch[]
  goods: Item[] = []
  manifest: Item[] = []
  walkers: { item: Item; side: number; at: number }[] = []
  obstacles: Obstacle[] = []
  s = 0
  surf = 0
  surge = 0
  heave = 0
  surfed = false
  threaded = false
  delivered = false
  arrived = false
  returned = false
  steering = true
  direction = 1
  under = ''
  notice = ''
  until = 0
  effect = (_note: 'stamp' | 'chime' | 'splash' | 'horn' | 'hit' | 'finish') => {}
  constructor(
    readonly river: River,
    readonly giant = false,
  ) {
    super()
    this.footbridges = []
    this.items = []
    this.outing = true
    this.quick = true
    this.onDeck = false
    this.buoyancy = new Buoyancy(new Quays(river))
    this.d = giant ? 48 : 0.6
    this.direction = giant ? -1 : 1
    Object.assign(this, giant ? river.course.at(river.course.length - 24) : river.trade.at(25))
    if (giant) this.yaw += Math.PI
    this.roof = giant ? 0 : paving
    this.s = river.course.project(this).s
    const line = new Service(river)
    // Stagger the last return so NONYA passes KAYA at the first landing.
    const meeting = line.legs[0].end + 3 - 14
    const inbound = line.cycle - (river.docks[0].s - 18) / 6 - 1.25 - meeting
    this.fleet = fleetNames.map(
      (_, i) =>
        new Launch(
          line,
          i === fleetNames.length - 1 ? inbound : 14 + (i * line.cycle) / fleetNames.length,
          i,
        ),
    )
    const trail = river.trade
    for (let s = 28, i = 0; s < trail.length - 6; s += s < 98 ? 2.8 : 8.3, i++) {
      const p = trail.at(s)
      const kind = [90, 1, 3, 2, 0, 27][i % 6]
      const item = makeProp('river-run/goods/' + i, kind, p.x, p.z, i * 2.4)
      item.lift = river.tradeHeight(s)
      this.goods.push(item)
    }
    for (let s = 30, i = 0; s < river.course.length - 24; s += 12, i++) {
      const p = river.course.at(s)
      this.goods.push(makeProp('river-run/flotsam/' + i, i % 2 ? 90 : 4, p.x, p.z, i))
    }
    const stops = [45, river.ramps[0] - 38, trail.project(river.docks[4]).s, trail.length - 14]
    for (const [i, s] of stops.entries()) {
      this.manifest.push({
        ...trail.at(s),
        id: 'river-run/manifest/' + i,
        k: [kinds.pepper, kinds.tea, kinds.silk, kinds.letter][i],
        name: cargo[i],
        s: 0.15,
        r: 0.075,
        lift: paving,
      })
    }
    for (const [side, bank] of river.banks.entries()) {
      for (let i = 0, at = 37; at < bank.length - 20; at += 41, i++) {
        const p = bank.at(at, bank.side * 6.9)
        if (gap(p, river.read) < 52 || river.docks.some((d) => gap(p, d) < 10)) continue
        this.obstacles.push({ ...p, length: 2.6, width: 0.8, name: 'Bench' })
        this.obstacles.push({ ...bank.at(at + 5, bank.side * 7.25), length: 0.7, width: 0.7, name: 'Tree' })
        this.obstacles.push({
          ...bank.at(at + 8, bank.side * 0.75),
          length: 0.4,
          width: 0.4,
          name: 'Bollard',
        })
        const item = makeProp('river-run/walker/' + side + '/' + i, firstRider + (i % 6), p.x, p.z)
        item.lift = paving
        this.walkers.push({ item, side, at })
      }
    }
    this.items = [...(giant ? [] : this.manifest), ...this.goods, ...this.walkers.map((w) => w.item)]
    this.message = (text) => {
      this.notice = text
      this.until = this.streetTime + 2.7
    }
    this.bump = () => this.effect('hit')
  }
  get stamps() {
    return this.manifest.filter((it) => this.taken.has(it.id)).length
  }
  override take(t: Item) {
    if (!this.eligible(t)) return
    super.take(t)
    if (this.manifest.includes(t)) {
      this.landmarks++
      this.points += 250
      this.effect('stamp')
      this.message(t.name + ' · +250')
    } else if (t.k === kinds.launch) {
      this.effect('horn')
      this.message(t.name)
    } else if (t.s > this.d * 0.03) this.effect('chime')
  }
  override contact(t: Item) {
    // Never take cargo on the bridge from underneath or vice versa.
    if (Math.abs((t.lift ?? 0) - this.roof) > Math.max(0.32, this.d * 0.52)) return
    if (this.eligible(t)) super.contact(t)
  }
  private stop(hit: Contact, name: string) {
    const r = this.d / 2
    if (hit.distance >= r) return
    this.x += hit.nx * (r - hit.distance)
    this.z += hit.nz * (r - hit.distance)
    const v = -(hit.nx * this.vx + hit.nz * this.vz)
    if (v <= 0) return
    this.vx += hit.nx * v
    this.vz += hit.nz * v
    if (v > 1.5 && this.elapsed - this.lastHit > 0.65) {
      this.traction.impact(1)
      this.lastHit = this.elapsed
      this.hitPower = 0.75
      this.hitX = hit.nx
      this.hitZ = hit.nz
      this.lastImpact = { id: 'river-run/' + name, name, x: this.x, z: this.z, s: 1, k: -2, yaw: 0, r: 1 }
      this.bump(this.lastImpact, 0.75)
    }
  }
  // This is the normal Game.step growth boundary. Cap only the part that
  // will not fit below a slab and let Game.grow release it on the far side.
  override grow(dt: number, inside: boolean) {
    const river = this.river,
      r = this.d / 2
    let cap = Infinity
    this.under = ''
    const { near, y } = river.ground(this)
    const trade = gap(this, river.read) < 68 ? river.trade.project(this) : null
    const ramp = trade && trade.distance < 2.65 ? river.tradeHeight(trade.s) : 0
    const onRead = ramp > paving && (this.roof > ramp - 0.35 || ramp < paving + 0.16)
    let floor = onRead ? ramp : y
    const support = (height: number, edge: number) => {
      if (edge < r) floor = Math.max(floor, height + Math.sqrt(r * r - Math.max(0, edge) ** 2) - r)
    }
    for (const b of river.bridges) {
      if (gap(this, b) > b.length + r) continue
      const h = box(this.x, this.z, b.x, b.z, Math.PI / 2 - b.yaw, b.length, b.width, b.height + 0.51)
      if (h.distance > r) continue
      if (this.giant) {
        // Roll over the deck instead of fitting through it. Use spherical
        // support on approach, including the tall suspension portals.
        const top =
          b.name === 'Cavenagh' ? 14 : b.height + (b.name === 'Elgin' ? 7.2 : b.name === 'Alkaff' ? 5 : 3.6)
        support(top, h.distance)
        continue
      }
      if (onRead && b === river.read) continue
      if (this.d + floor > b.height + 1e-7) {
        this.stop(h, b.name)
        if (this.until < this.streetTime)
          this.message(
            b.name +
              ' · ' +
              b.height +
              ' m limit · ' +
              (this.d < b.height ? 'steer into water' : 'turn back'),
          )
      } else {
        this.under = b.name
        cap = Math.min(cap, b.height - floor)
        for (const p of b.piers)
          this.stop(circle(this.x - p.x, this.z - p.z, b.name === 'Cavenagh' ? 1.25 : 0.63, b.height), b.name)
      }
    }
    if (this.giant) {
      // The 48 m return rolls over the low waterfront and not through it.
      // Keep the centre in the channel, away from the high-rise skyline.
      support(16, 9 - near.right * near.path.side)
      const inward = shift(near, 0, -near.path.side)
      this.stop(
        {
          nx: inward.x - near.x,
          nz: inward.z - near.z,
          distance: r - 5 - near.right * near.path.side,
          top: 40,
        },
        'River edge',
      )
    } else {
      for (const o of this.obstacles)
        if (Math.abs(this.x - o.x) < r + 2 && Math.abs(this.z - o.z) < r + 2)
          this.stop(box(this.x, this.z, o.x, o.z, Math.PI / 2 - o.yaw, o.length, o.width, 2), o.name)
      const inward = shift(near, 0, -near.path.side)
      this.stop(
        { nx: inward.x - near.x, nz: inward.z - near.z, distance: 9 - near.right * near.path.side, top: 30 },
        'Shopfront',
      )
    }
    this.roof = floor
    for (const b of this.fleet) {
      if (this.taken.has(b.item.id) || gap(this, b.item) > r + 7 || floor > 3) continue
      const hit = box(this.x, this.z, b.item.x, b.item.z, Math.PI / 2 - b.item.yaw, 12, 3.5, 3)
      if (hit.distance > r) continue
      if (this.eligible(b.item)) this.take(b.item)
      else this.stop(hit, 'Bumboat')
    }
    for (const end of [0, river.course.length]) {
      const e = river.course.at(end),
        sign = end ? -1 : 1
      const distance = local(e, this).along * sign
      const limit = end ? 14 : 2
      if (gap(this, e) < 95 && distance < limit) {
        const n = shift(e, sign, 0)
        this.stop({ nx: n.x - e.x, nz: n.z - e.z, distance: distance + r - limit, top: 100 }, 'End of route')
      }
    }
    const old = this.d
    super.grow(dt, inside)
    if (this.d > cap && old <= cap) {
      this.bank += this.d - cap
      this.d = cap
    }
  }
  turn(direction = -this.direction) {
    this.direction = direction
    const path = this.waterContact || this.giant ? this.river.course : this.river.trade
    this.yaw = path.project(this).yaw + (direction === 1 ? 0 : Math.PI)
    this.steering = true
  }
  private guide(dt: number, forward: number) {
    const direction = this.direction * Math.sign(forward)
    const low = this.river.bridges.some(
      (b) =>
        b !== this.river.read &&
        b.name !== 'Cavenagh' &&
        b.height < this.d + paving &&
        b.height >= this.d &&
        Math.abs(b.s - this.s - direction * 19) < 33 &&
        gap(b, this) < 68,
    )
    const path = this.giant || this.waterContact || low ? this.river.course : this.river.trade
    const loc = path.project(this)
    const target = path.at(
      loc.s + direction * (this.giant ? 25 : Math.max(2, Math.hypot(this.vx, this.vz) * 0.31)),
    )
    const yaw = bearing(this, target) + (forward < 0 ? Math.PI : 0)
    this.yaw += angle(yaw - this.yaw) * (1 - Math.exp(-dt * 6))
    // Supply a bearing, never a position. A thumb or key can always steer off.
    return angle(yaw - this.yaw)
  }
  override step(dt: number, side: number, forward: number, boost = false) {
    if (dt <= 0) return
    const time = this.streetTime + dt
    for (const b of this.fleet)
      if (!this.taken.has(b.item.id)) {
        const stopped = !b.speed
        b.move(time)
        if (stopped && b.speed && gap(this, b.item) < 48) this.effect('horn')
      }
    for (const b of this.fleet) {
      b.heave = 0
      for (const other of this.fleet)
        if (other !== b && !this.taken.has(other.item.id))
          b.heave = Math.max(b.heave, other.wave(b.item, time))
    }
    for (const w of this.walkers) {
      const bank = this.river.banks[w.side],
        t = time * 0.22 + w.at
      const p = bank.at(w.at + 8 * Math.sin(t), bank.side * 5.5)
      Object.assign(w.item, p)
      if (Math.cos(t) < 0) w.item.yaw += Math.PI
    }
    const wet = this.waterContact
    if (this.steering && forward && Math.abs(side) < 0.05) {
      const a = this.guide(dt, forward)
      side = forward * Math.sin(a)
      forward *= Math.cos(a)
    }
    const force = Math.hypot(side, forward)
    if (!this.giant && force && !this.flick.drawing) {
      // Long-distance boost and an extra push when surfing. Game.step
      // still integrates drag, reversing, inertia and the steering vector.
      const push = (boost ? 63 : 9) + (time < this.surge ? 39 : 0)
      const f = (push * dt) / Math.max(force, 1)
      this.vx += f * (side * Math.cos(this.yaw) + forward * Math.sin(this.yaw))
      this.vz += f * (side * Math.sin(this.yaw) - forward * Math.cos(this.yaw))
    }
    super.step(dt, side, forward, boost)
    this.s = this.river.course.project(this).s
    this.heave = 0
    let surfing = false
    if (this.waterContact && !this.giant) {
      if (!wet) this.effect('splash')
      for (const b of this.fleet)
        if (!this.taken.has(b.item.id)) {
          const h = b.wave(this, time)
          this.heave = Math.max(this.heave, h)
          if (
            h > 0.12 &&
            local(b.item, this).along < -6 &&
            this.vx * Math.sin(b.item.yaw) - this.vz * Math.cos(b.item.yaw) > 2
          )
            surfing = true
        }
      this.vx += this.heave * Math.cos(this.yaw) * dt * 2.2
      this.vz += this.heave * Math.sin(this.yaw) * dt * 2.2
      const gate = this.river.course.at(this.river.bridges[2].s)
      if (!this.threaded && boost && gap(this, gate) < 1.9 && this.under === 'Ord') {
        this.threaded = true
        this.surge = time + 9
        this.points += 450
        this.message('Ord shortcut · 9 s surge!')
        this.effect('stamp')
      }
    }
    if (!this.surfed) {
      this.surf = clamp(this.surf + dt * (surfing ? 1 : -0.25), 0, 2)
      if (this.surf >= 2) {
        this.surfed = true
        this.points += 600
        this.surge = time + 12
        this.effect('horn')
        this.message('Wake rider · +600 · 12 s surge!')
      }
    }
    if (!this.arrived && !this.giant && this.s > this.river.bridges[6].s + 8) {
      this.arrived = true
      this.points += 500
      this.message('The Fullerton · +500 · keep rolling!')
      this.effect('finish')
    }
    if (!this.delivered && this.stamps === 4) {
      this.delivered = true
      this.points += this.surfed ? 1500 : 1000
      this.effect('finish')
      this.message(this.surfed ? 'Express delivery! +1,500' : 'Trade trail complete! +1,000')
    }
    if (!this.returned && (this.giant || this.arrived) && this.s < 36) {
      if (this.giant && this.fleet.some((b) => !this.taken.has(b.item.id))) return
      this.returned = true
      this.points += this.giant ? 2000 : 750
      this.message(this.giant ? 'Whole fleet home! +2,000' : 'Back at Robertson! +750')
      this.effect('finish')
    }
  }
}
