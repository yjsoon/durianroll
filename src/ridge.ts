import { clamp } from './geo'
export type Ridge = {
  x: number
  z: number
  step: number
  h: number[][]
  roads: [number, number[]][]
  trees: [number, number, number, number, number][]
  small: [number, number, number][]
}
export function terrain(r: Ridge, x: number, z: number) {
  const a = clamp((x - r.x) / r.step, 0, r.h[0].length - 1.00001)
  const b = clamp((z - r.z) / r.step, 0, r.h.length - 1.00001)
  const i = Math.floor(a),
    j = Math.floor(b),
    u = a - i,
    v = b - j
  const row = r.h[j],
    next = r.h[j + 1]
  return (
    0.1 *
    (Math.max(0, row[i]) * (1 - Math.max(u, v)) +
      Math.max(0, next[i + 1]) * Math.min(u, v) +
      (u > v ? Math.max(0, row[i + 1]) * (u - v) : Math.max(0, next[i]) * (v - u)))
  )
}
