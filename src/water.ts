import type { Game, Overview } from './game'

// Each scanline encounters only the edges within its own 128 m band.
// Retain polygon identity so overlapping islands don't cancel out and
// lifting one island removes only that island from the contact surface.
type Slice = { id: string; min: number; max: number; edges: number[] }
function buckets(paths: number[][], island: boolean) {
  const rows = new Map<number, Slice[]>()
  paths.forEach((p, index) => {
    const id = island ? 'i' + index : ''
    const bands = new Map<number, Slice>()
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const x = p[i],
        z = p[i + 1],
        u = p[j],
        v = p[j + 1]
      if (v === z) continue
      const lo = Math.floor(Math.min(z, v) / 128),
        hi = Math.floor(Math.max(z, v) / 128)
      for (let b = lo; b <= hi; b++) {
        let entry = bands.get(b)
        if (!entry) {
          bands.set(b, (entry = { id, min: Infinity, max: -Infinity, edges: [] }))
          if (!rows.has(b)) rows.set(b, [])
          rows.get(b)!.push(entry)
        }
        entry.min = Math.min(entry.min, x, u)
        entry.max = Math.max(entry.max, x, u)
        entry.edges.push(x, z, u - x, v)
      }
    }
  })
  return rows
}

function inside(row: Slice[] | undefined, x: number, z: number, taken: Set<string>) {
  if (!row) return false
  for (const r of row) {
    if (x < r.min || x > r.max || (r.id && taken.has(r.id))) continue
    let within = false
    const e = r.edges
    for (let i = 0; i < e.length; i += 4) {
      const a = e[i + 1],
        b = e[i + 3]
      if (a > z !== b > z && x < (e[i + 2] * (z - a)) / (b - a) + e[i]) within = !within
    }
    if (within) return true
  }
  return false
}

export class Shore {
  private land
  private water
  // Ornamental water is painted only by the street-scale survey. It
  // must never trigger a splash on a high-level view of dry land.
  private pools
  constructor(data: Pick<Overview, 'land' | 'water'>, pools: number[][] = []) {
    this.pools = buckets(pools, false)
    this.land = buckets(data.land, true)
    this.water = buckets(data.water, false)
  }
  wet(x: number, z: number, taken: Set<string>, d = 0) {
    const b = Math.floor(z / 128)
    return (
      !inside(this.land.get(b), x, z, taken) ||
      inside(this.water.get(b), x, z, taken) ||
      (d < 68 && inside(this.pools.get(b), x, z, taken))
    )
  }
  contact(g: Game) {
    return (
      !g.won &&
      !g.indoors &&
      g.showcase <= 0 &&
      !g.carriage &&
      g.roof < 0.055 * g.visual &&
      (g.visual >= 68 || !g.passages.has(g.x, g.z)) &&
      this.wet(g.x, g.z, g.taken, g.visual) &&
      (g.visual >= 68 || !g.pavements.forest.onPath(g.x, g.z))
    )
  }
}
