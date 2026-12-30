import { Batch } from './landmarks'
import { stencil } from './stencil'
import { pattern } from './hdb-art'
import { ways } from './wayfinding'
import type { Sky } from './game'
import type { Flat } from './housing'
import gaps from './pocket-blocks.json'

// Small independent blocks keep the right colours when street tiles unload.
const [newer, point] = gaps.map((values) => {
  let n = 0
  return new Set(values.map((value) => (n += value)))
})
export function pocketType(id: number, style = 0, home?: Flat) {
  if (style === 13) return 'carpark'
  if (style === 7 && !home) return ''
  if (!home && (style < 4 || style > 6)) return ''
  return newer.has(id) ? 'hdb-new' : point.has(id) ? 'hdb-point' : 'hdb-slab'
}
export function pocketBlock(house: Sky, id: number, home: Flat | undefined, size: number) {
  const type = pocketType(id, house[8], home)
  if (!type) return
  const p = pattern(type, id, home)
  const [wall, roof] = ways.finishes[id] ?? []
  const light = wall ?? p.base
  const b = new Batch()
  const [, , , , h, across, along] = house
  const w = Math.max(across, along),
    d = Math.min(across, along)
  const n = home?.[4] ?? Math.max(1, Math.round(h / 3.23))
  const layers = Math.min(n, n < 22 ? 12 : 16),
    level = h / layers
  const glass = p.era >= 2000 ? 0x356884 : 0x415b65
  const base = Math.min(level * 0.77, 3.7)
  const trim = p.trim
  // Simple void deck, parapet and water tank. Compress dense window
  // courses into readable bands on the smallest models.
  b.box(0, base, 0, w, h - base, d, light)
  b.box(0, 0, 0, w * 0.93, base, d * 0.89, 0x515568)
  for (const s of [-1, 1]) {
    const edge = s * d * 0.5
    const recess = d * 0.025
    const face = (x: number, y: number) => [x * s, y, edge + s * recess] as [number, number, number]
    for (let i = 1; i < layers; i++) {
      const y = (i + 0.218) * level
      const a = face(-w * 0.445, y),
        q = face(w * 0.445, y)
      const top = y + level * (p.parking ? 0.598 : 0.49)
      b.quad(a, q, face(w * 0.445, top), face(-w * 0.445, top), p.parking ? 0x374953 : glass)
    }
    for (let j = -1; j < 2; j++) {
      const x = w * j * 0.31
      b.box(x, 0, edge, w * 0.04, h, d * 0.083, j === 0 ? p.accent : light)
    }
    b.box(-s * w * 0.46, 0, 0, w * 0.055, h, d * 1.02, p.accent)
    b.box(0, base, edge, w * 1.024, base * 0.36, d * 0.113, trim)
    b.box(0, h * 0.972, edge, w * 1.014, h * 0.031, d * 0.092, trim)
    if (home?.[1]) {
      const H = Math.min(h * 0.34, d * 0.32)
      const point = (x: number, y: number): [number, number, number] => [s * w * 0.505, h * 0.74 + y, -s * x]
      stencil(b, home[1], point, d * 0.88, H, 0x214264, 0.182)
    }
  }
  b.box(0, h, 0, w * 1.031, Math.min(h * 0.032, 1.3), d * 1.08, roof ?? light)
  if (!p.parking) {
    const tower = Math.min(h * 0.081, 4.4)
    b.box(-w * 0.2, h, 0, w * 0.194, tower, d * 0.6, p.accent)
    b.box(-w * 0.2, h + tower, 0, w * 0.213, tower * 0.18, d * 0.641, light)
    if (p.era >= 2000) b.box(w * 0.2, h + tower * 0.5, 0, w * 0.25, tower * 0.26, d * 0.68, 0x32648c)
  }
  const result = b.build(type)
  result.scale.setScalar(1 / size)
  if (across < along) result.rotation.y = Math.PI / 2
  return result
}
