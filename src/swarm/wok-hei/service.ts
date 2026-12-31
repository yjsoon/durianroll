import { makeProp, type Item } from '../../items'
import { aisle, hallYaw } from '../../market'
import { specs } from '../../props'
import { limeSpec } from './food'

// Bring the pair into the sightline together, including their original boards.
export const bayU = (i: number) => (i < 4 ? i ^ 2 : i) * 4.05 - 3.62
export const serveAt = 0.62

// Keep the original h6 landing place, span and ID. As with a spilled drink,
// the airborne flag gates contact, radar and guidance until the descent.
function toss(t: Item, u: number, v: number, start: number, duration: number) {
  const { x: ox, z: oz } = aisle(u, v)
  t.toss = { ox, oz, x: t.x, z: t.z, yaw: t.yaw, start, duration, airborne: true, spin: 0 }
}

export class Service {
  readonly dish: Item
  readonly lime: Item
  constructor(stock: Item[]) {
    this.dish = stock.find(t => t.id === 'h6')!
    toss(this.dish, bayU(0) - 0.43, -3.43, serveAt, 0.52)
    const end = aisle(7.15, 1.62)
    this.lime = makeProp('wok-hei/lime', specs.indexOf(limeSpec), end.x, end.z, hallYaw)
    this.lime.indoor = true
    stock.push(this.lime)
    toss(this.lime, 5.86, -2.91, 1.45, 4.3)
    this.advance(0)
  }
  advance(elapsed: number, restored?: { has(id: string): boolean }) {
    const { dish, lime } = this
    if (restored?.has(dish.id)) dish.toss = undefined
    if (restored?.has(lime.id)) lime.toss = undefined
    const a = dish.toss
    if (a) {
      const p = Math.min(1, Math.max(0, (elapsed - a.start) / a.duration))
      dish.x = a.ox + (a.x - a.ox) * p
      dish.z = a.oz + (a.z - a.oz) * p
      // Clear the passing shopper's head before dropping into the lane.
      dish.lift = (1 - p) * (1.065 + 4.65 * p)
      a.spin = 1.04 * Math.sin(Math.PI * p)
      if (p === 1) dish.toss = undefined
    }
    const b = lime.toss
    if (!b) return
    const t = Math.min(1, Math.max(0, (elapsed - b.start) / b.duration))
    const p = t * (2 - t), wobble = 0.12 * Math.sin(22 * p) * (1 - p)
    lime.x = b.ox + (b.x - b.ox) * p + wobble * Math.cos(hallYaw)
    lime.z = b.oz + (b.z - b.oz) * p - wobble * Math.sin(hallYaw)
    const drop = Math.min(1, t * 14)
    lime.lift = 0.195 * (1 - drop * drop) + 0.045 * Math.abs(Math.sin(8 * Math.PI * t)) * (1 - t) ** 8
    b.airborne = t < 0.06
    b.spin = p * Math.PI * 32
    if (t === 1) lime.toss = undefined
  }
}
