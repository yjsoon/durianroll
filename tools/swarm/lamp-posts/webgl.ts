// Browser half of render.ts: draw each shot into its own offscreen canvas.
import * as T from 'three'
import { night, shots } from './scene'

const renderer = new T.WebGLRenderer({
  canvas: new OffscreenCanvas(960, 540),
  antialias: true,
  preserveDrawingBuffer: true,
})
renderer.setSize(960, 540, false)
const images: Record<string, string> = {}
const calls: Record<string, unknown> = {}
for (const shot of shots) {
  const { scene, camera } = night(shot)
  renderer.render(scene, camera)
  calls[shot] = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }
  const copy = document.createElement('canvas')
  copy.width = 960
  copy.height = 540
  copy.getContext('2d')!.drawImage(renderer.domElement, 0, 0)
  images[shot] = copy.toDataURL('image/png')
}
Object.assign(globalThis, { result: { images, calls, error: renderer.getContext().getError() } })
