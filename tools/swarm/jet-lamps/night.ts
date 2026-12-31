// Preview only. The real night is not in this branch, so the flag, lights and
// haze are mocked here with its published values.
import * as T from 'three'
import { Game } from '../../../src/game'
import { LiteRenderer } from '../../../src/lite'
import type { View } from '../../../src/view'

export const haze = 0x515988
export function setNight(on: boolean) {
  Object.assign(Game.prototype, { night: on })
}
/** Darken a scene that was lit for day. Call once per frame. */
export function dusk(view: View, lite: boolean) {
  const { scene } = view
  for (const layer of view.sky.children) layer.visible = false
  if (lite) {
    // Lite's haze colour is fixed at midday here, so push it out of the shot.
    const { renderer } = view
    if (renderer instanceof LiteRenderer && !renderer.backdrop) {
      renderer.backdrop = 0xff4a2c26
      const render = renderer.render.bind(renderer)
      renderer.render = (...args) => {
        view.fog.near = 1e5
        view.fog.far = 2e5
        render(...args)
      }
    }
  } else {
    scene.onBeforeRender = () => {
      view.fog.color.set(haze)
      scene.background = new T.Color(0x262c4a)
      view.sunlight.intensity = 0.86
      ;(view as unknown as { fill: T.HemisphereLight }).fill.intensity = 0.56
    }
  }
  scene.traverseVisible((o) => {
    if (!(o instanceof T.Mesh) || o.name === 'Jet lamps') return
    const m = o.material as T.MeshBasicMaterial
    if (!m.color || m.userData.dusk) return
    // Unlit paint, and everything in Lite, never sees the scene lights.
    if (lite || m.isMeshBasicMaterial) m.color.multiply(new T.Color(lite ? 0x707890 : 0x59608a))
    m.userData.dusk = true
  })
}
