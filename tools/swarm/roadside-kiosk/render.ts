// Stills through the game's own CPU renderer and cel ramp.
// node --import tsx tools/swarm/roadside-kiosk/render.ts <folder> [prop]
// "prop" draws whatever model(48) is in this tree, for the before picture.
import { createCanvas } from '@napi-rs/canvas'
import { mkdirSync, writeFileSync } from 'node:fs'
import * as T from 'three'

const dir = process.argv[2]
if (!dir) throw new Error('Choose an output folder')
mkdirSync(dir, { recursive: true })
Object.assign(globalThis, {
  innerWidth: 640,
  innerHeight: 640,
  devicePixelRatio: 1,
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { LiteRenderer } = await import('../../../src/lite')
const { mat } = await import('../../../src/art')
const { model } = await import('../../../src/props')
const { iceCreamCart } = await import('../../../src/swarm/roadside-kiosk/cart')

const r = new LiteRenderer()
r.backdrop = 0xffd9ecf2
r.setSize(640, 640)
const views: [string, number, number, number][] = [
  ['customer', 0.35, 0.35, 2.3],
  ['bike', Math.PI - 0.5, 0.45, 2.3],
  ['low', -0.7, -0.38, 1.7],
  ['counter', 0.15, 0.55, 1.15],
]
const props = process.argv[3] === 'prop' ? { prop: model(48) } : { near: iceCreamCart(), far: iceCreamCart(true) }
for (const [kind, g] of Object.entries(props)) {
  const scene = new T.Scene()
  scene.fog = new T.Fog(0xffffff, 80, 100)
  scene.add(new T.Mesh(g, mat))
  for (const [name, yaw, up, reach] of views) {
    const cam = new T.PerspectiveCamera(30, 1, 0.02, 100)
    cam.position.set(Math.sin(yaw) * reach, 0.49 + up, Math.cos(yaw) * reach)
    cam.lookAt(0, name === 'counter' ? 0.42 : 0.49, 0)
    r.render(scene, cam)
    writeFileSync(`${dir}/${kind}-${name}.png`, (r.domElement as any).toBuffer('image/png'))
  }
  console.log(kind, g.index!.count / 3, 'triangles', g.attributes.position.count, 'vertices')
}
