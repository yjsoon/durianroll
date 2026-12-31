import { type Art, cream, gold, ink, red, teal } from '../../art'

// Two folded paper designs with the same half-sun seal. The handles join
// the animated wrist, but the boxes hang vertically through the stride.
export function lunchBag(a: Art, x: number, y: number, z: number, wide: boolean) {
  const w = wide ? 0.235 : 0.17, h = wide ? 0.155 : 0.212
  const paper = wide ? red : teal
  for (const s of [-1, 1])
    a.box(ink, x + s * 0.031, y - 0.047, z + 0.016, 0.012, 0.116, 0.013, 0, s * 0.51, -0.31)
  y -= 0.091 + h / 2
  z += 0.036
  a.box(paper, x, y, z, w, h, 0.102)
  a.box(cream, x, y + h / 2 - 0.011, z, w + 0.004, 0.021, 0.104)
  a.box(ink, x, y - h / 2 + 0.009, z, w + 0.004, 0.018, 0.104)
  a.cyl(gold, x, y, z + 0.052, 0.084, 0.006, 0.084, Math.PI / 2)
  a.box(cream, x, y - 0.025, z + 0.057, 0.116, 0.013, 0.005)
  a.box(paper, x, y - 0.04, z + 0.057, 0.092, 0.016, 0.005)
}
