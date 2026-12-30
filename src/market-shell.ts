import * as T from 'three'
import { Art, cream, ink, teal, white, red, gem, polygon } from './art'
import { mulberry } from './geo'
import { outer, court } from './market-shape.json'

// OSM relation 21297472 in Seng Poh Road coordinates (OSM contributors,
// ODbL 1.0). The interior bays, roof parking and planting are interpretive.
export const marketOutline = outer
const stone = 0xe9d8b7,
  grille = 0x93bfad,
  rail = 0x67b7a4,
  glass = 0x375d63,
  cinnabar = 0xda5d3e
function slab(a: Art, hex: number, y: number, thickness: number) {
  const path = (p: number[][]) => p.map(([x, z]) => new T.Vector2(x, -z))
  const shape = new T.Shape(path(outer))
  shape.holes.push(new T.Path(path(court)))
  const mesh = new T.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false }).rotateX(-Math.PI / 2)
  a.add(mesh, hex, 0, y, 0)
  mesh.dispose()
}
export function arcade(a: Art, far = false) {
  // Recess the walls a little from the arcade front. Upper floor railings
  // and the parapet follow both the perimeter and the internal light well.
  const rand = mulberry(781)
  slab(a, cream, 3.92, 0.37)
  slab(a, cream, 8.54, 0.46)
  slab(a, 0xb9b5a9, 9.01, 0.16)
  for (const ring of [outer, court]) {
    for (let i = 0; i < ring.length; i++) {
      if (ring === outer && i >= 2 && i <= 16) continue // Drum and Seng Poh facade
      const [x, z] = ring[i],
        [u, v] = ring[(i + 1) % ring.length]
      const len = Math.hypot(u - x, v - z),
        c = (u - x) / len,
        s = (v - z) / len,
        yaw = Math.atan2(-s, c)
      const box = (color: number, along: number, y: number, out: number, w: number, h: number, b: number) =>
        a.box(color, x + c * along - s * out, y, z + s * along + c * out, w, h, b, yaw)
      const edge = (color: number, y: number, h: number, out: number, b: number) =>
        box(color, len / 2, y, out, len + 0.08, h, b)
      edge(glass, 4.46, 8.92, -1.48, 0.195)
      edge(cream, 4.06, 0.57, 0.035, 0.7)
      edge(cinnabar, 4.47, 0.34, 0.072, 0.52)
      edge(rail, 4.95, 0.62, -0.09, 0.22)
      edge(cream, 5.43, 0.08, -0.12, 0.12)
      edge(cream, 5.68, 0.08, -0.12, 0.12)
      edge(cinnabar, 8.79, 0.55, 0.03, 0.83)
      edge(cream, 9.46, 0.82, 0.016, 0.58)
      edge(rail, 9.96, 0.24, 0.056, 0.57)
      const count = Math.max(1, Math.round(len / 4.44)),
        step = len / count
      for (let j = 0; j < count; j++) {
        const f = j * step
        box(cream, f, 4.21, -0.135, 0.415, 8.59, 0.47)
        box(grille, f, 1.17, -0.114, 0.46, 2.34, 0.505)
        if (step < 2.5) continue
        const dye = [teal, 0xec864e, 0x8ac090, 0xce4d34][(j + i) % 4]
        box(dye, f + 0.5 * step, 3.16, -0.267, step - 0.32, 0.48, 1.49)
        box(0xffdb95, f + 0.5 * step, 2.922, -0.178, step - 0.39, 0.088, 1.61)
        if (far) {
          for (let n = 0; n < (j % 7 === 1 ? 0 : 6); n++) rand()
          continue
        }
        if (j % 7 !== 1) {
          box(dye, f + 0.5 * step, 0.601, -0.67, step - 0.71, 1.23, 1.1)
          box(stone, f + 0.5 * step, 1.26, -0.65, step - 0.565, 0.13, 1.216)
          for (let n = 1; n < 7; n++) {
            const h = rand() * 0.255
            box(
              [0xe9852f, 0x7ca44b, 0xfcc643][(i + j) % 3],
              f + (n * step) / 7,
              1.44 + h * 0.5,
              -0.47,
              0.38,
              0.32 + h,
              0.54,
            )
          }
        }
        for (let k = 1; k <= 4; k++) box(cream, f + (k * step) / 5, 7.1, -0.24, 0.068, 2.732, 0.095)
      }
      // A single row of parking bays around each of the three long edges.
      if (ring !== outer || len < 48 || len < 1) continue
      const n = Math.floor((len - 18) / 2.58)
      for (let k = 0; k < n; k++) {
        const f = 10 + k * 2.58
        box(white, f, 9.188, -3.5, 0.117, 0.033, 5.38)
        if (k === 0 || rand() > 0.62) continue
        const hue = [0xf4eee6, 0x538da6, 0x4c565d, 0xf5f2dc, 0xb17367, 0xcd4c35][Math.floor(rand() * 6)]
        box(0x7b7a75, f - 1.25, 9.19, -3.78, 1.92, 0.024, 4.3)
        box(hue, f - 1.25, 9.74, -3.68, 1.79, 0.78, 4.23)
        box(0x346079, f - 1.25, 10.32, -3.68, 1.543, 0.535, 2.717)
        box(hue, f - 1.25, 10.61, -3.68, 1.561, 0.102, 2.105)
        for (const sign of [-1, 1]) box(red, f - 1.25 + 0.57 * sign, 9.877, -5.81, 0.539, 0.2, 0.067)
      }
    }
  }
  for (let j = 0; j < 29; j++) {
    const f = 10 + j * 2.55
    a.box(white, f, 9.19, -12.14, 0.116, 0.03, 5.22)
    if (j % 4 === 0) continue
    a.box([0xc46859, 0x5993bb, white, ink][j % 4], f - 1.225, 9.78, -12.224, 1.796, 0.879, 4.257)
    a.box(0x48707e, f - 1.225, 10.25, -12.155, 1.691, 0.494, 2.716)
    a.box(0xc5dfdb, f - 1.225, 10.52, -12.18, 1.629, 0.088, 2.204)
  }
  // Lift lobbies and shaded ramps at two ends.
  for (const [f, r, yaw] of [
    [30, -74, -0.61],
    [92, -28, -0.61],
  ]) {
    a.box(stone, f, 10.52, r, 9.2, 2.84, 5.8, yaw)
    a.box(0x274955, f, 11.27, r, 9.53, 0.69, 5.96, yaw)
    a.box(0x62ad9f, f, 12.1, r, 10.055, 0.468, 6.49, yaw)
    for (const side of [-1, 1]) a.cyl(cream, f + side * 2.46, 12.66, r, 1.55, 0.744)
  }
  a.add(polygon(court.flat()), 0x86bf69, 0, 0.19, 0)
  for (let i = 0; i < 10; i++) {
    const x = 25 + i * 4.4,
      z = -34 - Math.sin(i * 0.34) * 6
    a.cyl(0x78584b, x, 2, z, 0.365, 3.8)
    a.add(gem, [0x75bb4c, 0x4f9e60, 0x6fc059][i % 3], x, 4.5, z, 4, 4, 3.69)
  }
}
// Ground floor remains under the building when the upper storeys cut away
// for the chase camera. Keep the travelator corridor open all the way out.
export function marketFloor() {
  const a = new Art()
  a.add(polygon(outer.flat()), 0xd7c5a9, 0, 0.039, 0)
  for (let row = 0; row < 3; row++) {
    const z = -9.47 - row * 5.78
    for (let i = 0; i < 18; i++) {
      if (i === 9 || i === 10) continue
      const x = 10.29 + i * 4.22
      const c = [0x348778, 0xbb6950, 0x62726c][(i + row) % 3]
      a.box(cream, x, 0.36, z, 3.94, 0.652, 1.87)
      a.box(c, x, 0.828, z, 3.98, 0.28, 1.943)
      a.box(cream, x, 0.996, z, 4.1, 0.125, 2.017)
      for (let j = 0; j < 4; j++) {
        a.box(0xa16d45, x - 1.32 + 0.87 * j, 1.16, z, 0.791, 0.255, 1.22)
        for (let q = 0; q < 4; q++)
          a.add(
            gem,
            [0xf07445, 0xffb72b, 0x96be40, 0xf9db8b][(i + j + row) % 4],
            x - 1.485 + 0.87 * j + (q % 2) * 0.35,
            1.36,
            z - 0.28 + Math.floor(q / 2) * 0.54,
            0.39,
            0.287,
            0.485,
          )
      }
    }
  }
  return a.mesh(false)
}
