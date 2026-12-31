// The ordinary 60 cm market start, steered by stick through toast, puff and
// both kopis. Runs unchanged on the base commit for before/after evidence.
// node --import tsx tools/swarm/kaya-set/play.ts [output] [density]
// Density 2 matches a phone's sharper canvas. Lite caps itself at 440,000
// pixels, so timings below only count at the default density of 1.
import { mkdirSync, writeFileSync } from 'node:fs'
import { hallLocal, heading, start } from '../../../src/market'
import { play, type World } from '../../play-route/route'

const [output, density = '1'] = process.argv.slice(2)
const size: [number, number] = [844 * +density, 390 * +density]
// Aisle waypoints: [until u, aim for v]. Never place the player directly.
const lanes = [
  [2.0, -1.0],
  [3.0, 0.35],
  [5.75, 0.4],
  [6.6, -0.36],
  [99, 0],
]
export const route = (size: [number, number], hz: 20 | 30 | 60 = 30) => ({
  start: { ...start, d: 0.6, hall: true, yaw: heading },
  hz,
  seconds: 9,
  size,
  enter({ game, view }: World) {
    game.outing = false
    game.meal.open(game)
    if (density !== '1') {
      const lite = view.renderer as unknown as import('../../../src/lite').LiteRenderer
      lite.ratio = 1
      lite.setSize(...size)
    }
  },
  controls({ game }: World) {
    const { u, v } = hallLocal(game.x, game.z)
    const aim = lanes.find(([end]) => u < end)![1]
    return { forward: 1, side: Math.max(-1, Math.min(1, 2.4 * (aim - v))) }
  },
})

if (process.argv[1].endsWith('play.ts')) {
  if (output) mkdirSync(output, { recursive: true })
  const run = await play({
    ...route(size),
    capture: ({ frame }) => frame % 15 === 1 || (frame > 90 && frame < 136 && frame % 5 === 1),
    png({ frame }, image) {
      if (output) writeFileSync(`${output}/${String(frame).padStart(3, '0')}.png`, image)
    },
  })
  const { trace, pickups, inputs, ...cost } = run
  const end = trace.at(-1)!
  console.log(
    JSON.stringify({
      ...cost,
      captures: cost.captures.map((c) => [c.frame, c.calls, c.triangles]),
      end: { d: end.d, count: end.count, x: end.x, z: end.z, scene: end.scene },
      pickups: pickups.map((p) => p.name + '@' + p.id),
    }),
  )
}
