// Contact sheet of the live pickup models, drawn by the game's own Lite
// renderer. Run it with and without integrate.patch for a fair comparison.
// node --import tsx tools/swarm/kaya-set/sheet.ts out.png [kinds] [pitch] [yaw]
import { createCanvas, type Canvas } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
import * as T from 'three'

const [out, list = '25,3,2,58,42,43', pitch = '0.62', yaw = '0.6'] = process.argv.slice(2)
const kinds = list.split(',').map(Number)
const cell = 320
Object.assign(globalThis, {
  innerWidth: cell,
  innerHeight: cell,
  devicePixelRatio: 1,
  window: { addEventListener() {} },
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { LiteRenderer } = await import('../../../src/lite')
const { model, smallModel, specs } = await import('../../../src/props')
const { mat } = await import('../../../src/art')

const sheet = createCanvas(kinds.length * cell, 2 * cell + 44)
const ctx = sheet.getContext('2d')
ctx.fillStyle = '#fff5d9'
ctx.fillRect(0, 0, sheet.width, sheet.height)
const renderer = new LiteRenderer()
renderer.setSize(cell, cell)
renderer.backdrop = 0xffb9d3dc
const camera = new T.PerspectiveCamera(26, 1, 0.1, 40)
for (const [row, make] of [model, smallModel].entries())
  for (const [i, k] of kinds.entries()) {
    const scene = new T.Scene()
    scene.fog = new T.Fog(0, 90, 100)
    const geo = make(k)
    scene.add(new T.Mesh(geo, mat))
    geo.computeBoundingBox()
    const middle = (geo.boundingBox!.max.y + geo.boundingBox!.min.y) / 2
    const [p, y] = [+pitch, +yaw]
    camera.position.set(3 * Math.cos(p) * Math.sin(y), middle + 3 * Math.sin(p), 3 * Math.cos(p) * Math.cos(y))
    camera.lookAt(0, middle, 0)
    renderer.render(scene, camera)
    ctx.drawImage(renderer.domElement as unknown as Canvas, i * cell, row * (cell + 22))
    ctx.fillStyle = '#233c50'
    ctx.font = '15px sans-serif'
    const n = geo.index!.count / 3
    ctx.fillText(`${specs[k][0]} ${row ? 'far' : 'near'} · ${n} tris`, i * cell + 8, (row + 1) * (cell + 22) - 6)
  }
writeFileSync(out, sheet.toBuffer('image/png'))
