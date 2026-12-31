import { play } from '../../play-route/route'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Mesh, type Texture } from 'three'

const out = process.argv[2]
if (out) mkdirSync(out, { recursive: true })
for (const run of ['cold', 'warm']) {
  const visible = new Set<Texture>()
  const r = await play({
    start: { x: -703.2, z: 718.4, yaw: -0.94, d: 1.3, pitch: -0.1 },
    hz: 30,
    seconds: 16,
    controls: () => ({}),
    capture: ({ frame }) => frame === 1 || frame % 60 === 0,
    png: ({ frame }, image) => {
      if (out && run === 'warm') writeFileSync(`${out}/${frame}.png`, image)
    },
    done: ({ frame, view }) => {
      if (frame === 480)
        view.scene.traverseVisible((obj) => {
          if (obj instanceof Mesh && obj.material.map && obj.count !== 0) visible.add(obj.material.map)
        })
      return false
    },
  })
  const { loadMs, mapBytes, updateMs, viewMs, rasterMs, captures } = r
  const rgbaBytes = [...visible].reduce((n, t) => n + t.image.width * t.image.height * 4, 0)
  console.log(run, {
    loadMs,
    mapBytes,
    rgbaBytes,
    updateMs,
    viewMs,
    rasterMs,
    captures,
    last: r.trace.at(-1),
  })
}
