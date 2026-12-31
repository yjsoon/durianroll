// Real controls through the ordinary game. Copy this file alone to the same
// path on the base commit to get the matching "before" frames and timings.
// node --import tsx tools/swarm/workday-wardrobe/replay.ts [output directory]
import { mkdirSync, writeFileSync } from 'node:fs'
import { heading, start, theta, world } from '../../../src/market'
import { play, type Route } from '../../play-route/route'

const dir = process.argv[2]
if (dir) mkdirSync(dir, { recursive: true })
const forward = () => ({ forward: 1 })
const routes: Record<string, Pick<Route, 'start' | 'seconds' | 'controls'> & { frames: number[] }> = {
  // The first seconds of every ordinary roll.
  hall: { start: { ...start, yaw: heading, d: 0.6, hall: true }, seconds: 9, controls: forward, frames: [1, 60, 105, 150, 210, 270] },
  // A back street by a mapped hawker centre. Too small to collect anybody.
  kerb: { start: { x: -5707.4, z: -119.4, yaw: 0.567, d: 0.8, pitch: 0.1 }, seconds: 9, controls: ({ time }) => (time < 3 ? {} : { forward: 0.6 }), frames: [1, 30, 60, 90, 120, 150, 180, 210, 240, 270] },
  // The same street once people fit, then a slow turn to see them ride.
  haul: { start: { x: -5709, z: -117, yaw: 0.567, d: 7.2, pitch: 0.1 }, seconds: 10, controls: ({ time }) => (time < 7 ? { forward: 0.7 } : { forward: 0.2 }), frames: [1, 60, 105, 150, 180, 210, 240, 270, 300] },
  // Eight shoppers join the pile, then it keeps turning.
  orchard: { start: 'orchard', seconds: 7, controls: ({ time }) => (time < 4 ? { forward: 1 } : { forward: 0.5, side: 0.3 }), frames: [1, 40, 75, 120, 150, 180, 210] },
}
for (const [name, { frames, ...route }] of Object.entries(routes)) {
  const r = await play({
    ...route, hz: 30, size: [800, 450],
    capture: ({ frame }) => frames.includes(frame),
    png: ({ frame }, image) => dir && writeFileSync(`${dir}/${name}-${String(frame).padStart(3, '0')}.png`, image),
  })
  const calls = r.captures.map((c) => c.calls), tris = r.captures.map((c) => c.triangles)
  console.log(JSON.stringify({
    name, loadMs: r.loadMs, update: r.updateMs, view: r.viewMs, raster: r.rasterMs, calls, tris,
    pickups: r.pickups.length, people: r.pickups.filter((p) => p.kind >= 98 && p.kind < 104).map((p) => p.id),
    end: [r.trace.at(-1)!.x, r.trace.at(-1)!.z, r.trace.at(-1)!.d, r.points], stalls: r.stalls.length,
  }))
}
