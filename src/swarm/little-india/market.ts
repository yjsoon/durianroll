import type { Game } from '../../game'
import { makeProp, type Item } from '../../items'
import { firstRider } from '../../neighbours'

// Along Serangoon Road from the bend by Tekka, right positive towards traffic.
export const yaw = Math.atan2(26.6, 47.4)
const c = Math.cos(yaw),
  s = Math.sin(yaw)
export function position(along: number, right: number) {
  return { x: -532.4 + along * s + right * c, z: -2276 - along * c + right * s }
}
export const start = { ...position(6, -13), yaw, d: 0.6, hall: false, pitch: 0.1 }
const kinds = { puff: 3, bandung: 24, cane: 27, tissue: 1, stall: 34, table: 12, orange: 90 }
const menu = [
  { name: 'Curry puff', kind: kinds.puff, color: 0xff863c, counter: 10.5, seat: 32, side: -9.1 },
  { name: 'Bandung', kind: kinds.bandung, color: 0xff467b, counter: 18, seat: 41, side: -14 },
  { name: 'Sugarcane', kind: kinds.cane, color: 0x12d5ad, counter: 25, seat: 49, side: -8.8 },
]
export const bell = position(56, -9)
export const limit = 17
type Point = { x: number; z: number }
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)

export class Market {
  constructor(private stamp: () => void) {}
  readonly instructions = `<p>Roll with WASD or drag on the left. Hold Shift or drag farther to boost. Collect three orders from the flower rings, then serve the numbered tables in any order for a stamp.</p>
    <p>For last orders, roll through the gold bell. Turn back with T or double-tap on the right. Boost through all three stall rings in ${limit}s. Missed it? Cross the bell again.</p>`
  nearby(g: Game) {
    return distance(g, start) < 185 ? this.goods : []
  }
  readonly goods: Item[] = []
  readonly orders = menu.map((recipe, i) => {
    const { counter, seat, side, kind } = recipe
    const add = (id: string, k: number, f: number, r: number, angle = 0) => {
      const { x, z } = position(f, r)
      const item = makeProp(`little-india/${i}/${id}`, k, x, z, angle - yaw)
      this.goods.push(item)
      return item
    }
    const stall = add('stall', kinds.stall, counter, -15.4, Math.PI / 2)
    const food = add('order', kind, counter, -13)
    food.lift = 0.04 // Set the snacks on the runner, above the painted petals.
    const table = add('table', kinds.table, seat, side)
    const facing = i === 1 ? 1 : -1
    const drop = position(seat, side + facing * 1.65)
    add('diner', firstRider + [3, 0, 5][i], seat, side - facing * 0.84, facing > 0 ? 0 : Math.PI)
    add('vendor', firstRider + [0, 3, 2][i], counter, -16.45)
    for (let n = 0; n < 3; n++) {
      add(
        'snack' + n,
        [kinds.tissue, kinds.puff, kinds.orange][n],
        counter - 3 + n,
        -13 + 0.19 * (n - 1),
      ).lift = 0.025
      const t = (n + 1) / 4
      const last = menu[i - 1]
      const from = last ? last.side + (i === 1 ? -1.65 : 1.65) : -13
      add(
        'trail' + n,
        [kinds.cane, kinds.puff, kinds.bandung][n],
        seat * t + (last?.seat ?? 25) * (1 - t),
        from * (1 - t) + (side + facing * 1.65) * t,
      )
    }
    return {
      ...recipe,
      stall,
      food,
      table,
      drop,
      loaded: false,
      served: false,
      closed: false,
      changed: -10,
      servedAt: -10,
    }
  })
  served = 0
  closed = 0
  deadline = 0
  missed = false
  finish = 0
  private atBell = false
  sound = (_hz: number) => {}

  // Returning trays is a separate, repeatable sprint. Never reset a pickup
  // ID, respawn a counter or give the stamp again after a missed bell.
  update(g: Game) {
    if (this.finish) return
    if (this.deadline && g.elapsed > this.deadline) {
      this.deadline = 0
      this.missed = true
      this.sound(196)
      for (const o of this.orders) o.changed = g.elapsed
    }
    if (distance(g, start) > 185) {
      this.atBell = false
      return
    }
    const reach = Math.min(2, 0.65 + g.d / 2)
    const grounded = g.roof + g.highwayY < 0.35
    if (this.served < 3) {
      for (const o of this.orders) {
        if (o.served) continue
        if (!o.loaded && g.taken.has(o.food.id)) {
          o.loaded = true
          o.changed = g.elapsed
          this.sound(620 + 100 * this.orders.indexOf(o))
        }
        if (!grounded || !o.loaded || distance(g, o.drop) > reach) continue
        o.served = true
        o.servedAt = g.elapsed
        g.points += 150
        this.sound([880, 1109, 1319][this.served++])
        if (this.served === 3) this.stamp()
      }
      return
    }
    const near = grounded && distance(g, bell) <= reach
    if (near && !this.atBell && !this.deadline) {
      this.deadline = g.elapsed + limit
      this.missed = false
      this.closed = 0
      this.sound(988)
      for (const o of this.orders) {
        o.closed = false
        o.changed = g.elapsed
      }
    }
    this.atBell = near
    if (!grounded || !this.deadline) return
    for (const o of this.orders) {
      if (o.closed || distance(g, o.food) > reach) continue
      o.closed = true
      o.changed = g.elapsed
      this.sound([988, 1319, 1661][this.closed++])
      if (this.closed === 3) {
        this.finish = g.elapsed - (this.deadline - limit)
        this.deadline = 0
        g.points += 500
      }
    }
  }

  guide(g: Game) {
    if (this.finish)
      return { text: `Closed in ${this.finish.toFixed(1)}s · +500`, detail: 'Tekka is packed up! Free roll' }
    if (this.served === 3 && !this.deadline)
      return {
        text: this.missed ? 'Time’s up · Try again' : '3 served · Stamp earned!',
        detail: this.atBell ? 'Leave the bell, then roll back' : `Gold bell · ${limit}s return dash`,
        target: bell,
      }
    let closest = Infinity,
      text = '',
      target: Point | undefined
    for (const [i, o] of this.orders.entries()) {
      if (this.deadline ? o.closed : o.served) continue
      const point = this.deadline || !o.loaded ? o.food : o.drop
      const d = distance(g, point)
      if (d >= closest) continue
      closest = d
      target = point
      text = this.deadline
        ? `Return tray ${i + 1} · ${this.closed}/3`
        : o.loaded
          ? `Serve table ${i + 1}`
          : `Pick up ${o.name.toLowerCase()}`
    }
    return {
      text,
      target,
      detail: this.deadline
        ? `Closing in ${(this.deadline - g.elapsed).toFixed(1)}s · Boost!`
        : `Tekka · ${this.orders.filter((o) => o.loaded && !o.served).length} aboard · ${this.served}/3 served`,
    }
  }
}
