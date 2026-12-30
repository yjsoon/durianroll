// Letter grid and word codes adapted from Fly Around SG (MIT).
// See public/notices.txt and public/map/streets/CREDITS.txt.
import { Art } from './art'
const ink: Record<string, string> = {
  ':': '13 12|11 10',
  Q: '00 04 24 20 00|11 20',
  Z: '04 24 00 20',
  '0': '00 20 24 04 00',
  '1': '04 14 10|00 20',
  '2': '04 24 22 02 00 20',
  '3': '04 24 20 00|02 22',
  '4': '04 02 22|24 20',
  '5': '24 04 02 22 20 00',
  '6': '24 04 00 20 22 02',
  '7': '04 24 10',
  '8': '00 20 24 04 00|02 22',
  '9': '22 02 04 24 20 00',
  S: '24 04 02 22 20 00',
  L: '04 00 20',
  T: '04 24|14 10',
  E: '24 04 00 20|02 22',
  M: '00 04 12 24 20',
  K: '04 00|24 02 20',
  R: '00 04 24 22 02 20',
  N: '00 04 20 24',
  B: '00 04 14 23 12 02|12 21 10 00',
  A: '00 03 14 23 20|02 22',
  I: '10 14',
  O: '00 20 24 04 00',
  U: '04 00 20 24',
  P: '00 04 24 22 02',
  D: '00 04 14 23 21 10 00',
  Y: '04 12 24|12 10',
  W: '04 00 12 20 24',
  J: '24 20 00 01',
  V: '04 10 24',
  X: '00 24|04 20',
  '-': '02 22',
  F: '00 04 24|02 22',
  G: '24 04 00 20 22 12',
  H: '04 00|24 20|02 22',
  C: '24 04 00 20',
}

const words = [
  'SLOW',
  'AHEAD',
  'HUMP',
  'BUS',
  'X-ING',
  'STRIPS',
  'SCHOOL',
  'STOP',
  '',
  'HUMPS',
  'TAXI',
  'ONLY',
  'BAY',
  '40',
  '50',
]
export function lettering(a: Art, x: number, z: number, bearing: number, kind: number | string) {
  const h = (bearing * Math.PI) / 128,
    s = Math.sin(h),
    c = Math.cos(h)
  function stroke(u: number, v: number, p: number, q: number, width: number) {
    const X = x + u * c + v * s,
      Z = z + u * s - v * c
    const dx = (p - u) * c + (q - v) * s,
      dz = (p - u) * s - (q - v) * c
    const l = Math.hypot(dx, dz) || 0.01
    const ax = dx / l,
      az = dz / l,
      i = a.p.length / 3
    for (const [d, w] of [
      [-0.034, -1],
      [l + 0.034, -1],
      [-0.034, 1],
      [l + 0.034, 1],
    ]) {
      a.p.push(X + ax * d - (az * w * width) / 2, 0.036, Z + az * d + (ax * w * width) / 2)
      a.n.push(0, 1, 0)
      a.c.push(0.976, 0.952, 0.862)
    }
    a.i.push(i, i + 2, i + 1, i + 1, i + 2, i + 3)
  }
  const mark = typeof kind === 'string' ? kind : words[kind]
  if (!mark) {
    stroke(-0.6, 1.5, 0.6, 1.5, 0.16)
    stroke(0.6, 1.5, 0, -1.5, 0.16)
    stroke(0, -1.5, -0.6, 1.5, 0.16)
    return
  }
  const width = Math.min(0.4, 1.75 / mark.length),
    advance = width * 1.38
  const left = -(advance * mark.length - width * 0.38) * 0.5
  for (const [i, letter] of [...mark].entries())
    for (const part of (ink[letter] || '').split('|')) {
      const p = part
        .split(' ')
        .map((v) => [left + i * advance + Number(v[0]) * width * 0.5, (Number(v[1]) - 2) * 0.4])
      for (let j = 1; j < p.length; j++) {
        const [u, v] = p[j - 1],
          [r, t] = p[j]
        stroke(u, v, r, t, u === r ? 0.099 : 0.15)
      }
    }
}
