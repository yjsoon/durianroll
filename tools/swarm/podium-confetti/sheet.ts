// The same views through the game's Lite renderer.
// node --import tsx tools/swarm/podium-confetti/sheet.ts out.png [seconds,...|steady] [width] [height] [seed]
import { createCanvas, type Canvas } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
import { burst, fireworks } from '../../../src/swarm/podium-confetti'
import { nightBay, rider } from './scene'

const [out, times = '3', width = '960', height = '540', seed = '41'] = process.argv.slice(2)
if (!out) throw new Error('Usage: sheet.ts <out.png> [seconds,...|steady] [width] [height] [seed]')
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
const root = fireworks(+seed),
  scene = nightBay(root),
  list = times.split(',')
const sheet = createCanvas(w * list.length, h),
  ctx = sheet.getContext('2d')
list.forEach((t, i) => {
  burst(root, Number(t) || 0, t === 'steady')
  r.render(scene, rider(w / h))
  ctx.drawImage(r.domElement as unknown as Canvas, i * w, 0, w, h)
})
writeFileSync(out, sheet.toBuffer('image/png'))
