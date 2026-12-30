import type { Game } from './game'
import type { PortItem } from './harbour'
import { clamp, smooth } from './geo'

export const portStart = { x: -6671, z: 2860, yaw: -0.94, d: 196, hall: false }
export const cargoManifest = ['Fast ferry', 'Container stack', 'Quay crane', 'Feeder ship']

/** A manifest for the Pasir Panjang outing. Pickups can happen in any order.
 * Ferry targets keep their identity even if another boat sails closer.
 * When nothing fits, point to real cargo rather than awarding free growth.
 */
export class PortRun {
  focus?: PortItem
  private nextCheck = -1
  private targets: PortItem[] = []
  count(g: Game) {
    let n = 0
    for (const name of cargoManifest) if (g.book.has(name)) n++
    return n
  }
  objective(g: Game) {
    if (g.sea || !g.port || this.count(g) === cargoManifest.length) {
      this.focus = undefined
      return
    }
    if (!this.targets.length) {
      this.targets = [...g.port.byId.values()].filter((t) => cargoManifest.includes(t.name))
    }
    const time = g.streetTime
    if (
      this.focus &&
      g.eligible(this.focus) &&
      (!this.focus.coast || !g.taken.has(this.focus.coast)) &&
      time < this.nextCheck
    )
      return this.focus

    this.nextCheck = time + 0.45
    let next: PortItem | undefined,
      nearest = Infinity
    for (const it of this.targets) {
      if (it.s * 4 > g.d || g.taken.has(it.id) || (it.coast && g.taken.has(it.coast))) continue
      const dist = Math.hypot(g.x - it.x, g.z - it.z)
      const priority = g.book.has(it.name) ? 1 : 0
      const score =
        dist * (it === this.focus ? 0.86 : 1) +
        (it.idx === 8 && priority === 0 ? -3600 : 0) +
        priority * 16000 -
        (priority ? Math.min(2.5 * it.s, dist * 0.29) : 0)
      if (score < nearest) {
        next = it
        nearest = score
      }
    }
    this.focus = next
    return next
  }
}

// Match the next point in the ferry wake with steering and throttle.
// Every frame still runs through Game.step, including collision and drag.
export function chaseFerry(g: Game, t: number) {
  const boat = g.port?.byId.get('hm27')
  if (!boat) return { tilt: 0, side: 0, forward: 0 }
  const ax = Math.cos(boat.yaw),
    az = -Math.sin(boat.yaw)
  const along = -35 + 48 * smooth(2, 15, t) - 34 * smooth(17, 23, t)
  const across = 22 + 11 * smooth(0, 11, t) - 7 * smooth(15, 22, t)
  const dx = boat.x + ax * along - az * across - g.x,
    dz = boat.z + az * along + ax * across - g.z
  const vx = 11.9 * ax + dx * 1.81,
    vz = 11.9 * az + dz * 1.81
  const speed = Math.max(Math.hypot(vx, vz), 2.1 * g.d ** 0.77 * 0.75 * 1.8)
  const aim = Math.atan2(boat.x - g.x, g.z - boat.z)
  const turn = Math.atan2(Math.sin(aim - g.yaw), Math.cos(aim - g.yaw))
  g.yaw += clamp(turn, -0.013, 0.013)
  const c = Math.cos(g.yaw),
    s = Math.sin(g.yaw)
  return {
    tilt: -0.038 + 0.061 * smooth(7, 15, t),
    side: (vx * c + vz * s) / speed,
    forward: (vx * s - vz * c) / speed,
  }
}
