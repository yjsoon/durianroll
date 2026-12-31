// Night stills from the game's Lite renderer.
// node --import tsx tools/swarm/rolling-pit/still.ts <output directory> [shot ...]
import { mkdirSync, writeFileSync } from 'node:fs'
import { createCanvas, type Canvas } from '@napi-rs/canvas'

const [out, ...names] = process.argv.slice(2)
if (!out) throw new Error('Pass an output directory')
const innerWidth = 960, innerHeight = 600
Object.assign(globalThis, {
  innerWidth, innerHeight, devicePixelRatio: 1,
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { LiteRenderer } = await import('../../../src/lite')
const { shots, stage, aim, act } = await import('./stage')
mkdirSync(out, { recursive: true })
const lite = new LiteRenderer()
lite.setSize(innerWidth, innerHeight)
lite.backdrop = 0xff30170b
const { scene, root } = stage(true)
for (const name of names.length ? names : Object.keys(shots)) {
  act(root, shots[name])
  lite.render(scene, aim(shots[name], innerWidth / innerHeight))
  writeFileSync(`${out}/lite-${name}.png`, (lite.domElement as unknown as Canvas).toBuffer('image/png'))
}
