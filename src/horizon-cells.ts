import * as T from 'three'

type District = { start: number; end: number; bounds: T.Box3; visible: boolean }

function exchange(a: T.TypedArray, stride: number, slot: number, next: number) {
  let i = slot * stride,
    j = next * stride
  const end = i + stride
  for (; i < end; i++, j++) {
    const v = a[i]
    a[i] = a[j]
    a[j] = v
  }
}

// Game.nearby visits contiguous 256 m cells. Assemble their actual
// three-dimensional bounds while packing the horizon. The visible prefix
// and the reserve tail share one set of buffers. When the camera turns,
// only the cells that cross a frustum plane need their instances swapped.
export class HorizonCells {
  private readonly ordered: Int32Array
  private readonly at: Int32Array
  private readonly cells: District[] = []
  private readonly projection = new T.Matrix4()
  private readonly frustum = new T.Frustum()
  private key = NaN
  private size = 0
  private total = 0
  constructor(private slots: Int32Array) {
    this.ordered = new Int32Array(slots.length)
    this.at = new Int32Array(slots.length)
  }
  begin() {
    this.total = this.size = 0
    this.key = NaN
  }
  record(id: number, x: number, z: number, h: number, rx: number, rz: number) {
    const key = Math.floor(x / 256) * 1e5 + Math.floor(z / 256)
    const slot = this.total++
    if (key !== this.key) {
      this.key = key
      const d = (this.cells[this.size++] ??= { start: 0, end: 0, bounds: new T.Box3(), visible: true })
      d.start = slot
      d.visible = true
      d.bounds.min.set(x - rx, 0, z - rz)
      d.bounds.max.set(x + rx, h, z + rz)
    }
    const c = this.cells[this.size - 1],
      { min, max } = c.bounds
    min.x = Math.min(x - rx, min.x)
    min.z = Math.min(z - rz, min.z)
    max.x = Math.max(x + rx, max.x)
    max.z = Math.max(z + rz, max.z)
    max.y = Math.max(h, max.y)
    c.end = slot + 1
    this.ordered[slot] = this.at[slot] = id
    this.slots[id] = slot
  }
  select(mesh: T.InstancedMesh, cam: T.PerspectiveCamera, fogFar: number) {
    if (!mesh.visible || this.total < 300) return
    cam.updateMatrixWorld()
    this.frustum.setFromProjectionMatrix(
      this.projection.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    )
    this.frustum.planes[4].constant -= Math.max(0, cam.far - fogFar - 48)
    const panel = mesh.geometry.attributes.panel as T.InstancedBufferAttribute
    const tint = mesh.instanceColor!
    const order = this.ordered,
      at = this.at,
      slots = this.slots
    let first = this.total,
      last = 0,
      n = mesh.count
    for (let j = 0; j < this.size; j++) {
      const cell = this.cells[j]
      const active = this.frustum.intersectsBox(cell.bounds)
      if (active === cell.visible) continue
      cell.visible = active
      for (let i = cell.start; i < cell.end; i++) {
        const id = order[i],
          src = slots[id],
          dst = active ? n++ : --n
        if (src === dst) continue
        const other = at[dst]
        slots[other] = src
        slots[id] = dst
        at[src] = other
        at[dst] = id
        exchange(mesh.instanceMatrix.array, 16, src, dst)
        exchange(tint.array, 3, src, dst)
        exchange(panel.array, 4, src, dst)
        first = Math.min(first, src, dst)
        last = Math.max(last, src + 1, dst + 1)
      }
    }
    const before = mesh.count
    mesh.count = n
    // Returning instances can have spent many frames in the tail. Upload
    // their current values even if their original slot did not change.
    if (before < n) {
      first = Math.min(first, before)
      last = Math.max(last, n)
    }
    last = Math.min(last, n)
    if (first >= last) return
    for (const attribute of [mesh.instanceMatrix, tint, panel]) {
      attribute.addUpdateRange(first * attribute.itemSize, (last - first) * attribute.itemSize)
      attribute.needsUpdate = true
    }
  }
}
