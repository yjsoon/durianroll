import * as T from 'three'
import type { Game } from './game'
import type { Item } from './items'
import { pressedHeight, yields } from './contact'
import { trailMarker, giantTaro } from './forest-art'
import { smooth } from './geo'

type Spring = { axis: T.Vector3; amount: number; at: number; pressure: number; tick: number }
// State follows the stable item ID across tile refreshes. Hold the axis
// from first contact so a pole never swivels through the player on exit.
export class Bending {
  private poles = new Map<string, Spring>()
  private tick = 0
  private g!: Game
  private work = new T.Matrix4()
  begin(g: Game) {
    this.g = g
    this.tick++
  }
  press(t: Item) {
    const g = this.g,
      d = g.visual
    if (
      !yields(t, d) ||
      t.motion ||
      g.taken.has(t.id) ||
      !(
        t.k === 17 ||
        t.k === 18 ||
        t.k === 20 ||
        t.k === 39 ||
        t.k === 14 ||
        t.k === 40 ||
        t.k === trailMarker ||
        t.k === giantTaro ||
        t.k === 63 ||
        t.k === 64 ||
        t.k === 65
      )
    )
      return
    const dx = t.x - g.x,
      dz = t.z - g.z,
      dist = Math.hypot(dx, dz)
    const plant = t.k === 17 || t.k === 18 || t.k === 65
    const gap = dist - (plant ? 0.24 * t.s : t.r)
    const push = g.roof > t.s * 0.89 ? 0 : smooth(0.78 * d, 0.42 * d, gap)
    let v = this.poles.get(t.id)
    if (!v) {
      if (!push) return
      const axis = dist > 0.001 ? new T.Vector3(dz, 0, -dx).normalize() : new T.Vector3(1, 0, 0)
      v = { axis, amount: 0, at: g.elapsed, pressure: 0, tick: this.tick }
      this.poles.set(t.id, v)
    }
    v.tick = this.tick
    if (push >= v.pressure) {
      v.amount = v.pressure = push
      v.at = g.elapsed
    } else {
      const age = g.elapsed - v.at
      const rebound = Math.exp(-age * 6.6) * (g.steady ? 1 : Math.cos(age * 10))
      v.amount = Math.max(push, v.pressure * rebound)
      if (!push && (age > 0.46 || (rebound < 0.008 && age > 0.08))) {
        this.poles.delete(t.id)
        return
      }
      if (push > 0 && push >= v.pressure * rebound) {
        v.pressure = push
        v.at = g.elapsed
      }
    }
    return v
  }
  transform(rest: T.Matrix4, v: Spring, t: Item) {
    const fraction = pressedHeight(this.g.visual, t.s) / t.s
    const out = this.work.makeRotationAxis(v.axis, v.amount * (t.k === 20 ? 1.34 : 1.08)).multiply(rest)
    // Squash the crown vertically as it passes under the rolling shell.
    const y = 1 + v.amount * (Math.min(0.95, fraction * 1.4) - 1)
    for (const i of [1, 5, 9]) out.elements[i] *= y
    return out.copyPosition(rest)
  }
  end() {
    for (const [id, b] of this.poles) if (b.tick !== this.tick) this.poles.delete(id)
  }
}
