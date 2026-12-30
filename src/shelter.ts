// Slender steel cantilever, modular rear rain screens and brushed-metal
// seating. Original simplified artwork, informed by LTA SDRE BUS5.
import * as T from 'three'
import { Body, side } from './coachwork'
import {
  bollardPositions,
  canopyTop,
  ceiling,
  pillarPositions,
  poleHeight,
  postLocation,
  seat,
  type ShelterLength,
} from './platform'
import { white, gold, ink } from './art'
const basalt = 0x454e5c,
  edge = 0x627781,
  light = 0xd1d7cc,
  snow = 0xf3f1dd
const sea = 0x05665e,
  mint = 0x76c9bc,
  beam = 0xa3b5b4,
  highlight = 0xe4efdb
const sides = [-1, 1]
const models = new Map<number, T.BufferGeometry>()
const lip = 1.173
function marker(a: Body, length: number, coarse: boolean) {
  const x = postLocation(length),
    z = length ? 0.955 : 0
  a.box(basalt, x, poleHeight * 0.5, z, 0.096, poleHeight, 0.096)
  a.box(edge, x, 1.997, z, 0.151, 2.636, 0.132)
  a.box(ink, x, 2.222, z, 0.129, 2.178, 0.82)
  if (coarse) return
  a.cyl(basalt, x, 0.129, z, 0.218, 0.213)
  a.box(highlight, x, poleHeight - 0.025, z, 0.14, 0.036, 0.839)
  a.box(0xcbe886, x, 1.807, z, 0.138, 1.294, 0.786)
  a.box(0x28a8bf, x, 2.79, z, 0.149, 0.583, 0.784)
  a.box(0x172e43, x, 3.122, z, 0.149, 0.32, 0.784)
  for (const s of sides) {
    a.box(beam, x, 2.184, z + 0.412 * s, 0.143, 2.241, 0.024)
    a.box(snow, x, 1.008, z + 0.052 * s, 0.11, 0.08, 0.017)
  }
  a.box(mint, x, 1.11, z, 0.156, 0.04, 0.836)
}
function guard(b: Body, x: number) {
  // Short protective steel bollard and two high-contrast chevrons.
  const z = 1.042
  b.cyl(0x354350, x, 0.453, z, 0.153, 0.812)
  b.cyl(0x192632, x, 0.608, z, 0.158, 0.404)
  b.cyl(beam, x, 0.892, z, 0.154, 0.081)
  b.cyl(0x586970, x, 0.943, z, 0.127, 0.039)
  b.cyl(0xc3cecd, x, 0.135, z, 0.176, 0.072)
  const f = side(1, z + 0.083)
  for (const h of [0.523, 0.691]) {
    b.stroke(f, gold, x - 0.072, h + 0.071, x + 0.068, h, 0.051)
    b.stroke(f, gold, x + 0.068, h, x - 0.072, h - 0.071, 0.051)
  }
}
function seating(a: Body, length: number) {
  const [lo, hi] = seat(length),
    n = Math.max(3, Math.round((hi - lo) / 0.584))
  const span = (hi - lo) / n
  a.box(edge, (lo + hi) * 0.5, 0.445, -0.542, hi - lo, 0.086, 0.396)
  a.box(beam, (lo + hi) * 0.5, 0.541, -0.54, hi - lo, 0.109, 0.463)
  a.box(light, (lo + hi) * 0.5, 0.589, -0.546, hi - lo, 0.055, 0.432)
  a.box(basalt, (lo + hi) * 0.5, 0.466, -0.338, hi - lo, 0.049, 0.112)
  a.box(edge, (lo + hi) * 0.5, 0.775, -0.833, hi - lo, 0.135, 0.088)
  for (let i = 0; i < n; i++) {
    const x = lo + (i + 0.5) * span
    a.box(i < 2 ? 0xa4cc95 : 0x9bb0ae, x, 0.887, -0.797, span - 0.024, 0.393, 0.079, 0, 0, -0.127)
    a.box(snow, x, 1.072, -0.821, span - 0.022, 0.036, 0.08)
    if (i) a.box(basalt, x - span * 0.5, 0.614, -0.535, 0.014, 0.016, 0.48)
    if (i % 3 === 0 || i === 1 || i === n - 1) {
      const v = i === 0 ? lo : lo + (i + 1) * span - 0.023
      a.box(edge, v, 0.689, -0.371, 0.044, 0.232, 0.047)
      a.box(edge, v, 0.808, -0.57, 0.045, 0.063, 0.43)
      a.box(highlight, v, 0.836, -0.57, 0.049, 0.015, 0.418)
    }
  }
  for (let x = lo + 0.33; x < hi; x += 1.636) {
    a.box(basalt, x, 0.323, -0.758, 0.114, 0.39, 0.076)
    a.box(edge, x, 0.354, -0.58, 0.08, 0.086, 0.473, 0, 0, -0.493)
  }
}

function noticeboard(a: Body, length: number) {
  const x = length * 0.5 - 1.53
  a.box(ink, x, 1.776, -0.942, 2.417, 2.025, 0.195)
  a.box(0x89b1b9, x, 1.778, -0.943, 2.347, 1.977, 0.207)
  a.box(snow, x, 1.77, -0.942, 2.308, 1.948, 0.224)
  const f = side(1, -0.824)
  for (let i = 0; i < 3; i++) {
    const u = x + (i - 1) * 0.747
    a.rect(f, [0x007a76, 0x356e9e, 0x367966][i], u, 2.065, 0.706, 0.108)
    a.rect(f, 0xc0dee2, u, 1.451, 0.706, 1.058)
    for (let j = 0; j < 7; j++) {
      a.rect(f, j === 4 ? 0x459987 : 0x748b9d, u - 0.212, 1.938 - j * 0.153, 0.165, 0.046, 0.004)
      a.rect(f, 0xf6f7ea, u + 0.104, 1.932 - j * 0.153, 0.406, 0.11, 0.004)
      a.rect(f, 0x67889b, u + 0.057, 1.946 - j * 0.153, 0.247, 0.024, 0.006)
    }
  }
}
function canopy(a: Body, length: number, coarse: boolean) {
  const half = length * 0.5
  const posts = pillarPositions(length)
  // The 9 m version fits the four hand-drawn lay-bys. Keep the same
  // three metre module and adjust the bench run for short pavements.
  a.box(0xaaa596, 0, 0.015, -0.01, length + 0.14, 0.101, 2.558)
  a.box(0xdbd1bf, 0, 0.072, -0.011, length + 0.131, 0.02, 2.528)
  a.box(basalt, 0, 3.155, 0, length + 0.101, 0.15, 2.57)
  a.box(0xc0cbc6, 0, 3.279, -0.018, length + 0.205, 0.097, 2.696)
  a.box(snow, 0, 3.069, 0, length + 0.113, 0.029, 2.533)
  for (const s of sides) {
    a.box(sea, 0, 3.192, s * 1.337, length + 0.121, 0.21, 0.036)
    a.box(basalt, s * (half + 0.025), 3.171, 0, 0.15, 0.417, 2.67)
    a.box(sea, s * (half + 0.095), 3.18, 0, 0.046, 0.361, 2.624)
    a.box(mint, s * (half + 0.11), 3.41, 0, 0.066, 0.037, 2.687)
    // Suspended code panel below each end, with a metal backing.
    if (!coarse) {
      a.box(basalt, s * (half + 0.005), 2.67, -0.457, 0.093, 0.381, 1.576)
      for (const z of [-0.984, 0.089]) a.box(beam, s * (half + 0.005), 2.94, z, 0.062, 0.256, 0.051)
    }
    a.box(snow, s * (half + 0.11), canopyTop - 0.023, 0, 0.101, 0.044, 2.702)
  }
  for (const x of posts) {
    a.box(basalt, x, 1.606, -1.079, 0.137, 3.162, 0.175)
    if (coarse) continue
    a.box(0x829497, x, 1.647, -0.976, 0.097, 2.937, 0.046)
    a.box(beam, x, 0.226, -1.079, 0.204, 0.329, 0.228)
    a.box(edge, x, 2.986, 0, 0.134, 0.132, 2.583)
    a.box(0xcee8da, x, 3.041, 0.036, 0.023, 0.013, 2.518)
    a.box(basalt, x, 2.878, -0.622, 0.094, 0.094, 1.079, 0, 0, -0.312)
    a.box(edge, x, 3.34, -0.02, 0.072, 0.052, 2.612)
    a.box(white, x, 1.249, -1.064, 0.143, 0.107, 0.187)
  }
  for (let j = 0; j < posts.length - 1; j++) {
    const x = (posts[j] + posts[j + 1]) * 0.5
    a.box(mint, x, 0.667, -1.087, 2.816, 1.139, 0.045)
    if (coarse) continue
    a.box(beam, x, 1.266, -1.087, 2.853, 0.068, 0.063)
    a.box(basalt, x, 0.29, -1.087, 2.803, 0.086, 0.086)
    a.box(0xa3e1d3, x, 0.898, -1.057, 2.793, 0.537, 0.03)
    a.box(0x779ba0, x, 2.635, -1.092, 2.807, 0.324, 0.064)
    a.box(0xace2db, x, 2.659, -1.087, 2.706, 0.157, 0.08)
    a.box(basalt, x, 3.003, 0.264, 1.924, 0.076, 0.264)
    a.box(0xffe691, x, 2.949, 0.264, 1.808, 0.048, 0.235)
    a.box(white, x, ceiling + 0.01, 0.264, 1.747, 0.028, 0.178)
    a.box(0xe7e2ca, x, 0.086, -0.113, 0.016, 0.009, 2.245)
    a.box(0xd7dfd7, x + 0.71, 3.327, -0.019, 0.016, 0.026, 2.611)
    a.box(0xd7dfd7, x - 0.71, 3.327, -0.019, 0.016, 0.026, 2.611)
  }
  a.box(0xffc74e, 0, 0.087, 0.8, length, 0.013, 0.256)
  a.box(0xeee5d7, 0, 0.093, lip, length + 0.083, 0.02, 0.119)
  if (coarse) return
  // Tactile guidance, kerb edge and the drain channel run parallel
  // to the road. Keep each gate clear of a scheduled passenger path.
  a.ground(0x898f8b, 0, 0.093, -1.148, length, 0.241)
  for (let i = 0; i < length * 2; i++) a.ground(0xa49f91, -half + i * 0.5, 0.086, 0.21, 0.008, 1.197)
  for (let i = 0; i < length * 5; i++) a.ground(0xffe688, -half + 0.102 + i * 0.2, 0.096, 0.795, 0.127, 0.206)
  const bay = half - 0.768
  a.ground(0xefac1f, bay, 0.089, 0.373, 1.408, 0.813)
  for (let i = 0; i < 12; i++) a.ground(0xffdf64, bay - 0.652 + 0.119 * i, 0.097, 0.356, 0.048, 0.749)
  for (const x of bollardPositions(length)) guard(a, x)
  seating(a, length)
  noticeboard(a, length)
}
export function shelter(length: ShelterLength = 9, coarse = false) {
  const key = length + (coarse ? 100 : 0)
  const old = models.get(key)
  if (old) return old
  const a = new Body()
  if (length) canopy(a, length, coarse)
  marker(a, length, coarse)
  const g = a.geo(),
    scale = 1 / (length || poleHeight)
  g.scale(scale, scale, scale)
  models.set(key, g)
  return g
}
