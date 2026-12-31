// webgl.html?stop=slab — needs integrate.patch. Exposes shoot(night) to render.sh.
import * as T from 'three'
import { Game, type Overview, type Sky } from '../../../src/game'
import { clearViewpoint } from '../../../src/location'
import { IslandMap, load } from '../../../src/map'
import { View } from '../../../src/view'
import { dusk, setNight, stand, stops, type Stop } from './stage'

const stop = (new URLSearchParams(location.search).get('stop') ?? 'slab') as Stop
const game = new Game()
game.outing = true
game.quick = game.countdown = game.cinematic = false
const view = new View(game)
const renderer = view.renderer as T.WebGLRenderer
const [overview, { sky }] = await Promise.all([load<Overview>('overview'), load<{ sky: Sky[] }>('sky')])
const map = (view.map = new IslandMap(view.scene, game, overview, sky))
await map.init()
await map.housingReady
const at = stand(stop, game.housing!.byPostal.get(stops[stop].postal)!)
game.d = view.d = at.d
game.yaw = at.yaw
await map.jump(at.x, at.z, true)
game.onDeck = false
clearViewpoint(game)
map.dirty = true
view.arrive()
view.tilt = at.pitch
dusk(view)
view.draw(0, 0)
await new Promise((r) => setTimeout(r, 3000))
renderer.info.autoReset = false
Object.assign(window, {
  shoot(night: boolean) {
    setNight(game, night)
    renderer.info.reset()
    view.draw(0, 0)
    const { calls, triangles } = renderer.info.render
    return { stop, night, calls, triangles, error: renderer.getContext().getError() }
  },
  ready: true,
})
