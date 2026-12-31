// Real swims, driven only by the game's inputs after a start on the water.
import { createCanvas } from '@napi-rs/canvas'
import { LiteRenderer } from '../../../src/lite'
import { Run } from '../../../src/swarm/river-run/run'
import { RiverView } from '../../../src/swarm/river-run/view'
import type { Route } from '../../play-route/route'
import { river as course } from '../river-run/play'

const swim = (x: number, z: number, controls: Route['controls']): Route & { flick: number } => ({
  start: { x, z, yaw: 0, d: 1.6 },
  hz: 30,
  seconds: 2.6,
  flick: 61,
  controls,
})
/** Main game, Singapore River then Marina Bay. */
export const bay = {
  turn: swim(-690, -175, ({ time }) => (time < 2 ? { forward: 1, boost: true } : { side: 1, boost: true })),
  brake: swim(60, -60, ({ time }) => (time < 2 ? { forward: 1, boost: true } : { forward: -1 })),
}

type Input = (g: Run) => [side: number, forward: number, boost: boolean]
export type Swim = { seconds: number; flick: number; input: Input }
const toBoat =
  (wait: number): Input =>
  (g) => {
    if (g.streetTime <= wait) return [0, 0, false]
    const gap = (b: Run['fleet'][0]) => Math.hypot(b.item.x - g.x, b.item.z - g.z)
    const { x, z } = g.fleet.reduce((a, b) => (gap(b) < gap(a) ? b : a)).item
    const a = Math.atan2(x - g.x, g.z - z) - g.yaw
    return [Math.sin(a), Math.cos(a), true]
  }
/** River Run, from its normal start. */
export const swims: Record<'boat' | 'wave', Swim> = {
  boat: { seconds: 12.2, flick: 340, input: toBoat(8) },
  wave: { seconds: 2, flick: 46, input: toBoat(0) },
}

class Quiet extends LiteRenderer {
  paint = true
  override render(...args: Parameters<LiteRenderer['render']>) {
    if (this.paint) super.render(...args)
  }
}

export function river(
  { seconds, input }: Swim,
  { size: [innerWidth, innerHeight] = [640, 360], hz = 30, paint = (_frame: number) => true, steady = false } = {},
  each: (frame: { frame: number; g: Run; view: RiverView; ms: number }) => void,
) {
  Object.assign(globalThis, {
    innerWidth,
    innerHeight,
    devicePixelRatio: 1,
    document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {}, remove() {} }) },
  })
  const g = new Run(course),
    renderer = new Quiet(),
    view = new RiverView(g, renderer)
  g.steady = steady
  for (let frame = 1; frame <= seconds * hz; frame++) {
    for (let j = 0; j < 90 / hz; j++) view.step(1 / 90, ...input(g))
    renderer.paint = paint(frame)
    const start = performance.now()
    view.draw(1 / hz)
    each({ frame, g, view, ms: performance.now() - start })
  }
  view.dispose()
  return g
}
