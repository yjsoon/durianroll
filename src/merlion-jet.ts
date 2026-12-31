import type { Game } from './game'
import { surfaceHeight } from './buoyancy'

// All lengths are metres. The player can swim through the landing point
// or pass under the arch. Use the same parabola for the water and hit test.
export const lion = { x: -165, z: -197, nose: 1.51, height: 7.58, span: 13.2, rise: 3.94, plinth: 4.38 }
const fall = lion.height + lion.rise
export const jetX = (f: number) => lion.nose + f * lion.span
export const jetY = (f: number) => lion.height + f * (lion.rise - f * fall)
export const jetSlope = (f: number) => (lion.rise - 2 * f * fall) / lion.span
export const jetWidth = (f: number) => 0.13 + 0.115 * f

// Find the upstream edge of the intersection, including the thickness
// of the stream. Probing only the x coordinate of the fruit misses a
// fast, near vertical falling jet. Clip the search to the fruit's width.
export function jetHit(x: number, z: number, d: number, base: number) {
  const radius = d * 0.5
  const side = z - lion.z
  const gap = x - lion.x - lion.nose
  const range = radius + jetWidth(1)
  if (Math.abs(side) > range || gap < -range || gap > lion.span + range) return 1
  const left = Math.max(0, (gap - range) / lion.span)
  const right = Math.min(1, (gap + range) / lion.span)
  const y = base + radius
  const inside = (f: number) =>
    (lion.span * f - gap) ** 2 + (jetY(f) - y) ** 2 + side ** 2 <= (radius + jetWidth(f)) ** 2
  if (inside(left)) return left
  for (let i = 1; i <= 16; i++) {
    let hi = left + ((right - left) * i) / 16
    if (!inside(hi)) continue
    let lo = hi - (right - left) / 16
    for (let j = 0; j < 9; j++) {
      const mid = (lo + hi) * 0.5
      if (inside(mid)) hi = mid
      else lo = mid
    }
    return hi
  }
  return 1
}

export function streamEnd(g: Game) {
  if (
    g.visual >= 34.4 ||
    Math.abs(g.x - lion.x) > 33 ||
    Math.abs(g.z - lion.z) > 18 ||
    g.taken.has('LMerlion')
  )
    return 1
  const base = g.waterContact ? surfaceHeight(g.visual) - (g.buoyancy?.submerged ?? 0) * g.visual : 0
  return jetHit(g.x, g.z, g.visual, g.roof + base)
}
