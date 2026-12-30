import * as T from 'three'
import { Art, gem, orb, pipe } from './art'

export const pomelo = 87,
  melon = 88,
  pineapple = 89,
  mandarin = 90
export const produce = [
  ['Pomelo', 0.204, 'Peel slowly ah!'],
  ['Watermelon', 0.306, 'One whole watermelon!'],
  ['Pineapple', 0.285, 'Ong lai!'],
  ['Mandarin orange', 0.087, 'One more for a pair!'],
] as const

// Models use one metre along the longest axis. A painted faceted skin
// gives the melon stripes all the way round, even after it rolls over.
function peel(a: Art, shades: number[], w: number, y: number, h: number, lobes = 0) {
  const sides = 24,
    n = 10
  for (let i = 0; i < sides; i++) {
    const c = new T.Color(shades[i % shades.length])
    const start = a.p.length / 3
    for (let j = 0; j <= n; j++) {
      const t = (j * Math.PI) / n
      const r = Math.sin(t) * (1 + lobes * Math.cos(t))
      const v = y + Math.cos(t) * h
      const light = 1 - 0.32 * (j / n) ** 2
      for (let k = i; k < i + 2; k++) {
        const f = (k * Math.PI * 2) / sides + 0.061 * Math.cos(9 * t + (k * Math.PI) / 3) * Math.sin(t)
        a.p.push(w * r * Math.sin(f), v, w * r * Math.cos(f))
        a.n.push(Math.sin(t) * Math.sin(f), Math.cos(t), Math.sin(t) * Math.cos(f))
        a.c.push(c.r * light, c.g * light, c.b * light)
      }
      if (j > 0) {
        const p = start + (j - 1) * 2
        a.i.push(p, p + 2, p + 1, p + 1, p + 2, p + 3)
      }
    }
  }
}
export function wholeFruit(k: number) {
  const a = new Art()
  if (k === melon) {
    peel(a, [0x175640, 0x47943e, 0x9ccf56, 0x5fab45], 0.427, 0.471, 0.471)
    a.add(pipe, 0x6d5c21, 0.017, 0.95, 0, 0.05, 0.081, 0.05, 0, -0.39)
    a.add(gem, 0xbce366, -0.139, 0.912, -0.022, 0.081, 0.022, 0.164, 0.5, 0.33)
  } else if (k === pineapple) {
    a.add(orb, 0xe68513, 0, 0.313, 0, 0.473, 0.614, 0.473)
    for (let j = -2; j <= 2; j++)
      for (let i = 0; i < 8; i++) {
        const ang = ((i + (j % 2) * 0.5) * Math.PI) / 4,
          r = 0.213 - j * j * 0.013
        a.add(
          gem,
          (j + i) % 3 === 0 ? 0xffad18 : 0xf7c324,
          r * Math.sin(ang),
          0.312 + j * 0.107,
          r * Math.cos(ang),
          0.125,
          0.125,
          0.066,
          ang,
          0.7,
        )
      }
    for (let i = 0; i < 11; i++) {
      const v = i * 2.4,
        r = i < 6 ? 0.088 : 0.047
      a.add(
        gem,
        [0x006f43, 0x81b836, 0x278437][i % 3],
        r * Math.sin(v),
        i < 6 ? 0.69 : 0.765,
        r * Math.cos(v),
        0.103,
        i < 6 ? 0.359 : 0.463,
        0.088,
        v,
        0.09,
        i < 6 ? 0.56 : 0.26,
      )
    }
  } else {
    const gold = k === mandarin
    peel(
      a,
      gold ? [0xff8721, 0xff951c, 0xff7e0b, 0xff8415] : [0xc3d945, 0xd4dd47, 0xdbdd53, 0xcbd849],
      0.474,
      0.436,
      0.436,
      gold ? 0 : -0.19,
    )
    a.add(gem, 0x287831, 0, 0.867, 0, 0.246, 0.089, 0.238)
    a.add(pipe, 0x8a6322, 0.007, 0.906, 0, 0.055, 0.134, 0.055, 0, -0.13)
    a.add(gem, 0x55a338, 0.174, 0.918, 0, 0.377, 0.057, 0.156, 0.075, 0.123)
    a.add(gem, gold ? 0xffff90 : 0xffffbe, -0.288, 0.714, 0.126, 0.175, 0.023, 0.108, -0.39, 0.72, -0.29)
  }
  return a.geo()
}
