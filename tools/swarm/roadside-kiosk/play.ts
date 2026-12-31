// The ordinary roll past, into and over both carts, through tools/play-route.
// node --import tsx tools/swarm/roadside-kiosk/play.ts <folder> [scene ...]
// Run it with and without integrate.patch for matching before and after frames.
import { mkdirSync, writeFileSync } from 'node:fs'
import { play, type Entry, type Route } from '../../play-route/route'

type Scene = { start: Entry; seconds: number; controls: Route['controls']; shots: number[]; size?: [number, number] }
/** Stand `reach` metres from a cart on the given bearing from it, facing it. */
export function facing(cart: { x: number; z: number }, bearing: number, reach: number, d: number, pitch = 0): Entry {
  return {
    x: cart.x + Math.sin(bearing) * reach,
    z: cart.z - Math.cos(bearing) * reach,
    yaw: bearing + Math.PI,
    d,
    pitch,
  }
}
/** The same heading, moved `aside` metres to the right. */
function past(cart: { x: number; z: number }, bearing: number, reach: number, aside: number, d: number): Entry {
  const e = facing(cart, bearing, reach, d)
  return { ...e, x: e.x + Math.cos(e.yaw) * aside, z: e.z + Math.sin(e.yaw) * aside }
}
export const estate = { x: -2637, z: -39.7 }
export const bay = { x: 378.7, z: -188.1 }
const forward: Route['controls'] = () => ({ forward: 1 })
const deg = Math.PI / 180
export const scenes: Record<string, Scene> = {
  // Too small: bump the ice box and stop.
  bump: { start: facing(estate, 160 * deg, 6, 1.1), seconds: 3, controls: forward, shots: [2, 30, 75] },
  phone: { start: facing(estate, 160 * deg, 6, 1.1), seconds: 1, controls: forward, shots: [2, 24], size: [390, 844] },
  // Aim two metres wide and roll along the footpath.
  pass: { start: past(estate, 135 * deg, 6.5, 1.75, 0.8), seconds: 2, controls: forward, shots: [2, 20, 36] },
  bay: { start: past(bay, 25 * deg, 6.5, -1.75, 0.8), seconds: 2, controls: forward, shots: [2, 20, 36] },
  // Large enough: four times the cart's 2.24 m.
  take: {
    start: facing(estate, 160 * deg, 11, 9.1),
    seconds: 5,
    controls: ({ time }) => (time < 1.6 ? { forward: 1 } : { forward: 0.35, zoom: -1 }),
    shots: [2, 30, 45, 60, 75, 90, 105, 120, 135, 150],
  },
}
if (process.argv[1]?.endsWith('play.ts')) {
  const dir = process.argv[2]
  if (!dir) throw new Error('Choose an output folder')
  mkdirSync(dir, { recursive: true })
  for (const name of process.argv.length > 3 ? process.argv.slice(3) : Object.keys(scenes)) {
    const { shots, size = [960, 540], ...route } = scenes[name]
    const run = await play({
      ...route,
      size,
      hz: 30,
      capture: ({ frame }) => shots.includes(frame),
      png: ({ frame }, image) => writeFileSync(`${dir}/${name}-${String(frame).padStart(3, '0')}.png`, image),
    })
    const end = run.trace.at(-1)!
    const row = {
      name,
      captures: run.captures.map((c) => [c.frame, c.calls, c.triangles]),
      carts: run.pickups.filter((t) => t.kind === 48).map((t) => [t.id, +t.elapsed.toFixed(3)]),
      pickups: run.pickups.length,
      end: [end.x, end.z, end.d],
      path: run.trace.map((t) => [t.x, t.z, t.d]),
    }
    writeFileSync(`${dir}/${name}.json`, JSON.stringify(row, null, 1))
    console.log(JSON.stringify({ ...row, path: undefined }))
  }
}
