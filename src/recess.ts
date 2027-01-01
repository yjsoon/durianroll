import * as T from 'three'
import { cream, gold, ink, red, teal, white } from './art'
import { Body, type P } from './coachwork'
import type { Item, makeProp } from './items'

export const gasing = 161, kuti = 162, zeroPoint = 163
export const recessItems = [
  ['Gasing', 0.145, 'Still spinning!'],
  ['Kuti-kuti', 0.115, 'Flip and win!'],
  ['Zero point rope', 0.17, 'Higher, higher!'],
] as const

// From the rainbow tail towards the orange head at Toa Payoh. The very
// same toys are here when passing through on a regular roll.
export const recessStart = { x: -181.37, z: -5187, d: 0.6, yaw: -0.876, hall: false }
export function recessProps(items: Item[], make: typeof makeProp) {
  const { x, z, yaw } = recessStart
  const c = Math.cos(yaw), s = Math.sin(yaw)
  function place(k: number, ahead: number, side: number) {
    const u = x + s * ahead + c * side, v = z - c * ahead + s * side
    items.push(make(`dragon/${k}/${ahead}`, k, u, v, ahead * 1.7))
  }
  // Either smaller toy can come first. One of each grows a 60 cm
  // durian just past the 68 cm needed for the coiled rope.
  place(gasing, 1.6, 0.53)
  place(gasing, 2.1, -0.55)
  place(121, 3.6, -0.13) // chapteh
  place(120, 4.7, 0.28) // five stones
  place(kuti, 6.3, -0.48)
  place(kuti, 6.8, 0.53)
  place(122, 8.2, -0.27) // rattan ball
  place(121, 9.7, 0.17)
  place(zeroPoint, 11.7, -0.52)
  place(zeroPoint, 12.2, 0.58)
}

export function recessModel(k: number, far: boolean) {
  const b = new Body()
  if (k === gasing) {
    // Turned wooden top, with a steel point and a painted sunburst.
    const n = far ? 8 : 16
    const ring = (r: number, y: number) => Array.from({ length: n }, (_, i): P => {
      const a = i * 2 * Math.PI / n
      return [r * Math.cos(a), y, r * Math.sin(a)]
    })
    let rim = ring(0.02, 0)
    for (const [r, y, colour] of [
      [0.05, 0.12, ink], [0.17, 0.19, 0x8d402a], [0.43, 0.43, 0xd47838],
      [0.5, 0.56, red], [0.5, 0.61, gold], [0.47, 0.68, teal],
      [0.39, 0.74, cream], [0.12, 0.82, [red, gold]], [0.087, 0.94, 0x793628],
      [0.12, 0.96, gold], [0.12, 1, red],
    ] as [number, number, number | number[]][]) {
      const next = ring(r, y)
      b.connect(rim, next, colour)
      rim = next
    }
    b.face(red, ...rim.reverse())
  } else if (k === kuti) {
    // Two pressed plastic fish. The winner has flipped onto the other one.
    for (const [side, colour, edge] of [[1, 0x16ccdf, 0x027aaf], [-1, 0xff4561, 0xbe246b]]) {
      const y = side === 1 ? 0 : 0.067
      const point = (x: number, z: number, h: number): P => [side * x, y + h, side * (z + 0.19)]
      const fish = [[-0.49, -0.21], [-0.22, -0.07], [0.01, -0.23], [0.27, -0.21], [0.49, -0.06],
        [0.49, 0.06], [0.27, 0.21], [0.01, 0.23], [-0.22, 0.07], [-0.49, 0.21], [-0.41, 0]]
      const low = fish.map(([x, z]) => point(x, z, 0))
      const high = fish.map(([x, z]) => point(x, z, 0.067))
      b.connect(low, high, edge)
      for (const ring of [low.reverse(), high]) {
        const centre = point(-0.22, 0, ring === low ? 0 : 0.067)
        for (let i = 0; i < ring.length; i++) b.face(colour, centre, ring[(i + 1) % ring.length], ring[i])
      }
      if (!far) {
        b.cyl(white, 0.28 * side, y + 0.071, 0.19 * side, 0.147, 0.01)
        b.cyl(ink, 0.3 * side, y + 0.079, 0.19 * side, 0.072, 0.008)
        for (const x of [-0.09, 0.045])
          for (const d of [-1, 1]) b.tube(point(x, 0, 0.07), point(x + 0.09, 0.13 * d, 0.07), 0.016, gold, 4)
      }
    }
  } else {
    // A coil of interlinked rubber bands with the loose end trailing off.
    const band = new T.TorusGeometry(0.08, 0.025, 4, 7)
    const colours = [red, 0xff7821, gold, 0x16bca4, 0x3172eb, 0xf24f97]
    let previous: P = [0.145, 0.073, 0]
    for (let i = 0; i < 26; i++) {
      const a = i * 0.53, r = 0.145 + i * 0.009
      const x = r * Math.cos(a), z = r * Math.sin(a)
      const colour = colours[Math.floor(i / 4) % colours.length]
      if (far) {
        const next: P = [x, 0.073, z]
        if (i) b.tube(previous, next, 0.06, colour, 4)
        previous = next
      } else b.add(band, colour, x, 0.073, z, 1.25, 0.82, 1, Math.PI / 2 - a, 0, i % 2 ? 0.52 : 1.45)
    }
  }
  return b.geo()
}
