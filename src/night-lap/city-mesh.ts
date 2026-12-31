import * as T from 'three'
import type { Pt } from '../geo'

export type V = [number, number, number]
export function ring(data: number[], offset = 0): Pt[] {
  const points: Pt[] = []
  for (let i = offset; i < data.length; i += 2) points.push([data[i] * 0.1, data[i + 1] * 0.1])
  return points
}
const palette = new Map<number, V>()
const white = 0xffffff
// Flat and textured batches share an indexed layout understood by Lite.
export class Batch {
  private points: number[] = []
  private colours: number[] = []
  private uv: number[] = []
  private indices: number[] = []
  private vertex(p: V, c: number) {
    let rgb = palette.get(c)
    if (!rgb) {
      const col = new T.Color(c)
      rgb = [Math.round(col.r * 255), Math.round(col.g * 255), Math.round(col.b * 255)]
      palette.set(c, rgb)
    }
    this.points.push(...p)
    this.colours.push(...rgb)
  }
  quad(a: V, b: V, c: V, d: V, tone: number, top = tone) {
    const i = this.points.length / 3
    this.vertex(a, tone)
    this.vertex(b, tone)
    this.vertex(c, top)
    this.vertex(d, top)
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  tri(a: V, b: V, c: V, tone: number, top = tone) {
    const i = this.points.length / 3
    this.vertex(a, tone)
    this.vertex(b, tone)
    this.vertex(c, top)
    this.indices.push(i, i + 1, i + 2)
  }
  strip(a: Pt, b: Pt, low: number, high: number, c: number, top = c) {
    this.quad([a[0], low, a[1]], [b[0], low, b[1]], [b[0], high, b[1]], [a[0], high, a[1]], c, top)
  }
  // Keep the room density of the shared 4 x 4 night atlas, even on
  // tall narrow facades. The upper 44 texels of each panel are roofs.
  panel(a: Pt, b: Pt, low: number, high: number, style: number, rows: number, cols: number, tint = white) {
    this.strip(a, b, low, high, tint)
    const u = (style % 4) * 0.25 + 2 / 1024,
      v = 1 - (Math.floor(style / 4) * 0.25 + 254 / 1024)
    const right = u + (14 * cols) / 1024,
      top = v + (10 * rows - 1) / 1024
    this.uv.push(u, v, right, v, right, top, u, top)
  }
  face(rings: Pt[][], y: number, tone: number) {
    const paths = rings.map((path) => path.map((p) => new T.Vector2(p[0], p[1])))
    if (!paths[0] || paths[0].length < 3) return
    const triangles = T.ShapeUtils.triangulateShape(paths[0], paths.slice(1))
    const base = this.points.length / 3
    for (const path of paths) for (const p of path) this.vertex([p.x, y, p.y], tone)
    for (const [a, b, c] of triangles) this.indices.push(base + a, base + c, base + b)
  }
  ribbon(a: Pt, b: Pt, r: number, h: number, tone: number, off = 0) {
    const x = b[0] - a[0],
      z = b[1] - a[1],
      n = Math.hypot(x, z) || 1
    const p = (v: Pt, u: number): V => [v[0] - (z * u) / n, h, v[1] + (x * u) / n]
    this.quad(p(a, off - r), p(b, off - r), p(b, off + r), p(a, off + r), tone)
  }
  mesh(mat: T.MeshBasicMaterial, label: string) {
    if (!this.indices.length) return
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.points, 3))
    g.setAttribute('color', new T.Uint8BufferAttribute(this.colours, 3, true))
    if (this.uv.length) g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.indices)
    g.computeBoundingSphere()
    const m = new T.Mesh(g, mat)
    m.name = label
    return m
  }
}

export type Layer = 'district' | 'skyline' | 'street'
class Cell {
  flat = new Batch()
  glass = new Batch()
  constructor(readonly layer: Layer) {}
}
export class Districts {
  cells = new Map<string, Cell>()
  at(x: number, z: number, layer: Layer) {
    const size = layer === 'street' ? 240 : layer === 'skyline' ? 740 : 490
    const id = layer + ' ' + Math.floor((x + 128) / size) + ' ' + Math.floor((z + 16) / size)
    let cell = this.cells.get(id)
    if (!cell) this.cells.set(id, (cell = new Cell(layer)))
    return cell
  }
}
