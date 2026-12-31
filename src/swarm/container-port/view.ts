import * as T from 'three'
import { mat } from '../../art'
import { Boom } from '../../boom'
import { initialSize, landing, positionCargo, trimCargo } from '../../cargo'
import { durian, Expression } from '../../durian'
import { smooth } from '../../geo'
import { Grounding } from '../../grounding'
import type { Item } from '../../items'
import { Batch } from '../../landmarks'
import { LiteRenderer } from '../../lite'
import { LoadContact } from '../../load-contact'
import { isRider } from '../../neighbours'
import { model } from '../../props'
import { animateRiders, joinRide } from '../../riders'
import { portGeometry } from '../../ships'
import { Sightline } from '../../sightline'
import { tradeWinds } from '../../tropics'
import { Wake } from '../../wake'
import { Waterline } from '../../waterline'
import { container, gantry, harbour, mesh, shipDeck, spreader } from './models'
import { height, width, quay, type Yard } from './yard'

export class PortView {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(62, 1, 0.045, 1250)
  shell = durian()
  tilt = 0
  zoom = 1
  private face = new Expression(this.shell)
  private support = new LoadContact(this.shell)
  private ground = new Grounding()
  private sky = tradeWinds()
  private sight = new Sightline()
  private boom = new Boom()
  private wake: Wake
  private water = new Waterline()
  private props = new Map<Item, T.Mesh>()
  private pieces: T.Group[] = []
  private platform = spreader()
  private trolley = new T.Group()
  private ropes = new T.Group()
  private target = new T.Group()
  private movers = new T.Group()
  constructor(
    readonly g: Yard,
    readonly renderer: LiteRenderer | T.WebGLRenderer,
    spacing: number[],
  ) {
    const { scene } = this
    scene.fog = new T.Fog(0xafe6fa, g.giant ? 400 : 55, g.giant ? 920 : 255)
    if (g.giant) this.camera.near = 3
    this.wake = new Wake(quay, [], g.buoyancy)
    harbour(scene, spacing, g.giant)
    const crane = gantry(),
      tug = new T.Mesh(portGeometry(7, 1), mat)
    tug.scale.set(5 / 30, 2 / 14, 0.2)
    this.props.set(g.crane, crane)
    this.props.set(g.ferry, shipDeck())
    this.props.set(g.tug, tug)
    const boxes = new Map<number, T.Mesh>()
    for (const [i, item] of g.boxes.entries()) {
      const key = i < 3 ? i : 3 + (i % 6)
      if (!boxes.has(key)) boxes.set(key, container(item.s, key))
      this.props.set(item, boxes.get(key)!.clone())
    }
    for (const it of g.items) {
      const p = new T.Mesh(model(it.k), mat)
      p.scale.setScalar(it.s)
      this.props.set(it, p)
    }
    const cart = new Batch(),
      cables = new Batch(),
      goal = new Batch(),
      trucks = new Batch()
    cart.box(0, 15.85, 0, 9.8, 0.77, 2.78, 0xf58d26)
    cart.box(3, 14.32, 0, 1.54, 1.55, 1.62, 0xffedba)
    cart.box(3, 14.8, 0, 1.58, 0.84, 1.66, 0x244963)
    for (const s of [-1, 1]) {
      for (const v of [-1, 1]) cables.box(2.81 * s, 0, 0.96 * v, 0.042, 1, 0.042, 0x25334c)
      for (let i = 0; i < 12; i++)
        goal.box(-i * 0.65, 0, s * (1 + i * 0.26), 0.52, 0.028, 0.17, 0xecfffa, -s * 0.4)
    }
    for (let i = 0; i < 28; i++) {
      const a = (i * Math.PI) / 14
      goal.box(-1.5 + Math.cos(a) * 1.35, 0, Math.sin(a) * 1.35, 0.16, 0.09, 0.31, 0xffc42e, a)
    }
    this.target.add(mesh(goal))
    this.trolley.add(mesh(cart))
    this.ropes.add(mesh(cables))
    for (const x of [-23, 9, 36]) {
      trucks.box(x, 0.42, 0, 7, 0.48, 2.1, 0x184163)
      trucks.box(x + 2.5, 0.89, 0, 2, 1.97, 2.08, 0xffaf26)
      trucks.box(x + 2.6, 1.7, 0, 1.86, 0.78, 2.11, 0x184163)
      for (const u of [-2.6, -1.6, 2.6]) trucks.rod([x + u, 0.5, -1.1], [x + u, 0.5, 1.1], 0.49, 0x203349, 9)
    }
    this.movers.add(mesh(trucks))
    scene.add(...this.props.values(), this.platform, this.trolley, this.ropes, this.target, this.movers)
    this.sight.use(scene)
    this.water.use(this.shell)
    const sun = new T.DirectionalLight(0xffebc5, 2.18)
    sun.position.set(42, 71, 29)
    scene.add(
      this.sky,
      sun,
      new T.HemisphereLight(0xfffaff, 0xc4d8ff, 1.91),
      this.shell,
      this.ground.shadow,
      this.wake.root,
    )
    this.shell.rotation.set(-0.24, 0, 0.04, 'YXZ')
    g.pickup = (t) => {
      const old = trimCargo(this.pieces, t, g.elapsed, t === g.crane)
      if (old === -2) return
      if (old >= 0) this.pieces.splice(old, 1)[0].removeFromParent()
      const piece = new T.Group(),
        node = this.props.get(t)!.clone()
      node.visible = true
      node.position.set(0, 0, t === g.crane ? -5.5 / t.s : 0)
      node.scale.multiplyScalar(1 / t.s)
      this.sight.restore(node)
      piece.add(node)
      this.water.use(piece)
      piece.userData = { item: t, d: g.d, at: g.elapsed, original: initialSize(t, g.d) }
      piece.scale.setScalar(piece.userData.original)
      landing(piece, this.shell, this.pieces, t, g.yaw, g.vx, g.vz, g.d, 0.32)
      if (isRider(t.k)) joinRide(piece, t.id, t.k)
      this.shell.add(piece)
      this.pieces.push(piece)
    }
    this.resize()
  }
  resize() {
    this.camera.aspect = innerWidth / innerHeight
    this.camera.fov = this.camera.aspect < 0.9 ? 82 : 62
    this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.6, Math.sqrt(1300000 / (innerWidth * innerHeight))),
    )
    this.renderer.setSize(innerWidth, innerHeight)
  }
  step(dt: number, side: number, forward: number, boost: boolean) {
    const { g } = this,
      { x, z } = g
    g.step(dt, side, forward, boost)
    this.support.turn(g.x - x - g.carriedX, g.z - z - g.carriedZ, g.d)
  }
  draw(dt: number) {
    const { g, shell, camera } = this,
      { x, z, d, yaw, lift, streetTime: t } = g
    for (const [item, obj] of this.props) {
      obj.visible = !g.taken.has(item.id) && (item.s > 2 || Math.hypot(x - item.x, z - item.z) < 18)
      if (!obj.visible || item === g.crane) continue
      obj.position.set(
        item.x,
        item === g.ferry
          ? g.shipY
          : item === g.tug
            ? 0.035 * Math.sin(t * 4)
            : (item.lift ?? 0) + (item.k >= 0 ? 0.03 : 0),
        item.z,
      )
    }
    this.movers.position.set(22 * Math.sin(t * 0.23), 0, 54)
    this.platform.visible = this.trolley.visible = this.ropes.visible = !g.taken.has(g.crane.id)
    this.platform.position.set(0, lift.y, lift.z)
    this.trolley.position.z = lift.rail
    this.ropes.position.copy(this.platform.position)
    this.ropes.scale.y = 16 - lift.y
    this.ropes.rotation.x = Math.atan2(lift.rail - lift.z, this.ropes.scale.y)
    this.target.visible = g.sailing
    this.target.position.set(g.tugX - 2.5, 0.034, -12)
    const wet = this.wake.update(g, 0, d)
    this.water.update(x, 0.018, z, d, wet ? this.wake.immersion : 0, t)
    this.ground.update(g, d, 0, wet)
    this.ground.shadow.position.y = g.roof + 0.043
    this.ground.shadow.material.opacity = wet ? 0.12 : 0.48
    shell.scale.setScalar(d)
    shell.position.set(x, g.roof + d * (0.515 - this.wake.immersion) + (g.steady ? 0 : 0.1 * g.wash), z)
    this.face.update(g, t, dt)
    animateRiders(this.pieces, t)
    positionCargo(this.pieces, d, false, g)
    this.support.place(this.ground, this.pieces, d, dt, wet)
    const air = smooth(0.4, 8, g.roof),
      pitch = Math.min(1.45, (g.giant ? 1.19 : 0.29 + air * 0.42) + this.tilt)
    const reach = (g.giant ? d * 2.55 : Math.max(3.2, d * 3.2) + air * 2.4) * this.zoom
    const { radius, lift: angle } = this.boom.measure(g, d, reach, pitch, g.roof, dt, +(camera.aspect < 0.9))
    const r = radius * Math.cos(pitch + angle),
      ahead = g.giant ? d * 0.24 : d * 0.8 + air * 1.7
    camera.position.set(
      x - r * Math.sin(yaw),
      g.roof + d * 0.62 + radius * Math.sin(pitch + angle),
      z + r * Math.cos(yaw),
    )
    camera.lookAt(x + ahead * Math.sin(yaw), g.roof + d * 0.94 - air * 1.4, z - ahead * Math.cos(yaw))
    // The usual feathered hole leaves no view of the route if the eye is
    // inside a container. Cut only the foreground tier out on both paths.
    if (!g.giant) {
      const ray = new T.Ray(camera.position, shell.position.clone().sub(camera.position).normalize())
      const bounds = new T.Box3(),
        hit = new T.Vector3()
      for (const b of g.boxes) {
        bounds.min.set(b.x - b.s / 2, b.lift!, b.z - width / 2)
        bounds.max.set(b.x + b.s / 2, b.lift! + height, b.z + width / 2)
        if (
          bounds.containsPoint(camera.position) ||
          (ray.intersectBox(bounds, hit) &&
            hit.distanceTo(camera.position) < camera.position.distanceTo(shell.position))
        )
          this.props.get(b)!.visible = false
      }
    }
    this.sky.position.copy(camera.position)
    this.sky.scale.setScalar(camera.far)
    this.sight.update(camera, shell.position, d)
    this.renderer.render(this.scene, camera)
  }
  dispose() {
    this.scene.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose()
        o.material.dispose()
        if (o instanceof T.InstancedMesh) o.dispose()
      }
    })
    this.scene.clear()
    this.props.clear()
    this.pieces.length = 0
    this.g.pickup = () => {}
    if (this.renderer instanceof T.WebGLRenderer) this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
