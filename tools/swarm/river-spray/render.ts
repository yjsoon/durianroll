// node --import tsx tools/swarm/river-spray/render.ts <output directory>
// Needs integrate.patch. The same inputs with and without the layer, drawn by
// the game's portable renderer. No browser, network or server.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import type { Canvas } from '@napi-rs/canvas'
import { RiverSpray } from '../../../src/swarm/river-spray'
import { bay, river, swims } from './swims'
import { play } from '../../play-route/route'

const out = process.argv[2]
assert(out, 'Pass an output directory')
mkdirSync(out, { recursive: true })
const update = RiverSpray.prototype.update
const after = [2, 4, 6, 9] // Frames since the flick.
for (const on of [true, false]) {
  const label = on ? 'after' : 'before'
  RiverSpray.prototype.update = on ? update : () => {}
  for (const [name, swim] of Object.entries(bay)) {
    await play({
      ...swim,
      size: [960, 540],
      capture: ({ frame }) => after.some((k) => frame === swim.flick + k),
      png: ({ frame }, png) => writeFileSync(`${out}/${name}-${frame - swim.flick}-${label}.png`, png),
    })
  }
  for (const [name, swim] of Object.entries(swims)) {
    river(swim, { size: [960, 540], paint: (frame) => frame > swim.flick }, ({ frame, view }) => {
      if (after.some((k) => frame === swim.flick + k))
        writeFileSync(`${out}/${name}-${frame - swim.flick}-${label}.png`, (view.renderer.domElement as unknown as Canvas).toBuffer('image/png'))
    })
  }
}
