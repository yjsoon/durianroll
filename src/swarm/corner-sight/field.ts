import * as T from 'three'

// A few hundred triangles of the real building models around the player,
// kept in world space. Building outlines miss the fins, canopies and
// ledges that the models add, and those are what the lens meets in an
// alley. Rays are short, so a flat list with a box test is enough.
const stride = 15
const point = new T.Vector3()
const ball = new T.Sphere()

export class Field {
  /** Triangles in the current set. */
  count = 0
  /** Segment tests since the last call to `tally`. */
  rays = 0
  private data = new Float32Array(stride * 512)
  private x = Infinity
  private z = Infinity
  private reach = 0
  private top = 0
  private sources = -1
  private age = 0

  /** True once the player has left the middle of the gathered box, the
   * box has become too small or the set of models has changed. */
  stale(x: number, z: number, reach: number, top: number, sources: number, dt: number) {
    this.age += dt
    return (
      sources !== this.sources ||
      reach > this.reach ||
      top > this.top ||
      this.age > 4 ||
      Math.abs(x - this.x) > this.slack ||
      Math.abs(z - this.z) > this.slack
    )
  }
  private slack = 0

  /** Copy every opaque triangle that reaches into the box around the
   * player and rises above `floor`. `limit` caps the work on one frame. */
  gather(
    models: Iterable<T.Object3D>,
    sources: number,
    x: number,
    z: number,
    reach: number,
    floor: number,
    top: number,
    limit = 2048,
  ) {
    // Gather a little wider than asked, so a walk of `slack` reuses it.
    this.slack = Math.max(0.8, reach * 0.6)
    const r = reach + this.slack
    this.x = x
    this.z = z
    this.reach = reach
    this.top = top
    this.sources = sources
    this.age = 0
    this.count = 0
    const x0 = x - r,
      x1 = x + r,
      z0 = z - r,
      z1 = z + r
    for (const model of models) {
      // A building group sits at its own centre. Skip it by its bounding
      // sphere before looking at any child.
      const dx = model.position.x - x,
        dz = model.position.z - z
      if (model.userData.cornerReach === undefined) model.userData.cornerReach = span(model)
      const size = model.userData.cornerReach as number
      if (Math.abs(dx) > r + size || Math.abs(dz) > r + size) continue
      model.traverse((o) => {
        if (!(o instanceof T.Mesh) || o instanceof T.InstancedMesh || this.count >= limit) return
        const material = o.material as T.Material
        if (Array.isArray(material) || material.transparent) return
        const geometry = o.geometry as T.BufferGeometry
        const position = geometry.attributes.position as T.BufferAttribute | undefined
        if (!position || (position as unknown as T.InterleavedBufferAttribute).isInterleavedBufferAttribute) return
        o.updateWorldMatrix(true, false)
        if (!geometry.boundingSphere) geometry.computeBoundingSphere()
        ball.copy(geometry.boundingSphere!).applyMatrix4(o.matrixWorld)
        if (Math.abs(ball.center.x - x) > r + ball.radius || Math.abs(ball.center.z - z) > r + ball.radius) return
        this.copy(geometry, position, o.matrixWorld, x0, x1, z0, z1, floor, top, limit)
      })
    }
  }

  private copy(
    geometry: T.BufferGeometry,
    position: T.BufferAttribute,
    matrix: T.Matrix4,
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    floor: number,
    top: number,
    limit: number,
  ) {
    const P = position.array,
      index = geometry.index?.array
    const total = index ? index.length : position.count
    const first = Math.max(0, geometry.drawRange.start),
      last = Math.min(total, first + geometry.drawRange.count)
    const e = matrix.elements
    // Most buildings are only moved, never turned or scaled.
    const moved =
      e[0] === 1 && e[5] === 1 && e[10] === 1 && !e[1] && !e[2] && !e[4] && !e[6] && !e[8] && !e[9]
    const tx = e[12],
      ty = e[13],
      tz = e[14]
    for (let i = first; i + 2 < last; i += 3) {
      const ja = (index ? index[i] : i) * 3,
        jb = (index ? index[i + 1] : i + 1) * 3,
        jc = (index ? index[i + 2] : i + 2) * 3
      let ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number
      if (moved) {
        ax = P[ja] + tx
        ay = P[ja + 1] + ty
        az = P[ja + 2] + tz
        bx = P[jb] + tx
        by = P[jb + 1] + ty
        bz = P[jb + 2] + tz
        cx = P[jc] + tx
        cy = P[jc + 1] + ty
        cz = P[jc + 2] + tz
      } else {
        point.set(P[ja], P[ja + 1], P[ja + 2]).applyMatrix4(matrix)
        ax = point.x
        ay = point.y
        az = point.z
        point.set(P[jb], P[jb + 1], P[jb + 2]).applyMatrix4(matrix)
        bx = point.x
        by = point.y
        bz = point.z
        point.set(P[jc], P[jc + 1], P[jc + 2]).applyMatrix4(matrix)
        cx = point.x
        cy = point.y
        cz = point.z
      }
      const lowX = ax < bx ? (ax < cx ? ax : cx) : bx < cx ? bx : cx,
        highX = ax > bx ? (ax > cx ? ax : cx) : bx > cx ? bx : cx
      if (highX < x0 || lowX > x1) continue
      const lowZ = az < bz ? (az < cz ? az : cz) : bz < cz ? bz : cz,
        highZ = az > bz ? (az > cz ? az : cz) : bz > cz ? bz : cz
      if (highZ < z0 || lowZ > z1) continue
      const lowY = ay < by ? (ay < cy ? ay : cy) : by < cy ? by : cy,
        highY = ay > by ? (ay > cy ? ay : cy) : by > cy ? by : cy
      // Paving and kerbs lie under every ray. Sky signs lie over them.
      if (highY < floor || lowY > top) continue
      const ux = bx - ax,
        uy = by - ay,
        uz = bz - az,
        vx = cx - ax,
        vy = cy - ay,
        vz = cz - az
      // A collapsed triangle is how the deck and pier art hides a part.
      const nx = uy * vz - uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy - uy * vx
      if (nx * nx + ny * ny + nz * nz < 1e-10) continue
      if (this.count >= limit) return
      if ((this.count + 1) * stride > this.data.length) {
        const grown = new Float32Array(this.data.length * 2)
        grown.set(this.data)
        this.data = grown
      }
      const o = this.count++ * stride,
        D = this.data
      D[o] = lowX
      D[o + 1] = highX
      D[o + 2] = lowY
      D[o + 3] = highY
      D[o + 4] = lowZ
      D[o + 5] = highZ
      D[o + 6] = ax
      D[o + 7] = ay
      D[o + 8] = az
      D[o + 9] = ux
      D[o + 10] = uy
      D[o + 11] = uz
      D[o + 12] = vx
      D[o + 13] = vy
      D[o + 14] = vz
    }
  }

  /** Does the segment from a to b pass through any gathered triangle?
   * Both faces count: a lens behind a wall must not look out through it. */
  blocked(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
    return this.first(ax, ay, az, bx, by, bz, true) < 1
  }

  /** Share of the way from a to b that is clear: 1 when nothing is hit.
   * With `any`, stop at the first triangle found instead of the nearest. */
  first(ax: number, ay: number, az: number, bx: number, by: number, bz: number, any = false) {
    this.rays++
    let nearest = 1
    const D = this.data
    const dx = bx - ax,
      dy = by - ay,
      dz = bz - az
    const lowX = Math.min(ax, bx),
      highX = Math.max(ax, bx),
      lowY = Math.min(ay, by),
      highY = Math.max(ay, by),
      lowZ = Math.min(az, bz),
      highZ = Math.max(az, bz)
    for (let o = 0, end = this.count * stride; o < end; o += stride) {
      if (
        D[o] > highX ||
        D[o + 1] < lowX ||
        D[o + 4] > highZ ||
        D[o + 5] < lowZ ||
        D[o + 2] > highY ||
        D[o + 3] < lowY
      )
        continue
      // Möller and Trumbore, with the segment as a ray of length one.
      const ux = D[o + 9],
        uy = D[o + 10],
        uz = D[o + 11],
        vx = D[o + 12],
        vy = D[o + 13],
        vz = D[o + 14]
      const px = dy * vz - dz * vy,
        py = dz * vx - dx * vz,
        pz = dx * vy - dy * vx
      const det = ux * px + uy * py + uz * pz
      if (det > -1e-9 && det < 1e-9) continue
      const inv = 1 / det
      const tx = ax - D[o + 6],
        ty = ay - D[o + 7],
        tz = az - D[o + 8]
      const u = (tx * px + ty * py + tz * pz) * inv
      if (u < 0 || u > 1) continue
      const qx = ty * uz - tz * uy,
        qy = tz * ux - tx * uz,
        qz = tx * uy - ty * ux
      const v = (dx * qx + dy * qy + dz * qz) * inv
      if (v < 0 || u + v > 1) continue
      const t = (vx * qx + vy * qy + vz * qz) * inv
      if (t > 0 && t < nearest) {
        if (any) return t
        nearest = t
      }
    }
    return nearest
  }

  tally() {
    const n = this.rays
    this.rays = 0
    return n
  }
}

function span(model: T.Object3D) {
  let reach = 0
  model.updateWorldMatrix(true, true)
  model.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const g = o.geometry as T.BufferGeometry
    if (!g.boundingSphere) g.computeBoundingSphere()
    ball.copy(g.boundingSphere!).applyMatrix4(o.matrixWorld)
    reach = Math.max(
      reach,
      Math.hypot(ball.center.x - model.position.x, ball.center.z - model.position.z) + ball.radius,
    )
  })
  return reach
}
