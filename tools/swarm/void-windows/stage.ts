// Stand-in for the night system while it is unpushed: its published haze and
// light levels, applied from outside. Used only to make the proof images.
import * as T from 'three'
import type { Game } from '../../../src/game'
import type { View } from '../../../src/view'

export const haze = 0x515988
export const stops = {
  slab: { postal: '560231', back: 24, side: 0, pitch: -0.2, d: 0.85 },
  deck: { postal: '310174', back: -3, side: 0, pitch: -0.12, d: 0.85 },
  newer: { postal: '522619', back: 16, side: 0, pitch: -0.24, d: 0.85 },
  walkup: { postal: '160079', back: 12, side: 0, pitch: -0.2, d: 0.85 },
} as const
export type Stop = keyof typeof stops

/** Where to stand for a stop, in front of its entrance or inside its deck. */
export function stand(stop: Stop, home: readonly unknown[]) {
  const { back, side, pitch, d } = stops[stop]
  const [x, z] = [home[6], home[7]] as number[],
    a = home[10] as number
  const c = Math.cos(a),
    s = Math.sin(a)
  return { x: x + c * side + s * back, z: z - s * side + c * back, yaw: -a, d, pitch }
}
export function dusk(view: View) {
  const hold = (o: object, key: string, value: number) =>
    Object.defineProperty(o, key, { get: () => value, set() {}, configurable: true })
  hold((view as unknown as { fill: T.HemisphereLight }).fill, 'intensity', 0.56)
  hold(view.sunlight, 'intensity', 0.86)
  view.fog.color.set(haze)
  for (const o of view.sky.children) o.visible = false
  if (view.renderer instanceof T.WebGLRenderer) view.renderer.setClearColor(haze)
}
export const setNight = (g: Game, on: boolean) => ((g as Game & { night?: boolean }).night = on)
