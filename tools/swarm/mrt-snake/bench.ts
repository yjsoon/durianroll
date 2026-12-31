// Run in a fresh process on each revision. No feature imports or moving camera.
import { play } from '../../play-route/route'
import { writeFileSync } from 'node:fs'

for (const run of ['cold', 'warm']) {
  const result = await play({
    start: { x: -5510, z: -1088, d: 4, yaw: 231 * Math.PI / 180, pitch: -0.44 },
    hz: 30, seconds: 32, controls: () => ({}),
    capture: ({ frame }) => frame % 60 === 0,
    png: ({ frame }, bytes) => {
      if (process.argv[2] && run === 'warm') writeFileSync(`${process.argv[2]}/watch-${frame}.png`, bytes)
    },
  })
  const { loadMs, updateMs, viewMs, mapBytes, rasterMs, captures, trace } = result
  console.log(JSON.stringify({ run, loadMs, mapBytes, updateMs, viewMs, rasterMs, captures, last: trace.at(-1) }))
}
