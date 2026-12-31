import { cream, gem, type Art } from '../../art'
import type { VoidDeck } from '../../void-deck'

// Stacked Homes' GreenVerge tour, photos 135 (link), 155 (seats) and 189
// (borders). Interpret the motifs in the 31 m gap between the mapped slabs.
export function greenVerge(
  art: Art,
  plan: VoidDeck,
  x: number,
  z: number,
  box: (color: number, u: number, y: number, v: number, w: number, h: number, d: number) => void,
  ground: (color: number, u: number, y: number, v: number, w: number, d: number) => void,
) {
  const rust = 0xa44f30, timber = 0xe2924e, steel = 0x454959
  const link = 6, mid = plan.distance + 15.5
  ground(0xd8c8b0, link, -0.012, mid, 3.5, 31)
  ground(0x796969, link, -0.007, mid, 1.1, 31)
  box(cream, link, 3.19, mid, 3.54, 0.14, 31.2)
  for (const side of [-1, 1]) {
    box(rust, link + side * 1.74, 3.15, mid, 0.13, 0.34, 31.2)
    box(0x813c2a, link + side * 1.51, 2.57, mid, 0.09, 0.1, 31)
  }
  for (let i = -3; i <= 3; i++) {
    const v = mid + i * 4.8
    box(rust, link, 3.04, v, 3.42, 0.16, 0.2)
    for (const u of [link - 1.51, link + 1.51]) {
      box(rust, u, 1.55, v, 0.19, 3.1, 0.19)
      box(0xb5aa99, u, 0.13, v, 0.27, 0.31, 0.27)
    }
    for (const offset of [-0.9, 0, 0.9]) ground(cream, link, 0, v + offset, 1.11, 0.18)
  }

  // Two paved pockets clear of the diagonal footway and its pedestrian.
  for (const [u, v] of [[-5.3, 24.5], [10, 30]]) {
    ground(0xc5b8a7, u, -0.016, v - 0.7, 4.6, 2.9)
    ground(0x958875, u, -0.009, v, 2.45, 0.81)
    for (const side of [-1, 1]) {
      box(steel, u + side * 0.91, 0.21, v, 0.1, 0.48, 0.5)
      box(steel, u + side * 0.91, 0.67, v + 0.26, 0.08, 0.55, 0.09)
      box(timber, u, 0.48, v + side * 0.14, 2.38, 0.09, 0.25)
      box(timber, u, 0.8 + side * 0.095, v + 0.22, 2.38, 0.15, 0.07)
    }
  }

  for (const [u, v, along] of [[-5.3, 25.7], [10, 31.2], [8.6, 24, 1], [8.6, 39, 1], [11, 44], [-6, 44]]) {
    ground(0x619543, u, -0.014, v, along ? 1.36 : 4.4, along ? 4.4 : 1.36)
    for (let i = -2; i <= 2; i++) {
      const [px, pz] = plan.point(u + (along ? 0 : i * 0.8), v + (along ? i * 0.8 : 0))
      const tall = i % 2 === 0
      const height = tall ? 0.98 : 0.8
      art.add(gem, tall ? 0x389254 : 0x8ac636, px - x, height * 0.45, pz - z, 1.52, height, 1.5, i)
      if (tall) art.add(gem, i ? 0xff7542 : 0xffbd33, px - x, 0.87, pz - z - 0.24, 0.36, 0.32, 0.36)
    }
  }
}
