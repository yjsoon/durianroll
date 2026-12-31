/** Portable-renderer frames: node --import tsx tools/swarm/bay-arcs/lite.ts <out dir> [view...] */
import { mkdirSync, writeFileSync } from 'node:fs'
import { createCanvas } from '@napi-rs/canvas'
import { LiteRenderer } from '../../../src/lite'
import { stage, views } from './stage'

const [out, ...names] = process.argv.slice(2)
if (!out) throw Error('Pass an output directory')
Object.assign(globalThis, {
  innerWidth: 844,
  innerHeight: 390,
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
mkdirSync(out, { recursive: true })
const renderer = new LiteRenderer()
renderer.setSize(844, 390)
renderer.backdrop = 0xff30170a
for (const name of names.length ? names : Object.keys(views)) {
  const { scene, camera } = stage(name, 844 / 390)
  renderer.render(scene, camera)
  const canvas = renderer.domElement as unknown as ReturnType<typeof createCanvas>
  writeFileSync(`${out}/lite-${name}.png`, canvas.toBuffer('image/png'))
}
