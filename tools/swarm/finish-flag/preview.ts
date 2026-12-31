// Browser entry bundled by render.ts. Draws a grid of moments with WebGL.
import * as T from 'three'
import { stage, type Name } from './stage'

const params = new URLSearchParams(location.hash.slice(1))
const times = (params.get('t') ?? '0').split(','),
  columns = Number(params.get('columns') ?? 1),
  rows = Math.ceil(times.length / columns)
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(devicePixelRatio)
renderer.setSize(innerWidth, innerHeight)
renderer.setScissorTest(true)
document.body.append(renderer.domElement)
const w = innerWidth / columns,
  h = innerHeight / rows
for (const [i, t] of times.entries()) {
  const steady = t === 'steady'
  const { scene, camera, model } = stage((params.get('view') ?? 'driver') as Name, w / h, steady ? 0 : Number(t), steady)
  const box = [(i % columns) * w, (rows - 1 - Math.floor(i / columns)) * h, w - 2, h - 2] as const
  renderer.setViewport(...box)
  renderer.setScissor(...box)
  renderer.render(scene, camera)
  // Draws for the model alone, as the GPU sees it.
  if (!i) {
    scene.children = scene.children.filter((o) => o === model || o instanceof T.Light)
    scene.background = null
    renderer.setScissor(0, 0, 0, 0)
    renderer.render(scene, camera)
    document.title = JSON.stringify(renderer.info.render)
  }
}
