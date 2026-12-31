import * as T from 'three'
import { Art, gem, gold, label, pipe, teal, white } from '../../art'
import { mulberry } from '../../geo'
import { StaticArt } from '../ark-cull/static-art'
import { beds, birds, height, level } from './trail'

const timber = 0x7b4532,
  pine = 0x134846,
  pink = 0xff4a84
const leaf = new T.OctahedronGeometry(0.5)

export function park(scene: T.Scene, lite: boolean) {
  const a = lite ? new StaticArt() : new Art(),
    solid = new Art(),
    rand = mulberry(1730)
  const foliage = [0x138477, 0x418d43, 0x93cb3f, 0x247047, 0x67b947]
  // Marsh with stepping lily pads, reed fans and flower spikes.
  a.ground(0x35baba, 0, -0.09, -7, 120, 120)
  a.ground(0xffdb9e, 0.5, 0, -7, 15, 36)
  for (let i = 0; i < 135; i++) {
    const x = (i % 2 ? -7 : 8) + (i % 2 ? -1 : 1) * rand() * 6,
      z = 13 - rand() * 40
    a.ground(0x96eee0, x, -0.08, z, 0.2 + rand(), 0.055, rand() * 0.23)
    if (i % 3) continue
    a.add(pipe, 0x85cc44, x, -0.072, z, 0.61, 0.035, 0.49)
    for (let j = 0; j < 5; j++)
      a.add(leaf, j % 2 ? pink : 0xffacd5, x, 0.012, z, 0.34, 0.17, 0.12, j * 1.26, 0.51)
  }
  for (const [x, z, w, d, h] of beds) {
    solid.box(h > 1 ? timber : pine, x, h / 2, z, w, h, d)
    if (h > 1) continue
    a.box(0xc98b4c, x, h, z, w + 0.01, 0.048, d + 0.01)
    if (w < 1) continue
    if (d < 1) continue
    a.ground(0x32bcb9, x, h + 0.028, z, w - 0.14, d - 0.15)
    for (let k = 0; k < d * 2.5; k++) {
      const u = x + (rand() - 0.5) * (w - 0.5),
        v = z + (rand() - 0.5) * (d - 0.5)
      for (let j = 0; j < 6; j++)
        a.add(leaf, foliage[(k + j) % 5], u, h + 0.22, v, 0.22, 0.47 + rand() * 0.6, 0.11, j * 2.4, 0.7)
      if (k % 3) a.add(gem, k % 2 ? 0xff4645 : gold, u, h + 0.54, v, 0.105, 0.35, 0.138, 0, 0.22)
    }
  }
  for (let j = 0; j < 33; j++) {
    const z = 0.82 - j * 0.36
    a.box(0xad6240, -3, 1.62, z, 0.37, 3.27, 0.29)
    for (const x of [-3.21, -2.79]) {
      for (let k = 0; k <= (j % 5) + 2; k++)
        a.add(leaf, foliage[(j + k) % 5], x, 3.23 - 0.17 * k, z, 0.21, 0.42, 0.27, j, 0.45)
      if (j % 3 === 0) a.add(gem, pink, x, 2.71 - (j % 5) * 0.17, z, 0.22, 0.23, 0.23)
    }
  }
  for (const b of birds) {
    const x = b.x - 0.54
    solid.add(gem, timber, x, b.y / 2, b.z, 0.19, b.y + 0.14, 0.19)
    a.add(pipe, b.colour, x, b.y - 0.41, b.z, 0.16, 0.14, 0.16)
  }
  // Plank courses run across the grade. The elevation function also
  // positions the fruit, contact shadow and both rails on each slope.
  for (const [lo, hi] of [
    [-22, -15],
    [-15, -4],
    [-4, 4],
  ]) {
    const run = hi - lo,
      rise = level(hi) - level(lo),
      angle = -Math.atan2(rise, run)
    const length = Math.hypot(rise, run),
      z = (lo + hi) / 2
    solid.box(timber, 6, level(z) - 0.11, z, 4, 0.19, length, 0, 0, angle)
    for (let j = 0; j < run * 3; j++) {
      const v = lo + (j + 0.5) / 3
      a.box(
        j % 3 ? 0xe0a35f : 0xf4bb76,
        6,
        level(v) - 0.008,
        v,
        4,
        0.028,
        length / (run * 3) - 0.015,
        0,
        0,
        angle,
      )
      if (j % 3 === 0) a.box(gold, 6, level(v) + 0.013, v, 0.54, 0.01, 0.11, 0, 0, angle)
    }
    for (const x of [4, 8]) {
      for (let j = 0; j <= run; j++) {
        const v = lo + j
        if (x === 4 && Math.abs(v + 6) < 1.5) continue
        const h = level(v) + 0.9
        solid.box(timber, x, h / 2, v, 0.1, h, 0.1)
        a.box(gold, x, h, v, 0.13, 0.08, 0.13)
        if (v < hi) solid.box(pine, x, level(v + 0.5) + 0.79, v + 0.5, 0.08, 0.083, length / run, 0, 0, angle)
      }
    }
  }
  solid.box(timber, 1, height - 0.12, -6, 6, 0.22, 2.8)
  for (let j = 0; j < 18; j++)
    a.box(j % 2 ? 0xdd9653 : 0xeab566, (j + 0.5) / 3 - 2, height, -6, 0.32, 0.036, 2.8)
  for (const z of [-7.4, -4.6]) {
    solid.box(pine, 1, 4, z, 6, 0.09, 0.1)
    for (let j = -2; j <= 4; j++) solid.box(timber, j, 3.6, z, 0.1, 0.88, 0.1)
  }
  solid.box(pine, -2, 4, -6, 0.1, 0.09, 2.8)
  for (const x of [0, -5.5]) {
    for (let j = 0; j < 70; j++) {
      a.ground(j % 2 ? 0xf3c589 : 0xf9d19c, x, 0.012, 10.66 - j * 0.5, x ? 2.6 : 3.6, 0.484)
      for (const s of [-1, 1]) a.ground(teal, x + s * 1.13, 0.023, 10.66 - j * 0.5, 0.081, 0.5)
    }
  }
  for (let x = 0.65; x < 6.2; x += 0.68)
    for (const s of [-1, 1]) a.ground(0xffaa00, x, 0.033, 5.7 + s * 0.11, 0.38, 0.134, s * 0.69)
  for (const [x, z, text, bg] of [
    [3.05, 4, 'CANOPY  →', '#975414'],
    [3.05, 3.99, '↑  FALLS', '#076968'],
  ] as const) {
    const y = text.startsWith('↑') ? 1.05 : 1.48
    solid.box(timber, x, y, z, 1.82, 0.414, 0.073)
    label(scene, text, x, y, z + 0.04, 1.76, 0.37, bg, '#fff8d8')
  }
  solid.box(timber, 3.05, 0.81, 3.89, 0.12, 1.61, 0.12)
  // Distant broad crowns, close split leaves and clusters of red flowers.
  for (let i = 0; i < 96; i++) {
    const x = i < 76 ? (i % 2 ? -1 : 1) * (11.8 + rand() * 10) : rand() * 20 - 10
    const z = i < 76 ? 17 - rand() * 52 : i % 2 ? -32 : 15
    const h = 2.4 + rand() * 9
    a.add(gem, 0x754331, x, h / 2, z, 0.69, h * 1.18, 0.64, 0, 0.14)
    for (let j = 0; j < 4; j++) {
      const u = x + Math.cos(j * 2.4),
        v = z + Math.sin(j * 2.4)
      a.add(gem, foliage[(i + j) % 5], u, h - j * 0.37, v, 3.95, 2.8, 3.9, i)
      if (i % 6 === 0) a.add(gem, 0xff6753, u, h + 0.82 - j * 0.37, v, 3, 1.69, 3.12)
    }
  }
  for (let j = 0; j < 20; j++) {
    const x = j % 2 ? -7.8 : 8.85,
      z = 10 - j * 1.86
    for (let i = 0; i < 14; i++) {
      const angle = i * 2.4,
        h = 1.2 + rand() * 1.7
      a.add(
        leaf,
        foliage[(i + j) % 5],
        x + 0.4 * Math.cos(angle),
        h / 2,
        z + 0.4 * Math.sin(angle),
        0.51,
        h * 1.5,
        0.24,
        -angle,
        -0.65,
      )
    }
  }
  // Tiered basalt, whitewater and streamers of spray.
  for (let j = 0; j < 50; j++) {
    const x = rand() * 24 - 12,
      y = rand() * 8.3
    a.add(gem, [0x496768, 0x77938a, 0x526b69][j % 3], x, y, -30 + rand() * 1.8, 5, 4, 3.4, j)
    a.add(gem, foliage[j % 5], x, y + 1.56, -28, 3.6, 1.4, 3.2)
  }
  const spray = new Art()
  for (let j = 0; j < 22; j++) {
    const x = (j - 10) * 0.29,
      z = -27 + rand() * 0.45
    a.box([0x43c4e6, 0x9af5f8, 0x65d6ff][j % 3], x, 4.14, z, 0.42, 8.7, 0.42, 0, 0, -0.065)
    a.add(gem, white, x, 0.15, z + 0.8, 1.7, 1.27, 1.45)
    for (let k = 0; k < 8; k++) spray.add(leaf, white, x, k + rand(), z + 0.62, 0.069, rand() * 1.3, 0.063)
  }
  const foam = spray.mesh(),
    walls = solid.mesh()
  scene.add(...(a instanceof StaticArt ? a.meshes() : [a.mesh()]), walls, foam)
  const wind = [-8, -14].map((z, i) => {
    const group = new T.Group(),
      colour = i ? pink : gold
    const ring = new T.Mesh(
      new T.TorusGeometry(i ? 0.48 : 0.91, 0.055, 5, 32),
      new T.MeshBasicMaterial({ color: colour }),
    )
    ring.rotation.x = Math.PI / 2
    group.position.set(6, height + 0.09, z)
    group.add(ring)
    const gust = new Art()
    for (let j = 0; j < 18; j++) {
      const phi = j * 2.4,
        r = i ? 0.5 : 0.94
      gust.add(
        leaf,
        j % 2 ? white : colour,
        r * Math.cos(phi),
        j * 0.095,
        r * Math.sin(phi),
        0.31,
        0.066,
        0.075,
        -phi + 1.57,
        0.49,
      )
    }
    group.add(gust.mesh())
    scene.add(group)
    return group
  })
  const hoop = new T.Mesh(new T.TorusGeometry(0.94, 0.086, 6, 36), new T.MeshBasicMaterial({ color: pink }))
  hoop.position.set(5.15, 6.65, -11)
  scene.add(hoop)
  return {
    walls,
    animate(clock: number, stamped: boolean, reverse: boolean) {
      foam.position.y = -((clock * 3) % 1)
      wind[0].rotation.y = wind[1].rotation.y = clock * 2.6
      wind[1].visible = stamped
      hoop.visible = stamped && reverse
    },
  }
}
