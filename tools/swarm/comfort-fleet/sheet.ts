// Turntable sheet of every blue cab, drawn by the game's software renderer.
// Works on the starting commit too, where trims 2 and 3 repeat trim 1.
import { createCanvas, type Canvas } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
import * as T from 'three'

const [out, trims = '0,1,2,3', detail = 'near', pixels = '480'] = process.argv.slice(2)
if (!out) throw new Error('Pass an output PNG')
const w = Number(pixels),
  h = Math.round(w * 0.6)
Object.assign(globalThis, {
  innerWidth: w,
  innerHeight: h,
  devicePixelRatio: 1,
  window: { addEventListener() {} },
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { LiteRenderer } = await import('../../../src/lite')
const { roadModel } = await import('../../../src/vehicles')
const { mat } = await import('../../../src/art')
const views: [number, number, number][] = [
  [0.62, 0.32, 7.6],
  [Math.PI + 0.62, 0.32, 7.6],
  [Math.PI / 2, 0.08, 7.6],
  [-0.05, 0.12, 6.4],
  [Math.PI - 0.5, 0.95, 7.6],
]
const list = trims.split(',').map(Number)
const sheet = createCanvas(w * views.length, h * list.length),
  ctx = sheet.getContext('2d')
const lite = new LiteRenderer()
lite.setSize(w, h)
lite.backdrop = 0xffebd3a6
for (const [row, trim] of list.entries())
  for (const [col, [turn, lift, away]] of views.entries()) {
    const scene = new T.Scene()
    scene.fog = new T.Fog(0xffffff, 900, 1000)
    const car = new T.Mesh(roadModel(15, trim, detail === 'far'), mat)
    car.scale.setScalar(4.5)
    const floor = new T.Mesh(
      new T.PlaneGeometry(30, 30).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: 0x6d747c, fog: false }),
    )
    floor.position.y = -0.02
    scene.add(car, floor)
    const camera = new T.PerspectiveCamera(34, w / h, 0.1, 100)
    camera.position.set(
      away * Math.cos(turn) * Math.cos(lift),
      0.7 + away * Math.sin(lift),
      away * Math.sin(turn) * Math.cos(lift),
    )
    camera.lookAt(0, 0.7, 0)
    lite.render(scene, camera)
    ctx.drawImage(lite.domElement as unknown as Canvas, col * w, row * h)
  }
writeFileSync(out, sheet.toBuffer('image/png'))
