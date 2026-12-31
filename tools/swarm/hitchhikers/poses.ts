// Close-up inspection only. The route test records the actual player view.
import { createCanvas, type Canvas } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
import * as T from 'three'
import { LiteRenderer } from '../../../src/lite'
import { mat } from '../../../src/art'
import { firstRider, corgi, mynah, macaque } from '../../../src/neighbours'
import { riderPose } from '../../../src/riders'

Object.assign(globalThis, { document: { createElement: () => Object.assign(createCanvas(1, 1), { style: {} }) } })
const scene = new T.Scene(), camera = new T.PerspectiveCamera(28, 1, 0.01, 10)
scene.fog = new T.Fog(0xffffff, 7, 10)
const lite = new LiteRenderer()
lite.setSize(240, 240)
lite.backdrop = 0xfff5f9ff
const sheet = createCanvas(1200, 720), ctx = sheet.getContext('2d')
for (const [i, k] of [firstRider, 9, corgi, mynah, macaque].entries()) {
  for (const [j, frame] of [0, 8, 17].entries()) {
    const mesh = new T.Mesh(riderPose(k, frame, true), mat)
    const h = [0.51, 0.45, 0.38, 0.42, 0.35][i]
    camera.position.set(0, h + (k === mynah ? 0.96 : 0.32), k === mynah ? 2.93 : 2.46)
    camera.lookAt(0, h, 0)
    mesh.rotation.y = [-1.05, -0.53, -0.48, -1.49, -0.52][i]
    scene.add(mesh)
    lite.render(scene, camera)
    ctx.drawImage(lite.domElement as unknown as Canvas, i * 240, j * 240)
    scene.clear()
  }
}
writeFileSync(process.argv[2], sheet.toBuffer('image/png'))
