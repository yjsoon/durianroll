import * as T from 'three'
import { clamp } from './geo'
// A decimated copy of the base game's GEDTM30 grid. At city scale, exaggeration
// would hide roads and towers, so elevation is capped at the measured height.
export class Relief {
  mesh: T.Mesh
  constructor(public h: number[][]) {
    const points: number[] = [],
      colors: number[] = [],
      indices: number[] = []
    const nx = h[0].length,
      c = new T.Color()
    for (let j = 0; j < h.length; j++)
      for (let i = 0; i < nx; i++) {
        const y = h[j][i]
        points.push(-28170 + i * 120, y, -20940 + j * 120)
        c.set(y > 90 ? 0x4ea45b : y > 52 ? 0x68b654 : y > 32 ? 0x83c464 : 0xadd772)
        colors.push(c.r, c.g, c.b)
        if (i && j) {
          const p = j * nx + i
          if (Math.min(y, h[j - 1][i], h[j][i - 1], h[j - 1][i - 1]) >= 0)
            indices.push(p - nx - 1, p - 1, p, p - nx - 1, p, p - nx)
        }
      }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    this.mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true }))
    this.mesh.visible = false
  }
  at(x: number, z: number) {
    if (!this.mesh.visible) return 0
    const a = (x + 28170) / 120,
      b = (z + 20940) / 120,
      i = Math.floor(a),
      j = Math.floor(b),
      u = a - i,
      v = b - j
    if (i < 0 || i >= this.h[0].length - 1 || j < 0 || j >= this.h.length - 1) return 0
    const f = (j: number) => this.h[j][i] * (1 - u) + this.h[j][i + 1] * u
    return this.mesh.scale.y * Math.max(0, f(j) * (1 - v) + f(j + 1) * v)
  }
  setScale(d: number, sea: boolean) {
    this.mesh.visible = !sea && d > 150
    this.mesh.scale.y = clamp((d - 150) / 125, 0.001, 1)
  }
}
