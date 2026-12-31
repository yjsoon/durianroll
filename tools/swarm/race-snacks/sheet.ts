// The same views through the game's Lite renderer.
// node --import tsx tools/swarm/race-snacks/sheet.ts out.png [close|track] [seconds] [turn] [width] [height]
import { createCanvas, type Canvas } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
import { glint } from '../../../src/swarm/race-snacks'
import { stage } from './scene'

const [out, view = 'close', t = '0.9', turn = '0', width = '1000', height = '600'] = process.argv.slice(2)
if (!out) throw new Error('Usage: sheet.ts <out.png> [close|track] [seconds] [turn] [width] [height]')
const w = +width,
  h = +height
Object.assign(globalThis, {
  innerWidth: w,
  innerHeight: h,
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { LiteRenderer } = await import('../../../src/lite')
const r = new LiteRenderer()
r.setPixelRatio(1)
r.setSize(w, h)
r.backdrop = 0xff3d1d10
const { scene, camera, aim } = stage(view as 'close' | 'track', +turn)
aim(r.w / r.h)
glint(+t)
r.render(scene, camera)
writeFileSync(out, (r.domElement as unknown as Canvas).toBuffer('image/png'))
