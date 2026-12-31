import { mkdirSync, writeFileSync } from 'node:fs'
import { heading, start } from '../../../src/market'
import { play } from '../../play-route/route'

const output = process.argv[2]
if (output) mkdirSync(output, { recursive: true })
for (let pass = 0; pass < 2; pass++) {
  const result = await play({
    start: { ...start, d: 0.6, hall: true, yaw: heading },
    hz: 30,
    seconds: 24,
    enter({ game }) {
      game.outing = false
      game.meal?.open(game)
    },
    controls: ({ frame }) => ({ forward: 1, side: frame >= 116 && frame < 142 ? -0.65 : 0 }),
    capture: ({ frame }) => [1, 34, 58, 92, 138, 176, 690].includes(frame),
    png({ frame }, image) {
      if (output && pass === 1) writeFileSync(`${output}/${frame}.png`, image)
    },
  })
  const { trace, inputs, pickups, ...cost } = result
  console.log(JSON.stringify({ ...cost, initial: trace[0], end: trace.at(-1), ids: pickups.slice(0, 20).map(t => t.id) }))
}
