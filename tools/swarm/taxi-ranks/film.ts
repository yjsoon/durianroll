// Review lenses only. The stock route runner owns every step and all inputs.
import { mkdirSync, writeFileSync } from 'node:fs'
import { play } from '../../play-route/route'
import type { LiteRenderer } from '../../../src/lite'

const out = process.argv[2]
if (!out) throw new Error('Pass an output directory')
const fps = Number(process.argv[3] || 5)
for (const lens of ['fixed', 'eye']) {
  const eye = lens === 'eye'
  mkdirSync(`${out}/${lens}`, { recursive: true })
  const r = await play({
    start: eye
      ? { x: -1798.75, z: -1775.9, d: 1.3, yaw: -1.06 }
      : { x: -697.64, z: 715.46, d: 1.3, yaw: -0.42 },
    hz: 30,
    seconds: 16,
    size: [960, 540],
    controls: ({ time }) => ({ forward: eye && time < 2 ? 0.63 : 0 }),
    enter: ({ game, view }) => {
      const renderer = view.renderer as LiteRenderer
      const draw = renderer.render.bind(renderer)
      const camera = view.camera.clone()
      renderer.render = (scene, source) => {
        source.updateMatrixWorld()
        if (eye) {
          camera.position.set(game.x, 1.58, game.z)
          camera.lookAt(game.x + 10 * Math.sin(game.yaw), 1.2, game.z - 10 * Math.cos(game.yaw))
        } else {
          camera.position.set(-696.5, 6, 716)
          camera.lookAt(-703, 1, 700)
        }
        view.shell.visible = false
        draw(scene, camera)
        view.shell.visible = true
      }
    },
    capture: ({ frame }) => (frame - 1) % (30 / fps) === 0,
    png: ({ frame }, image) => writeFileSync(`${out}/${lens}/${String(frame).padStart(3, '0')}.png`, image),
  })
  console.log(lens, r.captures.length, r.trace.at(-1), r.stalls)
}
