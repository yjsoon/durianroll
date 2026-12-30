import * as T from 'three'

/** One source slot per object for as long as its tile is current. Drawing
 * uses a separate, tightly packed prefix. The gameplay code never has to
 * chase a moving index when the camera turns or a sign bends. */
class Rows {
  matrices = new Float32Array()
  colours = new Float32Array()
  bounds = new Float32Array()
  order = new Int32Array()
  count = 0
  constructor(readonly mesh: T.InstancedMesh) {}

  record() {
    const m = this.mesh,
      count = (this.count = m.count)
    if (this.order.length < count) {
      const n = 2 ** Math.ceil(Math.log2(count))
      this.order = new Int32Array(n)
      this.matrices = new Float32Array(n * 16)
      this.bounds = new Float32Array(n * 4)
      if (m.instanceColor) this.colours = new Float32Array(n * 3)
    }
    const a = this.matrices,
      b = this.bounds
    a.set(m.instanceMatrix.array.subarray(0, count * 16))
    if (m.instanceColor) this.colours.set(m.instanceColor.array.subarray(0, count * 3))
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere()
    const {
      center: { x, y, z },
      radius,
    } = m.geometry.boundingSphere!
    for (let i = 0; i < count; i++) {
      this.order[i] = i
      const j = i * 16,
        h = i * 4
      b[h] = a[j] * x + a[j + 4] * y + a[j + 8] * z + a[j + 12]
      b[h + 1] = a[j + 1] * x + a[j + 5] * y + a[j + 9] * z + a[j + 13]
      b[h + 2] = a[j + 2] * x + a[j + 6] * y + a[j + 10] * z + a[j + 14]
      const scale = Math.max(
        a[j] ** 2 + a[j + 1] ** 2 + a[j + 2] ** 2,
        a[j + 4] ** 2 + a[j + 5] ** 2 + a[j + 6] ** 2,
        a[j + 8] ** 2 + a[j + 9] ** 2 + a[j + 10] ** 2,
      )
      b[h + 3] = radius * Math.sqrt(scale) + 0.12
    }
  }

  select(planes: T.Plane[], shadows: boolean) {
    const m = this.mesh,
      b = this.bounds,
      ids = this.order
    const write = m.instanceMatrix.array,
      tint = m.instanceColor?.array
    let n = 0,
      first = this.count,
      last = 0
    const sun = m.castShadow && shadows
    visible: for (let i = 0; i < this.count; i++) {
      const j = 4 * i,
        x = b[j],
        y = b[j + 1],
        z = b[j + 2],
        r = b[j + 3]
      // Keep a shadow caster until both it and its projected footprint
      // are outside the same plane. Sun direction matches View.draw.
      for (let p = 0; p < 6; p++) {
        const { normal: v, constant: c } = planes[p]
        const d = v.x * x + v.y * y + v.z * z + c
        if (d < -r && (!sun || d + y * (0.477273 * v.x - v.y + 0.255682 * v.z) < -1.15 * r)) continue visible
      }
      if (ids[n] !== i) {
        ids[n] = i
        if (first > n) first = n
        last = n + 1
        for (let q = 0; q < 16; q++) write[(n << 4) + q] = this.matrices[(i << 4) + q]
        if (tint) for (let q = 0; q < 3; q++) tint[3 * n + q] = this.colours[3 * i + q]
      }
      n++
    }
    if (n < m.count) ids.fill(-1, n, m.count)
    m.count = n
    m.visible = n > 0
    if (first < last) {
      const update = (a: T.InstancedBufferAttribute) => {
        // A newly filled buffer may already have a wider pending range.
        if (!a.updateRanges.length) a.addUpdateRange(first * a.itemSize, (last - first) * a.itemSize)
        else {
          const range = a.updateRanges[0]
          const end = Math.max(range.start + range.count, last * a.itemSize)
          range.start = Math.min(range.start, first * a.itemSize)
          range.count = end - range.start
        }
        a.needsUpdate = true
      }
      update(m.instanceMatrix)
      if (m.instanceColor) update(m.instanceColor)
    }
  }
}

export class VisibleRows {
  private storage = new WeakMap<T.InstancedMesh, Rows>()
  private batches: Rows[] = []
  private view = new T.Frustum()
  private projection = new T.Matrix4()
  begin() {
    this.batches.length = 0
  }
  record(m: T.InstancedMesh) {
    if (!m.count) return
    let rows = this.storage.get(m)
    if (!rows) {
      rows = new Rows(m)
      this.storage.set(m, rows)
    }
    rows.record()
    this.batches.push(rows)
  }
  original(m: T.InstancedMesh, slot: number, mat: T.Matrix4) {
    mat.fromArray(this.storage.get(m)!.matrices, slot * 16)
  }
  set(m: T.InstancedMesh, slot: number, mat: T.Matrix4) {
    const a = this.storage.get(m)!
    mat.toArray(a.matrices, slot * 16)
    // A source index can only move towards the front. Mark it stale
    // even if the player has changed direction since the last frame.
    const i = a.order.lastIndexOf(slot, Math.min(m.count - 1, slot))
    if (i >= 0) a.order[i] = -1
  }
  // Unlike a camera cut or a tilting post, a travelling item can leave
  // its original bounding sphere entirely. Test the centre in its new pose.
  move(m: T.InstancedMesh, slot: number, mat: T.Matrix4) {
    this.set(m, slot, mat)
    const { center, radius } = m.geometry.boundingSphere!
    const b = this.storage.get(m)!.bounds,
      h = slot * 4,
      a = mat.elements
    const { x, y, z } = center
    b[h] = a[0] * x + a[4] * y + a[8] * z + a[12]
    b[h + 1] = a[1] * x + a[5] * y + a[9] * z + a[13]
    b[h + 2] = a[2] * x + a[6] * y + a[10] * z + a[14]
    b[h + 3] = radius * mat.getMaxScaleOnAxis() + 0.12
  }
  select(cam: T.PerspectiveCamera, shadows: boolean) {
    if (!this.batches.length) return
    cam.updateMatrixWorld()
    this.view.setFromProjectionMatrix(
      this.projection.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    )
    for (const rows of this.batches) rows.select(this.view.planes, shadows)
  }
}
