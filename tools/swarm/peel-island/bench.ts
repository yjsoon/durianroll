import { mkdirSync, writeFileSync } from 'node:fs'
import { Mesh, type Texture } from 'three'
import { play } from '../../play-route/route'

// Run unchanged on the base and the integrated tree. Includes the handover
// from the district skyline, the harbour and the first pass over the forest.
const dir = process.argv[2]
if (dir) mkdirSync(dir, { recursive: true })
for (const pass of ['cold', 'warm']) {
  const maps = new Set<Texture>()
  const result = await play({
    hz: 30, seconds: 10, size: [640, 360],
    start: { x: 520, z: 140, d: 1600, yaw: 0 },
    controls: ({ time }) => time < 0.4 ? {} : time < 5 ? { side: -1 } : { forward: 1 },
    capture: ({ frame }) => [10, 45, 90, 150, 206, 285].includes(frame),
    png({ frame }, image) {
      if (dir && pass === 'warm') writeFileSync(`${dir}/player-${frame}.png`, image)
    },
    done({ frame, view }) {
      if (frame === 300) view.scene.traverseVisible(o => {
        if (o instanceof Mesh && o.material.map) maps.add(o.material.map)
      })
      return false
    },
  })
  const { loadMs, mapBytes, updateMs, viewMs, rasterMs, trace, captures } = result
  // Decoded RGBA8-equivalent base levels, excluding mipmaps and shader uniforms.
  const textureBytes = [...maps].reduce((sum, t) => sum + t.image.width * t.image.height * 4, 0)
  console.log(JSON.stringify({ pass, loadMs, mapBytes, textureBytes, updateMs, viewMs, rasterMs, captures, end: trace.at(-1) }))
}
