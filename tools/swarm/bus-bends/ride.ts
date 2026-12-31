import { mkdirSync, writeFileSync } from 'node:fs'
import { Mesh, type Texture } from 'three'
import { play } from '../../play-route/route'
import { directory, stopView } from '../../../src/bus-stops'

const dir = process.argv[2]
if (dir) mkdirSync(dir, { recursive: true })
for (let run = 0; run < 2; run++) {
  let rgba = 0
  const ride = await play({
    start: { x: -2641.94, z: -92.5, yaw: 1.30191, d: 1.15 },
    hz: 30,
    seconds: 17,
    size: [800, 450],
    enter({ game, map }) {
      const city = game.traffic!
      const stop = directory(city, game).find((s) => s.code === '10141')!
      game.streetTime += stopView(city, game, stop, '33').wait
      map.dirty = true
    },
    controls({ time }) {
      // Two fixed views, linked by the same stick sweep on both builds.
      return time >= 5 && time < 6.4 ? { turn: -1 } : {}
    },
    capture({ frame }) {
      return [45, 114, 222, 270, 360, 480].includes(frame)
    },
    png({ frame }, data) {
      if (dir && !run) writeFileSync(`${dir}/ride-${frame}.png`, data)
    },
    done({ frame, view }) {
      if (frame !== 114) return false
      const textures = new Set<Texture>()
      view.scene.traverseVisible((o) => {
        if (o instanceof Mesh && o.material.map) textures.add(o.material.map)
      })
      for (const t of textures) rgba += 4 * t.image.width * t.image.height
      return false
    },
  })
  const { loadMs, updateMs, viewMs, rasterMs, mapBytes, captures, trace, stalls } = ride
  console.log(
    JSON.stringify({
      loadMs,
      updateMs,
      viewMs,
      rasterMs,
      mapBytes,
      rgba,
      captures,
      end: trace.at(-1),
      stalls,
    }),
  )
}
