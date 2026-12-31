import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { malls } from '../../../src/malls'
import { ionBase } from '../../../src/orchard'
import { play } from '../../play-route/route'

// Same street starts and stick inputs with or without the integration patch.
const stops = [
  [-1, 45, 0.6, 11], [56854, 9, 0.5, 10], [60539, 15, 0.49, 11],
  [60537, 1, 0.18, 11], [60540, 10, 0.50, 12], [60677, 26, 0.48, 10],
  [60538, 22, 0.5, 10], [64267, 1, 0.50, 9], [64279, 9, 0.5, 9],
  [64396, 1, 0.56, 9], [64260, 18, 0.62, 9], [67276, 3, 0.53, 10],
  [74091, 3, 0.51, 11], // Bugis+ is the unchanged control.
  [-2, 45, 0.6, 325], // Beyond the street-detail range of both ION and Shaw House.
]
const out = process.argv[2]
if (!out) throw new Error('Pass an evidence output directory')
mkdirSync(out, { recursive: true })
for (const [id, i, t, stand] of stops) {
  if (process.argv[3] && !process.argv[3].split(',').includes(String(id))) continue
  const m = id < 0 ? { name: 'ION Orchard', points: ionBase.points } : malls.get(id)!
  const [x, z] = m.points[i], [a, b] = m.points[(i + 1) % m.points.length]
  const w = Math.hypot(a - x, b - z), nx = (z - b) / w, nz = (a - x) / w
  const start = { x: x + (a - x) * t + nx * stand, z: z + (b - z) * t + nz * stand,
    yaw: Math.atan2(-nx, nz), d: 0.8, pitch: -0.09 }
  const r = await play({
    start, hz: 30, seconds: 3, size: [640, 360],
    controls: ({ frame }) => frame < 9 || id === -2 ? {} : { side: 0.53 },
    capture: ({ frame }) => frame === 9 || frame === 45 || frame === 90,
    png: ({ frame }, image) => writeFileSync(`${out}/${id}-${frame}.png`, image),
  })
  const end = r.trace.at(-1)!
  writeFileSync(`${out}/${id}.json`, JSON.stringify({ name: m.name, ...r }, null, 2))
  console.log(m.name, 'rolls', Math.hypot(end.x - start.x, end.z - start.z).toFixed(1), 'm;',
    r.captures.map(({ calls, triangles }) => `${calls}/${triangles}`).join(', '), 'draws/triangles')
  assert(r.stalls.length === 0 && (id === -2 || Math.hypot(end.x - r.trace[0].x, end.z - r.trace[0].z) > 0.5), m.name)
}
