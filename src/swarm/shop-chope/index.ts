import type { Item, Motion } from '../../items'
import { aisle } from '../../market'
import { bayU } from '../wok-hei/service'
import { smooth } from '../../geo'
import { walker } from '../../people'
import type { BufferGeometry } from 'three'

type Stop = { first: number; lap: number; wait: number; yaw: number; beat: number }
const stops = new WeakMap<Motion, Stop>()

export function counterStop(item: Item, end: boolean, bay: number, wait: number) {
  const m = item.motion!
  const { line, length } = m.path
  const i = end ? line.length - 2 : 0
  const target = aisle(bayU(bay) - 0.42, -3.76)
  const lap = 2 * length / m.speed
  stops.set(m, {
    first: ((end ? length : 2 * length) - m.offset) / m.speed,
    lap,
    wait,
    yaw: Math.atan2(line[i + 1] - target.z, target.x - line[i]),
    beat: -1,
  })
}

// Freeze the existing patrol clock at the turnaround, including its lateral
// sway. Resume the same clock after the hold rather than authoring a detour.
export function counterClock(m: Motion, t: number) {
  const stop = stops.get(m)
  if (!stop || t < stop.first) {
    if (stop) stop.beat = -1
    return t
  }
  const span = stop.lap + stop.wait
  const lap = Math.floor((t - stop.first) / span)
  const since = t - stop.first - lap * span
  stop.beat = since < stop.wait ? since / stop.wait : -1
  return stop.first + lap * stop.lap + Math.max(0, since - stop.wait)
}

export function counterOrder(m: Motion) {
  const stop = stops.get(m)
  return stop && stop.beat >= 0 ? stop : undefined
}

export function counterYaw(yaw: number, stop: Stop) {
  const turn = stop.yaw - yaw
  const weight = smooth(0, 0.14, stop.beat) * (1 - smooth(0.82, 1, stop.beat))
  return yaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * weight
}

export type Gesture = { raise: number; reach: number; look: number; pitch: number }
// Lift eyes to the board, indicate a dish, glance back at the seller and nod.
// Bake seventeen poses into the existing walker batches; no new rig or props.
const keys = [
  [0, 0, 0, 0],
  [0, 0, -0.22, 0.27],
  [0.92, 0.63, -0.12, 0.15],
  [1, 0.79, 0.15, 0.06],
  [0.85, 0.7, 0.04, 0],
  [0.22, 0.16, 0.03, -0.25],
  [0.07, 0, 0, 0.11],
  [0, 0, 0.06, -0.07],
  [0, 0, 0, 0],
]
const gestures: Gesture[] = Array.from({ length: 17 }, (_, i) => {
  const a = keys[i >> 1], b = keys[(i + 1) >> 1]
  return {
    raise: (a[0] + b[0]) / 2,
    reach: (a[1] + b[1]) / 2,
    look: (a[2] + b[2]) / 2,
    pitch: (a[3] + b[3]) / 2,
  }
})

export function orderFrame(stop: Stop, steady: boolean) {
  return steady ? 0 : Math.round(stop.beat * (gestures.length - 1)) % (gestures.length - 1)
}

const poses: BufferGeometry[][] = []
export function orderPose(style: number, frame: number): BufferGeometry {
  const row = (poses[style] ??= [])
  if (row[frame]) return row[frame]
  const g = walker(style, 0, true, false, false, gestures[frame])
  if (frame) {
    const rest = orderPose(style, 0)
    g.setIndex(rest.index)
    g.setAttribute('color', rest.attributes.color)
  }
  return (row[frame] = g)
}
