// Copied into the patched source by render.ts, then run by both Chromium and
// Node. It boots the real game at a street and swaps in a stand-in for the
// parent's night: the haze and light levels only, nothing from its art.
import * as T from 'three'
import { Game, type Overview, type Sky } from './src/game'
import { LiteRenderer } from './src/lite'
import { clearViewpoint } from './src/location'
import { IslandMap, load } from './src/map'
import { View } from './src/view'

const haze = 0x515988
const moon = new T.Color(0.32, 0.36, 0.56)
export type NightGame = Game & { night?: boolean }

// The portable renderer has a fixed sun, so dim its lit materials instead.
export class LiteNight extends LiteRenderer {
  night = false
  present = true
  override setPixelRatio() {
    this.ratio = 1
  }
  override mesh(...args: Parameters<LiteRenderer['mesh']>) {
    if (this.night && !(args[2] as unknown as T.MeshBasicMaterial).isMeshBasicMaterial) this.tint.multiply(moon)
    super.mesh(...args)
  }
  override render(scene: T.Scene, camera: T.PerspectiveCamera) {
    if (this.present) super.render(scene, camera)
  }
}

export async function boot(renderer?: LiteNight) {
  const game = new Game() as NightGame
  game.outing = true
  game.quick = game.countdown = game.cinematic = false
  const view = renderer ? new View(game, renderer) : new View(game)
  const [overview, { sky }] = await Promise.all([load<Overview>('overview'), load<{ sky: Sky[] }>('sky')])
  const map = (view.map = new IslandMap(view.scene, game, overview, sky))
  await map.init()
  const inner = view.renderer.render.bind(view.renderer)
  const day = view.fog.color.clone()
  const { fill } = view as unknown as { fill: T.HemisphereLight }
  const stats = { calls: 0, triangles: 0 }
  view.renderer.render = (scene: T.Scene, camera: T.PerspectiveCamera) => {
    const night = game.night === true
    view.fog.color.set(night ? haze : day)
    if (night) fill.intensity = 0.56
    view.sunlight.intensity = night ? 0.86 : 2
    view.sky.visible = !night
    if (renderer) {
      renderer.night = night
      renderer.backdrop = night ? 0xff000000 | ((haze & 255) << 16) | (haze & 0xff00) | (haze >> 16) : undefined
    } else scene.background = night ? new T.Color(haze) : null
    inner(scene, camera)
    if (view.renderer instanceof T.WebGLRenderer) Object.assign(stats, view.renderer.info.render)
  }
  const world = {
    game,
    view,
    map,
    stats,
    time: 0,
    async go(x: number, z: number, yaw: number, d: number, tilt = 0) {
      game.d = view.d = d
      game.yaw = yaw
      await map.jump(x, z, true)
      game.onDeck = false
      clearViewpoint(game)
      map.dirty = true
      view.arrive()
      view.tilt = tilt
      view.draw(0, 0)
    },
    run(seconds: number) {
      for (let i = 0; i < Math.round(seconds * 30); i++) {
        for (let j = 0; j < 3; j++) game.step(1 / 90, 0, 0, false)
        world.time += 1 / 30
      }
    },
    draw() {
      view.draw(0, world.time)
    },
  }
  return world
}
export type World = Awaited<ReturnType<typeof boot>>
