import * as T from 'three'
import { Art, cream, gold, ink, teal, white } from '../../art'
import { Body } from '../../coachwork'
import { clamp, mulberry } from '../../geo'
import { facadeAtlas, paintBox, standingBox } from '../../skyline'
import type { Survey } from './dawson'

const leaf = new T.IcosahedronGeometry(0.5)
const bud = new T.OctahedronGeometry(0.5)
const fern = [0x1d7757, 0x5aa541, 0x87bf3e, 0x358957]
const both = [-1, 1]
const teak = 0xa55c3e

export function district({ blocks, towers, roads, trees }: Survey) {
  const root = new T.Group(),
    site = new Body(),
    facades = new Art()
  const rand = mulberry(8726),
    box = standingBox(),
    patch = new Float32Array(48),
    uv: number[] = []
  function mass(x: number, y: number, z: number, w: number, h: number, d: number, style: number) {
    facades.add(box, white, x, y + h / 2, z, w, h, d)
    paintBox(
      box,
      style,
      clamp(Math.round(h / 3), 1, 21),
      clamp(Math.round(w / 3.28), 1, 16),
      clamp(Math.round(d / 3.28), 1, 16),
      patch,
    )
    uv.push(...patch)
  }
  site.ground(0x85bd73, 0, -0.24, 0, 1360, 1360)
  for (const [x, z, w, d, h, k] of blocks) {
    const n = Math.ceil(h / 60)
    for (let i = 0; i < n; i++) {
      const setback = i === n - 1 && h > 96 ? 1 : 0
      mass(x, (i * h) / n, z, w * 0.78 - setback, h / n, d * 0.78 - setback, k)
    }
    if (h > 55) site.box(0xc0d0ce, x, h + 1.34, z, w * 0.37, 2.7, d * 0.32)
  }
  // Neighbouring blocks 88 and 86 flank 87. Four villages of eleven
  // levels, sheltered terraces, crossed braces, central cores and PV roofs.
  for (const [east, south, w, d] of [towers[0], towers[2]]) {
    const x = Math.sign(east - towers[1][0]) * Math.hypot(east - towers[1][0], south - towers[1][1])
    site.box(0xd7c4a6, x, 69, 0, 10, 138, 29)
    site.box(0x809d9c, x, 69, 0, 11, 138, 7)
    for (const s of both) {
      const z = s * d * 0.27
      for (let j = 0; j < 4; j++) {
        const y = 6 + 33 * j
        mass(x, y + 4.72, z, w * 0.707, 28.13, 13.2, 6)
        site.box(cream, x, y, z, 43, 0.82, 16)
        site.box(0x418c73, x, y + 0.8, s * 19.5, 42, 1.12, 1.86)
        for (const l of both) {
          site.tube([x + l * 4.93, y - 5.5, z], [x + l * 16.9, y - 0.25, z], 0.82, cream, 4)
          site.box(cream, x + l * 10.6, y + 2.6, z, 0.43, 5.12, 13.8)
        }
        for (let i = -18; i <= 18; i += 4)
          site.add(bud, fern[((i + 18) / 4) % 4], x + i, y + 1.7, s * 19.75, 6, 2.92, 3.33)
      }
      for (let i = -18; i <= 18; i += 6) site.box(cream, x + i, 69, z, 0.74, 138, 13.68)
      site.box(white, x, 138, z, 43, 0.69, 17)
      for (let j = -2; j <= 2; j++) site.box(j % 2 ? ink : 0x315968, x + j * 6.72, 144.42, z, 6.58, 0.48, 11)
      for (let j = -15; j <= 15; j += 10) site.box(white, x + j, 141.5, z, 0.43, 6.42, 0.43)
    }
  }
  const geo = facades.geo()
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  root.add(new T.Mesh(geo, new T.MeshLambertMaterial({ map: facadeAtlas() })))
  // Nearby street axes are sampled from the same tile as the three towers.
  for (const [x, z, u, v, w] of roads) {
    const r = Math.hypot(x - u, z - v),
      yaw = Math.atan2(z - v, u - x)
    const a = (x + u) * 0.5,
      b = (z + v) * 0.5
    site.ground(0xe8d6bb, a, -0.205, b, r + 2.2, w + 4.9, yaw)
    site.ground(0x566979, a, -0.162, b, r + 1.45, w, yaw)
    if (r > 8) site.ground(cream, a, -0.13, b, r * 0.68, 0.16, yaw)
  }
  for (const [x, z, h] of trees) {
    site.add(bud, fern[Math.floor(rand() * 4)], x, h * 0.51, z, 0.98 * h, h, 0.93 * h)
  }
  for (let i = 0; i < 221; i++) {
    const x = rand() * 592 - 296,
      z = -120 - rand() * 255
    site.add(leaf, fern[i % 4], x, 2, z, 41, 14 + rand() * 12, 39)
  }
  // A short, illustrative arrival drive and a zebra crossing at Block 87.
  // Real Dawson Road lies further east. Keep it in the mapped road batch.
  site.ground(0xf4d5a3, 0, -0.16, 28, 211, 12)
  site.ground(0x596774, 0, -0.13, 28, 208, 8.94)
  for (let i = -90; i <= 90; i += 6) {
    if (Math.abs(i) > 4) site.ground(white, i, -0.098, 28, 3.4, 0.16)
    for (const s of both) {
      const z = 37 * s
      site.box(teak, i, 3, z, 0.56, 6, 0.56)
      site.add(leaf, fern[((i + 90) / 6) % 4], i, 6, z, 10, 7 + rand() * 2, 9)
      site.add(bud, 0x66af4c, i - 2, 8, z, 9, 4, 7)
    }
  }
  for (let j = -5; j <= 5; j++) site.ground(cream, 0, -0.08, 28 + j * 0.78, 4.26, 0.47)
  for (const s of both) {
    for (const k of [1, 2]) site.ground(gold, 0, -0.09, 28 + s * (3.71 + k * 0.23), 206, 0.103)
    // Covered walkway and glazed bus shelter seen from the higher stops.
    site.box(teal, s * 19, 3.37, 34.06, 14, 0.35, 3.2)
    for (let j = -6; j <= 6; j += 3) site.box(ink, s * 19 + j, 1.62, 35, 0.15, 3.41, 0.13)
    site.box(0x8bb4b6, s * 19, 1.71, 35, 13, 1.77, 0.13)
  }
  const world = site.mesh(false)
  root.add(world)
  return root
}

// Repeated silhouettes pass the observation car. Each shaft sits between two
// outboard guides and has clear front and rear openings at the landings.
export function guides(x: number) {
  const a = new Body()
  for (const s of both) {
    const u = s * 2.73
    a.box(0x405867, u, 70.8, 0, 0.2, 141.6, 0.41)
    for (const j of both) a.box(0xc6c6ac, u, 71.04, 2.85 * j, 0.22, 142.08, 0.33)
    for (let i = 2; i < 46; i++) {
      const y = i * 3
      if (i === 35 || i === 36) continue
      a.box(i % 11 === 2 ? gold : white, u, y, 0, 0.23, 0.14, 6)
      if (i % 3 === 0) a.box(teal, u, y + 0.68, 2.8, 0.28, 0.72, 0.48)
    }
  }
  const m = a.mesh(false)
  m.position.x = x
  m.name = 'Lift guides'
  return m
}

// Miniature of a single block. Each white deck supports a sky garden
// and the cross braces repeat below the paired wings.
export function souvenir() {
  const a = new Body()
  a.box(ink, 0, 0.046, 0, 0.76, 0.08, 0.42)
  a.box(cream, 0, 0.51, 0, 0.12, 0.98, 0.28)
  for (const s of both) {
    for (let j = 0; j < 4; j++) {
      const y = 0.1 + j * 0.217
      a.box(white, 0.18 * s, y + 0.12, 0, 0.27, 0.166, 0.24)
      for (let k = 0; k < 3; k++) a.box(0x267488, 0.18 * s, y + 0.07 + k * 0.05, 0, 0.278, 0.028, 0.249)
      a.box(0x69b140, s * 0.185, y + 0.008, 0, 0.279, 0.048, 0.267)
      a.box(cream, s * 0.18, y - 0.024, 0, 0.33, 0.025, 0.28)
      a.box(white, s * 0.27, y + 0.13, 0, 0.028, 0.181, 0.278)
    }
    a.box(teal, s * 0.17, 0.99, 0, 0.31, 0.027, 0.295)
    a.box(gold, s * 0.17, 0.934, 0, 0.035, 0.094, 0.12)
  }
  return a.geo()
}
