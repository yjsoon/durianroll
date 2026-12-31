/** Original surface-rail miniatures in metres. Local X follows the track,
 * local Y starts at street level (station) or railhead (vehicle and deck).
 * Repeated pieces are batched by shape, detail tier and livery. */
import * as T from 'three'
import { Art, mat } from './art'
import type { Item } from './items'
import {
  lobby,
  deckRise,
  railCode,
  colonial,
  mrtBounds,
  mrtColours,
  mrtNames,
  trainCar,
  trainPaint,
} from './mrt-data'

export type RailLod = 'detail' | 'far' | 'sticker'
const ink = 0x162d43,
  steel = 0x5f7888,
  concrete = 0xded3ba,
  silver = 0xc4d1d4,
  snow = 0xf5f7ea,
  ivory = 0xfffae8,
  charcoal = 0x1e2835,
  blue = 0x52bada,
  teal = 0x009778,
  red = 0xf03d37,
  mint = 0x00ae66,
  gold = 0xffc542,
  glass = 0x2a6073
const both = [-1, 1]
const geometryCache = new Map<string, T.BufferGeometry>()
const plane = new T.PlaneGeometry(1, 1)
const roundel = new T.CylinderGeometry(0.5, 0.5, 1, 10)
const half = Math.PI / 2
const beamLength = 29
function cached(id: string, draw: (a: Art) => void) {
  let saved = geometryCache.get(id)
  if (!saved) {
    const a = new Art()
    draw(a)
    saved = a.geo()
    saved.computeBoundingSphere()
    geometryCache.set(id, saved)
  }
  return saved
}
// A coloured band drawn directly onto a side wall. A plane rather than
// another box keeps the windows and livery cheap on a six-car train.
function patch(a: Art, hex: number, x: number, y: number, z: number, w: number, h: number, side: number) {
  a.add(plane, hex, x, y, side * z, w, h, 1, side > 0 ? 0 : Math.PI)
}
function coach(a: Art, cab: boolean, variant: number, tail: boolean, lod: RailLod) {
  const close = lod === 'detail'
  const small = lod === 'sticker'
  const halfLength = cab ? 11.915 : 11.4
  const ribbon = variant ? 0xef302b : mint
  const length = 2 * halfLength
  const front = halfLength - (cab ? 1.65 : 0.34)
  const back = -halfLength + 0.32
  const centre = (front + back) / 2,
    w = front - back
  if (lod === 'far') {
    a.box(snow, 0, 2.06, 0, length - 0.23, 2.91, 3.18)
    a.box(charcoal, 0, 2.32, 0, length - 0.17, 1.35, 3.21)
    a.box(ribbon, 0, 1.33, 0, length - 0.15, 0.55, 3.24)
    if (!variant) a.box(red, 0, 0.85, 0, length - 0.19, 0.29, 3.22)
    a.box(silver, 0, 3.56, 0, length - 0.66, 0.2, 2.6)
    return
  }
  a.box(charcoal, 0, 0.52, 0, length - 1.25, 0.56, 2.57)
  a.box(steel, centre, 0.81, 0, w, 0.62, 3.04)
  a.box(snow, centre, 2.03, 0, w, 2.66, 3.13)
  a.box(silver, centre, 3.43, 0, w, 0.21, 2.9)
  a.box(snow, centre, 3.52, 0, w - 0.23, 0.1, 2.48)
  // Slightly swept windscreen, rounded crown and faceted crash skirt.
  if (cab) {
    const cabX = halfLength - 0.824
    a.box(snow, cabX - 0.12, 1.4, 0, 1.62, 1.33, 2.98)
    a.box(charcoal, cabX - 0.12, 2.58, 0, 1.41, 1.44, 2.94)
    a.box(charcoal, halfLength - 0.235, 2.39, 0, 0.19, 1.53, 2.53, 0, 0.156)
    a.box(0x284a60, halfLength - 0.119, 2.44, 0, 0.055, 1.03, 2.31, 0, 0.156)
    a.box(0x112438, halfLength - 0.22, 3.034, 0, 0.058, 0.27, 2.31, 0, 0.156)
    a.box(snow, cabX - 0.19, 3.33, 0, 1.31, 0.27, 2.67)
    a.box(silver, cabX - 0.36, 3.463, 0, 1.09, 0.16, 2.21)
    a.box(charcoal, halfLength - 0.21, 0.66, 0, 0.3, 0.53, 2.49)
    a.box(steel, halfLength - 0.21, 0.47, 0, 0.28, 0.31, 1.19)
    a.box(red, halfLength - 0.12, 1.092, 0, 0.14, 0.19, 2.62)
    a.box(ribbon, halfLength - 0.13, 1.371, 0, 0.13, 0.22, 2.62)
    for (const s of both) {
      a.box(charcoal, halfLength - 0.128, 1.686, s * 0.924, 0.145, 0.35, 0.663)
      a.box(tail ? red : 0xffe39a, halfLength - 0.047, 1.729, s * 0.924, 0.048, 0.154, 0.435)
      a.box(charcoal, cabX - 0.17, 2.52, s * 1.47, 1.32, 1.41, 0.08)
      a.box(snow, cabX - 0.2, 1.0, s * 1.47, 1.31, 0.55, 0.08)
      a.box(red, cabX - 0.164, 1.092, s * 1.52, 1.45, 0.19, 0.077)
      a.box(ribbon, cabX - 0.164, 1.37, s * 1.52, 1.45, 0.22, 0.077)
      if (close) {
        a.box(0x5f95a6, halfLength - 0.087, 2.399, s * 0.71, 0.035, 0.919, 0.092, 0, 0.156)
        a.box(charcoal, halfLength - 0.062, 2.08, s * 0.61, 0.061, 0.055, 0.81, 0, 0.156, 0.19 * s)
        a.box(0xc4dadd, cabX - 0.1, 1.76, s * 1.518, 0.12, 1.37, 0.07)
        a.box(ink, halfLength - 0.22, 0.51, s * 0.89, 0.162, 0.168, 0.17)
      }
    }
  }
  for (const s of both) {
    if (cab && s === 1) continue
    // The flexible section belongs to the pair. Leave a sealed door
    // behind when the neighbouring car comes off.
    a.box(ink, s * (halfLength - 0.34), 1.93, 0, 0.16, 2.37, 2.26)
    a.box(steel, s * (halfLength - 0.23), 1.91, 0, 0.07, 2.22, 1.28)
    a.box(glass, s * (halfLength - 0.18), 2.31, 0, 0.06, 0.84, 0.89)
  }
  // Two low rooftop air conditioning boxes, visible as the player grows.
  for (const sign of both) {
    const x = 6.34 * sign
    a.box(silver, x, 3.61, 0, 4.08, 0.17, 1.94)
    a.box(steel, x + sign * 0.36, 3.697, 0, 2.59, 0.027, 1.47)
    if (close)
      for (let k = -4; k <= 4; k++) a.ground(silver, x + sign * 0.36 + k * 0.28, 3.714, 0, 0.087, 1.37)
    a.box(steel, sign * 7.58, 0.31, 0, 3.62, 0.3, 2.32)
    if (close)
      for (const z of both)
        for (const u of both) {
          a.cyl(charcoal, sign * 7.58 + u * 1.02, 0.37, z * 1.03, 0.74, 0.24, 0.74, half)
          a.cyl(silver, sign * 7.58 + u * 1.02, 0.37, z * 1.167, 0.34, 0.047, 0.34, half)
        }
  }
  for (const side of both) {
    patch(a, 0x111e31, centre, 2.266, 1.568, w, 1.56, side)
    patch(a, red, centre, 1.087, 1.575, w, small ? 0.32 : 0.198, side)
    patch(a, ribbon, centre, 1.37, 1.577, w, small ? 0.29 : 0.216, side)
    // Four pairs of sliding doors on each side. The tapered cab leaves a
    // short driver's compartment in front of the fourth pair.
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 4.9
      patch(a, silver, x, 1.981, 1.581, 1.673, 2.54, side)
      patch(a, snow, x, 1.981, 1.585, 1.499, 2.47, side)
      patch(a, ribbon, x, 1.36, 1.59, 1.49, 0.23, side)
      patch(a, red, x, 1.087, 1.59, 1.49, 0.198, side)
      patch(a, ink, x, 2.293, 1.59, 1.335, 1.03, side)
      patch(a, glass, x, 2.29, 1.595, 1.201, 0.905, side)
      patch(a, snow, x, 2.297, 1.597, 0.108, 1.024, side)
      patch(a, ink, x, 1.981, 1.6, 0.033, 2.46, side)
      if (close) {
        patch(a, gold, x, 0.745, 1.6, 1.3, 0.067, side)
        patch(a, 0xb6cace, x, 3.21, 1.59, 1.732, 0.064, side)
        patch(a, steel, x, 1.29, 1.596, 0.097, 0.42, side)
      }
    }
    for (const sign of both) {
      const x = 9.37 * sign
      patch(a, glass, x, 2.32, 1.58, 1.34, 0.97, side)
      if (close) patch(a, 0x4d94ab, x, 2.63, 1.59, 1.32, 0.164, side)
    }
    for (let i = -1; i <= 1; i++) {
      const x = i * 4.9
      patch(a, glass, x, 2.32, 1.58, 2.39, 0.98, side)
      patch(a, 0x4d94ab, x, 2.642, 1.586, 2.41, 0.212, side)
      if (close) {
        patch(a, 0xffd28a, x + 0.937, 2.84, 1.59, 0.302, 0.079, side)
        patch(a, 0x101c2d, x, 2.32, 1.593, 0.046, 1.05, side)
        patch(a, ivory, x, 3.091, 1.583, 2.62, 0.032, side)
      }
    }
  }
}
function viaduct(a: Art, lod: RailLod) {
  const simple = lod === 'far',
    l = beamLength
  a.box(simple ? 0xc0ae95 : 0xb69f86, 0, -1.46, 0, l, 1.84, 2.59)
  a.box(concrete, 0, -0.73, 0, l, 0.87, 4.26)
  a.box(steel, 0, -0.21, 0, l, 0.28, 3.9)
  if (simple) return
  for (const s of both) {
    a.box(concrete, 0, 0.29, 2.04 * s, l, 1.31, 0.4)
    a.box(0xfff3d5, 0, 0.931, 2.04 * s, l, 0.06, 0.408)
    a.box(0x5f6467, 0, -0.09, 0.718 * s, l, 0.18, 0.164)
    a.box(silver, 0, 0.002, 0.718 * s, l, 0.038, 0.128)
    a.box(gold, 0, 0.054, 1.29 * s, l, 0.257, 0.185)
    if (lod === 'detail') {
      a.box(steel, 0, 0.62, 2.243 * s, l, 0.085, 0.048)
      a.box(0x716352, 0, -0.701, 2.13 * s, l, 0.14, 0.08)
      for (let i = 0; i < 7; i++) {
        a.box(silver, i * 4.14 - 12.42, 0.27, 2.242 * s, 0.082, 1.014, 0.074)
      }
    }
  }
  if (lod === 'detail')
    for (let i = 0; i < 23; i++) a.box(0x999698, i * 1.26 - 13.86, -0.064, 0, 0.26, 0.11, 2.31)
}
// The overrun protection at a terminus and the weather hood at a cut
// are attached to the last collectible deck. No orphaned ends survive.
export const endGeo = (isTunnel: boolean, near: boolean) =>
  cached('end' + isTunnel + near, (a) => {
    if (!isTunnel) {
      a.box(steel, -1.271, 0.381, 0, 1.511, 0.587, 2.038)
      a.box(red, -1.229, 0.881, 0, 0.262, 0.573, 2.193)
      for (const z of both) {
        a.box(snow, -1.389, 0.886, z * 0.793, 0.112, 0.478, 0.368)
        a.box(ink, -1.527, 0.886, z * 0.709, 0.258, 0.364, 0.312)
      }
      a.box(0xdfc994, -0.137, 0.449, 0, 0.262, 0.899, 4.426)
      return
    }
    a.box(0x263c4c, -0.172, 2.019, 0, 0.252, 4.698, 4.321)
    a.box(0xe8dcbb, -5.771, 4.752, 0, 11.533, 0.55, 4.429)
    a.box(0x8796a4, -5.829, 5.113, 0, 11.454, 0.231, 4.01)
    a.box(0x514c49, -11.554, 4.732, 0, 0.235, 0.52, 4.417)
    for (const sign of both) {
      a.box(0x9e967f, -5.795, 2.22, sign * 2.034, 11.579, 4.479, 0.369)
      a.box(concrete, -11.414, 2.217, sign * 2.041, 0.743, 4.554, 0.417)
      a.box(0xfbd14f, -10.931, 4.436, sign * 1.493, 1.578, 0.134, 0.168)
      if (near)
        for (let j = 0; j < 5; j++) {
          a.box(concrete, -1.133 - j * 2.241, 2.726, sign * 2.189, 0.235, 3.878, 0.121)
          a.box(0xfde5b5, -2.1 - j * 2.1, 4.468, sign * 1.263, 1.09, 0.093, 0.165)
        }
    }
    if (near)
      for (let j = -5; j <= 5; j++)
        a.box(0xffcd42, -11.691, 4.731, 0.381 * j, 0.051, 0.522, 0.182, 0, 0, 0.387)
  })

function support(a: Art, near: boolean) {
  a.box(0xc7b7a2, 0, 0.45, 0, 1.612, 0.9, 1.64)
  a.box(concrete, 0, 0.948, 0, 2.12, 0.111, 3.18)
  if (near) {
    a.box(0xa59481, 0, 0.873, 0, 1.73, 0.029, 2.24)
    a.box(concrete, 0, 0.053, 0, 1.83, 0.111, 1.85)
    for (const s of both) a.box(0xb1a492, s * 0.809, 0.45, 0, 0.02, 0.857, 0.833)
  }
}

export const trainGeo = (it: Item, lod: RailLod) => {
  const n = trainCar(it),
    variant = trainPaint(it)
  const reversed = 'reversed' in it && !!it.reversed
  const end = n === 0 ? (reversed ? 'b' : 'a') : n === 5 ? (reversed ? 'a' : 'b') : 'm'
  return cached('car' + lod + end + variant, (a) => coach(a, end !== 'm', variant, end === 'b', lod))
}
export const beamGeo = (lod: RailLod) => cached('beam' + lod, (a) => viaduct(a, lod))
export const pierGeo = (near: boolean) => cached('support' + near, (a) => support(a, near))
export const beamScale = (s: number) => (s + 0.33) / beamLength

// Coloured inlays, oblique light reflections and a ticketing diagram are
// visible from the pavement, before the player reaches the first step.
function directory(a: Art, x: number, side: number) {
  const z = 2.181 * side
  a.box(ink, x, 1.676, z, 1.344, 1.624, 0.094)
  a.box(0xf5f3cf, x, 1.678, z, 1.258, 1.546, 0.122)
  a.box(0x266277, x, 2.274, z, 1.223, 0.306, 0.144)
  a.box(gold, x - 0.426, 2.273, z, 0.219, 0.168, 0.163)
  for (const [color, offset, tilt] of [
    [red, -0.32, -0.45],
    [mint, 0.05, 0.31],
    [0x344b8c, 0.29, 0.95],
  ]) {
    a.box(color, x, 1.512 + offset, z, 0.913, 0.064, 0.138, 0, tilt)
    a.box(color, x + 0.352, 1.513 + offset + Math.sin(tilt) * 0.362, z, 0.108, 0.109, 0.141)
  }
}
function stairs(a: Art, wide: boolean) {
  const w = wide ? 9.24 : 4.57
  const x = wide ? 4.738 : 0
  a.box(0xd5c8af, x, 0.116, 0, 9.9, 0.23, w + 0.55)
  a.box(steel, x, 0.22, 0, 9.44, 0.105, w)
  a.box(ink, x - 1.194, 0.28, 0, 6.97, 0.13, w - 0.14)
  a.box(0xf3e6ce, x + 3.78, 0.377, 0, 2.28, 0.32, w - 0.09)
  a.box(gold, x + 3.51, 0.543, 0, 0.326, 0.036, w - 0.312)
  a.box(gold, x + 4.162, 0.544, 0, 1.49, 0.042, 0.349)
  a.box(concrete, x + 4.916, 0.164, 0, 0.11, 0.32, w - 0.121)
  for (let i = 0; i < 9; i++) {
    a.box(i % 2 ? 0x818993 : 0xabbaba, x + 2.5 - i * 0.325, 0.515 - i * 0.02, 0, 0.329, 0.039, w - 0.18)
    a.box(0xf7c546, x + 2.656 - i * 0.325, 0.528 - i * 0.02, 0, 0.036, 0.024, w - 0.16)
  }
  for (const z of wide ? [1.827, -1.827, 4.341, -4.341] : [0, w * 0.47, -w * 0.47]) {
    a.box(0x6cabb0, x + 1.71, 0.802, z, 3.65, 0.789, 0.13, 0, 0.192)
    a.box(ink, x + 1.651, 1.251, z, 3.774, 0.141, 0.157, 0, 0.192)
    a.box(steel, x + 3.41, 0.995, z, 0.128, 0.988, 0.155)
    for (let i = 0; i < 3; i++) a.box(steel, x + 0.303 + i * 1.014, 0.762 + i * 0.098, z, 0.091, 0.802, 0.155)
  }
}

function pediment(a: Art) {
  // Narrow ribbed shell taken around the end cornice. The top follows
  // the three bays of the surviving John Little-inspired façade.
  const trim = 0xece7d6,
    stone = 0xf6f3e4
  for (const side of both) {
    a.box(0xa69883, side * 9.342, 4.31, 0, 0.59, 0.345, 9.98)
    a.box(stone, side * 9.337, 4.46, 0, 0.667, 0.219, 10.06)
    a.box(trim, side * 9.337, 5.159, 0, 0.372, 1.216, 9.763)
    a.box(stone, side * 9.377, 5.154, 0, 0.418, 0.749, 9.82)
    for (const sign of both) {
      a.box(stone, side * 9.25, 5.899, sign * 3.12, 0.547, 0.847, 3.029, 0, 0, sign * 0.313)
      a.box(0xc7bda7, side * 9.25, 6.24, sign * 3.12, 0.568, 0.18, 3.12, 0, 0, sign * 0.313)
      a.box(ivory, side * 9.25, 6.329, sign * 3.12, 0.573, 0.159, 3.22, 0, 0, sign * 0.313)
      a.box(stone, side * 9.22, 6.57, sign * 0.98, 0.529, 0.8, 2.03, 0, 0, sign * 0.32)
      a.box(0xc9bfac, side * 9.22, 6.935, sign * 0.98, 0.541, 0.181, 2.066, 0, 0, sign * 0.32)
      a.box(ivory, side * 9.22, 7.039, sign * 0.98, 0.584, 0.159, 2.122, 0, 0, sign * 0.32)
      for (const z of [1.894, 4.492]) {
        const h = z < 2 ? 6.987 : 6.065
        a.box(stone, side * 9.32, (h + 4.33) / 2, z * sign, 0.515, h - 4.33, 0.386)
        a.box(0xc5b9a3, side * 9.32, h - 0.349, z * sign, 0.561, 0.113, 0.498)
        a.box(ivory, side * 9.32, h - 0.249, z * sign, 0.604, 0.125, 0.543)
        a.sphere(trim, side * 9.32, h - 0.1, z * sign, 0.437, 0.439, 0.455)
      }
    }
    a.box(0xeae6d8, side * 9.335, 6.068, 0, 0.496, 1.307, 3.724)
    a.box(0xd8d0c0, side * 9.358, 6.613, 0, 0.529, 0.131, 3.865)
    a.box(stone, side * 9.358, 6.719, 0, 0.576, 0.15, 3.966)
    for (let j = -1; j <= 1; j++) {
      const z = 1.047 * j
      a.box(0xccbfa7, side * 9.563, 5.579, z, 0.137, 1.519, 0.833)
      a.box(stone, side * 9.607, 5.406, z, 0.121, 1.017, 0.718)
      a.add(roundel, 0xb5a992, side * 9.635, 6.153, z, 0.538, 0.079, 0.538, 0, half)
      a.box(stone, side * 9.682, 6.153, z, 0.057, 0.49, 0.081)
      a.box(stone, side * 9.682, 6.153, z, 0.057, 0.084, 0.484)
      a.box(0xe6e3d7, side * 9.672, 4.957, z, 0.102, 0.099, 0.778)
    }
  }
}

function heritageEntry(a: Art, lod: RailLod) {
  const close = lod === 'detail'
  const trim = 0xece7d6
  // The sightline goes down the stairs through three real openings.
  a.box(0xe9e4d9, 0, 4.113, 0, 18.53, 0.589, 9.356)
  a.box(0xf8f3df, 0, 4.507, 0, 19.368, 0.248, 10.15)
  a.box(0xb2ac98, 0, 4.736, 0, 18.11, 0.247, 9.33)
  a.box(0xf3ead7, 0, 4.949, 0, 16.6, 0.328, 8.63)
  a.box(0x3a5364, -2.67, 1.89, 0, 9.316, 3.787, 9.08)
  a.box(ink, 1.998, 1.694, 0, 0.352, 3.371, 7.73)
  if (close) {
    pediment(a)
    stairs(a, true)
    a.ground(0xe3d3bc, 0, 0.053, 0, 21.8, 13.8)
    a.ground(0xeac14d, 10.287, 0.058, 0, 1.135, 0.411)
    for (const z of [-3.21, 0, 3.21]) {
      a.box(0x356980, 2.232, 1.897, z, 0.073, 1.56, 1.21)
      a.box(0xffdb7a, 2.383, 2.723, z, 0.144, 0.349, 1.577)
      a.box(0xfffac0, 5.184, 3.725, z, 3.116, 0.221, 0.293)
    }
  } else a.box(0xe5ded6, 2.79, 0.232, 0, 13.662, 0.444, 9.921)
  for (const side of both) {
    a.box(0xeeeeec, side * 9.295, 4.039, 0, 0.535, 0.261, 10.03)
    a.box(trim, side * 9.223, 5.324, 0, 0.454, 0.78, 9.48)
    if (!close) {
      for (const z of both) a.box(trim, side * 9.223, 5.896, z * 2.33, 0.455, 1.089, 4.946, 0, 0, z * 0.268)
    }
    a.box(0x487080, side * 9.078, 3.432, 0, 0.169, 1.162, 8.994)
    a.box(ink, side * 9.42, 3.395, 0, 0.269, 0.91, 7.937)
    a.box(0xbdb4a3, side * 9.45, 3.924, 0, 0.419, 0.186, 8.027)
    for (const z of [-4.517, -1.861, 1.861, 4.517]) {
      a.box(trim, side * 9.137, 2.024, z, 0.592, 4.084, 0.483)
      if (close) {
        a.box(0xc7bba8, side * 9.376, 1.938, z, 0.105, 2.05, 0.358)
        a.box(0xf6f4e4, side * 9.424, 1.938, z, 0.09, 1.972, 0.292)
        a.box(ivory, side * 9.151, 0.441, z, 0.694, 0.91, 0.639)
        a.box(ivory, side * 9.151, 4.055, z, 0.713, 0.249, 0.651)
      }
    }
    a.box(glass, 0, 2.22, side * 4.48, 16.941, 3.015, 0.132)
    for (let j = -3; j <= 3; j++) {
      patch(a, j % 2 ? 0x447582 : 0x4c8793, j * 2.36, 2.37, 4.607, 2.124, 2.918, side)
      if (close) {
        a.box(ivory, j * 2.36, 0.779, 4.651 * side, 2.366, 0.879, 0.415)
        a.box(trim, j * 2.36 - 1.139, 2.041, 4.63 * side, 0.315, 4.113, 0.369)
        patch(a, 0x7fbbbc, j * 2.36, 2.811, 4.663, 2.133, 0.214, side)
        patch(a, snow, j * 2.36, 2.317, 4.673, 0.095, 3.087, side)
        patch(a, snow, j * 2.36, 2.995, 4.675, 2.191, 0.13, side)
      }
    }
    a.box(ivory, 0, 4.219, side * 4.74, 18.83, 0.269, 0.444)
    a.box(0xd6c9b0, 0, 4.52, side * 4.74, 18.52, 0.172, 0.301)
  }
}

// All four structures stay within the 10 by 5.5 m entrance footprint.
// The elevated louvres, terracotta walls and stairs are
// compact sections of the larger buildings.
function entranceStyle(it: Item) {
  if (colonial(it)) return 'heritage'
  if (it.id === 'mE:TE16:1') return 'havelock'
  if (railCode(it) === 'TE18') return 'maxwell'
  if (it.id === 'mE:EW16:8') return 'outram'
  return 'pavilion'
}
function signatureEntry(a: Art, style: string, lod: RailLod) {
  const close = lod === 'detail'
  if (close) {
    // Where the station is a freestanding entrance, carry the pavement
    // past the landing, with tactile tiles for the street approach.
    a.ground(0xd1bfa7, 0, 0.052, 0, 14.22, 9.04)
    for (let i = -8; i <= 8; i++) a.ground(i % 2 ? 0xe8d3b9 : 0xe8dcc8, i * 0.829, 0.055, 0, 0.814, 8.847)
    a.ground(0xfbd050, 5.988, 0.06, 0, 2.263, 0.366)
    a.ground(0xfbd050, 7.001, 0.061, 0, 0.188, 3.827)
  }
  a.box(0x5b626a, 0, 3.782, 0, 9.73, 0.78, 5.434)
  if (style === 'havelock') {
    a.box(0xad8c6f, -0.146, 4.279, 0, 9.142, 0.596, 4.594)
    a.box(0xe4b68c, -0.139, 3.928, 0, 9.215, 1.114, 4.932)
    a.box(0xd6b38d, -0.179, 4.532, 0, 9.224, 0.116, 5.078)
    a.box(0x794836, 0, 4.548, 0, 8.087, 0.133, 0.626)
    for (const side of both) {
      a.box(0x212422, 0, 3.99, side * 2.496, 7.95, 0.71, 0.089)
      if (close) {
        for (let i = -15; i <= 15; i++) a.box(0x764030, i * 0.249, 3.992, side * 2.551, 0.073, 0.729, 0.119)
        a.box(0xefd8af, -3.675, 1.604, side * 2.45, 1.312, 3.179, 0.331)
        for (const x of [-4.021, -3.539, -3.166]) a.box(0xc9a77b, x, 1.61, side * 2.628, 0.038, 3.132, 0.052)
      }
      a.box(0x323941, 0, 3.392, side * 2.634, 9.892, 0.129, 0.212)
    }
  } else if (style === 'maxwell') {
    a.box(0x9a5036, 0, 3.761, 0, 9.769, 0.655, 5.405)
    a.box(0xd8d5c8, -0.869, 4.019, 0, 7.76, 0.326, 4.947)
    a.box(0x61707b, -0.868, 4.352, 0, 7.812, 0.551, 4.834)
    if (close)
      for (const side of both)
        for (let i = 0; i < 4; i++)
          a.box(0xb4c5c7, -0.868, 4.136 + 0.132 * i, side * 2.445, 7.809, 0.054, 0.057)
    for (const side of both) {
      const length = side === 1 ? 7.231 : 3.291
      const mid = -4.647 + length / 2
      a.box(0x99402b, mid, 1.443, side * 2.417, length, 2.861, 0.293)
      a.box(0xcc6841, mid, 1.511, side * 2.267, length, 2.695, 0.104)
      if (close) {
        for (let i = 0; i < 8; i++) {
          const y = 0.372 + i * 0.324
          a.box(0xba5b3b, mid, y, side * 2.578, length, 0.302, 0.049)
          a.box(0xed8655, mid, y, side * 2.187, length, 0.305, 0.047)
        }
        for (let x = -4.639; x < mid + length / 2; x += 1.217)
          a.box(0x903d28, x, 1.54, side * 2.61, 0.029, 2.612, 0.023)
      }
      a.box(0xbb603b, 4.547, 1.454, side * 2.395, 0.55, 2.889, 0.536)
    }
    a.box(0xd26742, -4.39, 1.733, 0, 0.427, 3.399, 5.31)
    a.box(ink, -4.159, 1.581, 0, 0.092, 2.761, 3.972)
  } else {
    a.box(0xf8f0e4, 0, 3.877, 0, 9.829, 0.858, 5.409)
    a.box(0xbbc4cb, 0, 4.339, 0, 9.657, 0.126, 5.288)
    for (const side of both) {
      a.box(0xc98254, -2.988, 1.496, side * 2.403, 3.356, 2.849, 0.446)
      a.box(0xffd1a9, -3.505, 1.481, side * 2.643, 1.601, 2.737, 0.051)
      a.box(0xf4ba80, 4.536, 1.568, side * 2.323, 0.481, 3.09, 0.59)
      if (close) {
        for (let x = -4; x <= 4; x++) a.box(0xcbc4ba, x, 3.886, side * 2.713, 0.038, 0.819, 0.014)
        for (let i = 0; i < 7; i++)
          a.box(0xdc9765, -2.991, 0.352 + 0.395 * i, side * 2.679, 3.321, 0.021, 0.017)
        a.box(0x5a3727, -1.092, 1.275, side * 2.604, 0.091, 2.521, 0.092)
        for (let j = 0; j < 8; j++)
          a.sphere(
            j % 2 ? 0x58a257 : 0x2d8b4b,
            -1.092 + 0.066 * Math.sin(j * 1.811),
            0.321 + j * 0.322,
            side * 2.592,
            0.361,
            0.532,
            0.239,
          )
      }
    }
    a.box(0x63727e, -1.853, 4.466, 0, 2.546, 0.368, 1.988)
  }
}

function entry(a: Art, line: string, style: string, lod: RailLod) {
  const close = lod === 'detail'
  const accent = mrtColours[line] || mint
  if (style === 'heritage') return heritageEntry(a, lod)
  if (lod === 'far') {
    a.box(0x4d8692, -0.84, 1.584, 0, 7.988, 3.117, 4.993)
    a.box(ink, 0, 3.138, 0, 9.723, 0.719, 5.328)
    a.box(accent, 0, 3.71, 0, 9.873, 0.614, 5.462)
    a.box(silver, 0, 4.049, 0, 9.515, 0.164, 5.291)
    for (const z of both) a.box(0xe8e7d6, 4.479, 1.612, z * 2.314, 0.365, 3.221, 0.382)
    return
  }
  if (close) stairs(a, false)
  else a.box(0xc9c7bd, 0, 0.219, 0, 9.53, 0.434, 4.91)
  a.box(0x3d798c, -4.55, 1.61, 0, 0.22, 3.08, 4.74)
  a.box(ink, -4.4, 1.55, 0, 0.14, 2.85, 3.81)
  a.box(accent, 0, 3.68, 0, 9.63, 0.33, 5.36)
  a.box(ivory, 0, 3.461, 0, 9.81, 0.143, 5.39)
  a.box(0x6aaeba, 0, 4.0, 0, 9.33, 0.194, 5.17)
  for (const side of both) {
    a.box(0x31758c, -1.03, 1.912, side * 2.375, 7.37, 2.71, 0.192)
    a.box(silver, -1.02, 0.373, side * 2.44, 7.6, 0.65, 0.17)
    a.box(ink, 0, 3.13, side * 2.541, 9.66, 0.476, 0.222)
    a.box(accent, 0, 3.47, side * 2.553, 9.72, 0.132, 0.224)
    a.box(ink, side * 4.731, 3.124, 0, 0.247, 0.624, 4.72)
    a.box(accent, side * 4.818, 3.41, 0, 0.12, 0.121, 4.89)
    for (const x of [-4.52, 2.55, 4.49]) a.box(0xccccbc, x, 1.762, side * 2.355, 0.247, 3.578, 0.29)
    if (close) {
      for (let j = -4; j <= 2; j++) {
        const x = -0.08 + j * 1.08
        a.box(0x66a2aa, x + 0.339, 1.809, 2.481 * side, 0.933, 2.191, 0.063)
        a.box(silver, x - 0.154, 1.731, 2.506 * side, 0.083, 2.24, 0.09)
        a.box(0x8bd5da, x + 0.337, 2.261, 2.521 * side, 0.87, 0.202, 0.035)
      }
      a.box(0xffe2a2, 0, 3.318, side * 1.84, 8.9, 0.076, 0.209)
      a.box(accent, 4.492, 1.29, side * 2.358, 0.294, 0.73, 0.32)
      a.box(0x384860, -4.84, 1.51, side * 1.62, 0.314, 3.2, 0.429)
    }
    if (style !== 'pavilion') continue
    for (let j = -3; j <= 3; j++)
      a.box(silver, 1.33 * j, 4.126, side * 1.229, 0.094, 0.126, 2.57, 0, 0, -side * 0.078)
  }
  if (style === 'pavilion') a.box(ink, 0, 4.247, 0, 9.47, 0.106, 0.122)
  else signatureEntry(a, style, lod)
  if (close) {
    directory(a, -0.612, 1)
    a.box(ink, -1.18, 2.658, 0, 0.113, 0.372, 2.149)
    for (const side of both) {
      a.box(steel, -1.18, 3.143, 0.737 * side, 0.071, 0.721, 0.036)
      a.box(gold, -1.112, 2.666, 0.744 * side, 0.049, 0.137, 0.098)
      for (let j = 0; j < 2; j++) a.box(ivory, -1.107, 2.591 + j * 0.139, 0.423 * side, 0.028, 0.036, 0.338)
    }
  }
}
const colours: Record<string, number> = {
  EW18: 0xef8596,
  EW19: 0x54afd8,
  EW20: 0xe2a96a,
  EW21: 0x66b78f,
  EW22: 0x67a7be,
  EW23: 0xf8ca73,
  NS1: 0xd53439,
  NS9: 0x53adae,
  NS12: 0x4db994,
  CG1: 0x84adb7,
  EW30: 0x25658e,
}
function spanRoof(
  a: Art,
  colour: number,
  w: number,
  y: number,
  high: number,
  modern: boolean,
  close: boolean,
) {
  const n = close ? 12 : 6
  const z0 = w * 0.49
  const height = (z: number) => y + high * (1 - (z * z) / z0 / z0)
  for (let i = 0; i < n; i++) {
    const l = z0 * ((i * 2) / n - 1),
      r = z0 * (((i + 1) * 2) / n - 1)
    const bend = Math.atan2(height(l) - height(r), r - l)
    const len = Math.hypot(height(l) - height(r), r - l)
    a.box(
      modern ? (i % 3 === 1 ? 0xa3d8de : 0x68afba) : i % 2 ? 0xeeefe5 : 0xe0ebec,
      0,
      (height(l) + height(r)) / 2,
      (l + r) / 2,
      145,
      0.411,
      len + 0.056,
      0,
      0,
      bend,
    )
    for (const sign of both)
      a.box(
        colour,
        sign * 72.6,
        (height(l) + height(r)) / 2,
        (l + r) / 2,
        0.33,
        0.651,
        len + 0.077,
        0,
        0,
        bend,
      )
    if (close)
      for (let x = -66; x <= 66; x += 12)
        a.box(
          modern ? 0xeff3df : 0xbec3b9,
          x,
          (height(l) + height(r)) / 2 + 0.244,
          (l + r) / 2,
          0.191,
          0.152,
          len + 0.068,
          0,
          0,
          bend,
        )
  }
}
function concourse(a: Art, code: string, accent: number, lod: RailLod) {
  const [x, z, L, W] = lobby(code)
  a.box(steel, x, 3.169, z, L, 6.338, W)
  if (lod === 'far') return
  a.box(0xd1c9ad, x, 0.17, z, L + 1, 0.34, W + 0.8)
  a.box(glass, x, 2.987, z, L + 0.074, 4.21, W + 0.049)
  a.box(accent, x, 4.251, z, L + 0.35, 0.796, W + 0.29)
  a.box(ivory, x, 4.89, z, L + 1.46, 0.417, W + 1.69)
  if (lod !== 'detail') return
  const bays = 12
  for (const s of both) {
    const face = z + (s * W) / 2
    for (let k = 0; k <= bays; k++) {
      const px = x + (k / bays - 0.5) * (L - 0.663)
      a.box(0xe0d8bd, px, 2.289, face, 0.562, 4.623, 0.58)
      a.box(accent, px, 0.68, face, 0.598, 1.307, 0.641)
      if (k === bays) continue
      const mid = px + (0.5 * L) / bays
      a.box(0x1b394a, mid, 2.06, face + s * 0.06, L / bays - 0.713, 3.43, 0.054)
      if (k >= 4 && k <= 7) {
        for (const j of [-1, 0, 1]) {
          a.box(silver, mid + j * 1.23, 0.875, face + s * 0.23, 0.339, 1.033, 0.468)
          a.box(0x54bd96, mid + j * 1.23, 1.387, face + s * 0.25, 0.31, 0.071, 0.44)
          a.box(steel, mid + j * 1.23, 0.816, face + s * 0.46, 0.11, 0.416, 0.128)
        }
      } else {
        const h = [0x7aa8b6, 0x467291, 0x6c9697][k % 3]
        a.box(h, mid, 2.147, face + s * 0.104, L / bays - 0.95, 2.46, 0.04)
        a.box(0x99b8b9, mid, 2.885, face + s * 0.132, L / bays - 1.025, 0.451, 0.04)
        for (const dx of [-1, 1])
          a.box(steel, mid + ((dx * L) / bays) * 0.29, 2.154, face + s * 0.15, 0.1, 2.69, 0.104)
      }
    }
    a.box(0x1a3b47, x, 4.21, face + s * 0.32, 9.72, 1.22, 0.286)
    a.box(gold, x, 0.369, face + s * 0.088, 12, 0.09, 0.62)
  }
}
function hall(a: Art, it: Item, lod: RailLod) {
  const code = railCode(it),
    w = code === 'CG1' ? 23 : mrtBounds(it).width
  const accent = colours[code] || mrtColours[code.slice(0, 2)] || teal
  concourse(a, code, accent, lod)
  const extra = deckRise(code)
  if (extra) {
    // Leave the entrance and its platform code at eye level. A reinforced
    // core carries the upper hall and the taller, arched roof over the road.
    const [x, z, L, W] = lobby(code)
    a.box(steel, x, 6.29 + extra / 2, z, L - 0.05, extra + 0.21, W - 0.13)
    a.box(concrete, x, 5.84 + extra, z, L + 0.86, 0.63, W + 1.45)
    for (const side of both) {
      const face = z + side * W * 0.5
      a.box(glass, x, 5.74 + extra * 0.5, face, L - 0.58, extra - 0.49, 0.16)
      a.box(accent, x, 6.05 + extra * 0.5, face + side * 0.114, L, 0.32, 0.12)
      if (lod === 'detail')
        for (let j = 0; j <= 10; j++) {
          const dx = x + (j * 0.1 - 0.5) * (L - 0.5)
          a.box(ivory, dx, 5.72 + extra * 0.5, face + side * 0.19, 0.49, extra + 0.26, 0.41)
        }
    }
    const start = a.p.length
    platformHall(a, code, lod, w, accent)
    for (let n = start + 1; n < a.p.length; n += 3) a.p[n] += extra
    return
  }
  platformHall(a, code, lod, w, accent)
}
function platformHall(a: Art, code: string, lod: RailLod, w: number, accent: number) {
  const thin = code === 'EW30',
    y = thin ? 24.5 : 16.9
  const close = lod === 'detail',
    far = lod === 'far'
  const curved = [
    'EW1',
    'EW2',
    'EW3',
    'EW4',
    'EW5',
    'EW6',
    'EW7',
    'EW8',
    'EW9',
    'EW10',
    'NS9',
    'EW22',
    'NS12',
    'EW30',
    'EW31',
    'EW32',
    'EW33',
  ].includes(code)
  const sky = code === 'EW22' || code === 'NS12'
  // Platforms sit 1.1 m above the rail head, with clear routes for the
  // trains. Support girders are lower to leave room for each viaduct.
  a.box(concrete, 0, 7.046, 0, 144.5, 1.099, w - 0.87)
  a.box(accent, 0, 7.705, 0, 145.41, 0.37, w - 0.264)
  a.box(silver, 0, 8.0, 0, 142.15, 0.26, w - 0.94)
  if (far) {
    a.box(0x5c818c, 0, 8.09, 0, 140, 0.725, w - 1.3)
    a.box(accent, 0, y - 0.38, 0, 146, 1.24, w - 0.32)
    a.box(0xf7f2dc, 0, y + 0.69, 0, 143, 0.912, w - 0.84)
    for (let x = -66; x <= 66; x += 33) a.box(0x929994, x, (y + 8) * 0.5, 0, 1.74, y - 8, 4.93)
    return
  }
  // Local offsets for the three interchange halls and side platforms.
  const decks =
    code === 'NS1'
      ? [
          [-15.5, 10.8],
          [0, 10.8],
          [15.8, 11.71],
        ]
      : code === 'NS16'
        ? [
            [-7.31, 10.3],
            [6.92, 9.99],
          ]
        : code === 'EW4'
          ? [
              [-12.412, 6.33],
              [0.414, 9.124],
              [12.54, 6.45],
            ]
          : thin
            ? [
                [2.15, 6.482],
                [-2.16, 6.482, 7.6],
              ]
            : sky
              ? [
                  [-7.03, 4.732],
                  [7.03, 4.732],
                ]
              : [[0, code === 'CG1' ? 8.082 : 9.93]]
  for (const [z, width, lift = 0] of decks) {
    a.box(steel, 0, 9.52 + lift, z, 135, 3.099, width - 0.63)
    a.box(concrete, 0, 11.322 + lift, z, 138, 0.49, width)
    for (const sign of both) {
      const edge = z + sign * (width / 2 - 0.16)
      a.box(gold, 0, 11.59 + lift, edge, 137.8, 0.074, 0.295)
      a.box(glass, 0, 12.158 + lift, edge, 137.9, 1.095, 0.061)
      a.box(silver, 0, 12.712 + lift, edge, 137.9, 0.103, 0.087)
      if (close)
        for (let x = -66; x <= 66; x += 5.48) a.box(0xbddde5, x, 12.143 + lift, edge, 0.158, 1.109, 0.109)
    }
    if (close)
      for (let x = -55; x <= 55; x += 22) {
        a.box(steel, x, 13.798 + lift, z, 0.422, 4.405, 0.422)
        a.box(0x928574, x, 12.07 + lift, z, 2.45, 0.44, 1.009)
        a.box(gold, x, 12.312 + lift, z, 2.39, 0.13, 1.101)
      }
  }
  for (const side of both) {
    a.box(silver, 0, 9.262, side * (w / 2 - 0.268), 143.35, 2.19, 0.328)
    a.box(accent, 0, 9.775, side * (w / 2 - 0.285), 143.37, 0.454, 0.552)
    a.box(ink, 0, 8.768, side * (w / 2 - 0.157), 13.3, 1.32, 0.291)
    a.box(accent, 0, y - 0.54, side * (w / 2 - 0.426), 144.8, 0.954, 0.741)
    a.box(snow, 0, y - 0.014, side * (w / 2 - 0.354), 145.1, 0.15, 0.608)
    for (let x = -66; x <= 66; x += close ? 11 : 33) {
      a.box(code === 'NS1' ? accent : snow, x, (y + 8) / 2, side * (w / 2 - 0.464), 0.495, y - 8, 0.508)
      if (sky) {
        a.box(snow, x + 2.35, 13.221, side * (w / 2 - 0.437), 0.328, 8.53, 0.338, 0, -0.56)
        a.box(snow, x - 2.35, 13.221, side * (w / 2 - 0.437), 0.328, 8.53, 0.338, 0, 0.56)
      }
      if (close && code === 'NS1' && x < 66) {
        a.box(accent, x + 5.5, 14.911, side * (w / 2 - 0.393), 11.427, 0.196, 0.214, 0, 0.28)
        a.box(accent, x + 5.5, 14.911, side * (w / 2 - 0.393), 11.427, 0.196, 0.214, 0, -0.28)
      }
    }
    if (close) {
      a.box(0xfff4d3, 0, y - 0.557, side * (w / 2 - 0.423), 143, 0.057, 0.798)
      for (let j = 0; j < 3; j++)
        a.box(0x84918d, 0, 9.926 - 0.357 * j, side * (w / 2 - 0.095), 141, 0.118, 0.125)
    }
  }
  if (curved) {
    spanRoof(a, accent, w, y, sky ? 3.337 : 2.814, sky, close)
  } else if (code === 'CG1') {
    // Expo's blade canopy and flying saucer ticket-hall roof.
    const n = close ? 16 : 8
    for (let k = 0; k < n; k++) {
      const sweep = (u: number) => 3.6 * (1 - (u / 67) ** 2)
      const a1 = -67 + (k * 134) / n,
        b = a1 + 134 / n
      const h1 = sweep(a1),
        h2 = sweep(b),
        delta = Math.atan2(h2 - h1, b - a1)
      a.box(
        k % 2 ? snow : silver,
        (a1 + b) / 2,
        y + (h1 + h2) / 2,
        0,
        Math.hypot(b - a1, h2 - h1) + 0.09,
        0.66,
        w * (0.63 + (0.37 * (h1 + h2)) / 7.2),
        0,
        delta,
      )
    }
    a.cyl(steel, -48, y + 0.77, 0, 39.82, 0.7)
    a.cyl(silver, -48, y + 1.17, 0, 39.71, 0.31)
    a.cyl(snow, -48, y + 1.43, 0, 33.65, 0.31)
    a.cyl(0x99cad4, -48, y + 1.72, 0, 11.23, 0.29)
  } else {
    a.box(0xeaeadd, 0, y + 0.177, 0, 145.9, 0.42, w - 0.083)
    a.box(accent, 0, y + 0.442, 0, 145.34, 0.23, w - 0.49)
    a.box(snow, 0, y + 0.56, 0, 144.501, 0.161, w - 1.521)
    if (close) {
      for (let x = -65; x <= 65; x += 6.5) a.box(silver, x, y + 0.66, 0, 0.156, 0.086, w - 0.776)
      for (const side of both) {
        a.box(0xacc9c9, 0, y + 0.781, side * 1.761, 133, 0.449, 2.99)
        for (let x = -54; x <= 54; x += 27) a.box(steel, x, y + 1.041, side * 1.761, 5.64, 0.197, 2.48)
      }
    }
  }
}
export const stationGeo = (it: Item, lod: RailLod) => {
  const code = railCode(it),
    style = entranceStyle(it)
  return it.k === -6
    ? cached('station' + code + lod, (a) => hall(a, it, lod))
    : cached('entrance' + style + code.slice(0, 2) + lod, (a) => entry(a, code.slice(0, 2), style, lod))
}

type Face = [x: number, y: number, z: number, w: number, h: number, yaw: number]
// Each near station has one route plate texture. The same text strip is
// shared by both approaches so a passing player can read the station name.
export function wayfinding(it: Item) {
  if (typeof document === 'undefined') return
  const key = railCode(it)
  const station = mrtNames[key]
  if (!station) return
  const [title, all] = station
  const tags = all.filter((t) => mrtColours[t.slice(0, 2)])
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#173950'
  ctx.fillRect(0, 0, 1024, 128)
  const exit = it.k === -5 ? it.id.split(':')[2] : undefined
  const tw = tags.length > 1 ? 133 : 177
  let left = 18
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  for (const code of tags) {
    const colour = mrtColours[code.slice(0, 2)]
    ctx.fillStyle = '#' + colour.toString(16).padStart(6, '0')
    ctx.beginPath()
    ctx.roundRect(left, 19, tw, 90, 26)
    ctx.fill()
    ctx.font = '900 59px "Nunito", sans-serif'
    ctx.fillStyle = code.startsWith('CC') ? '#263a45' : '#ffffff'
    ctx.fillText(code, left + tw / 2, 66, tw - 17)
    left += tw + 6
  }
  const right = exit ? 881 : 1003
  ctx.fillStyle = '#fffdfa'
  ctx.font = '900 75px "Nunito", sans-serif'
  ctx.fillText(title, (left + right) / 2, 66, right - left - 22)
  if (exit) {
    ctx.fillStyle = '#ffd54d'
    ctx.beginPath()
    ctx.roundRect(895, 13, 115, 102, 16)
    ctx.fill()
    ctx.fillStyle = '#172e40'
    ctx.font = '900 58px "Nunito", sans-serif'
    ctx.fillText(exit, 953, 67, 92)
  }
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  const material = new T.MeshBasicMaterial({ map: tex })
  const a = new Art()
  const uv: number[] = []
  const quads: Face[] = []
  for (const sign of both) {
    if (it.k === -6) {
      const w = key === 'CG1' ? 23 : mrtBounds(it).width
      const [x, z, , depth] = lobby(key)
      quads.push([0, 8.77 + deckRise(key), sign * (w / 2 + 0.02), 12.95, 1.24, sign > 0 ? 0 : Math.PI])
      quads.push([x, 4.21, z + sign * (depth / 2 + 0.48), 9.22, 1.11, sign > 0 ? 0 : Math.PI])
    } else if (colonial(it)) {
      quads.push([sign * 9.576, 3.395, 0, 7.61, 0.775, half * sign])
    } else {
      quads.push([sign * 4.869, 3.124, 0, 4.687, 0.577, half * sign])
      quads.push([1.471, 3.13, sign * 2.665, 4.36, 0.413, sign > 0 ? 0 : Math.PI])
    }
  }
  for (const [x, y, z, w, h, yaw] of quads) {
    a.add(plane, 0xffffff, x, y, z, w, h, 1, yaw)
    uv.push(0, 1, 1, 1, 0, 0, 1, 0)
  }
  const geo = a.geo()
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  const mesh = new T.Mesh(geo, material)
  return mesh
}

/** Local, centred, yaw-free model. Live versions use metres. The collectible
 * version fits a unit span, with the base tangent to a spherical surface. */
export function mrtModel(it: Item, lod: RailLod = 'detail') {
  const root = new T.Group()
  root.name = it.name
  const g = it.k === -8 ? trainGeo(it, lod) : it.k === -7 ? beamGeo(lod) : stationGeo(it, lod)
  const mesh = new T.Mesh(g, mat)
  mesh.castShadow = lod === 'detail'
  mesh.receiveShadow = true
  root.add(mesh)
  if (it.k === -7) {
    mesh.scale.x = beamScale(it.s)
    mesh.position.y = lod === 'sticker' ? 5.76 : 10.5
    const pier = new T.Mesh(pierGeo(false), mat)
    pier.scale.y = mesh.position.y - 2.184
    root.add(pier)
  } else if (it.k >= -6 && lod === 'detail') {
    const signs = wayfinding(it)
    if (signs) root.add(signs)
  }
  if (lod === 'sticker') {
    root.scale.setScalar(1 / it.s)
    // Chunky wheels and eaves read clearly as the attached model turns.
    if (it.k === -8) mesh.scale.set(1, 1.44, 1.23)
    if (it.k === -6) mesh.scale.set(1, 1.49, 1.17)
  }
  return root
}
