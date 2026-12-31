// Run with and without integrate.patch. An optional directory saves the frames.
import { mkdirSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { play } from '../../play-route/route'
import { landmarks } from '../../../src/landmarks'

const out = process.argv[2]
if (out) mkdirSync(out, { recursive: true })
const median = (a: number[]) => +a.sort((x, y) => x - y)[a.length >> 1].toFixed(2)
for (const name of ['Jewel Changi Airport', 'Changi Control Tower']) {
  const { make } = landmarks.find((l) => l.name === name)!
  const builds: number[] = []
  let triangles = 0, bytes = 0, meshes = 0
  for (let i = 0; i < 30; i++) {
    const start = performance.now()
    const root = make()
    builds.push(performance.now() - start)
    triangles = bytes = meshes = 0
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      meshes++
      triangles += o.geometry.attributes.position.count / 3
      for (const a of Object.values(o.geometry.attributes) as T.BufferAttribute[]) bytes += a.array.byteLength
    })
  }
  console.log(name, JSON.stringify({ meshes, triangles, bytes, coldMs: +builds[0].toFixed(1), warmMs: median(builds.slice(1)) }))
}
// Offset from Jewel, diameter, a point to face and camera tilt.
const views = {
  boulevard: [-84, 215, 3, -20, 40, -0.2],
  forecourt: [118, 95, 5, 0, 5, -0.12],
  gateway: [-20, 122, 3, -2, 60, -0.2],
  above: [10, 300, 90, -10, 0, 0.5],
} as const
for (const [name, [x, z, d, u, v, pitch]] of Object.entries(views)) {
  const run = await play({
    start: { x: 14893 + x, z: -8314 + z, d, pitch, yaw: Math.atan2(u - x, z - v) },
    hz: 30, seconds: 4, size: [960, 540],
    controls: ({ time }) => (time < 1 ? { forward: 0.4 } : {}),
    capture: ({ frame }) => frame >= 40 && frame % 4 === 0,
    png: ({ frame }, image) => { if (out && frame === 40) writeFileSync(`${out}/${name}.png`, image) },
  })
  const [first] = run.captures
  console.log(name, JSON.stringify({ rasterMs: median(run.captures.map((c) => c.rasterMs)), viewMs: run.viewMs, updateMs: run.updateMs, calls: first.calls, triangles: first.triangles }))
}
