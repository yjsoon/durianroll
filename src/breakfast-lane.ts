import { Art, cream, red } from './art'
import { aisle, hallLocal, hallYaw, cs, sn } from './market'
import type { Contact } from './contact'
import type { Item, makeProp } from './items'

// A striped stack of nested stools and its barricade tape close off a
// strip of the stall counters, ahead and to the left of a new durian.
// Below two metres the stack and the tape stop the fruit. At two metres
// the stack comes away, the tape goes with it and the breakfast behind it
// is an open line towards the travelator. Everything here is appended stock.
export const stoolStack = 168
export const stackSpec = ['Stool stack', 0.5, 'Chope no more!'] as const
export const gateId = 'breakfastgate'
// Four full-size stools, each 46 cm, nested 8.5 cm apart.
export const stackHeight = 1.43
export const tapeHeight = 0.6

// Hall coordinates: u down the aisle, v to its right. The counters are the
// fourth side. This stretch lies before the tray cart that ends the first
// meal, and clear of the counter patrons and both walking lines. The pasar
// bag already parked at u 0.97 stays inside.
const near = 0.5,
  far = 3.3,
  counter = -3.32,
  edge = -2
// The stack is the corner post a returning fruit meets first.
export const stack = { u: near, v: edge }
export const tape = [
  [near, counter],
  [near, edge],
  [far, edge],
  [far, counter],
]
// Trays and plates only. The opening guidance follows tissues, puffs,
// toast and cups, so it never points through the tape. Each centre is at
// least 55 cm inside the tape, beyond the reach of a fruit pressed on it.
const row = [
  [28, 1.45, -2.55],
  [43, 1.88, -2.55],
  [28, 2.31, -2.55],
  [42, 2.74, -2.55],
  [22, 1.3, -3.02],
  [28, 1.72, -3.02],
  [44, 2.14, -3.02],
  [23, 2.56, -3.02],
  [26, 2.75, -2.79],
]
export function laneItems(make: typeof makeProp) {
  const put = (id: string, k: number, u: number, v: number, yaw: number) => {
    const { x, z } = aisle(u, v)
    const it = make(id, k, x, z, hallYaw + yaw)
    it.indoor = true
    return it
  }
  return [
    put(gateId, stoolStack, stack.u, stack.v, 0.4),
    ...row.map(([k, u, v], i) => put('breakfast' + i, k, u, v, i * 1.9)),
  ]
}

const half = 0.03
function nearest(u: number, v: number) {
  let best = Infinity,
    nu = 0,
    nv = 0
  for (let i = 1; i < tape.length; i++) {
    const [a, b] = tape[i - 1],
      du = tape[i][0] - a,
      dv = tape[i][1] - b
    const t = Math.min(1, Math.max(0, ((u - a) * du + (v - b) * dv) / (du * du + dv * dv)))
    const x = u - a - du * t,
      z = v - b - dv * t,
      dist = Math.hypot(x, z)
    if (dist >= best) continue
    best = dist
    nu = dist ? x / dist : -dv
    nv = dist ? z / dist : du
  }
  return { distance: best - half, nu, nv }
}
/** The closest point of the tape to a fruit at a world position. */
export function tapeHit(x: number, z: number): Contact {
  const { u, v } = hallLocal(x, z)
  const { distance, nu, nv } = nearest(u, v)
  return { distance, nx: sn * nu - cs * nv, nz: cs * nu + sn * nv, top: tapeHeight }
}
/** Whether a world position is behind the tape. A fruit that starts there,
 * as in a roll saved before the row was taped off, can always roll out. */
export function inLane(x: number, z: number) {
  const { u, v } = hallLocal(x, z)
  return u > near && u < far && v < edge
}
/** Whether a straight pull between two world positions would cross the tape. */
export function crossesTape(ax: number, az: number, bx: number, bz: number) {
  const a = hallLocal(ax, az),
    b = hallLocal(bx, bz)
  const side = (p: number[], q: number[], u: number, v: number) =>
    (q[0] - p[0]) * (v - p[1]) - (q[1] - p[1]) * (u - p[0])
  for (let i = 1; i < tape.length; i++) {
    const p = tape[i - 1],
      q = tape[i]
    if (
      side(p, q, a.u, a.v) * side(p, q, b.u, b.v) < 0 &&
      side([a.u, a.v], [b.u, b.v], p[0], p[1]) * side([a.u, a.v], [b.u, b.v], q[0], q[1]) < 0
    )
      return true
  }
  return false
}

export function stackModel(coarse = false) {
  const a = new Art()
  for (let i = 0; i < 4; i++) {
    const y = i * 0.17,
      c = i % 2 ? red : cream
    if (coarse) {
      a.cyl(c, 0, y + 0.5, 0, 0.8 - (3 - i) * 0.05, i ? 0.17 : 0.92)
      continue
    }
    a.cyl(c, 0, y + 0.848, 0, 0.813, 0.144)
    // Only the feet of the lower stools show below the one nested on top.
    const h = i ? 0.24 : 0.846
    for (const x of [-0.267, 0.267])
      for (const z of [-0.267, 0.267]) a.box(c, x, y + h * 0.5, z, 0.11, h, 0.11, 0, x * 0.1, -z * 0.1)
  }
  if (!coarse) {
    a.cyl(0xff7661, 0, 1.431, 0, 0.72, 0.014)
    a.cyl(0x732520, 0, 1.44, 0, 0.125, 0.011)
  }
  return a.geo()
}
/** Posts and striped tape in hall coordinates, drawn until the stack goes. */
export function cordon() {
  const a = new Art()
  const posts = [tape[0], tape[1], [(near + far) / 2, edge], tape[2], tape[3]]
  for (const [u, v] of posts) {
    a.box(cream, u, 0.31, v, 0.055, 0.62, 0.055)
    a.box(red, u, 0.64, v, 0.085, 0.05, 0.085)
    a.box(0x244352, u, 0.015, v, 0.24, 0.03, 0.24)
  }
  for (let i = 1; i < tape.length; i++) {
    const [u, v] = tape[i - 1],
      du = tape[i][0] - u,
      dv = tape[i][1] - v
    const n = Math.round(Math.hypot(du, dv) / 0.15)
    for (let j = 0; j < n; j++) {
      const f = (j + 0.5) / n
      a.box(j % 2 ? cream : red, u + du * f, 0.5, v + dv * f, Math.abs(du) / n || 0.014, 0.13, Math.abs(dv) / n || 0.014)
    }
  }
  const mesh = a.mesh()
  mesh.name = 'breakfast-cordon'
  return mesh
}
