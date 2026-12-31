import * as T from 'three'
import { Art, polygon } from './art'

/** Keep the original islands separately collectible. Plants, reservoirs
 * and rivers share a single mesh. Pack complete outlines in spatial
 * order so a player down on the street only draws local indices. */
export class GroundPaint {
  readonly mesh: T.Mesh<T.BufferGeometry>
  private cells: { start: number; end: number; bounds: T.Box3; active: boolean }[] = []
  private original: Uint16Array | Uint32Array
  private ahead = new T.Matrix4()
  private frustum = new T.Frustum()
  constructor(green: number[][], water: number[][]) {
    const a = new Art()
    const patches = new Map<number, { line: number[]; y: number; c: number }[]>()
    for (const [list, y, c] of [
      [green, -0.09, 0x70c368],
      [water, -0.072, 0x4ecad6],
    ] as const)
      for (const line of list) {
        if (line.length < 6) continue
        const key = Math.floor(line[0] / 1024) * 1000 + Math.floor(line[1] / 1024)
        let patch = patches.get(key)
        if (!patch) patches.set(key, (patch = []))
        patch.push({ line, y, c })
      }
    for (const patch of patches.values()) {
      const bounds = new T.Box3()
      const start = a.i.length
      for (const { line, y, c } of patch) {
        const g = polygon(line)
        g.computeBoundingBox()
        bounds.union(g.boundingBox!)
        a.add(g, c, 0, y, 0)
        g.dispose()
      }
      bounds.min.y = -4
      bounds.max.y = 0.1
      this.cells.push({ start, end: a.i.length, bounds, active: true })
    }
    this.mesh = a.mesh(false)
    this.mesh.material = (this.mesh.material as T.Material).clone()
    this.mesh.name = 'Park and water outlines'
    this.mesh.geometry.userData.ground = true
    const index = this.mesh.geometry.index!
    index.setUsage(T.DynamicDrawUsage)
    this.original = index.array.slice() as Uint16Array | Uint32Array
    this.mesh.geometry.setDrawRange(0, index.count)
  }

  select(cam: T.PerspectiveCamera, fogFar: number) {
    cam.updateMatrixWorld()
    this.frustum.setFromProjectionMatrix(
      this.ahead.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    )
    let changed = false
    // Fog interpolates eye depth, so test a plane, not a distance cutoff
    // at the frame corners. Keep polygons that cross cell or island edges.
    const far = this.frustum.planes[4]
    far.constant -= Math.max(0, cam.far - fogFar - 95)
    for (const cell of this.cells) {
      const active = this.frustum.intersectsBox(cell.bounds)
      if (active !== cell.active) {
        cell.active = active
        changed = true
      }
    }
    if (!changed) {
      this.mesh.visible = this.mesh.geometry.drawRange.count > 0
      return
    }
    const g = this.mesh.geometry,
      index = g.index!
    let to = 0
    for (const cell of this.cells)
      if (cell.active) {
        index.array.set(this.original.subarray(cell.start, cell.end), to)
        to += cell.end - cell.start
      }
    g.setDrawRange(0, to)
    this.mesh.visible = to !== 0
    if (to) {
      index.clearUpdateRanges()
      index.addUpdateRange(0, to)
      index.needsUpdate = true
    }
  }
}
