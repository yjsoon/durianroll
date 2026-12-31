import { at } from '../night-lap/course'
import { smooth } from '../geo'

// Public pit straight, metres from the timed grid. The middle of the mapped
// race line is an active footpath in ordinary play. The showcase stays on
// the open apron between that path and the promenade. It does not use the
// public road or the expressway ramps at the north end. See public/map/LAP.txt.
export const south = -150
export const north = 115
export const inside = 10.9
export const outside = 24.4
const radius = (outside - inside) / 2
export const median = inside + radius
const slow = 7.25
const fast = 30
const tau = Math.PI * 2
const sampleStep = 2.5
export const straight = (north - south) / sampleStep
export const turn = 28

export type Pose = { x: number; z: number; yaw: number }
type Knot = Pose & { speed: number; time: number }
export function station(s: number, offset: number): Pose {
  const { x, z, yaw } = at(s)
  return { x: x + Math.cos(yaw) * offset, z: z + Math.sin(yaw) * offset, yaw }
}

// Sample the surveyed approach once. Integrate with local speeds so
// entering a curve never switches from a fast to a slow animation clip.
export class Parade {
  readonly path: Knot[] = []
  readonly cycle: number
  readonly grid: number
  constructor() {
    const append = (p: Pose, speed: number) => {
      const last = this.path[this.path.length - 1]
      const dt = last ? (2 * Math.hypot(p.x - last.x, p.z - last.z)) / (last.speed + speed) : 0
      this.path.push({ ...p, speed, time: last ? last.time + dt : 0 })
    }
    for (let side = 0; side < 2; side++) {
      const begin = side ? north : south,
        end = side ? south : north
      for (let i = 0; i <= straight; i++) {
        const s = begin + ((end - begin) * i) / straight
        const p = station(s, side ? outside : inside)
        p.yaw += side * Math.PI
        const clearance = Math.min(north - s, s - south)
        append(p, slow + (fast - slow) * smooth(0, 59, clearance))
      }
      const centre = station(end, median)
      for (let k = 1; k < turn; k++) {
        const yaw = centre.yaw + Math.PI * (side + k / turn)
        append({ x: centre.x - Math.cos(yaw) * radius, z: centre.z - Math.sin(yaw) * radius, yaw }, slow)
      }
    }
    const first = this.path[0]
    append({ x: first.x, z: first.z, yaw: first.yaw + tau }, slow)
    this.cycle = this.path[this.path.length - 1].time
    this.grid = this.path[-south / sampleStep].time
  }

  sample(time: number, out: Pose) {
    const path = this.path
    const t = ((time % this.cycle) + this.cycle) % this.cycle
    let i = 0,
      j = path.length - 1
    while (j - i > 1) {
      const mid = (i + j) >> 1
      if (path[mid].time < t) i = mid
      else j = mid
    }
    const a = path[i],
      b = path[j]
    const k = (t - a.time) / (b.time - a.time)
    // A short Hermite segment keeps the heading tangent to the hairpins,
    // without flat chords where the start and finish are joined.
    const d = b.time - a.time,
      m = d * k * (1 - k)
    const u = k * k * (3 - 2 * k),
      v = a.speed * m * (1 - k),
      w = b.speed * m * k
    out.x = a.x + (b.x - a.x) * u + Math.sin(a.yaw) * v - Math.sin(b.yaw) * w
    out.z = a.z + (b.z - a.z) * u - Math.cos(a.yaw) * v + Math.cos(b.yaw) * w
    out.yaw = a.yaw + (b.yaw - a.yaw) * k
    return a.speed + (b.speed - a.speed) * k
  }
}
