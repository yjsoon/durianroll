import * as T from 'three'
import { Art, cream, gem, gold, white } from '../../art'

export const limeSpec = ['Lime', 0.098, 'Squeeze a bit!'] as const
export function limeModel() {
  const a = new Art()
  a.sphere(0x84bc12, 0, 0.438, 0, 0.92, 0.868, 0.87)
  a.add(gem, 0x396819, 0, 0.877, 0, 0.124, 0.143, 0.122)
  a.add(gem, 0x297f3a, 0.151, 0.882, 0, 0.395, 0.094, 0.227, 0.16, 0.31)
  for (const s of [-1, 1]) {
    a.add(gem, 0xe0f245, 0.19, 0.64, 0.346 * s, 0.157, 0.091, 0.08)
    a.add(gem, 0xf5ff96, 0.06, 0.725, 0.314 * s, 0.064)
  }
  return a.geo()
}

const mould = new T.CylinderGeometry(0.169, 0.135, 0.124, 10)
// Folded red paper, pandan-green liner, four flared cups and sambal.
// Leave a cup on the scoop until it reaches the paper.
const boats: T.BufferGeometry[] = []
export function boat(stage = 3) {
  if (boats[stage]) return boats[stage]
  const a = new Art()
  a.box(0xa92325, 0, 0.028, 0, 0.84, 0.052, 0.711)
  a.box(0x18834e, 0, 0.06, 0, 0.835, 0.022, 0.69)
  for (const s of [-1, 1]) {
    a.box(0xed4130, 0, 0.081, s * 0.373, 0.89, 0.154, 0.032, 0, 0, s * 0.43)
    a.box(cream, 0, 0.156, s * 0.407, 0.9, 0.022, 0.036)
    a.box(0xe93826, s * 0.448, 0.097, 0, 0.034, 0.202, 0.747, 0, -s * 0.38)
    a.box(gold, s * 0.483, 0.19, 0, 0.031, 0.024, 0.755)
    a.box(cream, 0.017, 0.096, 0.362 * s, 0.28, 0.066, 0.065)
    for (const q of [-1, 1]) {
      const x = 0.18 * s, z = 0.166 * q
      if (!stage && s > 0 && q < 0) continue
      a.add(mould, white, x, 0.131, z)
      if (stage < 2 || (stage === 2 && s > 0)) continue
      a.cyl(0x733215, x, 0.203, z, 0.183, 0.037)
      for (let j = 0; j < 6; j++)
        a.box([0xad5216, 0xda861f, 0x8c3512][j % 3], x + 0.064 * Math.cos(j),
          0.226, z + 0.061 * Math.sin(j), 0.075, 0.045, 0.055, j * 3.4)
    }
  }
  a.add(gem, 0xe53514, 0.355, 0.15, 0, 0.139, 0.129, 0.188)
  return boats[stage] = a.geo()
}
