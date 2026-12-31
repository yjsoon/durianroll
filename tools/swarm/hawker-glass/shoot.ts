// node --import tsx tools/swarm/hawker-glass/shoot.ts <output directory>
// Stills of the four stalls from the real game in Lite, by day and night, then
// one roll down the aisle. Run with and without integrate.patch to compare.
import { mkdirSync, writeFileSync } from 'node:fs'
import { aisle, heading } from '../../../src/market'
import { play } from '../../play-route/route'

const out = process.argv[2]
mkdirSync(out, { recursive: true })
const stops = { kueh: 4.6, kopi: 8.6, juice: 0.5, bandung: 28.85 }
for (const [name, u] of Object.entries(stops))
  for (const night of [false, true])
    await play({
      start: { ...aisle(u, -1.3), yaw: heading - Math.PI / 2, d: 0.6, pitch: 0, hall: true },
      hz: 30,
      seconds: 0.1,
      size: [1100, 620],
      controls: () => ({}),
      enter: ({ game }) => void (game.night = night),
      capture: ({ frame }) => frame === 3,
      png: (_, png) => writeFileSync(`${out}/${name}-${night ? 'night' : 'day'}.png`, png),
    })

const cost: number[] = []
const { trace, pickups, stalls, captures } = await play({
  start: { ...aisle(0, 0), yaw: heading, d: 0.6, hall: true },
  hz: 30,
  seconds: 10,
  size: [960, 540],
  controls: () => ({ forward: 1 }),
  capture: ({ frame }) => frame % 15 === 0,
  png({ view }) {
    for (let i = 0; i < 4; i++) {
      const t = performance.now()
      view.renderer.render(view.scene, view.camera)
      cost.push(performance.now() - t)
    }
  },
})
cost.sort((a, b) => a - b)
console.log(JSON.stringify({ end: trace.at(-1), pickups: pickups.length, stalls }))
console.log(JSON.stringify({ calls: captures.map((c) => c.calls), triangles: captures.map((c) => c.triangles) }))
console.log(`Lite raster p50 ${cost[cost.length >> 1].toFixed(1)} ms over ${cost.length} draws`)
