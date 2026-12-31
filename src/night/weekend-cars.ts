import * as T from 'three'
import { Batch } from '../landmarks'
import { stencil } from '../stencil'
import { liveries } from '../swarm/grid-racers/livery'

type V = [number, number, number]
const carbon = 0x1a2234,
  black = 0x0d1527,
  red = 0xff342d

// One lightweight draw per single-seater, including the driver, contact
// patches and rain light. Keep the day trip's own colours, numbers and
// 5.35 × 1.90 m footprint. No detailed livery clipping or texture loads.
export function miniature(id: number) {
  const b = new Batch()
  const team = liveries[id]
  function patch(x: number, z: number, w: number, l: number) {
    const p = (s: number, k: number): V => [x + w * s, 0.006, z + k * l]
    b.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), 0x18233c)
  }
  function wheel(side: number, z: number, r: number) {
    const x = 0.95 * side
    function cap(x: number, size: number) {
      return Array.from(
        { length: 8 },
        (_, k): V => [x, r + Math.sin((k * Math.PI) / 4) * size, z + Math.cos((k * Math.PI) / 4) * size],
      )
    }
    const outer = cap(x, r)
    const inner = cap(x - side * 0.34, r)
    const rim = cap(x, r * 0.62)
    b.skin(inner, outer, [0x30394a, 0x45516a, 0x45516a, 0x30394a, carbon, black, black, carbon])
    b.skin(outer, rim, carbon)
    const hub = cap(x * 0.994, 0.111)
    b.skin(rim, hub, team.wheel)
    b.cap(inner, carbon)
    b.cap(hub, team.spoke)
    patch(side * 0.77, z, 0.215, 0.37)
    b.rod([side * 0.18, 0.31, z - 0.47], [side * 0.67, r, z], 0.052, 0x394156, 3)
    b.rod([side * 0.18, 0.31, z + 0.47], [side * 0.72, r, z], 0.052, carbon, 3)
  }
  patch(0, 0.14, 0.675, 2.23)
  // Body, nose, sculpted side pods and stepped air box behind the driver.
  function hull(stops: [number, number, number][], base: number, top: number, side: number) {
    let prev: V[] = []
    for (const [z, w, h] of stops) {
      const ring: V[] = [
        [-w * 0.8, base, z],
        [w * 0.8, base, z],
        [w, h * 0.82, z],
        [w * 0.72, h, z],
        [-w * 0.72, h, z],
        [-w, h * 0.82, z],
      ]
      if (prev.length) b.skin(prev, ring, [carbon, side, top, top, top, side])
      else b.cap(ring, side)
      prev = ring
    }
    b.cap(prev, side)
  }
  hull(
    [
      [-2.59, 0.093, 0.237],
      [-1.43, 0.19, 0.48],
      [-0.51, 0.35, 0.606],
      [0.6, 0.36, 0.615],
      [1.97, 0.115, 0.39],
    ],
    0.119,
    team.base,
    team.trim,
  )
  hull(
    [
      [-0.68, 0.42, 0.356],
      [-0.39, 0.84, 0.55],
      [0.65, 0.8, 0.5],
      [1.69, 0.42, 0.26],
    ],
    0.126,
    team.base,
    team.beam,
  )
  hull(
    [
      [0.26, 0.17, 0.71],
      [0.49, 0.18, 1.044],
      [0.97, 0.12, 0.88],
      [1.98, 0.05, 0.52],
    ],
    0.32,
    team.base,
    team.beam,
  )
  b.box(0, 0.13, 0.46, 1.69, 0.06, 2.19, carbon)
  b.box(0, 0.825, 0.459, 0.18, 0.15, 0.109, carbon)
  b.box(0, 0.996, 0.506, 0.41, 0.05, 0.089, team.camera)
  // Nose stripe and a low three-element wing.
  b.quad([-0.057, 0.246, -2.6], [0.057, 0.246, -2.6], [0.099, 0.49, -1.43], [-0.099, 0.49, -1.43], team.main)
  for (let j = 0; j < 3; j++) {
    const z = -2.67 + j * 0.148,
      h = 0.104 + j * 0.054
    b.quad(
      [-0.93, h, z],
      [-0.92, h + 0.07, z + 0.17],
      [0.92, h + 0.07, z + 0.17],
      [0.93, h, z],
      team.front[j],
    )
  }
  // Helmet, visor and protective halo.
  b.orb(0, 0.778, -0.01, 0.219, 0.219, 0.228, team.helmet[0], 7, 4)
  b.orb(0, 0.806, -0.08, 0.225, 0.083, 0.179, 0x243d63, 7, 2)
  b.rod([0, 0.613, -0.608], [0, 0.976, -0.4], 0.034, team.halo, 3)
  for (const side of [-1, 1]) {
    wheel(side, -1.5, 0.355)
    wheel(side, 1.96, 0.37)
    b.box(side * 0.917, 0.069, -2.44, 0.059, 0.238, 0.47, team.plate)
    b.rod([0, 0.976, -0.4], [side * 0.309, 0.895, -0.14], 0.037, team.halo, 3)
    b.rod([side * 0.309, 0.895, -0.14], [side * 0.178, 0.692, 0.46], 0.037, team.halo, 3)
    b.rod([side * 0.058, 0.361, 1.96], [side * 0.28, 0.94, 2.49], 0.061, carbon, 3)
    // Slanted bands in the racing colours. A different pattern on each
    // cover keeps the passing cars distinguishable on a small screen.
    for (let k = 0; k < 3; k++) {
      const z = -0.29 + k * 0.212
      const p = (s: number, v: number): V => {
        const along = z + v * 0.166 + s * 0.205
        return [
          side * (0.842 - s * 0.213 - 0.039 * (along + 0.39)),
          0.452 + s * 0.096 - 0.043 * (along + 0.39),
          along,
        ]
      }
      b.quad(p(0, 0), p(0, 1), p(1, 1), p(1, 0), team.front[k + 1])
    }
    b.box(side * 0.606, 0.59, 2.456, 0.058, 0.451, 0.42, team.plate)
    b.box(side * 0.609, 0.759, 2.661, 0.05, 0.24, 0.028, red)
  }
  b.box(0, 0.39, 2.51, 0.158, 0.19, 0.036, red)
  b.box(0, 0.38, 2.26, 0.14, 0.124, 0.48, carbon)
  b.box(0, 0.875, 2.49, 1.212, 0.153, 0.3, team.flap)
  b.box(0, 0.8, 2.538, 1.212, 0.084, 0.27, team.main)
  stencil(b, team.number, (x, y) => [x, 0.949 + y, 2.649], 0.24, 0.104, carbon)
  // Separate the helmet visor, rain lamp and top surfaces under the lights
  // without per-racer lights, shadows or material changes.

  const part = b.build('Pit parade ' + id).children[0] as T.Mesh
  const g = part.geometry as T.BufferGeometry
  const n = g.getAttribute('normal'),
    c = g.getAttribute('color')
  for (let i = 0; i < c.count; i++) {
    const gain = 0.65 + 0.28 * Math.abs(n.getY(i)) + 0.12 * n.getX(i)
    c.setXYZ(i, c.getX(i) * gain, c.getY(i) * (gain + 0.035), c.getZ(i) * (gain + 0.065))
  }
  g.deleteAttribute('normal')
  return g
}
