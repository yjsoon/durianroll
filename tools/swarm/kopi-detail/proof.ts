// node --import tsx tools/swarm/kopi-detail/proof.ts <output directory>
// Stills and one roll from the real game in Lite, as the working tree stands.
import { mkdirSync, writeFileSync } from 'node:fs'
import { aisle, heading } from '../../../src/market'
import { play } from '../../play-route/route'

const out = process.argv[2]
mkdirSync(out, { recursive: true })
const stops = {
  opening: { u: 0, v: 0, turn: 0, pitch: 0 },
  aisle: { u: 14, v: 0, turn: -0.4, pitch: 0.05 },
  exit: { u: 25, v: 0.4, turn: -0.1, pitch: 0 },
}
for (const [name, { u, v, turn, pitch }] of Object.entries(stops))
  await play({
    start: { ...aisle(u, v), yaw: heading + turn, d: 0.85, pitch, hall: true },
    hz: 30,
    seconds: 0.1,
    size: [1100, 620],
    controls: () => ({}),
    capture: ({ frame }) => frame === 3,
    png: (_, png) => writeFileSync(`${out}/${name}.png`, png),
  })
const roll = await play({
  start: { ...aisle(0, 0), yaw: heading, d: 0.85, hall: true },
  hz: 30,
  seconds: 10,
  controls: ({ time }) => ({ forward: 1, turn: time > 3 && time < 4 ? 0.3 : 0 }),
})
const { x, z, d, yaw, count } = roll.trace.at(-1)!
console.log(JSON.stringify({ x, z, d, yaw, count, pickups: roll.pickups.length }))
