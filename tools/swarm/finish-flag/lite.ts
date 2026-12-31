// The same moments through LiteRenderer: lite.ts <output.png> <view> <times> <columns> <width> <height>
import { writeFileSync } from 'node:fs'
import { createCanvas } from '@napi-rs/canvas'
import type { Name } from './stage'

const [file = 'lite.png', view = 'driver', list = '0', columns = '1', width = '960', height = '540'] = process.argv.slice(2)
const times = list.split(','),
  rows = Math.ceil(times.length / Number(columns)),
  w = Math.floor(Number(width) / Number(columns)),
  h = Math.floor(Number(height) / rows)
Object.assign(globalThis, {
  innerWidth: w,
  innerHeight: h,
  document: { createElement: () => Object.assign(createCanvas(1, 1), { style: {} }) },
})
const { LiteRenderer } = await import('../../../src/lite')
const { stage } = await import('./stage')
const lite = new LiteRenderer()
lite.setSize(w, h)
lite.backdrop = 0xff30170b
const sheet = createCanvas(w * Number(columns), h * rows)
for (const [i, t] of times.entries()) {
  const { scene, camera } = stage(view as Name, w / h, t === 'steady' ? 0 : Number(t), t === 'steady')
  lite.render(scene, camera)
  const at = [(i % Number(columns)) * w, Math.floor(i / Number(columns)) * h] as const
  sheet.getContext('2d').drawImage(lite.domElement as unknown as ReturnType<typeof createCanvas>, ...at)
}
writeFileSync(file, sheet.toBuffer('image/png'))
