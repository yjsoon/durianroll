import * as T from 'three'
import { mat, Art, gold, cream } from '../../art'
import { LiteRenderer } from '../../lite'
import { tradeWinds } from '../../tropics'
import { durian, Expression } from '../../durian'
import { LoadContact } from '../../load-contact'
import { Grounding } from '../../grounding'
import { Boom } from '../../boom'
import { Sightline } from '../../sightline'
import { Wake } from '../../wake'
import { Foam } from '../../foam'
import { Waterline } from '../../waterline'
import { surfaceHeight } from '../../buoyancy'
import { initialSize, landing, positionCargo, trimCargo } from '../../cargo'
import { animateRiders, joinRide } from '../../riders'
import { walker } from '../../people'
import { isRider, firstRider } from '../../neighbours'
import { model } from '../../props'
import { clamp } from '../../geo'
import type { Item } from '../../items'
import { bumboat, parcel, waterfront } from './quays'
import { gap, local, paving, shift } from './river'
import { kinds, crestRadius, type Launch } from './boats'
import type { Run } from './run'
import { RiverSpray } from '../river-spray'

// A pair of broken curling shoulders following the same expanding fronts
// that lift the durian. The whole visible fleet shares one foam buffer.
function flecks(foam: Foam, boat: Launch, t: number) {
  for (const c of boat.crests) {
    const age = t - c.born,
      strength = (1 - age / 3.8) * c.power,
      r = crestRadius(age)
    if (strength < 0.08) continue
    for (const s of [-1, 1]) {
      const phase = 3.82 * c.born + s
      for (let j = 0; j < 3; j++) {
        const a = c.yaw + s * (1.41 + j * 0.46 + 0.13 * Math.sin(phase + j)),
          b = a + s * (0.18 + 0.1 * Math.cos(phase - j)),
          ax = Math.sin(a),
          az = -Math.cos(a),
          bx = Math.sin(b),
          bz = -Math.cos(b)
        const width = 0.07 + 0.19 * strength
        foam.band(
          c.x,
          0.031,
          c.z,
          ax * r,
          az * r,
          ax * width,
          az * width,
          c.x,
          0.031,
          c.z,
          bx * r,
          bz * r,
          bx * width * 0.27,
          bz * width * 0.27,
          strength * (j === 0 ? 0.56 : 0.34),
          true,
        )
      }
    }
  }
}

export class RiverView {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(62, 1, 0.04, 1050)
  shell = durian()
  private sky = tradeWinds()
  private face = new Expression(this.shell)
  private support = new LoadContact(this.shell)
  private grounding = new Grounding()
  private boom = new Boom()
  private sight = new Sightline()
  private wake: Wake
  private spray: RiverSpray
  private banks: () => void
  private pieces: T.Object3D[] = []
  private props = new Map<Item, T.Mesh>()
  private markers = new Map<Item, T.Mesh>()
  private frames = new Map<number, T.BufferGeometry>()
  private boats: T.Group[] = []
  private shadows: T.InstancedMesh
  private pose = new T.Object3D()
  private foam = new Foam()
  private waterline = new Waterline()
  tilt = 0
  zoom = 1
  constructor(
    readonly g: Run,
    readonly renderer: LiteRenderer | T.WebGLRenderer,
  ) {
    const scene = this.scene
    // At a 200 m camera boom the street-level near plane wastes the depth
    // range. Distant lane paint and even the bank flickered through water.
    if (g.giant) this.camera.near = 2
    scene.fog = new T.Fog(0xafe6fa, 72, g.giant ? 580 : 305)
    this.banks = waterfront(g, scene, renderer instanceof LiteRenderer)
    for (const boat of g.fleet) {
      const hull = bumboat(boat.number)
      this.boats.push(hull)
      scene.add(hull)
    }
    this.sight.use(scene)
    // A cut through a facade should never punch through the ground beneath it.
    for (const paving of scene.getObjectsByProperty('name', 'Paving')) this.sight.restore(paving)
    this.sight.restore(scene.getObjectByName('River')!)
    this.waterline.use(this.shell)
    this.shadows = new T.InstancedMesh(
      new T.CircleGeometry(1, 14).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: 0x155465, transparent: true, opacity: 0.44, depthWrite: false }),
      g.fleet.length,
    )
    this.shadows.name = 'Hull shade'
    this.shadows.frustumCulled = false
    this.shadows.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.foam.mesh.name = 'Bumboat wakes'
    scene.add(this.foam.mesh, this.shadows)
    for (const t of g.items) {
      const stamp = g.manifest.includes(t)
      const mesh = new T.Mesh(stamp ? parcel(t.k) : isRider(t.k) ? this.walk(t.k, 0) : model(t.k), mat)
      mesh.scale.setScalar(t.s)
      this.props.set(t, mesh)
      scene.add(mesh)
      if (stamp) {
        const m = new Art()
          .add(new T.OctahedronGeometry(0.5), gold, 0, 0.86, 0, 0.6, 0.92, 0.6)
          .add(new T.OctahedronGeometry(0.5), cream, 0, 0.86, 0, 0.68, 0.46, 0.68)
          .mesh(false)
        this.markers.set(t, m)
        scene.add(m)
      }
    }
    this.wake = new Wake(g.river.water, [], g.buoyancy)
    this.spray = new RiverSpray(scene, renderer instanceof LiteRenderer)
    const sun = new T.DirectionalLight(0xfff1d2, 2.05)
    sun.position.set(44, 76, 25)
    this.shell.rotation.set(-0.243, -g.yaw, 0.039, 'YXZ')
    scene.add(
      this.sky,
      sun,
      new T.HemisphereLight(0xfffaff, 0xc4d8ff, 1.93),
      this.grounding.shadow,
      this.wake.root,
      this.shell,
    )
    g.pickup = (t) => {
      const previous = trimCargo(this.pieces, t, g.elapsed, g.manifest.includes(t))
      if (previous === -2) return
      if (previous >= 0) this.pieces.splice(previous, 1)[0].removeFromParent()
      const piece = new T.Group()
      const mesh =
        t.k === kinds.launch
          ? this.boats[g.fleet.findIndex((b) => b.item === t)].clone()
          : new T.Mesh(this.props.get(t)!.geometry, mat)
      if (t.k === kinds.launch) {
        this.sight.restore(mesh)
        mesh.scale.setScalar(1 / t.s)
        mesh.position.set(0, 0, 0)
        mesh.rotation.set(0, 0, 0)
        mesh.visible = true
      }
      piece.add(mesh)
      this.waterline.use(piece)
      piece.userData = { item: t, d: g.d, at: g.elapsed, original: initialSize(t, g.d) }
      piece.scale.setScalar(piece.userData.original)
      landing(piece, this.shell, this.pieces, t, g.yaw, g.vx, g.vz, g.d, 0.32)
      if (isRider(t.k)) joinRide(piece, t.id, t.k)
      this.shell.add(piece)
      this.pieces.push(piece)
    }
    this.resize()
  }
  private walk(k: number, time: number) {
    const frame = Math.floor(time * 12) % 8,
      id = k * 8 + frame
    if (!this.frames.has(id)) this.frames.set(id, walker(k - firstRider, (frame * Math.PI) / 4))
    return this.frames.get(id)!
  }
  resize() {
    const aspect = innerWidth / innerHeight
    this.camera.aspect = aspect
    this.camera.fov = aspect < 0.95 ? clamp(53 / aspect, 68, 90) : 62
    this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(
      Math.min(1.6, devicePixelRatio, Math.sqrt(1400000 / (innerWidth * innerHeight))),
    )
    this.renderer.setSize(innerWidth, innerHeight)
  }
  step(dt: number, side: number, forward: number, boost: boolean) {
    const { g } = this,
      { x, z } = g
    g.step(dt, side, forward, boost)
    this.support.turn(g.x - x, g.z - z, g.d)
  }
  draw(dt: number) {
    const { g, camera, shell } = this,
      { x, z, d, streetTime: t } = g
    this.banks()
    for (const [item, obj] of this.props) {
      const person = isRider(item.k),
        marker = this.markers.get(item)
      obj.visible = !g.taken.has(item.id) && gap(item, g) < (marker ? 116 : person ? 36 : 24)
      if (marker) marker.visible = obj.visible
      if (!obj.visible) continue
      if (person) obj.geometry = this.walk(item.k, t + (item.z % 1) + 1)
      obj.position.set(item.x, (item.lift ?? 0) + 0.027, item.z)
      obj.rotation.y = Math.PI / 2 - item.yaw
      if (marker) {
        marker.scale.setScalar(Math.max(1, d * 0.86))
        marker.rotation.y = t * 2
        marker.position.set(item.x, obj.position.y + (g.steady ? 0 : 0.09 * Math.sin(t * 4)), item.z)
      }
    }
    this.foam.begin()
    this.shadows.count = 0
    for (const [i, b] of g.fleet.entries()) {
      const hull = this.boats[i],
        { item } = b
      hull.visible = !g.taken.has(item.id) && gap(g, item) < (g.giant ? 460 : 241)
      if (!hull.visible) continue
      hull.position.set(item.x, 0.047 * Math.sin(t * 2 + i) + 0.18 * b.heave, item.z)
      hull.rotation.set(0.051 * b.heave, Math.PI / 2 - item.yaw, 0.017 * Math.sin(t * 1.7 + i), 'YXZ')
      if (gap(g, item) < 118) {
        this.pose.position.set(item.x - 0.5, 0.019, item.z - 0.36)
        this.pose.rotation.y = Math.PI / 2 - item.yaw
        this.pose.scale.set(6.85, 1, 2.34)
        this.pose.updateMatrix()
        this.shadows.setMatrixAt(this.shadows.count++, this.pose.matrix)
        flecks(this.foam, b, t)
      }
    }
    this.shadows.visible = this.shadows.count > 0
    if (this.shadows.visible) this.shadows.instanceMatrix.needsUpdate = true
    this.foam.end()
    const wet = this.wake.update(g, 0, d)
    this.spray.update(g, d, surfaceHeight(d), g.heave)
    this.waterline.update(x, surfaceHeight(d), z, d, wet ? this.wake.immersion : 0, t)
    this.grounding.update(g, d, 0, wet)
    this.grounding.shadow.position.y = g.roof + 0.032
    this.grounding.shadow.material.opacity = wet ? 0.17 : 0.48
    shell.position.set(x, g.roof + d * (0.515 - this.wake.immersion) + (g.steady ? 0 : g.heave * 0.12), z)
    shell.scale.setScalar(d)
    this.face.update(g, t, dt)
    animateRiders(this.pieces, t)
    positionCargo(this.pieces, d, false, g)
    this.support.place(this.grounding, this.pieces, d, dt, wet)
    const portrait = +(camera.aspect < 0.9)
    const pitch = (g.giant ? 0.54 : 0.27) + this.tilt
    const reach = (Math.max(2.72, d * 3.25) + d * portrait * 0.37) * this.zoom
    const { radius, lift } = this.boom.measure(g, d, reach, pitch, g.roof, dt, portrait)
    const eye = shift(g, -radius * Math.cos(pitch + lift), 0)
    let y = g.roof + d * 0.61 + radius * Math.sin(pitch + lift)
    // Coming down Read, the eye is still on the deck behind the player.
    // Apply the soffit only to a player on the bank or in the water.
    if (!g.giant && g.roof > paving) {
      y = Math.max(y, g.river.tradeHeight(g.river.trade.project(eye).s) + d * 0.61)
    } else if (!g.giant) {
      for (const b of g.river.bridges) {
        const { along, right } = local(b, eye)
        if (Math.abs(along) < b.length / 2 + d && Math.abs(right) < b.width / 2 + d)
          y = Math.min(y, b.height - 0.28)
      }
    }
    camera.position.set(eye.x, y, eye.z)
    const target = shift(g, d * 0.75, 0)
    camera.lookAt(target.x, g.roof + d * (wet ? 0.59 : 0.91) + 0.08, target.z)
    this.sky.position.copy(camera.position)
    this.sky.scale.setScalar(camera.far)
    this.sight.update(camera, shell.position, d)
    this.renderer.render(this.scene, camera)
  }
  dispose() {
    // A trip has its own document and renderer, never the main run's context.
    const maps = new Set<T.CanvasTexture>()
    this.scene.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose()
        if (o.material.map instanceof T.CanvasTexture) maps.add(o.material.map)
      }
      if (o instanceof T.InstancedMesh) o.dispose()
    })
    for (const map of maps) map.dispose()
    this.scene.clear()
    this.props.clear()
    this.frames.clear()
    this.pieces.length = 0
    if (this.renderer instanceof T.WebGLRenderer) this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
