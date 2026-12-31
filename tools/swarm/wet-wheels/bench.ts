// Runs against either tree. No feature imports, identical input, camera and capture frames.
import { mkdirSync, writeFileSync } from 'node:fs'
import { play } from '../../play-route/route'

const out = process.argv[2]
if (out) mkdirSync(out, { recursive: true })
for (const pass of ['cold', 'warm']) {
  const run = await play({
    start: 'siloso',
    hz: 30,
    seconds: 15,
    controls: ({ time }) => (time < 11.9 ? { forward: 1 } : {}),
    capture: ({ frame }) =>
      [30, 68, 71, 80, 100, 135, 150, 185, 225, 270, 318, 334, 345, 355, 380, 450].includes(frame),
    png: ({ frame }, image) => {
      if (out && pass === 'warm') writeFileSync(`${out}/${frame}.png`, image)
    },
  })
  const { loadMs, updateMs, viewMs, rasterMs, mapBytes, captures, trace, completed } = run
  console.log(
    JSON.stringify({
      pass,
      loadMs,
      updateMs,
      viewMs,
      rasterMs,
      mapBytes,
      captures,
      completed,
      scenes: [trace[1], trace[5], trace[15]],
    }),
  )
}
