import { mkdirSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { play } from '../../play-route/route'

const dir = process.argv[2]
if (dir) mkdirSync(dir, { recursive: true })
for (let run = 0; run < 2; run++) {
  const textures = new Set<T.Texture>()
  const result = await play({
    start: 'orchard', hz: 30, seconds: 6,
    controls: ({ frame, view }) => {
      if (frame === 179) view.scene.traverseVisible(o => {
        if (o instanceof T.Mesh && o.material.map) textures.add(o.material.map)
      })
      return {}
    },
    capture: ({ frame }) => [1, 30, 45, 60, 90, 120, 150, 180].includes(frame),
    png: ({ frame }, image) => {
      if (!run && dir) writeFileSync(`${dir}/${frame}.png`, image)
    },
  })
  const rgbaBytes = [...textures].reduce((sum, t) => sum + t.image.width * t.image.height * 4, 0)
  console.log(JSON.stringify({ ...result, rgbaBytes }))
}
