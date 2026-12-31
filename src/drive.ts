import type { Game } from './game'
import { world, heading, hallLocal } from './market'
import { clamp } from './geo'
const turn = (yaw: number) => Math.atan2(Math.sin(yaw), Math.cos(yaw))
type Target = { x: number; z: number; gate: number }
const via = (x: number, z: number, gate = 8): Target => ({ x, z, gate })
const marketRoad = (f: number, r: number, gate = 7) => ({ ...world(f, r), gate })
// An input driver shared by the demo and the regression test. It never
// writes to the position, diameter, inventory or collection state.
export const turns = [
  marketRoad(50, -3.7, 0.7),
  marketRoad(73, -3.85),
  marketRoad(98, -3.7),
  via(-2552, -6, 6),
  via(-2576, -28),
  via(-2613, -34),
  via(-2678, -34),
  via(-2714, -46),
  via(-2734, -83),
  via(-2706, -107),
  via(-2627, -108, 22),
  via(-2553, -99, 21),
  via(-2487, -48, 24),
  via(-2384, 73, 32),
  via(-2300, 109, 28),
  via(-2085, 122, 47),
  via(-1886, 123, 61),
  via(-1740, 85, 45),
  via(-1625, 263, 65),
  via(-1490, 469, 104),
  via(-1218, 585, 154),
  via(-1049, 442, 90),
  via(-782, 143, 104),
  via(-594, 464, 139),
  via(-508, 1056, 245),
  via(-294, 450, 302),
  via(-729, -190, 338),
  via(-1626, -739, 332),
  via(-2986, -661, 377),
  // Follow the East West Line out of the tunnel before turning at Redhill.
  via(-4700, -508, 110),
  via(-2191, -133, 355),
  via(-1902, 834, 406),
  via(-1223, 994, 412),
]
export const relaxed = [
  ...turns.slice(0, 20),
  via(-1420, 266, 90),
  via(-1687, -280, 125),
  via(-2457, -608, 134),
  via(-3159, -251, 125),
  via(-4256, -482, 136),
  via(-4644, -490, 142),
  via(-3261, 785, 247),
  via(-2125, 1045, 314),
  ...turns.slice(20),
]
export class Driver {
  path = turns
  at = 0
  duration = 0
  still = 0
  lastX = 0
  lastZ = 0
  stuck = 0
  private roundTrip = 0
  since = 0
  done = false
  final = false
  lapse = 0
  constructor(
    public g: Game,
    public full = false,
    quick = true,
  ) {
    this.path = quick ? turns : relaxed
    g.quick = quick
    g.cinematic = !full
  }
  onward() {
    if (this.done && this.g.showcase > 0 && !this.full) {
      this.full = true
      this.g.cinematic = false
      this.done = false
    }
  }
  crossStrait(dt: number) {
    const g = this.g
    if (g.showcase > 0 || g.won) {
      g.step(dt, 0, 0)
      if (g.result) this.done = true
      return
    }
    if (!g.sea) {
      g.step(dt, 0, 1)
      return
    }
    const next = g.islands.find((a) => !g.taken.has(a.id))!
    // Settle the camera facing north. Move relative to it instead of turning
    // a full half-circle every time the next island is on the other side.
    g.yaw += clamp(turn(-g.yaw), -0.57 * dt, 0.57 * dt)
    const diff = Math.atan2(next.x - g.x, g.z - next.z) - g.yaw
    const coast = clamp(Math.hypot(next.x - g.x, next.z - g.z) / 1950, 0.53, 1)
    g.step(dt, Math.sin(diff) * coast, Math.cos(diff) * coast)
  }
  tick(dt: number) {
    if (this.done) return
    this.duration += dt
    const g = this.g
    if (g.taken.has('LMarina Bay Sands')) {
      if (this.full) {
        this.crossStrait(dt)
        return
      }
      if (g.showcase <= dt + 0.0001) {
        this.done = true
        return
      }
      g.step(dt, 0, 0)
      return
    }
    if (this.duration < 1.7) {
      g.step(dt, 0, 0)
      return
    }
    // The opening is a small loop players can copy. Catch the edge of
    // a stool, pick up breakfast, turn back for the very same stool,
    // then take a table on the way out. Stay on normal controls.
    if (!this.at && g.indoors && !g.trial) {
      if (this.roundTrip === 0 && g.second.target?.id === 'kopistool' && g.eligible(g.second.target))
        this.roundTrip = 1
      if (this.roundTrip === 1) {
        const { u, v } = hallLocal(g.x, g.z)
        if (u < 1.79 || g.taken.has('kopistool') || g.elapsed > 12) this.roundTrip = 2
        else {
          g.step(dt, clamp((0.235 - v) * 0.61, -0.52, 0.52), -1)
          return
        }
      }
      if (this.roundTrip === 2) {
        const { u, v } = hallLocal(g.x, g.z)
        if (u < 32) {
          const target = u < 26 ? 1.06 : 0
          // Ease off the stick at the last dining row so the fruit has
          // time to absorb the previous row before reaching a table.
          const throttle = !g.fast && u > 17 && g.d < 4.296 ? 0.72 : 1
          g.step(dt, clamp((target - v) * 0.7, -0.66, 0.66), throttle)
          return
        }
        this.roundTrip = 3
      }
    }
    if (g.d >= 1360) this.final = true
    let goal = this.path[this.at]
    if (this.final) goal = via(520, 140)
    else if ((this.at === 0 && !g.indoors) || Math.hypot(goal.x - g.x, goal.z - g.z) < goal.gate) {
      this.at++
      if (this.at >= this.path.length) {
        this.at = this.path.length - 9
        this.lapse++
      }
      goal = this.path[this.at]
    }
    this.since += dt
    if (this.since >= 1.2) {
      if (Math.hypot(g.x - this.lastX, g.z - this.lastZ) < 0.33 && this.duration > 4) {
        this.stuck++
        this.still = 1.4
      }
      this.lastX = g.x
      this.lastZ = g.z
      this.since = 0
    }
    const target = this.at === 0 ? heading : Math.atan2(goal.x - g.x, g.z - goal.z)
    const diff = turn(target - g.yaw)
    const speed = g.d < 12 ? 1.64 : g.d < 80 ? 1.17 : 0.77
    g.yaw += clamp(diff * 3.2, -speed, speed) * dt
    this.still -= dt
    const side = this.still > 0 ? (this.stuck % 2 ? 1 : -1) : 0
    const push = this.at === 0 ? 1 : this.final ? 0.72 : g.d > 75 ? 0.83 : 1
    // Lim Liak Street narrows to 11.5 m between the two walk-ups.
    // On the slower route use the same roof climb available on Shift.
    const climb = !g.fast && this.at >= 7 && this.at <= 9 && g.d > 12.06 && g.d < 16.7
    g.step(dt, side || Math.sin(diff) * push, Math.cos(diff) * push, climb)
  }
}
