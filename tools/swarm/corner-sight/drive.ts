// Roll a small durian round one alley corner the way a careful player
// would: down the middle of each arm, turning as the corner arrives.
// Imports nothing from src/swarm/corner-sight (see meter.ts).
import { mkdirSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { polygon } from '../../../src/contact'
import { play, type World } from '../../play-route/route'
import type { Game } from '../../../src/game'
import { sample, type Sample } from './meter'

export type Corner = {
  name: string
  /** Game metres east and south of 103.856° E, 1.285° N. */
  x: number
  z: number
  /** Bearings of the two arms leaving the corner, radians from +x towards +z. */
  a: number
  b: number
  /** Diameter to roll, metres. */
  d: number
  /** Metres of each arm to drive. */
  lead?: number
  /** Swing the heading by mouse or touch drag at this rate instead of the 2 rad/s keys. */
  flick?: number
}

export type Row = Sample & { t: number; x: number; z: number; yaw: number; rate: number; tilt: number }

const gap = (g: Game, x: number, z: number) => {
  let best = 9
  g.nearby(x, z, 200, (i) => {
    const p = g.footprints.get(i)
    if (!p || g.taken.buildings[i]) return
    const [u, v, w, b] = g.sky[i]
    if (Math.abs(x - u) > w * 0.5 + 9 || Math.abs(z - v) > b * 0.5 + 9) return
    best = Math.min(best, polygon(x, z, p, 99).distance)
  })
  return best
}

/** Slide a point across its arm until both walls are equally far away. */
function centre(g: Game, x: number, z: number, bearing: number) {
  const nx = -Math.sin(bearing),
    nz = Math.cos(bearing)
  let best = 0,
    room = -1
  for (let o = -2; o <= 2.001; o += 0.1) {
    const r = gap(g, x + nx * o, z + nz * o)
    if (r > room + 1e-6) {
      room = r
      best = o
    }
  }
  return { x: x + nx * best, z: z + nz * best, room }
}

const look = new T.Vector3()
const yawTo = (fx: number, fz: number, tx: number, tz: number) => Math.atan2(tx - fx, fz - tz)
const turnTo = (yaw: number, want: number) => Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw))

export async function drive(
  corner: Corner,
  options: { reverse?: boolean; frames?: string; every?: number; size?: [number, number]; prepare?: (w: World) => void } = {},
) {
  const lead = corner.lead ?? 7
  const [a, b] = options.reverse ? [corner.b, corner.a] : [corner.a, corner.b]
  const from = { x: corner.x + Math.cos(a) * lead, z: corner.z + Math.sin(a) * lead }
  const rows: Row[] = []
  let path: { x: number; z: number }[] = []
  let leg = 1,
    width = 0
  const timings: number[] = []
  if (options.frames) mkdirSync(options.frames, { recursive: true })
  const run = await play({
    start: { ...from, yaw: yawTo(from.x, from.z, corner.x, corner.z), d: corner.d },
    hz: 30,
    seconds: 16,
    size: options.size ?? [480, 270],
    enter(world) {
      const g = world.game
      // Three points on each arm and the corner between them.
      const arm = (bearing: number, back: boolean) => {
        const points = [lead, lead * 0.6, 2.2].map((r) =>
          centre(g, corner.x + Math.cos(bearing) * r, corner.z + Math.sin(bearing) * r, bearing),
        )
        width = Math.max(width, ...points.map((p) => p.room * 2))
        return back ? points.reverse() : points
      }
      const inbound = arm(a, false),
        outbound = arm(b, true)
      // The corner itself sits where the two centre lines cross.
      const p = inbound[2],
        q = outbound[0]
      const det = Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b)
      const t = ((q.x - p.x) * Math.sin(b) - (q.z - p.z) * Math.cos(b)) / det
      path = [...inbound, { x: p.x + Math.cos(a) * t, z: p.z + Math.sin(a) * t }, ...outbound]
      g.x = path[0].x
      g.z = path[0].z
      g.yaw = yawTo(path[0].x, path[0].z, path[1].x, path[1].z)
      world.map.dirty = true
      world.view.arrive()
      // Time the camera arm on its own. The field is private on the base.
      const boom = (world.view as unknown as { boom: { measure: (...a: unknown[]) => unknown } }).boom
      const measure = boom.measure.bind(boom)
      boom.measure = (...args: unknown[]) => {
        const before = performance.now()
        const result = measure(...args)
        timings.push(performance.now() - before)
        return result
      }
      options.prepare?.(world)
    },
    controls({ game: g, time, dt }) {
      if (time < 0.5) return {}
      while (leg < path.length - 1 && Math.hypot(g.x - path[leg].x, g.z - path[leg].z) < 0.45 + 0.3 * corner.d) leg++
      const err = turnTo(g.yaw, yawTo(g.x, g.z, path[leg].x, path[leg].z))
      if (corner.flick) {
        // A drag turns the heading directly, as in src/main.ts.
        g.yaw += Math.sign(err) * Math.min(Math.abs(err), corner.flick * dt)
        return { forward: 1 }
      }
      return { forward: 1, turn: Math.max(-1, Math.min(1, err * 6)) }
    },
    capture: ({ frame }) => !!options.frames && frame % (options.every ?? 6) === 0,
    png: ({ frame }, image) => writeFileSync(options.frames + '/' + String(frame).padStart(4, '0') + '.png', image),
    done({ game: g, view, map, time }) {
      const s = sample(g, view, map)
      const last = rows.at(-1)
      rows.push({
        t: time,
        x: g.x,
        z: g.z,
        yaw: g.yaw,
        tilt: Math.asin(-view.camera.getWorldDirection(look).y),
        rate: last ? Math.abs(Math.log(s.boom / last.boom)) * 30 : 0,
        ...s,
      })
      const end = path.at(-1)!
      return leg === path.length - 1 && Math.hypot(g.x - end.x, g.z - end.z) < 0.6
    },
  })
  // Skip the first second, as the route runner does for its own timings.
  return { rows, run, width, path, arm: timings.slice(30) }
}

export function summary(rows: Row[]) {
  const n = rows.length
  const share = (f: (r: Row) => boolean) => +(rows.filter(f).length / n).toFixed(3)
  const mean = (f: (r: Row) => number) => +(rows.reduce((s, r) => s + f(r), 0) / n).toFixed(3)
  let longest = 0,
    streak = 0,
    tiltRate = 0
  rows.forEach((r, i) => {
    streak = r.seen >= 0.75 && !r.buried ? 0 : streak + 1
    longest = Math.max(longest, streak)
    if (i) tiltRate = Math.max(tiltRate, Math.abs(r.tilt - rows[i - 1].tilt) * 30)
  })
  return {
    seconds: +(n / 30).toFixed(2),
    /** Share of time with at least three quarters of the fruit in view from a lens outside every building. */
    unoccluded: share((r) => r.seen >= 0.75 && !r.buried),
    seen: mean((r) => r.seen),
    centre: share((r) => r.centre),
    ahead: mean((r) => r.ahead),
    buried: share((r) => r.buried),
    longestHiddenSeconds: +(longest / 30).toFixed(2),
    /** Fastest change of lens distance, in natural-log units per second. */
    peakZoomRate: +Math.max(...rows.map((r) => r.rate)).toFixed(2),
    peakTiltRate: +tiltRate.toFixed(2),
    minBoom: +Math.min(...rows.map((r) => r.boom)).toFixed(2),
  }
}

export function spread(samples: number[]) {
  const s = samples.slice().sort((a, b) => a - b)
  const at = (f: number) => +(s[Math.min(s.length - 1, Math.floor(s.length * f))] ?? 0).toFixed(4)
  return { n: s.length, p50: at(0.5), p95: at(0.95), max: at(1), mean: +(s.reduce((a, b) => a + b, 0) / (s.length || 1)).toFixed(4) }
}
