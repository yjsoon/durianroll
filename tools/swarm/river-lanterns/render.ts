// node --import tsx tools/swarm/river-lanterns/render.ts <output directory>
// Needs integrate.patch. Portable-renderer stills in ordinary night, each
// taken without the layer and then with it. No browser, network or server.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { RiverLanterns } from '../../../src/swarm/river-lanterns'
import { play } from '../../play-route/route'

const out = process.argv[2]
assert(out, 'Pass an output directory')
mkdirSync(out, { recursive: true })
// A wall, how far to stand from it, and how far to turn along the row.
const stops = {
  row: { wall: [-737.8, -232.1, 1.83], back: 9, turn: 0.95, d: 0.85, pitch: -0.14 },
  awning: { wall: [-741.14, -246.94, 1.715], back: 6, turn: 0.25, d: 0.6, pitch: -0.12 },
  river: { wall: [-722.5, -191, 1.93], back: 44, turn: 0.1, d: 1.6, pitch: -0.12 },
  clarke: { wall: [-1138.92, -537.17, 0.522], back: 11, turn: -0.7, d: 0.85, pitch: -0.14 },
}
const update = RiverLanterns.prototype.update
for (const [name, { wall, back, turn, d, pitch }] of Object.entries(stops)) {
  const [x, z, a] = wall
  for (const on of [false, true]) {
    RiverLanterns.prototype.update = on ? update : () => {}
    const { captures } = await play({
      start: { x: x + Math.sin(a) * back, z: z + Math.cos(a) * back, yaw: -a + turn, d, pitch },
      hz: 30,
      seconds: 0.1,
      size: [960, 540],
      controls: () => ({}),
      enter: ({ game }) => void (game.night = true),
      capture: ({ frame }) => frame === 2,
      png: (_, png) => writeFileSync(`${out}/${name}-${on ? 'after' : 'before'}.png`, png),
    })
    console.log(name, on ? 'after' : 'before', captures[0].calls, 'draws', captures[0].triangles, 'triangles')
  }
}
