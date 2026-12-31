import { resolve } from 'node:path'
import { createCanvas } from '@napi-rs/canvas'
import type { Item } from '../../../src/items'

// Bus liveries and the portable renderer ask the page for a canvas.
Object.assign(globalThis, { document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) } })
export const root = resolve(import.meta.dirname, '../../..')
export type Source = {
  actors: Pick<typeof import('../../../src/actors'), 'Actors' | 'floorAt'>
  game: typeof import('../../../src/game')
  traffic: typeof import('../../../src/traffic')
  lanes: typeof import('../../../src/lanes')
}

export async function source(integrated: boolean): Promise<Source> {
  const actors = await import('../../../src/actors')
  const game = await import('../../../src/game')
  const traffic = await import('../../../src/traffic')
  const lanes = await import('../../../src/lanes')
  if (integrated) return { actors, game, traffic, lanes }

  // Before the two fixes only buses on a course stayed on the asphalt
  // and the far edge of the market paving extended across the island.
  // Keep that historical floor as a control even as the game evolves.
  const { local, hallFloor, hallLocal } = await import('../../../src/market')
  const { tileLevel } = await import('../../../src/rows')
  function floorAt(it: Item) {
    if (it.pavingY !== undefined) return it.pavingY
    if (it.motion?.highway) return it.motion.highway.y + 0.022
    if (it.motion?.course) return 0.039
    if (it.id.startsWith('kueh/')) return tileLevel + 0.001
    if (it.id.startsWith('vd')) return 0.082
    if (it.indoor) return hallFloor(hallLocal(it.x, it.z).u) + 0.072
    const { f, r } = local(it.x, it.z)
    if (f > -16 && f < 100) {
      if (r > 1.18 && r < 3.1 && (f < 43 || f > 51)) return 0.221
      if ((r > 8.2 && r < 13) || (r < -3.58 && (f < 35 || f > 65 || r < -6.04))) return 0.094
    }
    return it.k === -4 ? 0.086 : 0.039
  }
  // Use the normal actor renderer's explicit paving height on disposable
  // input copies. Both passes drive the same paths and draw the same meshes.
  class LegacyActors extends actors.Actors {
    override update(...[g, ...args]: Parameters<InstanceType<typeof actors.Actors>['update']>) {
      const poses = g.actors.map((it) => ({ ...it, pavingY: floorAt(it) }))
      super.update(Object.assign(Object.create(g), { actors: poses }), ...args)
    }
  }
  return { actors: { Actors: LegacyActors, floorAt }, game, traffic, lanes }
}
