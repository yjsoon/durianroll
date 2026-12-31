// node --import tsx tools/swarm/canopy-light/shoot.ts OUT_DIR
// Before and after frames of the real game in the Lite renderer.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { copy } from './patched'

const out = process.argv[2] ?? '.amp/in/orb-backup/canopy'
mkdirSync(out, { recursive: true })
const shots = {
  lawn: { x: 790, z: 372, d: 5, yaw: 1.2, pitch: -0.4, times: [2, 4, 6] },
  below: { x: 893, z: 372, d: 3, yaw: -0.4, pitch: -0.46, times: [2] },
  roll: { x: 700, z: 350, d: 22, yaw: Math.PI / 2, pitch: 0.2, times: [2, 4, 6] },
  giant: { x: 640, z: 380, d: 75, yaw: 1.7, pitch: 0, times: [2] },
}
for (const patched of [false, true]) {
  const { play } = await copy(patched)<typeof import('../../play-route/route')>('tools/play-route/route.ts')
  for (const [name, { times, ...start }] of Object.entries(shots))
    for (const night of [true, false]) {
      if (!night && name !== 'roll') continue
      const at = night ? times : [2]
      await play({
        start,
        hz: 20,
        seconds: at.at(-1)!,
        size: [844, 475],
        enter: ({ game }) => void Object.assign(game, { night }),
        controls: () => ({}),
        capture: ({ time }) => at.includes(time),
        png: ({ time, view }, image) => {
          const { x, y, z } = view.camera.position
          console.log(name, time, patched, Math.hypot(x - 880, y - 25, z - 335).toFixed(0) + ' m')
          writeFileSync(join(out, `${name}-${night ? 'night' : 'day'}-${time}-${patched ? 'after' : 'before'}.png`), image)
        },
      })
    }
}
