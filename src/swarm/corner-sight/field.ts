import * as T from 'three'

// A few hundred triangles of the real building models around the player,
// kept in world space. Building outlines miss the fins, canopies and
// ledges that the models add, and those are what the lens meets in an
// alley. The field is updated independently of the camera orientation.

// Nearby facades can contain over 16,000 triangles. Consecutive faces
// often form a window, a flight of stairs or a strip of the same floor.
// Keep small local boxes for the large translated meshes. Reusing the
// geometry's draw order keeps the gather limit deterministic.
const block = 32 * 3
type Runs = {
  position: T.BufferAttribute
  index: T.BufferAttribute | null
  pv: number
  iv?: number
  first: number
  last: number
  boxes: Float32Array
}
const cache = new WeakMap<T.BufferGeometry, Runs>()

function runs(g: T.BufferGeometry, position: T.BufferAttribute, first: number, last: number) {
  const previous = cache.get(g)
  const index = g.index
  if (
    previous &&
    previous.position === position &&
    previous.index === index &&
    previous.first === first &&
    previous.last === last &&
    previous.pv === position.version &&
    previous.iv === index?.version
  )
    return previous.boxes
  const P = position.array, I = index?.array
  const boxes = new Float32Array(Math.ceil((last - first) / block) * 6)
  for (let i = first, o = 0; i < last; i += block, o += 6) {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity
    const end = Math.min(last, i + block)
    for (let k = i; k < end; k++) {
      const j = 3 * (I ? I[k] : k)
      const x = P[j], y = P[j + 1], z = P[j + 2]
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      y0 = Math.min(y0, y)
      y1 = Math.max(y1, y)
      z0 = Math.min(z0, z)
      z1 = Math.max(z1, z)
    }
    boxes[o] = x0
    boxes[o + 1] = x1
    boxes[o + 2] = y0
    boxes[o + 3] = y1
    boxes[o + 4] = z0
    boxes[o + 5] = z1
  }
  cache.set(g, { position, index, pv: position.version, iv: index?.version, first, last, boxes })
  return boxes
}

const stride = 15
const point = new T.Vector3()
const ball = new T.Sphere()

export class Field {
  /** Triangles in the current set. */
  count = 0
  /** Segment tests since the last call to `tally`. */
  rays = 0
  private data = new Float32Array(stride * 512)
  // Each pose has three lanes: centre (also crown), right and left.
  private readonly selected = Array.from({ length: 6 }, () => new Uint32Array(512))
  private readonly counts = new Uint32Array(6)
  private x = Infinity
  private z = Infinity
  private reach = 0
  private top = 0
  private sources = -1
  private age = 0

  clear() {
    this.count = 0
    this.sources = -1
  }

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
    const boxes =
      moved && last - first >= block * 16 && P instanceof Float32Array
        ? runs(geometry, position, first, last)
        : undefined
    let next = first, k = 0
    for (let i = first; i + 2 < last; i += 3) {
      if (boxes && i === next) {
        const j = k
        k += 6
        next += block
        if (
          boxes[j] + tx > x1 ||
          boxes[j + 1] + tx < x0 ||
          boxes[j + 2] + ty > top ||
          boxes[j + 3] + ty < floor ||
          boxes[j + 4] + tz > z1 ||
          boxes[j + 5] + tz < z0
        ) {
          i = next - 3
          continue
        }
      }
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

  /** Index the faces that can intersect the current or predicted camera
   * arm. Every lens lies on the same vertical plane, bounded by the two
   * shoulders. Testing a strip once can replace over 150 full scans on
   * a difficult turn. The exact test still decides every obstruction. */
  select(
    which: number, x: number, z: number, sin: number, cos: number,
    reach: number, width: number, edge: number, near: number, level: number,
  ) {
    // Keep projections conservative at map-scale Float32 coordinates.
    width += 0.01
    edge -= 0.01
    const D = this.data
    const lanes = this.selected
    if (this.count > lanes[which].length)
      for (let i = which; i < which + 3; i++) lanes[i] = new Uint32Array(D.length / stride)
    const middle = lanes[which], right = lanes[which + 1], left = lanes[which + 2]
    const endX = x - sin * reach, endZ = z + cos * reach
    const x0 = Math.min(x, endX) - width - near, x1 = Math.max(x, endX) + width + near
    const z0 = Math.min(z, endZ) - width - near, z1 = Math.max(z, endZ) + width + near
    const far2 = (reach + 0.01) ** 2
    let m = 0, r = 0, l = 0
    for (let o = 0; o < this.count * stride; o += stride) {
      if (D[o] > x1 || D[o + 1] < x0 || D[o + 4] > z1 || D[o + 5] < z0) continue
      if (D[o + 3] < level - 0.01 || D[o + 2] > level + reach + 0.01) continue
      const xA = D[o + 6] - x, zA = D[o + 8] - z
      const ax = xA * cos + zA * sin
      const bx = ax + D[o + 9] * cos + D[o + 11] * sin
      const cx = ax + D[o + 12] * cos + D[o + 14] * sin
      const low = Math.min(ax, bx, cx), high = Math.max(ax, bx, cx)
      if (low > width || high < -width) continue
      const az = zA * cos - xA * sin
      const bz = az + D[o + 11] * cos - D[o + 9] * sin
      const cz = az + D[o + 14] * cos - D[o + 12] * sin
      if (Math.max(az, bz, cz) < -near - 0.01) continue
      // On this vertical plane every lens lies inside the circle of
      // radius reach, even if the crane has swung past the vertical.
      const back = Math.max(0, Math.min(az, bz, cz)), up = Math.max(0, D[o + 2] - level)
      if (back * back + up * up > far2) continue
      if (low <= 0.01 && high >= -0.01) middle[m++] = o
      if (high >= edge) right[r++] = o
      if (low <= -edge) left[l++] = o
    }
    this.counts[which] = m
    this.counts[which + 1] = r
    this.counts[which + 2] = l
  }

  /** Does the segment from a to b pass through any gathered triangle?
   * Both faces count: a lens behind a wall must not look out through it. */
  blocked(ax: number, ay: number, az: number, bx: number, by: number, bz: number, which = -1) {
    return this.first(ax, ay, az, bx, by, bz, true, which) < 1
  }

  /** Share of the way from a to b that is clear: 1 when nothing is hit.
   * With `any`, stop at the first triangle found instead of the nearest. */
  first(ax: number, ay: number, az: number, bx: number, by: number, bz: number, any = false, which = -1) {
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
    const picks = which < 0 ? undefined : this.selected[which]
    const end = picks ? this.counts[which] : this.count
    for (let k = 0; k < end; k++) {
      const o = picks ? picks[k] : k * stride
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
