// Shared by test.ts (Lite) and gl.html (WebGL). A drifting edge changes a pixel
// once. A pixel that changes and then returns within two frames is flicker.
import * as T from 'three'

export type Paint = (scene: T.Scene, camera: T.PerspectiveCamera) => ArrayLike<number>

export function survey(sky: T.Object3D, aspect: number, paint: Paint, advance: (time: number) => void) {
  const scene = new T.Scene()
  scene.fog = new T.Fog(0xb2e1fa, 155, 1080)
  // The ordinary street camera, near and far included.
  const camera = new T.PerspectiveCamera(aspect < 0.9 ? 98 : 62, aspect, 0.035, 11100)
  sky.scale.setScalar(camera.far)
  scene.add(sky)
  let flashes = 0,
    changes = 0,
    frames = 0
  for (let heading = 0; heading < 6; heading++) {
    const a = (heading * Math.PI) / 3
    camera.lookAt(Math.cos(a), 0.36, Math.sin(a))
    let older: ArrayLike<number> | undefined, old: ArrayLike<number> | undefined
    for (let k = 0; k < 60; k++) {
      advance(heading * 2 + k / 30)
      const now = Uint8Array.from(paint(scene, camera))
      if (older && old)
        for (let i = 0; i < now.length; i += 4) {
          const step = differs(now, old, i)
          if (step) changes++
          if (step && differs(old, older, i) && !differs(now, older, i)) flashes++
        }
      older = old
      old = now
      frames++
    }
  }
  return { frames, changes, flashes }
}

function differs(a: ArrayLike<number>, b: ArrayLike<number>, i: number) {
  return Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 12
}
