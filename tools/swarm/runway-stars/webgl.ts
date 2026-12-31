// Browser half of render.ts. Each shot also counts the draws the lights add.
import * as T from 'three'
import { shots, stage } from './scene'

const renderer = new T.WebGLRenderer({ canvas: new OffscreenCanvas(960, 540), antialias: true, preserveDrawingBuffer: true })
renderer.setSize(960, 540, false)
const images: Record<string, string> = {},
  cost: Record<string, unknown> = {}
const count = (shot: string, night: boolean) => {
  const { scene, camera } = stage(shot, night)
  renderer.render(scene, camera)
  return { ...renderer.info.render }
}
for (const shot of Object.keys(shots)) {
  const day = count(shot, false),
    dark = count(shot, true)
  cost[shot] = { draws: dark.calls - day.calls, triangles: dark.triangles - day.triangles }
  const copy = document.createElement('canvas')
  copy.width = 960
  copy.height = 540
  copy.getContext('2d')!.drawImage(renderer.domElement, 0, 0)
  images[shot] = copy.toDataURL('image/png')
}
Object.assign(globalThis, { result: { images, cost, error: renderer.getContext().getError() } })
