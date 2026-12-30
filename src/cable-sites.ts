import * as T from 'three'
import type { CivicLandmark } from './civic'
import { Batch } from './landmarks'
import { stencil } from './stencil'
import type { Pt } from './geo'
import { cableLines, cabinNames, type Support } from './ropeway'

type V = [number, number, number]
const ink = 0x172e45,
  navy = 0x1f4765,
  glint = 0x80daef,
  sky = 0x439bc4,
  glass = 0x275a78,
  slate = 0x49728a,
  chrome = 0xcfdfeb,
  white = 0xfffcf1,
  yellow = 0xffcc24,
  orange = 0xed6629,
  red = 0xd83a43,
  lime = 0x99cc37
const signs = [-1, 1]
export const carStories = [
  'Look for the angled hanger and bright yellow panels crossing the harbour between Mount Faber and Sentosa.',
  'The round chrome SkyOrb cabins made their debut in 2024 on the Mount Faber Line. Look down through the glass floor!',
  'The shorter Sentosa Line links Sensoryscape, Imbiah Lookout and Siloso Point. Change lines on the hill above the sea.',
]

function regular(b: Batch, paint: number, far: boolean) {
  const loop = (y: number, r: number): V[] => [
    [-0.83 * r, y, -r],
    [0.83 * r, y, -r],
    [1.12 * r, y, -0.66 * r],
    [1.12 * r, y, 0.66 * r],
    [0.83 * r, y, r],
    [-0.83 * r, y, r],
    [-1.12 * r, y, 0.66 * r],
    [-1.12 * r, y, -0.66 * r],
  ]
  const levels = [
    [0, 0.86, ink],
    [0.14, 0.91, paint],
    [0.25, 0.96, navy],
    [0.82, 1.08, paint],
    [0.99, 1.115, ink],
    [1.12, 1.11, glass],
    [1.98, 1.11, navy],
    [2.35, 1.04, ink],
    [2.48, 0.99, paint],
    [2.6, 0.91, chrome],
    [2.65, 0.82, ink],
  ]
  b.cap(loop(0, 0.86).reverse(), ink)
  for (let i = 1; i < levels.length; i++) {
    const [y, r, c] = levels[i - 1],
      [t, v] = levels[i]
    b.skin(loop(y, r), loop(t, v), c === glass ? [glass, slate, ink, glass] : c)
  }
  b.cap(loop(2.65, 0.82), ink)
  if (far) return
  for (const s of signs) {
    for (const k of signs) {
      b.rod([0.89 * k, 0.76, 1.074 * s], [0.93 * k, 1.95, 1.11 * s], 0.053, paint, 5)
      b.rod([0.93 * k, 1.95, 1.11 * s], [0.825 * k, 2.49, 0.99 * s], 0.053, paint, 5)
      b.rod([0.756 * k, 0.14, 0.91 * s], [0.902 * k, 0.84, 1.09 * s], 0.067, paint, 5)
      b.box(1.25 * s, 1.03, 0.63 * k, 0.05, 1.03, 0.043, chrome)
      b.box(1.234 * s, 1.05, 0.33 * k, 0.056, 0.87, 0.46, glass)
    }
    b.box(1.26 * s, 0.82, 0, 0.043, 1.47, 0.055, ink)
    b.box(1.26 * s, 0.965, 0, 0.04, 0.047, 1.42, chrome)
    b.box(1.257 * s, 0.833, 0, 0.06, 0.109, 1.39, paint)
    b.box(0, 1.8, s * 1.114, 1.74, 0.087, 0.016, sky)
    b.box(0.355, 1.34, s * 1.116, 0.091, 0.274, 0.023, glint, -0.01)
    b.box(0.572, 1.5, s * 1.116, 0.058, 0.204, 0.023, glint, -0.01)
    b.box(0, 0.874, s * 1.098, 0.53, 0.069, 0.035, white)
    b.box(0, 2.62, s * 0.545, 1.14, 0.072, 0.126, slate)
  }
}

function skyOrb(b: Batch, far: boolean) {
  const n = far ? 10 : 18
  const slice = (x: number, r: number): V[] =>
    Array.from({ length: n }, (_, j) => {
      const angle = (j * 2 * Math.PI) / n
      return [x, 1.36 + r * Math.cos(angle), r * Math.sin(angle)]
    })
  for (const s of signs) {
    const rings = [
      [0, 1.36, glass],
      [0.59, 1.32, ink],
      [0.68, 1.312, chrome],
      [0.87, 1.252, slate],
      [1.14, 1.065, white],
      [1.156, 0.901, slate],
      [1.172, 0.812, ink],
      [1.18, 0.699, navy],
    ]
    for (let i = 1; i < rings.length; i++) {
      const [u, r, c] = rings[i - 1],
        [v, q] = rings[i]
      b.skin(slice(s * u, r), slice(s * v, q), c)
    }
    b.cap(slice(s * 1.18, 0.699), glass)
    if (far) continue
    b.rod([s * 1.195, 1.34, 0.15], [s * 1.195, 1.73, -0.136], 0.052, glint)
    b.rod([s * 1.195, 1.27, 0.39], [s * 1.195, 1.6, 0.149], 0.032, sky)
    b.box(0.01, 1.275, s * 1.35, 0.075, 1.09, 0.057, ink)
    b.box(0.01, 1.26, s * 1.351, 1.21, 0.06, 0.035, chrome)
    b.box(0, 0.66, s * 1.173, 1.19, 0.091, 0.046, ink)
    for (let j = 0; j < 6; j++) {
      const p = slice(s * 0.65, 1.33),
        k = j * 3
      b.rod(p[k], p[(k + 1) % n], 0.047, white, 4)
    }
  }
}

export function gondolaModel(idx: number, far = false, colour?: number) {
  const b = new Batch()
  if (idx === 1) skyOrb(b, far)
  else regular(b, colour ?? (idx === 0 ? yellow : lime), far)
  const hanger: V[] = [
    [0, 2.64, 0],
    [0, 2.92, 0],
    [0.22, 3.16, 0.63],
    [0.25, 3.52, 0.87],
    [0.25, 4.88, 0.44],
    [0, 5.28, 0.1],
  ]
  b.box(0, 2.64, 0, 0.7, 0.16, 0.79, slate)
  b.box(0, 5.19, 0, 0.29, 0.21, 1.23, ink)
  for (let i = 1; i < hanger.length; i++) b.rod(hanger[i - 1], hanger[i], 0.13, slate, 5)
  for (const s of signs) b.box(0, 5.06, s * 0.396, 0.43, 0.273, 0.37, far ? white : chrome)
  return b.build(cabinNames[idx])
}

const stations: Record<number, [string, string, string]> = {
  49671: [
    'Faber Peak',
    'FABER PEAK',
    'The Bells of Happiness at Mount Faber look out over Keppel Harbour. The first cable car line to Sentosa opened in 1974.',
  ],
  46860: [
    'HarbourFront',
    'HARBOURFRONT',
    'Ride straight through the opening high up in HarbourFront Tower Two. Watch the cabins meet above the city streets.',
  ],
  46962: [
    'Sentosa Station',
    'SENTOSA',
    'The Mount Faber Line finishes up on this ridge. Walk across to Imbiah Lookout for the Sentosa Line.',
  ],
  46991: [
    'Sensoryscape',
    'SENSORYSCAPE',
    'Leave the bright colours of Sensoryscape behind on the westbound climb to Imbiah.',
  ],
  46988: [
    'Imbiah Lookout',
    'IMBIAH LOOKOUT',
    'Two steep approaches meet at this hilltop stop. This is the transfer for the cable car back to Mount Faber.',
  ],
  45113: [
    'Siloso Point',
    'SILOSO POINT',
    'The last stop on the Sentosa Line sits by the western end of Siloso Beach, near Fort Siloso.',
  ],
}
function tower(b: Batch, a: Support, far: boolean) {
  const tall = a.name === undefined && a.line === 0,
    water = tall && a.index === 3
  const foot = water ? 8 : tall ? 5.2 : 2.14,
    half = cableLines[a.line].half,
    top = a.h - 8.2,
    cap = water ? 4.6 : 1.2
  const p = (s: number, k: number, y: number): V => {
    const w = foot + ((1.296 - foot) * (y - cap)) / (top - cap)
    return [w * s, y, w * k]
  }
  if (water) {
    b.drum(0, -0.6, 0, 13.38, 4.19, slate, 12, 12.3)
    b.drum(0, 3.49, 0, 12.46, 0.415, white)
    b.drum(0, 3.9, 0, 12.14, 0.7, 0x90adab)
    for (const s of signs) b.box(0, 3.44, s * 11.833, 6.06, 0.57, 0.76, red)
  } else b.box(0, 0, 0, foot * 2.41, cap, foot * 2.41, slate)
  if (far && !tall) b.drum(0, cap, 0, 1.6, top - cap, chrome, 5, 1.16)
  else {
    const n = far ? 3 : water ? 13 : tall ? 8 : 4
    for (const s of signs)
      for (const k of signs) {
        b.rod(p(s, k, cap), p(s, k, top), far ? 0.62 : water ? 0.44 : 0.32, white, 5)
        b.box(s * foot, cap - 0.085, k * foot, 1.49, 1.09, 1.49, chrome)
        for (let i = 0; i < n; i++) {
          const y = cap + ((top - cap) * i) / n,
            y1 = cap + ((top - cap) * (i + 1)) / n
          const v = p(s, k, y),
            w = p(k, -s, y),
            end = p(k, -s, y1)
          b.rod(v, w, far ? 0.35 : 0.22, chrome)
          b.rod(v, end, far ? 0.38 : 0.17, white)
          if (!far) b.rod(w, p(s, k, y1), 0.147, chrome)
        }
      }
  }
  b.box(0, top - 0.62, 0, half * 2 + 3.2, 0.78, 3.36, chrome)
  b.box(0, top + 0.15, 0, 3.02, 0.82, 3.38, slate)
  b.box(0, top + 0.96, 0, 1.04, 6.9, 1.92, white)
  const y = a.h - 2
  b.box(0, y + 0.92, 0, half * 2, 0.57, 1.29, chrome)
  for (const s of signs) {
    b.box(s * half, y + 0.87, 0, 0.84, 0.36, 5.35, ink)
    for (const k of signs) {
      b.box(s * half, y + 1.14, 2.11 * k, 1.14, 0.57, 1.48, yellow)
      if (!far)
        for (let i = 0; i < 3; i++)
          b.rod(
            [s * half - 0.52, y + 1.659, k * (1.5 + i * 0.6)],
            [s * half + 0.52, y + 1.659, k * (1.5 + i * 0.6)],
            0.31,
            slate,
            7,
          )
    }
  }
  // No steel crosses the cabin swept volume. Single-pole crossarm
  // climbs between the two lanes into the sheave support beam.
  b.box(0, y + 1.22, 0, 1.08, 0.77, 1.23, white)
}

function station(b: Batch, a: Support, far: boolean, ride: boolean) {
  const tall = a.block === 46860,
    faber = a.block === 49671,
    beach = a.block === 45113,
    imbiah = a.block === 46988
  const arr = a.ring!,
    portal = stations[a.block!][1]
  const m = Math.cos(a.angle),
    n = Math.sin(a.angle)
  const outline: Pt[] = []
  for (let i = 0; i < arr.length; i += 2) {
    const x = arr[i] - a.x,
      z = arr[i + 1] - a.z
    outline.push([m * x + n * z, m * z - n * x])
  }
  const faces = T.ShapeUtils.triangulateShape(
    outline.map(([x, z]) => new T.Vector2(x, z)),
    [],
  )
  const ring = (y: number): V[] => outline.map(([x, z]) => [x, y, z])
  const deck = a.h - 6.57
  const colour = tall ? navy : faber ? 0x47ada0 : beach ? 0xd15b42 : imbiah ? 0x158682 : 0xea9228
  const zc = a.block === 46962 ? -11 : 0
  const l = tall ? 52 : faber ? 29 : beach ? 38 : imbiah ? 26 : a.block === 46962 ? 46 : 21
  const hw = tall ? 14 : faber ? 9 : beach ? 9 : 8
  const clockwise =
    outline.reduce((acc, [x, z], i) => {
      const next = outline[(i + 1) % outline.length]
      return acc + x * next[1] - z * next[0]
    }, 0) > 0
  const plinth = ring(ride ? -4 : 0),
    land = ring(deck - 0.64),
    floor = ring(deck)
  b.skin(plinth, land, tall ? glass : [0xf3ead5, 0xdddfcb, 0xfffae7])
  b.skin(land, floor, white)
  for (const [i, j, k] of faces) {
    b.tri(floor[i], floor[j], floor[k], 0xd4dabf)
    if (!ride) b.tri(plinth[k], plinth[j], plinth[i], slate)
  }
  if (!far) {
    const floors = tall ? 12 : Math.max(1, Math.floor(deck / 3.44))
    const band = deck / floors
    for (let f = 0; f < floors; f++) {
      const y = f * band + band * 0.52
      for (let i = 0; i < outline.length; i++) {
        const [x, z] = outline[i],
          [u, v] = outline[(i + 1) % outline.length]
        const w = Math.hypot(u - x, v - z),
          angle = Math.atan2(v - z, u - x)
        if (w < 1.36) continue
        if (f === 0 && w > 12 && !ride) {
          // One louvred drop-off canopy along each long ground-floor face.
          const along = clockwise ? -1 : 1
          const frame = (u: number, y: number, v: number): V => [
            (x + u0) * 0.5 + along * (ca * u - sa * v),
            y,
            (z + v0) * 0.5 + along * (sa * u + ca * v),
          ]
          const ca = (u - x) / w,
            sa = (v - z) / w,
            u0 = u,
            v0 = v
          const panel = (
            r: number,
            y: number,
            d: number,
            width: number,
            h: number,
            depth: number,
            c: number,
          ) => {
            const [px, , pz] = frame(r, y, d)
            b.box(px, y, pz, width, h, depth, c, angle)
          }
          panel(0, 0, 0.133, 10.83, 2.95, 0.22, ink)
          for (const k of signs) {
            panel(1.13 * k, 0.03, 0.238, 2.12, 2.48, 0.09, sky)
            panel(k * 3.76, 0.21, 0.238, 2.79, 2.33, 0.092, glass)
            panel(k * 3.76, 1.88, 0.313, 2.79, 0.29, 0.048, glint)
            panel(k * 1.12, 1.07, 0.293, 2.11, 0.141, 0.035, white)
            panel(k * 4.59, 0.073, 0.43, 1.15, 0.59, 0.577, white)
            panel(k * 4.59, 0.624, 0.43, 1.08, 0.416, 0.542, lime)
            panel(k * 5.254, 0, 0.31, 0.29, 3, 0.456, chrome)
            panel(k * 0.117, 0.79, 0.352, 0.056, 0.724, 0.07, yellow)
          }
          panel(0, 2.65, 1.04, 11.34, 0.17, 1.98, chrome)
          panel(0, 2.79, 1.67, 11.43, 1.01, 0.82, colour)
          panel(0, 2.749, 2.055, 11.41, 0.099, 0.096, yellow)
          stencil(b, 'CABLE CAR', (r, s) => frame(r, 3.305 + s, 2.1), 6.52, 0.61, white)
          for (const k of signs) {
            panel(k * 4.639, 2.871, 2.093, 0.803, 0.801, 0.028, white)
            panel(k * 4.639, 3.015, 2.12, 0.544, 0.369, 0.038, ink)
            panel(k * 4.639, 3.066, 2.15, 0.462, 0.225, 0.038, glint)
            panel(k * 4.639, 3.372, 2.11, 0.069, 0.171, 0.038, ink)
            panel(k * 4.639, 3.538, 2.11, 0.624, 0.036, 0.038, ink)
          }
        }
        b.box(
          (x + u) / 2,
          y - band * 0.287,
          (z + v) / 2,
          w - 0.166,
          0.49 * band,
          0.21,
          tall ? (f < 5 ? navy : sky) : glass,
          angle,
        )
        b.box((x + u) / 2, y + 0.204 * band, (z + v) / 2, w, 0.2, 0.316, tall ? chrome : white, angle)
        const bays = Math.round(w / (tall ? 2.96 : 4.5))
        for (let j = 1; j < bays; j++)
          b.box(
            x + ((u - x) * j) / bays,
            y - band * 0.29,
            z + ((v - z) * j) / bays,
            0.21,
            0.517 * band,
            0.256,
            chrome,
            angle,
          )
      }
    }
  } else if (tall) {
    for (let i = 1; i <= 4; i++) b.skin(ring((deck * i) / 5), ring((deck * i) / 5 + 0.7), chrome)
  }
  const wall = tall ? 6.2 : 4.78
  for (const sign of signs) {
    const e = sign * hw
    // The station platforms have a continuous gap along the wire.
    b.box((sign * (hw + wall)) / 2, deck - 0.03, zc, hw - wall, 0.48, l, chrome)
    b.box(sign * (wall + 0.25), deck + 0.43, zc, 0.51, 0.127, l, yellow)
    b.box(sign * (hw - 0.58), deck + 0.42, zc, 1.06, 5.05, l, tall ? sky : glass)
    b.box(sign * (hw - 0.83), deck + 4.91, zc, 1.65, 1.05, l, colour)
    b.box((sign * (hw + wall)) / 2, deck + 6.26, zc, hw - wall + 0.58, 0.82, l + 1, white)
    b.box((sign * (hw + wall)) / 2, deck + 7, zc, hw - wall, 0.52, l, colour)
    if (tall) {
      b.box(sign * 10.22, a.h + 0.62, zc, 8.46, 5.8, 52.13, slate)
      b.box(sign * 10.22, a.h + 6.37, zc, 8.65, 1, 52.5, white)
      for (const f of [1.3, 4.19]) b.box(sign * 10.22, a.h + f, zc, 8.52, 1.92, 52.37, sky)
      for (const k of signs) b.drum(sign * 11, ride ? -2 : 0, k * 25.51, 1.93, ride ? 61 : 59, white, 8)
    }
    if (!far) {
      const sections = Math.round(l / 4.62)
      for (let j = 0; j <= sections; j++) {
        const z = zc - l * 0.5 + (l * j) / sections
        b.box(e, deck + 0.24, z, 0.64, 6.04, 0.63, white)
        b.box(sign * (wall + 0.44), deck + 0.39, z, 0.42, 5.98, 0.44, tall ? chrome : white)
        b.box(sign * (wall + 0.17), deck + 3.89, z, 0.47, 0.41, 0.49, yellow)
        b.rod([e, deck + 2.9, z], [sign * (wall + 0.4), deck + 6.16, z], 0.195, chrome, 4)
        if (j < sections && j % 2 === 0) {
          const zz = z + (l * 0.5) / sections
          b.box(sign * (wall + 1.62), deck + 0.5, zz, 1.05, 0.61, 1.39, white)
          b.orb(sign * (wall + 1.62), deck + 1.197, zz, 0.73, 0.78, 0.962, lime, 7, 3)
        }
      }
      for (const k of signs) {
        const z = zc + k * (l * 0.5 + 0.32)
        b.box((sign * (hw + wall)) / 2, deck + 4.78, z, hw - wall + 1.38, 1.53, 0.438, colour)
        // A split sign on the two station wings for the open-top camera.
        const word = portal.includes(' ') ? portal.split(' ')[k === sign ? 1 : 0] : portal
        stencil(
          b,
          word,
          (u, v) => [(sign * (hw + wall)) / 2 + k * u, deck + 5.535 + v, z + 0.228 * k],
          hw - wall + 0.8,
          Math.min(0.9, (hw - wall + 1) / word.length),
          white,
        )
      }
      const scale = (hw - wall) * 0.82
      const number = (a.line ? 'S' : 'M') + [1, 2, 3][a.s === 0 ? 0 : a.s === cableLines[a.line].end ? 2 : 1]
      b.box(e + sign * 0.43, deck + 2.7, zc, l * 0.37, 2.95, 0.33, colour, Math.PI * 0.5)
      stencil(b, portal, (u, v) => [e + sign * 0.61, deck + 4.188 + v, zc - sign * u], l * 0.338, 1.22, white)
      b.box((sign * (hw + wall)) / 2, deck + 7.5, zc - l * 0.24, scale, 0.19, scale, ink)
      stencil(
        b,
        number,
        (u, v) => [(sign * (hw + wall)) / 2 + u, deck + 7.709, zc - l * 0.24 - v],
        scale * 0.87,
        scale * 0.53,
        white,
      )
      if (!tall)
        for (let j = 0; j < 6; j++)
          b.box((sign * (hw + wall)) / 2, deck + 7.48, zc + l * 0.061 * j, scale, 0.14, 0.28, white)
    }
  }
  if (!ride) {
    const top = tall ? 57.4 : a.h + 1.44
    b.box(0, top, zc, hw * 2.16, tall ? 1.55 : 0.44, l + 1.19, white)
    b.box(0, top - 0.53, zc, hw * 2.13, 0.54, l + 0.96, colour)
    if (!tall) b.box(0, top + 0.36, zc, 8.3, 0.44, l - 0.64, glint)
    if (!far)
      for (const k of signs) {
        const z = zc + k * (l * 0.5 + 0.74)
        b.box(0, top - 1.16, z, hw * 1.53, 2.11, 0.27, colour)
        stencil(b, portal, (u, v) => [k * u, top - 0.12 + v, z + k * 0.159], hw * 1.33, 1.31, white)
      }
    if (tall) b.box(0, top - 4.14, zc, hw * 2 - 1.9, 4.24, l, sky)
  }
  if (faber) {
    // A pair of golden bells on the panoramic deck west of the station.
    b.drum(21, deck, 2, 6.4, 0.37, 0xc76844, 12)
    for (const s of signs) {
      b.box(21 + 3.66 * s, deck, 2, 0.57, 6, 0.6, ink)
      b.drum(21 + 1.59 * s, deck + 2.42, 2, 1.46, 1.01, yellow, 12, 1.02)
      b.orb(21 + 1.59 * s, deck + 3.46, 2, 1, 1.28, 0.99, yellow)
      b.drum(21 + 1.59 * s, deck + 4.57, 2, 0.23, 1.05, orange)
      b.orb(21 + 1.59 * s, deck + 2.39, 2, 0.34, 0.49, 0.34, red)
    }
    b.box(21, deck + 5.55, 2, 8.41, 0.57, 0.62, ink)
  }
}
export function cableSite(a: Support, far = false, ride = false) {
  const b = new Batch()
  if (a.block) station(b, a, far, ride)
  else tower(b, a, far)
  const group = b.build(a.title)
  const mesh = group.children[0] as T.Mesh
  mesh.geometry.rotateY(-a.angle)
  return group
}
export const cableSites: CivicLandmark[] = cableLines.flatMap((line) =>
  line.stops.map((a) => {
    const { x, z, h, block, ring } = a
    const detail = block ? stations[block] : undefined
    const points: Pt[] = []
    const width = a.line ? 2.6 : a.index === 3 ? 13.38 : 6.27
    if (ring) for (let j = 0; j < ring.length; j += 2) points.push([ring[j], ring[j + 1]])
    else
      for (let j = 0; j < 12; j++)
        points.push([x + Math.cos((Math.PI * j) / 6) * width, z + Math.sin((Math.PI * j) / 6) * width])
    const height = block === 46860 ? 59 : block ? h + 2 : h
    return {
      name: a.title,
      short: detail?.[0] ?? a.title,
      accent: a.line ? '#008277' : '#bf4b21',
      x,
      z,
      height,
      points,
      angle: a.angle - 0.52,
      replace: block ? [block] : [],
      radius: Math.max(...points.map(([u, v]) => Math.hypot(x - u, z - v))),
      size: a.size ?? h,
      make: () => cableSite(a),
      makeFar: () => cableSite(a, true),
      story:
        detail?.[2] ??
        (a.line
          ? 'A support on the Sentosa Line. Look up at the little guide wheels that support the moving ropes.'
          : a.index === 1
            ? 'The first mast between Faber Peak and the busy interchange below the hill.'
            : 'The tall mast on the harbour crossing carries two lines of cabins over the water.'),
    }
  }),
)
