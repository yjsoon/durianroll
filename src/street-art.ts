import * as T from 'three'
import { Art, cream, ink, white } from './art'
import { stencil } from './stencil'
import { Batch } from './landmarks'
import { blade, type Blade } from './street-name'
import type { Item } from './items'

const built = new Map<number, T.BufferGeometry>()
const scale = 1 / 3.16
const steel = 0xb5c5c3
const slate = 0x597074

// A small radius at the end of a directional board. Ordinary name
// plates have much longer, shallow arcs at each end (LTA SDRE 20).
function enamel(w: number, h: number, d: number, square: boolean) {
  const path = new T.Shape()
  const x = w * 0.5,
    y = h * 0.5,
    t = square ? 0.028 : 0.076
  path.moveTo(-x + t, -y)
  path.lineTo(x - t, -y)
  if (square) {
    path.quadraticCurveTo(x, -y, x, -y + t)
    path.lineTo(x, y - t)
    path.quadraticCurveTo(x, y, x - t, y)
  } else path.bezierCurveTo(x + 0.025333, -0.074, x + 0.025333, 0.074, x - t, y)
  path.lineTo(-x + t, y)
  if (square) {
    path.quadraticCurveTo(-x, y, -x, y - t)
    path.lineTo(-x, -y + t)
    path.quadraticCurveTo(-x, -y, -x + t, -y)
  } else path.bezierCurveTo(-x - 0.025333, 0.074, -x - 0.025333, -0.074, -x + t, -y)
  return new T.ExtrudeGeometry(path, {
    depth: d,
    bevelEnabled: false,
    curveSegments: square ? 2 : 6,
  }).translate(0, 0, -d * 0.5)
}

function arrows(a: Art, b: Blade) {
  if (!b.arrow) return
  for (const side of [-1, 1]) {
    // The face on the far side of an ahead board carries just the road
    // name so it can't point the player back up a one-way road.
    if (b.arrow === '↑' && side === -1) continue
    for (const dir of b.arrow === '↔' ? [-1, 1] : [b.arrow === '→' ? 1 : -1]) {
      const x = dir * (b.width * 0.5 - 0.243),
        z = side * 0.044
      const angle = b.arrow === '↑' ? Math.PI * 0.5 : dir > 0 ? 0 : Math.PI
      const bar = (u: number, v: number, l: number, h: number, r: number) => {
        a.box(
          white,
          x + Math.cos(angle) * u - Math.sin(angle) * v,
          b.y + Math.sin(angle) * u + Math.cos(angle) * v,
          z,
          l,
          h,
          0.007,
          0,
          angle + r,
        )
      }
      bar(-0.011, 0, 0.291, 0.051, 0)
      for (const s of [-1, 1]) bar(0.084, s * 0.053, 0.169, 0.053, -s * 0.775)
    }
  }
}

export function streetBlade(b: Blade, simple = false) {
  const key = b.shape + (simple ? 16 : 0)
  const old = built.get(key)
  if (old) return old
  const a = new Art()
  const h = b.upper
  for (const x of b.post ? [-b.post, b.post] : [0]) {
    a.cyl(slate, x, h * 0.5 + 0.0135, 0, 0.092, h + 0.027)
    if (simple) continue
    a.cyl(steel, x, h * 0.51, 0, 0.097, h * 0.948)
    a.cyl(ink, x, 0.134, 0, 0.121, 0.268)
    a.cyl(slate, x, 0.056, 0, 0.197, 0.112)
    a.cyl(cream, x, 0.292, 0, 0.12, 0.044)
    for (const y of [h - 0.091, h - 0.217]) a.cyl(slate, x, y, 0, 0.117, 0.044)
    a.box(steel, x, h - 0.022, 0, 0.173, 0.047, 0.114)
  }
  if (b.post && !simple) {
    a.box(steel, 0, h - 0.196, 0, 2 * b.post + 0.105, 0.043, 0.051)
    a.box(slate, 0, h - 0.496, 0, 2 * b.post + 0.101, 0.026, 0.026)
  }
  if (simple) a.box(b.ink, 0, b.y, 0, b.width, b.height, 0.075)
  else {
    const edge = b.arrow ? 0.041 : 0.011
    a.add(enamel(b.width, b.height, 0.063, !!b.arrow), b.arrow ? white : 0xb0c7bc, 0, b.y, 0)
    a.add(enamel(b.width - edge, b.height - edge, 0.073, !!b.arrow), b.ink, 0, b.y, 0)
    for (const s of [-1, 1])
      for (const side of [-1, 1])
        a.box(0xc6cebb, s * (b.width * 0.5 - 0.051), b.y, side * 0.038, 0.013, 0.019, 0.006)
    arrows(a, b)
  }
  const m = a.geo()
  m.scale(scale, scale, scale)
  built.set(key, m)
  return m
}

// Cargo can travel well beyond the street atlas. Bake the actual
// abbreviated name into the one mesh that rolls with the shell.
export function signKeepsake(it?: Item) {
  const b = blade(it?.stop, it?.idx)
  const a = new Art()
  a.add(streetBlade(b), 0xffffff, 0, 0, 0)
  const words = new Batch()
  for (const s of [-1, 1]) {
    const shift = b.arrow === '↑' && s < 0 ? 0 : b.centre
    stencil(
      words,
      b.name.toUpperCase(),
      (u, v) => [(s * u + shift) * scale, (b.y + v) * scale, s * 0.041 * scale],
      b.halfText * 1.96,
      b.height * 0.571,
      0xfffdef,
      0.175,
    )
  }
  const m = words.build('Street').children[0] as T.Mesh | undefined
  if (m) a.add(m.geometry, 0xffffff, 0, 0, 0)
  return a.geo()
}
