import * as T from 'three'
import type { Game } from './game'
import type { Island } from './islands'
import { clamp } from './geo'

// Offset the actual ring on both sides. Close joins so that even a
// thin breakwater reads as one coastline at the widest zoom setting.
function trace(coast: Island, width: number) {
  const positions: number[] = [],
    indices: number[] = []
  const pts = coast.points,
    n = pts.length
  let nx = 0,
    nz = 1
  const normal = (i: number) => {
    const [x, z] = pts[i],
      [u, v] = pts[(i + 1) % n],
      l = Math.hypot(x - u, z - v)
    if (l > 1e-6) {
      nx = (z - v) / l
      nz = (u - x) / l
    }
  }
  normal(n - 1)
  for (let i = 0; i < n; i++) {
    const [x, z] = pts[i],
      u = nx,
      v = nz
    normal(i)
    const m = Math.max(0.69, 1 + u * nx + v * nz)
    const ax = ((u + nx) * width) / m,
      az = ((v + nz) * width) / m
    positions.push(x - ax, 0, z - az, x + ax, 0, z + az)
    const a = i * 2,
      b = ((i + 1) % n) * 2
    indices.push(a, b, a + 1, b, b + 1, a + 1)
  }
  const result = new T.BufferGeometry()
  result.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  result.setIndex(indices)
  result.computeVertexNormals()
  return result
}

export class Coast {
  root = new T.Group()
  private shore = ''
  private ready = new T.MeshBasicMaterial({ color: 0xffde34, fog: false, side: T.DoubleSide })
  private dark = new T.MeshBasicMaterial({ color: 0x88401c, fog: false, side: T.DoubleSide })
  private edge = new T.Mesh(new T.BufferGeometry(), this.ready)
  private base = new T.Mesh(new T.BufferGeometry(), this.dark)
  constructor() {
    this.base.position.y = 7
    this.edge.position.y = 9
    this.root.add(this.base, this.edge)
    this.root.visible = false
  }
  update(g: Game, t: number) {
    const a = g.targetIsland
    this.root.visible = !!a && !g.won
    if (!a || !this.root.visible) return
    const on = g.eligible(a)
    this.ready.color.set(on ? 0xffe44b : 0xa4def9)
    this.dark.color.set(on ? 0xb26913 : 0x215275)
    const width = Math.min(Math.max(21, g.visual * 0.0105), Math.max(18, a.s * 0.058))
    const bucket = Math.round(width / 6) * 6
    const id = a.id + '/' + bucket
    if (this.shore !== id) {
      this.shore = id
      this.base.geometry.dispose()
      this.edge.geometry.dispose()
      this.base.geometry = trace(a, bucket * 1.58)
      this.edge.geometry = trace(a, bucket)
    }
    // A small swell draws attention to a collectable shoreline. Leave
    // the centre unobscured so the remaining city and forest stay visible.
    this.root.position.y = clamp(g.visual * 0.006, 4, 65) * (1 + 0.19 * Math.sin(t * 3.3))
  }
}
