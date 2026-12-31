// Fixed cameras on a real roll, for matching pictures of stock and patched trees.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import * as T from 'three'
import type { LiteRenderer } from '../../../src/lite'
import { play, type Entry } from '../../play-route/route'

const out = process.argv[2]
if (!out) throw new Error('Usage: film.ts <output directory>')
mkdirSync(out, { recursive: true })
type V = [number, number, number]
type Shot = { start: Entry; frames: number[]; from: V; to: V; fov: number }
const swim = { x: -143.2, z: -175, yaw: -0.37, d: 2.85 }
const shots: Record<string, Shot> = {
  idle: { start: swim, frames: [30], from: [-150, 4.5, -178], to: [-157, 4.2, -197], fov: 48 },
  lion: { start: swim, frames: [30], from: [-155, 8.5, -189], to: [-163.5, 7.4, -197], fov: 32 },
  land: { start: swim, frames: [30], from: [-146, 3.6, -188], to: [-150.3, 0.5, -197], fov: 44 },
  shower: { start: swim, frames: [164, 170, 178, 186, 190, 200], from: [-141, 5, -186], to: [-152, 2, -197], fov: 44 },
  // Tall enough to cut the jet halfway up.
  wade: { start: { x: -146, z: -160, yaw: -0.3, d: 9 }, frames: [60, 75, 90, 105, 120, 135, 150, 165], from: [-124, 9, -186], to: [-155, 4, -197], fov: 48 },
  collect: { start: { x: -90, z: -170, yaw: -1.22, d: 34.6 }, frames: [60, 70, 73, 74, 75, 90], from: [-150, 14, -238], to: [-155, 5, -197], fov: 56 },
}
const only = process.argv[3]
for (const [name, shot] of Object.entries(shots)) {
  if (only && only !== name) continue
  const cam = new T.PerspectiveCamera(shot.fov, 16 / 9, 0.05, 3000)
  cam.position.set(...shot.from)
  cam.lookAt(...shot.to)
  await play({
    start: shot.start,
    hz: 30,
    seconds: (Math.max(...shot.frames) + 1) / 30,
    controls: () => ({ forward: name === 'idle' || name === 'lion' || name === 'land' ? 0 : 1 }),
    done: ({ frame, view }) => {
      if (shot.frames.includes(frame)) {
        // The sightline window belongs to the player's camera. View resets
        // it on the next draw.
        view.scene.traverse((o) => {
          const eye = o instanceof T.Mesh && o.material.userData?.durianEye
          if (eye) eye.w = 0
        })
        const lite = view.renderer as LiteRenderer & { capture: boolean }
        lite.capture = true
        lite.render(view.scene, cam)
        lite.capture = false
        const image = (lite.domElement as unknown as { toBuffer(type: string): Buffer }).toBuffer('image/png')
        writeFileSync(join(out, `${name}-${String(frame).padStart(3, '0')}.png`), image)
      }
      return false
    },
  })
}
