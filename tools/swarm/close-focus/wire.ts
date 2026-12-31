// One call separates the builds: View's closeFocus(). On the base checkout
// `wire` makes that call at the same point, after View has placed the lens
// and before the frame is read. With integrate.patch applied View makes it
// itself, and `unwire` hands the materials back each frame to show the base.
import { readFileSync } from 'node:fs'
import { closeFocus } from '../../../src/swarm/close-focus'
import type { Sightline } from '../../../src/sightline'
import type { World } from './stage'

export const integrated = readFileSync('src/view.ts', 'utf8').includes('closeFocus(')
export const sightlineOf = (world: World) => (world.view as unknown as { sightline: Sightline }).sightline

export function wire(world: World) {
  const { view, map, game } = world
  const draw = view.draw.bind(view)
  view.draw = (...args) => {
    draw(...args)
    closeFocus(sightlineOf(world), map, game.indoors)
  }
}

export function unwire(world: World) {
  const { view, map } = world
  const draw = view.draw.bind(view)
  const board = map.hall.roof.getObjectByName('hawker-sign')!
  view.draw = (...args) => {
    draw(...args)
    const sightline = sightlineOf(world)
    // Sightline.use() never revisits these, so they stay whole until the next batch appears.
    for (const key of [12, 3012]) {
      const batch = map.props.get(key)
      if (batch) sightline.restore(batch)
    }
    sightline.restore(board)
  }
}

/** How to set a world up as the base or the fixed build, on either checkout. */
export const build = (fix: boolean) => (integrated ? (fix ? undefined : unwire) : fix ? wire : undefined)
