import { Art } from '../../art'

const cellSize = 4

/** Batch decorative park art by horizontal position, without splitting primitives. */
export class StaticArt {
  private cells = new Map<string, Art>()
  private wide = new Art()

  private at(x: number, z: number, span: number) {
    // The marsh floor and long bed surfaces would inflate a local cell's bounds.
    if (span > 2 * cellSize) return this.wide
    const key = `${Math.floor(x / cellSize)},${Math.floor(z / cellSize)}`
    let cell = this.cells.get(key)
    if (!cell) this.cells.set(key, (cell = new Art()))
    return cell
  }

  add(...args: Parameters<Art['add']>) {
    const [, , x, , z, w = 1, , d = w] = args
    this.at(x, z, Math.max(w, d)).add(...args)
  }

  box(...args: Parameters<Art['box']>) {
    const [, x, , z, w, , d] = args
    this.at(x, z, Math.max(w, d)).box(...args)
  }

  ground(...args: Parameters<Art['ground']>) {
    const [, x, , z, length, width] = args
    this.at(x, z, Math.max(length, width)).ground(...args)
  }

  meshes() {
    const cells = [...this.cells.values()]
    // Let opaque details fill depth before rasterizing the broad underlying surfaces.
    if (this.wide.i.length) cells.push(this.wide)
    return cells.map((cell) => {
      const mesh = cell.mesh()
      // Preserve Lite's two-sided rasterization of Mandai's original mixed batch.
      mesh.geometry.userData.closed = false
      mesh.geometry.computeBoundingSphere()
      mesh.name = 'Mandai static'
      return mesh
    })
  }
}
