// Turntable stills through the game's own CPU renderer and cel ramp.
// node --import tsx tools/swarm/tray-art/render.ts <folder> [prop]
// "prop" draws whatever model(31) is in this tree, for a before picture.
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
const { returnCounter, trolley } = await import('../../../src/swarm/tray-art/trolley')

const r = new LiteRenderer()
r.backdrop = 0xffd9ecf2
r.setSize(640, 640)
const still = (
  name: string,
  g: T.BufferGeometry,
  yaw: number,
  y: number,
  far: number,
  up: number,
  turn = 0,
) => {
  const scene = new T.Scene()
  scene.fog = new T.Fog(0xffffff, 80, 100)
  const mesh = new T.Mesh(g, mat)
  mesh.rotation.y = turn
  scene.add(mesh)
  const cam = new T.PerspectiveCamera(30, 1, 0.05, 100)
  cam.position.set(Math.sin(yaw) * far, y + up, Math.cos(yaw) * far)
  cam.lookAt(0, y, 0)
  r.render(scene, cam)
  writeFileSync(`${dir}/${name}.png`, (r.domElement as any).toBuffer('image/png'))
}
// Match the hall's orientation, so the light falls as it does in play.
const { hallYaw } = await import('../../../src/market')
const views: [string, number, number][] = [
  ['front', 0, 0.35],
  ['aisle', -0.62, 0.75],
  ['back', Math.PI + 0.5, 0.75],
]
const props = process.argv[3] === 'prop' ? { prop: model(31) } : { near: trolley(), far: trolley(true) }
for (const [kind, g] of Object.entries(props)) {
  for (const [name, yaw, up] of views) still(`${kind}-${name}`, g, hallYaw + yaw, 0.47, 2.15, up, hallYaw)
  const corners = g.index!.count
  console.log(kind, corners / 3, 'triangles', g.attributes.position.count, 'vertices')
}
if (process.argv[3] !== 'prop') {
  const g = returnCounter()
  still('counter', g, hallYaw + Math.PI / 2 - 0.35, 0.55, 7.4, 1.6, hallYaw + Math.PI / 2)
  console.log('counter', g.index!.count / 3, 'triangles', g.attributes.position.count, 'vertices')
}
