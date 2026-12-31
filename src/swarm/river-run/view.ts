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
import { initialSize, landing, positionCargo, trimCargo } from '../../cargo'
import { animateRiders, joinRide } from '../../riders'
import { walker } from '../../people'
import { isRider, firstRider } from '../../neighbours'
import { model } from '../../props'
import { clamp } from '../../geo'
import type { Item } from '../../items'
import { bumboat, parcel, waterfront } from './quays'
import { gap, local, paving, shift } from './river'
import { kinds, crestRadius } from './boats'
import type { Run } from './run'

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
  private banks: () => void
  private pieces: T.Object3D[] = []
  private props = new Map<Item, T.Mesh>()
  private markers = new Map<Item, T.Mesh>()
  private frames = new Map<number, T.BufferGeometry>()
  private boats: T.Group[] = []
  private foam: T.Mesh[][] = []
  tilt = 0
  zoom = 1
  constructor(
    readonly g: Run,
    readonly renderer: LiteRenderer | T.WebGLRenderer,
  ) {
    const scene = this.scene
    scene.fog = new T.Fog(0xafe6fa, 72, g.giant ? 580 : 305)
    this.banks = waterfront(g, scene)
    const ring = new T.RingGeometry(0.955, 1, 18, 1, Math.PI * 0.085, Math.PI * 0.83)
    const spray = new T.MeshBasicMaterial({ color: 0xd7fff4, side: T.DoubleSide })
    for (const boat of g.fleet) {
      const hull = bumboat(boat.number)
      this.boats.push(hull)
      scene.add(hull)
      this.foam.push(
        Array.from({ length: 18 }, () => {
          const mesh = new T.Mesh(ring, spray)
          mesh.rotation.x = -Math.PI / 2
          scene.add(mesh)
          return mesh
        }),
      )
    }
    this.sight.use(scene)
    // A cut through a facade should never punch through the ground beneath it.
    for (const paving of scene.getObjectsByProperty('name', 'Paving')) this.sight.restore(paving)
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
    for (const [i, b] of g.fleet.entries()) {
      const hull = this.boats[i],
        { item } = b
      hull.visible = !g.taken.has(item.id) && gap(g, item) < (g.giant ? 460 : 241)
      hull.position.set(item.x, 0.047 * Math.sin(t * 2 + i) + 0.18 * b.heave, item.z)
      hull.rotation.set(0.051 * b.heave, Math.PI / 2 - item.yaw, 0.017 * Math.sin(t * 1.7 + i), 'YXZ')
      for (const [j, m] of this.foam[i].entries()) {
        const crest = b.crests[j]
        m.visible = hull.visible && !!crest
        if (!m.visible) continue
        const age = t - crest.born
        m.position.set(crest.x, 0.044, crest.z)
        m.scale.setScalar(crestRadius(age))
        m.rotation.set(-Math.PI / 2, -crest.yaw + Math.PI, 0, 'YXZ')
      }
    }
    const wet = this.wake.update(g, 0, d)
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
    this.scene.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose()
    })
    this.scene.clear()
    this.props.clear()
    this.frames.clear()
    this.pieces.length = 0
    if (this.renderer instanceof T.WebGLRenderer) this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
