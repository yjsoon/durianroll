import * as T from 'three'
import { Beacon } from './beacon'
import { Wharves } from './strait'
import type { HarbourData } from './harbour'
import { mat } from './art'
import { harbourTypes, buoy, crane, ship, stack, type PortItem } from './harbour'
import { portGeometry } from './ships'
import type { Game } from './game'
import type { Sightline } from './sightline'
import { Swell } from './swell'
import { QuayLights } from './swarm/quay-lights'

const lanterns = [0xff3526, 0x00e686, 0xfffff8, 0xffd537, 0xfff2b3].map((c) => new T.Color(c))
const tints = [0xffffff, 0xffe8d2, 0xd1eaff, 0xfaf8e6, 0xffdecb, 0xd0f4ee].map((t) => new T.Color(t))
const plain = new T.Color(0xffffff)
const shade = new T.Color(0x235b78)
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
  put(it: PortItem, x: number, y: number, z: number, tint = plain, roll = 0, pitch = 0) {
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
    // Yaw stays on the surveyed course. Pitch about local Z, roll
    // about local X, then apply the hull's three existing scale factors.
    const cp = pitch ? Math.cos(pitch) : 1,
      sp = pitch ? Math.sin(pitch) : 0,
      cr = roll ? Math.cos(roll) : 1,
      sr = roll ? Math.sin(roll) : 0
    const e0 = Math.fround(c * cp * x),
      e1 = Math.fround(sp * x),
      e2 = Math.fround(-s * cp * x),
      e4 = Math.fround((s * sr - c * sp * cr) * y),
      e5 = Math.fround(cp * cr * y),
      e6 = Math.fround((s * sp * cr + c * sr) * y),
      e8 = Math.fround((c * sp * sr + s * cr) * z),
      e9 = Math.fround(-cp * sr * z),
      e10 = Math.fround((c * cr - s * sp * sr) * z),
      e12 = Math.fround(it.x),
      e13 = Math.fround(this.elevation),
      e14 = Math.fround(it.z)
    if (
      n < this.last &&
      a[i] === e0 &&
      a[i + 1] === e1 &&
      a[i + 2] === e2 &&
      a[i + 4] === e4 &&
      a[i + 5] === e5 &&
      a[i + 6] === e6 &&
      a[i + 8] === e8 &&
      a[i + 9] === e9 &&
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
    a[i + 1] = e1
    a[i + 2] = e2
    a[i + 4] = e4
    a[i + 5] = e5
    a[i + 6] = e6
    a[i + 8] = e8
    a[i + 9] = e9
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
  private swell = new Swell()
  private lights = new QuayLights(this.root)
  private lamps?: Pool
  private lens = new T.Color()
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
    this.root.add(this.wharves.root, this.swell.mesh)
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
    const clock = g.cableRide?.line.id === 'faber' ? 1626 + g.elapsed : g.streetTime
    port.update(clock)
    this.swell.begin(g, clock)
    this.lights.begin(g, cam, fog)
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
      // Keep the long booms and hulls legible against the lifted sea skyline.
      // Reuse their far pools, berth positions and original pickup IDs.
      const chart = g.sea && (it.idx === 12 || it.idx === 14 || (ferry && it.length >= 140))
      const limit = Math.min(fog + it.r + extra, it.s * (float ? 85 : row ? 132 : it.moving || chart ? 515 : 247))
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
      const swell = fromSea && (float || ratio < (it.moving ? 6 : 5.4)) ? this.swell : undefined
      if (swell) swell.pose(it, g, ratio)
      p.elevation = h + (swell?.heave ?? 0)
      const profile = harbourTypes[it.idx]
      p.put(
        it,
        it.length / profile.length,
        (it.raised ? 1 : it.height / profile.height) * (chart ? 2.2 : 1),
        (it.width / profile.width) * (chart ? 1.65 : 1),
        tints[it.paint % tints.length],
        swell?.roll,
        swell?.pitch,
      )
      if (it.moving) this.lights.ship(it, p.mesh)
      if (fromSea && ratio < 32) {
        const shadow = (this.silhouettes ??= new Pool(
          this.root,
          new T.CircleGeometry(0.5, 12).rotateX(-Math.PI / 2),
          1250,
          new T.MeshBasicMaterial({ transparent: true, opacity: 0.31, depthWrite: false }),
        ))
        shadow.elevation = 0.019
        shadow.put(it, it.length * 1.08, 1, it.width * (float ? 1.55 : 1.59), shade)
      }
      if (float && swell && ratio < 34) {
        const lamps = (this.lamps ??= new Pool(
          this.root,
          new T.CylinderGeometry(0.535, 0.558, 0.44, 8).translate(0, 3.47, 0),
          this.capacity.slice(16, 21).reduce((a, b) => a + b, 0),
          new T.MeshBasicMaterial(),
        ))
        const flash = Math.max(0, Math.sin(clock * (it.idx === 18 ? 5.8 : 3.4) + it.paint)) ** 4
        this.lens
          .copy(lanterns[it.idx - 16])
          .multiplyScalar(0.42 + flash * 0.73)
          .lerp(plain, flash * 0.58)
        lamps.elevation = p.elevation
        lamps.put(it, 1, 1, 1, this.lens, swell.roll, swell.pitch)
        swell.buoy(it, 0.042, ratio)
      } else if (ferry) this.swell.hull(it, Math.max(0.042, Math.min(0.48, d * 0.004)), ratio)
    }
    for (const p of this.pools.values()) p.reset(dirty)
    this.lamps?.reset()
    this.silhouettes?.reset(dirty)
    if (dirty) {
      this.floats.length = 0
      for (const c of port.cells.values()) {
        if (!close(c.x, c.z, c.r) || !sees(c.x, 34, c.z, c.r + 91 + extra)) continue
        for (const t of c.items) {
          // Nearby anchored hulls move in the swell, distant ones keep
          // their static prefix until the camera crosses this padded rim.
          if (t.k === ship && (t.x - x) ** 2 + (t.z - z) ** 2 + y * y < (5.5 * t.s + margin) ** 2)
            this.floats.push(t)
          else paint(t)
        }
        if (d < 4200 && (x - c.x) ** 2 + (z - c.z) ** 2 + y * y < (c.r + 9900) ** 2)
          for (const t of c.rows) paint(t)
        if (d < 256 && Math.abs(x - c.x) < c.r + 530 && Math.abs(z - c.z) < c.r + 530)
          for (const t of c.floats) this.floats.push(t)
      }
      for (const p of this.pools.values()) p.retain()
      this.silhouettes?.retain()
    }
    for (const a of port.underway) paint(a.it)
    for (const t of this.floats) paint(t)
    for (const p of this.pools.values()) p.finish(cut)
    this.swell.end()
    this.lights.end(cut)
    this.lamps?.finish(cut)
    this.silhouettes?.finish()
  }
}
