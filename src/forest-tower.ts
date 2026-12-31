import type { Mesh } from 'three'
import type { CivicLandmark } from './civic'
import { Batch } from './landmarks'
import { stencil } from './stencil'
import { jelutong } from './forest-sites.json'

// Jelutong Tower on Sime Track. NParks location and storey count,
// approximate dimensions informed by Fly Around SG. See /map/FOREST.txt.
type Point = [number, number, number]
const [x, z] = jelutong
const name = 'Jelutong Tower'
const levels = [0, 3, 6, 9, 12, 15, 18, 20.6]
const height = 21.7
const deck = 2.37
const post = 2.23
const half = 1.065
const corners = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
]
const angle = Math.atan2(0.8, 0.6)
const transform = (u: number, v: number): [number, number] => [x + u * 0.6 - v * 0.8, z + u * 0.8 + v * 0.6]
export const jelutongColumns = corners.map(([u, v]) => transform(u * post, v * post))
export const jelutongClearance = 2.5

const steel = 0x567084,
  night = 0x253e54,
  shade = 0x1e3548,
  edge = 0x87a3aa,
  pearl = 0xd2e7dc,
  teak = 0xbc824c,
  honey = 0xf3bc63,
  green = 0x02604c,
  white = 0xfafaeb
const tau = 2 * Math.PI

function platform(b: Batch, floor: number, far: boolean) {
  const y = levels[floor],
    top = floor === 7
  // A square gallery with an open stairwell. A glint on the inside
  // lip continues the spiral handrail from below.
  const n = far ? 8 : 16
  const ring = (i: number, r: number, h: number, square = false): Point => {
    const t = (i * tau) / n + Math.PI / 4
    const c = Math.cos(t),
      s = Math.sin(t)
    const radius = square ? r / Math.max(Math.abs(c), Math.abs(s)) : r
    return [radius * c, h, radius * s]
  }
  for (let i = 0; i < n; i++) {
    const a = ring(i, deck, y, true),
      c = ring(i + 1, deck, y, true)
    const d = ring(i, half, y),
      e = ring(i + 1, half, y)
    b.quad(a, d, e, c, top ? teak : edge)
    if (!far) {
      const low = y - 0.142
      const p = ring(i, deck, low, true),
        q = ring(i + 1, deck, low, true)
      const r = ring(i, half, low),
        s = ring(i + 1, half, low)
      b.quad(p, q, s, r, shade)
      b.quad(d, r, s, e, steel)
    }
  }
  for (let side = 0; side < 4; side++) {
    const [u, v] = corners[side]
    const point = (t: number, h: number): Point => [
      post * (u * (1 - t) + corners[(side + 1) % 4][0] * t),
      h,
      post * (v * (1 - t) + corners[(side + 1) % 4][1] * t),
    ]
    const [mx, , mz] = point(0.5, y)
    const yaw = (side * Math.PI) / 2
    b.box(mx, y - 0.322, mz, 4.61, 0.316, 0.245, steel, yaw)
    b.box(mx, y - 0.065, mz, 4.73, 0.082, 0.278, top ? honey : pearl, yaw)
    if (far) {
      b.box(mx, y + 0.934, mz, 4.61, 0.116, 0.113, night, yaw)
      continue
    }
    for (const stop of [0, 0.25, 0.5, 0.75]) {
      b.rod(point(stop, y), point(stop, y + 1.065), 0.056, steel)
    }
    for (const lift of top ? [0.529, 1.04] : [0.13, 0.42, 0.694, 1.04]) {
      b.rod(
        point(0, y + lift),
        point(1, y + lift),
        lift === 1.04 ? 0.054 : 0.031,
        lift === 1.04 ? (top ? honey : pearl) : night,
      )
    }
    // Diagonal bracing connects the top pair of lookouts.
    if (floor >= 6)
      for (const t of [0, 1]) {
        b.rod(point(t, y - 1.46), point(0.5, y - 0.24), 0.056, edge)
      }
  }
}

function stairs(b: Batch, far: boolean) {
  const start = -0.28 * Math.PI
  const n = far ? 8 : 16
  const dot = (i: number, r: number, h: number): Point => {
    const angle = start + (i * tau) / n
    return [r * Math.cos(angle), h, r * Math.sin(angle)]
  }
  b.drum(0, 0, 0, far ? 0.269 : 0.132, height - 0.03, night, far ? 6 : 10)
  for (let f = 1; f < levels.length; f++) {
    const last = levels[f - 1],
      rise = (levels[f] - last) / n
    for (let j = 0; j < n; j++) {
      const h = last + rise * (j + 1)
      if (far) {
        b.quad(
          dot(j, 1, h - rise),
          dot(j + 1, 1, h),
          dot(j + 1, 1, h + 0.44),
          dot(j, 1, h - rise + 0.44),
          steel,
        )
        continue
      }
      const inA = dot(j, 0.128, h),
        inB = dot(j + 1, 0.128, h),
        a = dot(j, 0.992, h),
        c = dot(j + 1, 0.992, h)
      b.quad(inA, inB, c, a, j % 2 ? night : steel)
      b.quad(a, c, dot(j + 1, 0.992, h - 0.091), dot(j, 0.992, h - 0.091), edge)
      b.quad(a, dot(j, 0.992, h - 0.086), dot(j, 0.128, h - 0.086), inA, night)
      const p = dot(j, 0.962, h + 0.94),
        q = dot(j + 1, 0.962, h + rise + 0.94)
      b.rod(p, q, 0.036, pearl)
      if (j % 2 === 0) b.rod(dot(j, 0.962, h), p, 0.036, steel)
    }
  }
}

function build(far: boolean) {
  const b = new Batch()
  for (const [u, v] of corners) {
    const a = u * post,
      c = v * post
    if (far) b.box(a, 0, c, 0.262, height, 0.262, night)
    else {
      b.box(a, 0, c, 0.434, 0.335, 0.434, 0xb7b8ac)
      b.box(a, 0.335, c, 0.387, 0.065, 0.387, night)
      // Open steel I-sections with light outer flanges.
      b.box(a, 0.4, c, 0.079, height - 0.4, 0.243, night)
      for (const side of [-1, 1]) {
        b.box(a, 0.4, c + side * 0.114, 0.249, height - 0.4, 0.045, edge)
      }
      b.box(a, height - 0.139, c, 0.285, 0.139, 0.285, teak)
    }
  }
  for (let i = 1; i < levels.length; i++) platform(b, i, far)
  stairs(b, far)
  if (!far) {
    // A small inset trail board, facing the path. Clear passage below.
    const h = jelutongClearance
    b.box(0, h, -2.36, 3.46, 0.439, 0.091, green)
    b.box(0, h + 0.407, -2.36, 3.54, 0.053, 0.108, honey)
    stencil(b, 'JELUTONG TOWER', (u, v) => [-u, h + 0.202 + v, -2.414], 3.164, 0.235, white)
    for (const side of [-1, 1]) b.box(side * 1.635, h + 0.17, -2.41, 0.041, 0.045, 0.02, pearl)
  }
  const root = b.build(name)
  const mesh = root.children[0] as Mesh
  mesh.geometry.rotateY(-angle)
  return root
}

export const jelutongTower: CivicLandmark = {
  x,
  z,
  name,
  short: name,
  accent: '#f1b74d',
  story:
    'An open spiral stair rises through seven observation decks at MacRitchie. Watch the canopy for the chestnut-bellied malkoha.',
  height,
  size: height,
  radius: Math.SQRT2 * deck,
  angle,
  points: corners.map(([u, v]) => transform(deck * u, deck * v)),
  replace: [],
  make: () => build(false),
  makeFar: () => build(true),
}
