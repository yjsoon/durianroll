// node --import tsx tools/swarm/market-lights/play.ts <output directory>
// Stills from the real game in Lite. With integrate.patch applied they include the lights.
import { mkdirSync, writeFileSync } from 'node:fs'
import { aisle, heading } from '../../../src/market'
import { play } from '../../play-route/route'

const out = process.argv[2]
const middle = (n: number[]) => n.sort((a, b) => a - b)[n.length >> 1]
mkdirSync(out, { recursive: true })
const stops = {
  start: { u: 0, v: 0, turn: 0, d: 0.85, pitch: 0 },
  stalls: { u: 6, v: 0.6, turn: -0.95, d: 0.85, pitch: 0 },
  middle: { u: 14, v: 0, turn: -0.4, d: 0.85, pitch: 0.05 },
  wings: { u: 31, v: 3, turn: 1.25, d: 0.85, pitch: 0.05 },
}
for (const [name, { u, v, turn, d, pitch }] of Object.entries(stops))
  for (const night of [false, true]) {
    const r = await play({
      start: { ...aisle(u, v), yaw: heading + turn, d, pitch, hall: true },
      hz: 30,
      seconds: 0.1,
      size: [1100, 620],
      controls: () => ({}),
      enter: ({ game }) => void (game.night = night),
      capture: ({ frame }) => frame === 3,
      png: (_, png) => writeFileSync(`${out}/${name}-${night ? 'night' : 'day'}.png`, png),
    })
    console.log(name, night, JSON.stringify(r.captures))
  }

// One roll down the aisle. Draw each sampled frame both ways to pair the cost.
const cost: Record<string, number[]> = { off: [], on: [] }
const roll = await play({
  start: { ...aisle(0, 0), yaw: heading, d: 0.85, hall: true },
  hz: 30,
  seconds: 10,
  size: [960, 540],
  controls: () => ({ forward: 1 }),
  enter: ({ game }) => void (game.night = true),
  capture: ({ frame }) => frame % 15 === 0,
  png: ({ view, frame }) => {
    const lights = view.scene.getObjectByName('Market lights')
    if (!lights?.visible) return
    for (const on of frame % 2 ? [true, false, true, false] : [false, true, false, true]) {
      lights.visible = on
      const t = performance.now()
      view.renderer.render(view.scene, view.camera)
      cost[on ? 'on' : 'off'].push(performance.now() - t)
    }
    lights.visible = true
  },
})
const { trace, pickups, stalls, viewMs } = roll
console.log(JSON.stringify({ end: trace.at(-1), pickups: pickups.length, stalls, viewMs }))
if (cost.on.length) console.log('raster ms p50', { off: middle(cost.off), on: middle(cost.on), n: cost.on.length })
