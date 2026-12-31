// Browser half of render.ts. Drives the real map and View in WebGL 2.
import * as T from 'three'
import { planeHunt } from '../../../src/changi'
import { Game, type Overview, type Sky } from '../../../src/game'
import { IslandMap, load } from '../../../src/map'
import { View } from '../../../src/view'
import { dusk, setNight } from './night'
import { shots, watch } from './shots'

async function run() {
  const game = new Game()
  game.outing = game.spotting = true
  game.quick = game.countdown = game.cinematic = false
  const view = new View(game)
  const renderer = view.renderer as T.WebGLRenderer
  if (!renderer.isWebGLRenderer) throw new Error('This page needs WebGL 2')
  const [overview, { sky }] = await Promise.all([load<Overview>('overview'), load<{ sky: Sky[] }>('sky')])
  view.map = new IslandMap(view.scene, game, overview, sky)
  await view.map.init()
  const { at: [x, z], yaw } = planeHunt
  await view.map.jump(x, z, true)
  const images: Record<string, string> = {}
  const counts: Record<string, unknown> = {}
  for (const shot of shots) {
    Object.assign(game, { d: shot.d, yaw, streetTime: shot.time })
    view.d = shot.d
    game.air!.update(shot.time, game.taken)
    watch(game, shot.view)
    view.arrive()
    const draw = () => {
      view.draw(0, shot.time)
      return renderer.info.render.calls
    }
    setNight(true)
    draw()
    dusk(view, false)
    // The night look stays on for both counts. Only the lamps change.
    setNight(false)
    const off = draw()
    setNight(true)
    const on = draw()
    counts[shot.name] = { off, on }
    const copy = document.createElement('canvas')
    copy.width = renderer.domElement.width
    copy.height = renderer.domElement.height
    copy.getContext('2d')!.drawImage(renderer.domElement, 0, 0)
    images[shot.name] = copy.toDataURL('image/png')
  }
  return { images, counts, error: renderer.getContext().getError() }
}
run().then(
  (result) => Object.assign(globalThis, { result }),
  (e) => Object.assign(globalThis, { result: { failed: String(e?.stack ?? e) } }),
)
