import { clamp } from './geo'
import type { Item } from './items'
import type { Traffic } from './traffic'

type Edge = { x: number; z: number; dx: number; dz: number; length2: number; half: number }
const step = 64,
  key = (i: number, j: number) => i * 1000 + j

// A point next to one road can be in the middle of another at a junction.
// Index a small neighbourhood of motor-vehicle paths on demand. Generation
// never depends on which survey tiles finished downloading first.
export class Verge {
  cells = new Map<number, Edge[]>()
  constructor(private city: Traffic) {}
  edges(i: number, j: number) {
    const id = key(i, j),
      existing = this.cells.get(id)
    if (existing) return existing
    const x0 = i * step,
      z0 = j * step,
      x1 = x0 + step,
      z1 = z0 + step
    const ids = new Set<number>()
    for (let a = Math.floor((x0 - 40) / 256); a <= Math.floor((x1 + 40) / 256); a++)
      for (let b = Math.floor((z0 - 40) / 256); b <= Math.floor((z1 + 40) / 256); b++) {
        for (const id of this.city.cells.get(key(a, b)) || []) ids.add(id)
      }
    const edges: Edge[] = []
    for (const k of ids) {
      const [, w, , line] = this.city.data.roads[k]
      const half = w * 0.5 - 0.32,
        pad = half + 1
      for (let m = 2; m < line.length; m += 2) {
        const x = line[m - 2],
          z = line[m - 1],
          u = line[m],
          v = line[m + 1]
        if (
          Math.max(x, u) < x0 - pad ||
          Math.min(x, u) > x1 + pad ||
          Math.max(z, v) < z0 - pad ||
          Math.min(z, v) > z1 + pad
        )
          continue
        const dx = u - x,
          dz = v - z
        edges.push({ x, z, dx, dz, length2: dx * dx + dz * dz || 1, half })
      }
    }
    if (this.cells.size >= 768) this.cells.delete(this.cells.keys().next().value!)
    this.cells.set(id, edges)
    return edges
  }
  allows(point: Pick<Item, 'x' | 'z' | 's' | 'motion'>) {
    if (point.motion) return true
    const { x, z, s } = point
    const margin = Math.min(0.72, 0.16 + 0.26 * s)
    for (const b of this.edges(Math.floor(x / step), Math.floor(z / step))) {
      const u = x - b.x,
        v = z - b.z
      const t = clamp((u * b.dx + v * b.dz) / b.length2, 0, 1)
      if ((u - t * b.dx) ** 2 + (v - t * b.dz) ** 2 < (b.half + margin) ** 2) return false
    }
    return true
  }
}
