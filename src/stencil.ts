// Thin strokes keep even the tiny number plates independent of texture atlases.
export const strokes: Record<string, string> = {
  A: '123456',
  B: '56klmnopqrt',
  C: '1567',
  D: '56kluvt',
  E: '14567',
  F: '1456',
  J: '2357',
  Q: '123567c',
  R: '12456c',
  U: '23567',
  W: '2356bc',
  G: '13567w',
  H: '23456',
  I: '19a',
  K: '56bc',
  L: '567',
  M: '2356de',
  N: '2356f',
  O: '123567',
  P: '12456',
  S: '13467',
  T: '19',
  V: 'gh',
  X: 'fi',
  Y: 'dej',
  Z: '17i',
  '0': '123567',
  '1': '23',
  '2': '12457',
  '3': '12347',
  '4': '2346',
  '5': '13467',
  '6': '134567',
  '7': '123',
  '8': '1234567',
  '9': '123467',
  '-': '4',
  '/': 'i',
  "'": 'x',
  '.': 'y',
  '(': '56',
  ')': '23',
}
export const segments: Record<string, [number, number, number, number]> = {
  1: [0, 1, 1, 1],
  2: [1, 1, 1, 0.5],
  3: [1, 0.5, 1, 0],
  4: [0, 0.5, 1, 0.5],
  5: [0, 0.5, 0, 0],
  6: [0, 1, 0, 0.5],
  7: [0, 0, 1, 0],
  8: [0, 1, 0, 0.5],
  9: [0.5, 0, 0.5, 1],
  a: [0, 0, 1, 0],
  b: [0, 0.45, 1, 1],
  c: [0, 0.55, 1, 0],
  d: [0, 1, 0.5, 0.5],
  e: [1, 1, 0.5, 0.5],
  f: [0, 1, 1, 0],
  g: [0, 1, 0.5, 0],
  h: [1, 1, 0.5, 0],
  i: [0, 0, 1, 1],
  j: [0.5, 0.5, 0.5, 0],
  k: [0, 1, 0.76, 1],
  l: [0.76, 1, 1, 0.84],
  m: [1, 0.84, 1, 0.62],
  n: [1, 0.62, 0.75, 0.5],
  o: [0, 0.5, 0.75, 0.5],
  p: [0.75, 0.5, 1, 0.37],
  q: [1, 0.37, 1, 0.16],
  r: [1, 0.16, 0.76, 0],
  t: [0.76, 0, 0, 0],
  u: [1, 0.84, 1, 0.16],
  v: [1, 0.16, 0.76, 0],
  w: [0.47, 0.5, 1, 0.5],
  x: [0.46, 1, 0.31, 0.79],
  y: [0.46, 0, 0.46, 0.086],
}

import type { Batch } from './landmarks'
type V = [number, number, number]
// Map a word onto any plane. Flat quads keep large roof and runway letters
// readable from the air without introducing texture loads or extra draws.
export function stencil(
  b: Batch,
  text: string,
  point: (u: number, v: number) => V,
  width: number,
  height: number,
  color: number,
  weight = 0.13,
) {
  const step = width / text.length,
    r = Math.min(step * 0.205, height * weight) * 0.5
  for (let i = 0; i < text.length; i++) {
    const left = step * (i + 0.18 - text.length * 0.5)
    for (const key of strokes[text[i]] || '') {
      const [x, y, u, v] = segments[key]
      const a = left + step * x * 0.64,
        c = height * (y - 0.5),
        d = left + step * u * 0.64,
        f = height * (v - 0.5)
      const l = Math.hypot(d - a, f - c) || 1
      const e = (r * (d - a)) / l,
        g = (r * (f - c)) / l
      b.quad(
        point(a - e - g, c + e - g),
        point(a - e + g, c - e - g),
        point(d + e + g, f + g - e),
        point(d + e - g, f + g + e),
        color,
      )
    }
  }
}
