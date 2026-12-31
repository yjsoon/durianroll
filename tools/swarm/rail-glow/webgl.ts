// Browser half of render.ts.
import * as T from 'three'
import { night, shots } from './scene'

const canvas = Object.assign(document.createElement('canvas'), { width: 960, height: 540 })
const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
renderer.setSize(960, 540, false)
const images: Record<string, string> = {}
const calls: Record<string, number> = {}
for (const on of [false, true])
  for (const shot of shots) {
    const { scene, camera } = night(shot, on, false)
    renderer.render(scene, camera)
    calls[shot + on] = renderer.info.render.calls
    images[shot + on] = canvas.toDataURL('image/png')
  }
Object.assign(globalThis, { result: { images, calls, error: renderer.getContext().getError() } })
