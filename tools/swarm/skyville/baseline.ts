import { play } from '../../play-route/route'
import { writeFileSync } from 'node:fs'

const { trace, stalls, captures, updateMs, viewMs, loadMs, mapBytes } = await play({
  start: { x: -5132, z: -1158, yaw: 0, d: 0.6 },
  hz: 30, seconds: 12, size: [864, 486],
  controls: () => ({ forward: 1, boost: true }),
  capture: ({ frame }) => [1, 180, 360].includes(frame),
  png: ({ frame }, bytes) => { if (process.argv[2]) writeFileSync(`${process.argv[2]}/before-${frame}.png`, bytes) },
})
console.log({ start: trace[0], end: trace.at(-1), stalls, captures, updateMs, viewMs, loadMs, mapBytes })
