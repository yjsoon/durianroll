import * as T from 'three'
import { Beacon } from './beacon'
import { Wharves } from './strait'
import type { HarbourData } from './harbour'
import { mat } from './art'
import { harbourTypes, buoy, crane, ship, stack, type PortItem } from './harbour'
import { portGeometry } from './ships'
import type { Game } from './game'
import type { Sightline } from './sightline'

function wakeGeometry() {
  const points: number[] = []
  const colors: number[] = []
  const add = (x: number, z: number, color: number) => {
    points.push(x, 0, z)
    const c = new T.Color(color)
    colors.push(c.r, c.g, c.b)
  }
  const white = 0xf2ffff,
    spray = 0x95eae9
  function streak(x: number, z: number, u: number, v: number, w: number, s: number) {
    add(x, z, white)
    add(u, v, spray)
    add(x, z + s * w, white)
    add(x, z + s * w, white)
    add(u, v, spray)
    add(u, v + s * w * 0.12, spray)
  }
  for (const s of [-1, 1]) {
    streak(0.37, 0.26 * s, -0.48, 0.85 * s, 0.098, s)
    streak(-0.235, 0.602 * s, -1.53, 1.78 * s, 0.152, s)
    streak(-0.48, 0.079 * s, -1.29, 0.34 * s, 0.195, s)
    streak(-0.43, 0.308 * s, -0.98, 0.623 * s, 0.081, s)
    for (let i = 0; i < 6; i++) {
      const a = -0.431 - 0.126 * i
      streak(a, (0.797 + 0.123 * i) * s, a - 0.102, (0.967 + 0.123 * i) * s, 0.057, s)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}
const tints = [0xffffff, 0xffe8d2, 0xd1eaff, 0xfaf8e6, 0xffdecb, 0xd0f4ee].map((t) => new T.Color(t))
const plain = new T.Color(0xffffff)
class Pool {
  mesh: T.InstancedMesh
  private prefix = 0
  private changed = false
  private last = 0
  constructor(root: T.Group, geom: T.BufferGeometry, capacity: number, material = mat, shadow = false) {
    const m = (this.mesh = new T.InstancedMesh(geom, material, capacity))
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.setColorAt(0, plain)
    m.instanceColor!.setUsage(T.DynamicDrawUsage)
    m.count = 0
    m.frustumCulled = false
    m.castShadow = m.receiveShadow = shadow
    m.visible = false
    root.add(m)
  }
  retain() {
    this.prefix = this.mesh.count
  }
  reset(rebuild = true) {
    this.last = this.mesh.count
    this.mesh.count = rebuild ? 0 : this.prefix
    this.changed = false
  }
  put(it: PortItem, x: number, y: number, z: number, tint = plain) {
    const m = this.mesh,
      n = m.count++
    // Column-major local +X is the bow. Reuse untouched GPU buffers on a
    // fixed camera, even while other vessels and the player are moving.
    const a = m.instanceMatrix.array,
      i = 16 * n,
      c = Math.cos(it.yaw),
      s = Math.sin(it.yaw)
    const colors = m.instanceColor!.array,
      j = 3 * n
    const e0 = Math.fround(c * x),
      e2 = Math.fround(-s * x),
      e5 = Math.fround(y)
    const e8 = Math.fround(s * z),
      e10 = Math.fround(c * z),
      e12 = Math.fround(it.x),
      e13 = Math.fround(this.elevation),
      e14 = Math.fround(it.z)
    if (
      n < this.last &&
      a[i] === e0 &&
      a[i + 2] === e2 &&
      a[i + 5] === e5 &&
      a[i + 8] === e8 &&
      a[i + 10] === e10 &&
      a[i + 12] === e12 &&
      a[i + 13] === e13 &&
      a[i + 14] === e14 &&
      colors[j] === Math.fround(tint.r) &&
      colors[j + 1] === Math.fround(tint.g) &&
      colors[j + 2] === Math.fround(tint.b)
    )
      return
    a[i] = e0
    a[i + 2] = e2
    a[i + 5] = e5
    a[i + 8] = e8
    a[i + 10] = e10
    a[i + 12] = e12
    a[i + 13] = e13
    a[i + 14] = e14
    m.setColorAt(n, tint)
    this.changed = true
  }
  elevation = 0
  finish(cut?: Sightline) {
    const m = this.mesh
    m.visible = m.count > 0
    if (!m.visible) return
    if (cut) cut.use(m)
    if (!this.changed) return
    for (const a of [m.instanceMatrix, m.instanceColor!]) {
      a.clearUpdateRanges()
      a.addUpdateRange(0, m.count * a.itemSize)
      a.needsUpdate = true
    }
  }
}
export class HarbourView {
  root = new T.Group()
  private pools = new Map<number, Pool>()
  private frustum = new T.Frustum()
  private pv = new T.Matrix4()
  private sphere = new T.Sphere()
  private wharves: Wharves
  private silhouettes?: Pool
  private foam?: Pool
  private marker = new Beacon()
  private capacity: number[] = []
  private cameraAt = new T.Vector3()
  private cameraFacing = new T.Quaternion()
  private revision = -1
  private scale = -1
  private fov = -1
  private aspect = -1
  private capped = false
  private floats: PortItem[] = []

  constructor(
    scene: T.Scene,
    private game: Game,
    data: HarbourData,
  ) {
    this.wharves = new Wharves(data)
    this.root.add(this.wharves.root)
    this.root.name = 'Harbour'
    scene.add(this.root)
    for (const it of game.port!.byId.values()) this.capacity[it.idx] = (this.capacity[it.idx] || 0) + 1
  }
  private get(it: PortItem, lod: number) {
    const v = it.k === stack ? (lod === 3 ? 0 : it.paint % 4) : it.raised && lod < 3 ? 9 : 0
    const code = it.idx * 100 + lod * 10 + v
    let p = this.pools.get(code)
    if (!p) {
      const max = this.capacity[it.idx]
      p = new Pool(this.root, portGeometry(it.idx, lod, v === 9, v), max, mat, lod === 0)
      this.pools.set(code, p)
    }
    return p
  }
  update(
    cam: T.PerspectiveCamera,
    fog: number,
    water: number,
    relief: (x: number, z: number) => number,
    cut?: Sightline,
  ) {
    const g = this.game,
      port = g.port!
    this.root.visible = !g.indoors && !g.won && !g.tunnel
    if (!this.root.visible) return
    // Independently phase the port clock for a cable outing. The
    // ferry leaves HarbourFront on player input without a discontinuity
    // for the cabins already visible along the hillside.
    port.update(g.cableRide?.line.id === 'faber' ? 1626 + g.elapsed : g.streetTime)
    this.marker.hide()
    const fix = g.portRun?.focus
    if (fix && !g.sea && g.eligible(fix))
      this.marker.point(this.root, g, fix.x, fix.z, fix.height + (fix.k === ship ? 0 : relief(fix.x, fix.z)))

    if (!cut) cam.updateMatrixWorld()
    this.frustum.setFromProjectionMatrix(
      this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    )
    const { x, y, z } = cam.position
    const d = g.visual
    this.wharves.update(x, z, d, fog)
    // Reuse the static prefix of each batch. Ships under way and bobbing
    // marks are appended afresh, so they never wait for the camera. Cull
    // a padded cone and invalidate before the lens can move past its rim.
    const margin = Math.max(0.55, d * 0.184)
    const dirty =
      this.revision !== g.taken.portRevision ||
      this.cameraAt.distanceToSquared(cam.position) > margin * margin ||
      Math.abs(this.cameraFacing.dot(cam.quaternion)) < 0.99975 ||
      Math.abs(this.fov - cam.fov) > 1 ||
      this.aspect !== cam.aspect ||
      this.capped !== g.sea ||
      Math.abs(this.scale - d) > 0.042 * d ||
      (d > 150 && d < 275 && this.scale !== d)
    if (dirty) {
      this.revision = g.taken.portRevision
      this.scale = d
      this.capped = g.sea
      this.fov = cam.fov
      this.aspect = cam.aspect
      this.cameraAt.copy(cam.position)
      this.cameraFacing.copy(cam.quaternion)
    }
    const extra = fog * 0.073 + margin

    // Fog and projected sizes are measured from the lens, not the ball.
    const close = (a: number, b: number, r: number) =>
      Math.abs(x - a) < fog + r + extra && Math.abs(z - b) < fog + r + extra
    const sees = (a: number, h: number, b: number, r: number) => {
      this.sphere.center.set(a, h, b)
      this.sphere.radius = r
      return this.frustum.intersectsSphere(this.sphere)
    }
    const paint = (it: PortItem) => {
      const dx = it.x - x,
        dz = it.z - z
      const q = dx * dx + dz * dz + y * y
      const float = it.k === buoy,
        ferry = it.k === ship,
        row = it.k === stack
      const limit = Math.min(fog + it.r + extra, it.s * (float ? 85 : row ? 132 : it.moving ? 515 : 247))
      if (q > limit * limit || g.taken.has(it.id) || (it.coast && g.taken.has(it.coast))) return
      const half = it.height * 0.5
      const dist = Math.sqrt(q)
      if (!sees(it.x, half, it.z, it.r + half + margin + dist * 0.073)) return
      const ratio = dist / it.s
      const lod = float
        ? dist < 140
          ? 0
          : 1
        : row
          ? dist < 123 && it.length > 43
            ? 0
            : dist < 338
              ? 1
              : dist < 1580
                ? 2
                : 3
          : ratio < (ferry ? 2.95 : 3.74)
            ? 0
            : ratio < 9.25
              ? 1
              : ratio < (it.k === crane ? 22 : 29)
                ? 2
                : 3
      const fromSea = ferry || float
      const h = fromSea ? Math.max(water, -0.65) : relief(it.x, it.z)
      const p = this.get(it, lod)
      p.elevation = h + (float ? Math.sin(g.streetTime * 1.78 + it.paint) * 0.144 : 0)
      const profile = harbourTypes[it.idx]
      p.put(
        it,
        it.length / profile.length,
        it.raised ? 1 : it.height / profile.height,
        it.width / profile.width,
        tints[it.paint % tints.length],
      )
      if (fromSea && ratio < 32) {
        const shadow = (this.silhouettes ??= new Pool(
          this.root,
          new T.CircleGeometry(0.5, 12).rotateX(-Math.PI / 2),
          1250,
          new T.MeshBasicMaterial({ color: 0x235b78, transparent: true, opacity: 0.31, depthWrite: false }),
        ))
        shadow.elevation = Math.max(water, -0.61) + 0.048
        shadow.put(it, it.length * 1.08, 1, it.width * (float ? 1.55 : 1.59))
      }
      if (!it.moving || ratio > 98) return
      const foam = (this.foam ??= new Pool(
        this.root,
        wakeGeometry(),
        port.underway.length,
        new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
      ))
      foam.elevation = Math.max(water, -0.59) + 0.165
      foam.put(
        it,
        it.length * (1.04 + Math.sin(g.streetTime * 2.23 + it.paint) * 0.067),
        1,
        it.width * (1.01 + 0.065 * Math.cos(g.streetTime * 3.3 + it.paint)),
      )
    }
    for (const p of this.pools.values()) p.reset(dirty)
    this.foam?.reset()
    this.silhouettes?.reset(dirty)
    if (dirty) {
      this.floats.length = 0
      for (const c of port.cells.values()) {
        if (!close(c.x, c.z, c.r) || !sees(c.x, 34, c.z, c.r + 91 + extra)) continue
        for (const t of c.items) paint(t)
        if (d < 4200 && (x - c.x) ** 2 + (z - c.z) ** 2 + y * y < (c.r + 9900) ** 2)
          for (const t of c.rows) paint(t)
        if (d < 256 && Math.abs(x - c.x) < c.r + 530 && Math.abs(z - c.z) < c.r + 530)
          for (const t of c.floats) this.floats.push(t)
      }
      for (const p of this.pools.values()) p.retain()
      this.silhouettes?.retain()
    }
    for (const t of this.floats) paint(t)
    for (const a of port.underway) paint(a.it)
    for (const p of this.pools.values()) p.finish(cut)
    this.foam?.finish()
    this.silhouettes?.finish()
  }
}
