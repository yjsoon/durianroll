import { play } from '../../play-route/route'
import { planeHunt } from '../../../src/changi'
import { writeFileSync } from 'node:fs'

const { at: [x, z], diameter: d, yaw } = planeHunt
for (const pass of ['cold', 'warm']) {
  const run = await play({
    start: { x, z, d, yaw }, hz: 30, seconds: 8,
    enter({ game }) { game.spotting = true },
    controls: () => ({}),
    capture: ({ frame }) => frame % 60 === 0,
    png({ frame }, image) {
      if (process.argv[2] && pass === 'warm') writeFileSync(`${process.argv[2]}/hunt-${frame}.png`, image)
    },
  })
  const { trace, ...stats } = run
  console.log(pass, JSON.stringify({ ...stats, scene: trace.at(-1)?.scene }))
}
