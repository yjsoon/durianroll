import { Art, cream, gold, ink, red, white } from './art'
import { soffit, type VoidDeck, type Pier } from './void-deck'
import type { BufferGeometry } from 'three'

// Clip a horizontal segment against a slightly expanded oriented box,
// including the case where the lens itself is inside a column.
export function blocksEye(p: Pier, x: number, z: number, cx: number, cz: number, margin: number) {
  const c = Math.cos(p.a),
    s = Math.sin(p.a)
  const ox = (x - p.x) * c - (z - p.z) * s,
    oz = (x - p.x) * s + (z - p.z) * c
  const dx = (cx - x) * c - (cz - z) * s,
    dz = (cx - x) * s + (cz - z) * c
  const rx = p.w * 0.5 + margin,
    rz = p.d * 0.5 + margin
  let low = 0,
    high = 1
  if (Math.abs(dx) < 1e-8) {
    if (Math.abs(ox) > rx) return false
  } else {
    const first = (-rx - ox) / dx,
      last = (rx - ox) / dx
    low = Math.max(low, Math.min(first, last))
    high = Math.min(high, Math.max(first, last))
  }
  if (Math.abs(dz) < 1e-8) {
    if (Math.abs(oz) > rz) return false
  } else {
    const first = (-rz - oz) / dz,
      last = (rz - oz) / dz
    low = Math.max(low, Math.min(first, last))
    high = Math.min(high, Math.max(first, last))
  }
  return low <= high
}

type Section = { pier: Pier; first: number; last: number; saved?: Uint16Array | Uint32Array }
export class DeckView {
  private sections: Section[] = []
  private hidden = 0
  constructor(private offset: number) {}
  record(pier: Pier, first: number, last: number) {
    this.sections.push({ pier, first: this.offset + first, last: this.offset + last })
  }
  // Keep one draw call per facade on both renderers. Collapse only the
  // affected triangles and restore them as soon as the camera clears.
  reveal(geo: BufferGeometry, x: number, z: number, cx: number, cz: number, d: number) {
    if (!d && !this.hidden) return
    const index = geo.index!
    const array = index.array as Uint16Array | Uint32Array
    const margin = Math.min(d * 0.21, 0.32)
    let changed = false
    for (const part of this.sections) {
      const { pier, first, last, saved } = part
      const cut = d > 0 && blocksEye(pier, x, z, cx, cz, margin)
      if (cut && !saved) {
        part.saved = array.slice(first, last)
        array.fill(array[first], first, last)
        this.hidden++
        changed = true
      } else if (!cut && saved) {
        array.set(saved, first)
        part.saved = undefined
        this.hidden--
        changed = true
      }
    }
    if (changed) index.needsUpdate = true
  }
}

// Decoration shares the building's single buffered geometry and material.
// Dimensions and positions of the physical columns come from the floor plan.
export function deckArt(art: Art, plan: VoidDeck, x: number, z: number, accent: number, offset: number) {
  const view = new DeckView(offset)
  const { home, point, bays, piers } = plan
  const a = home[10]
  const ground = (col: number, u: number, y: number, v: number, w: number, d: number) => {
    const [px, pz] = point(u, v)
    art.ground(col, px - x, y, pz - z, w, d, a)
  }
  const box = (col: number, u: number, y: number, v: number, w: number, h: number, d: number) => {
    const [px, pz] = point(u, v)
    art.box(col, px - x, y, pz - z, w, h, d, a)
  }
  for (const p of piers) {
    if (p.lift) continue
    const first = art.i.length
    const px = p.x - x,
      pz = p.z - z
    art.box(cream, px, soffit * 0.5, pz, p.w, soffit, p.d, p.a)
    art.box(accent, px, 0.27, pz, p.w + 0.012, 0.54, p.d + 0.012, p.a)
    art.box(white, px, 0.612, pz, p.w + 0.017, 0.088, p.d + 0.017, p.a)
    art.box(0xc3c4b8, px, soffit - 0.125, pz, 0.658, 0.25, 0.658, p.a)
    view.record(p, first, art.i.length)
    art.ground(0x948e82, px, 0.074, pz, 0.75, 0.75, p.a)
  }
  // An address panel on a narrow band needs a visible bracket.
  for (const u of [-1.79, 1.79]) box(0x506775, u, 3.573, -0.864, 0.122, 0.491, 0.445)
  // A terrazzo path, cast-in joints, inlaid bands and a tactile tile strip.
  const span = plan.distance - 0.2
  ground(0xded6bf, 0, 0.071, plan.distance * 0.5, 7.22, span)
  for (const side of [-1, 1]) {
    ground(0xafd2c3, 2.53 * side, 0.073, plan.distance * 0.5, 0.93, span)
    ground(0x809b94, 1.92 * side, 0.074, plan.distance * 0.5, 0.073, span)
    box(0xcb6752, side * 1.49, 2.97, plan.distance * 0.5, 0.073, 0.084, span)
  }
  for (let j = 0; j < bays.length - 1; j++) {
    const v = (bays[j] + bays[j + 1]) * 0.5
    ground(0xb1a698, 0, 0.074, v, 7.22, 0.025)
    box(white, 0, 2.971, v, 1.54, 0.15, 0.344)
    box(0xfff7c5, 0, 2.878, v, 1.46, 0.05, 0.245)
  }
  for (const v of bays) {
    ground(0xafa89b, 0, 0.074, v, 7.22, 0.035)
    box(0xddd9cd, 0, 3.038, v, 7.12, 0.173, 0.52)
    box(0xaaa99d, 0, 2.944, v, 7.07, 0.041, 0.337)
  }
  // One lift with a call panel, digital indicator and community notices.
  const side = home[0] % 2 ? 1 : -1
  const start = art.i.length
  const u = side * 2.7
  box(0xfff4dc, u, soffit * 0.5, 4.2, 1.79, soffit, 2.24)
  box(accent, u, 2.41, 4.2, 1.8, 1.345, 2.25)
  box(ink, u, 1.162, 3.064, 1.38, 2.325, 0.066)
  for (const sign of [-1, 1]) {
    box(0x97acb2, u + sign * 0.307, 1.115, 3.025, 0.586, 2.202, 0.037)
    box(0xb2c4c8, u + sign * 0.304, 1.58, 3, 0.578, 0.354, 0.024)
  }
  box(ink, u, 2.588, 3.001, 0.628, 0.268, 0.076)
  box(gold, u, 2.59, 2.95, 0.036, 0.138, 0.053)
  box(ink, u - side * 0.787, 1.064, 3.031, 0.125, 0.338, 0.051)
  box(red, u - side * 0.787, 1.103, 2.997, 0.056, 0.059, 0.04)
  const walk = u - side * 0.95
  box(0x244e5e, walk, 1.53, 4.24, 0.129, 1.18, 1.72)
  box(0x6bb6a4, walk - side * 0.067, 1.53, 4.24, 0.03, 1.07, 1.61)
  for (let i = 0; i < 3; i++) {
    const v = 3.732 + i * 0.488
    box([white, 0xffe59f, 0xc0e6ef][i], walk - side * 0.091, 1.548, v, 0.027, 0.73, 0.433)
    for (let n = 0; n < 4; n++)
      box(
        n === 0 ? red : 0x648895,
        walk - side * 0.114,
        1.79 - 0.117 * n,
        v,
        0.019,
        n === 0 ? 0.075 : 0.024,
        0.29,
      )
  }
  view.record(piers[0], start, art.i.length)
  ground(0xf0bf45, u, 0.083, 2.56, 1.48, 0.435)
  for (let k = -4; k <= 4; k++)
    for (let j = -1; j <= 1; j++) ground(0xffde77, u + k * 0.151, 0.09, 2.56 + j * 0.127, 0.061, 0.063)
  return view
}

// Closed ground floors retain their collision wall. Shallow service
// grilles, bins behind screens and meter cabinets break up blank bays.
export function serviceBays(
  art: Art,
  x: number,
  z: number,
  width: number,
  angle: number,
  face: number,
  accent: number,
  id: number,
) {
  const c = Math.cos(angle),
    s = Math.sin(angle)
  const count = Math.ceil(width / 5.2)
  const dx = width / count
  const add = (col: number, u: number, y: number, q: number, w: number, h: number, d: number) =>
    art.box(col, x + c * u + face * s * q, y, z - s * u + face * c * q, w, h, d, angle)
  add(0x869398, 0, 0.224, 0.076, width, 0.456, 0.05)
  add(0xe2dcc8, 0, 2.68, 0.104, width, 0.319, 0.099)
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) * dx - width * 0.5
    const style = (id + i) % 4
    if (style === 0 && dx > 3.65) {
      add(0xcdccba, u, 1.27, 0.088, dx - 0.494, 2.55, 0.084)
      add(ink, u, 1.129, 0.13, 1.412, 2.263, 0.057)
      for (const k of [-1, 1]) add(0x99aab3, u + k * 0.318, 1.08, 0.168, 0.607, 2.146, 0.04)
      add(accent, u, 2.435, 0.187, 1.68, 0.271, 0.06)
    } else if (style === 2) {
      add(0xabbaac, u, 1.425, 0.086, dx - 0.5, 2.12, 0.062)
      add(0x375462, u, 1.584, 0.123, dx - 0.94, 1.35, 0.052)
      for (let k = 0; k < 5; k++) add(cream, u, 1.11 + k * 0.239, 0.165, dx - 0.94, 0.086, 0.052)
    } else {
      add(0x729699, u, 1.65, 0.082, dx - 0.54, 1.67, 0.052)
      add(0x386271, u, 1.999, 0.139, dx - 0.54, 0.221, 0.052)
      add(cream, u, 1.038, 0.152, dx - 0.54, 0.108, 0.069)
      for (let k = 0; k < 3; k++) add(0xd4d1c4, u + dx * 0.212 * (k - 1), 1.765, 0.152, 0.065, 1.47, 0.066)
    }
  }
}
