// Roll four ordinary routes and save the same Lite frames on any build.
//   node --import tsx tools/swarm/cloud-parade/play.ts <output directory>
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { play, type Route } from '../../play-route/route'

const out = process.argv[2]
if (!out) throw new Error('Pass an output directory')
mkdirSync(out, { recursive: true })
const only = process.argv[3]
const routes: Record<string, Pick<Route, 'start' | 'size' | 'controls'>> = {
  siloso: { start: 'siloso', size: [960, 540], controls: () => ({ forward: 1 }) },
  merlion: { start: 'merlion', size: [960, 540], controls: ({ time }) => ({ forward: 1, turn: time > 3 ? 0.35 : 0 }) },
  phone: { start: 'merlion', size: [390, 844], controls: () => ({ forward: 1 }) },
  // A 90 m fruit over Tiong Bahru sees most of the skyline and the horizon row.
  giant: { start: { x: -1500, z: 60, yaw: 1.2, d: 90 }, size: [960, 540], controls: () => ({ forward: 1, turn: 0.2 }) },
}
const report: Record<string, unknown> = {}
for (const [name, route] of Object.entries(routes)) {
  if (only && only !== name) continue
  const run = await play({
    ...route,
    hz: 30,
    seconds: 8,
    capture: ({ frame }) => frame % 60 === 0,
    png: ({ frame }, image) => writeFileSync(join(out, `${name}-${String(frame).padStart(3, '0')}.png`), image),
  })
  report[name] = {
    viewMs: run.viewMs,
    rasterMs: run.rasterMs,
    captures: run.captures.map(({ calls, triangles }) => ({ calls, triangles })),
    scene: run.trace.at(-1)!.scene,
    items: run.pickups.length,
    stalls: run.stalls.length,
  }
}
writeFileSync(join(out, 'play.json'), JSON.stringify(report, null, 2))
console.log(JSON.stringify(report))
