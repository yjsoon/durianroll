import * as T from 'three'
import { Art, gem, mat, white, gold } from '../../art'
import { Boom } from '../../boom'
import { surfaceHeight } from '../../buoyancy'
import { initialSize, landing, positionCargo, trimCargo } from '../../cargo'
import { durian, Expression } from '../../durian'
import { clamp, smooth } from '../../geo'
import { Grounding } from '../../grounding'
import { LiteRenderer } from '../../lite'
import { LoadContact } from '../../load-contact'
import { isLiving } from '../../neighbours'
import { model } from '../../props'
import { animateRiders, joinRide } from '../../riders'
import { Ride } from '../../roll-feel'
import { Sightline } from '../../sightline'
import { tradeWinds } from '../../tropics'
import { Wake } from '../../wake'
import { Waterline } from '../../waterline'
import { landscape } from './garden'
import { height, petals, water, type Grove, type Find } from './grove'

function blossom(colour: number) {
  const art = new Art()
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 0.4
    art.add(gem, petals[colour], Math.sin(a) * 0.26, 0.5 + Math.cos(a) * 0.26, 0, 0.4, 0.55, 0.38, 0, -a)
  }
  art.add(gem, white, 0, 0.49, 0, 0.42, 0.38, 0.56)
  return art.add(gem, gold, 0, 0.44, 0, 0.25, 0.19, 0.68).mesh(false).geometry
}

export class GardenView {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(64, 1, 0.05, 1200)
  shell = durian()
  garden: ReturnType<typeof landscape>
  private sky = tradeWinds()
  private face = new Expression(this.shell)
  private support = new LoadContact(this.shell)
  private grounding = new Grounding()
  private ride = new Ride()
  private boom = new Boom()
  private sight = new Sightline()
  private wake: Wake
  private waterline = new Waterline()
  private pieces: T.Object3D[] = []
  private props = new Map<Find, T.Mesh>()
  tilt = 0
  zoom = 1
  constructor(
    readonly r: Grove,
    readonly renderer: LiteRenderer | T.WebGLRenderer,
  ) {
    const { g } = r,
      { scene } = this
    scene.fog = new T.Fog(0xbce8fa, 68, 785)
    this.garden = landscape(r)
    this.sight.use(this.garden.root)
    this.sight.restore(this.garden.ground)
    this.sight.restore(this.garden.deck)
    this.wake = new Wake(water, [], g.buoyancy)
    this.waterline.use(this.shell)
    const sun = new T.DirectionalLight(0xfff1d2, 2.05)
    sun.position.set(44, 76, 25)
    this.shell.rotation.set(-0.243, -g.yaw, 0.039, 'YXZ')
    scene.add(
      this.garden.root,
      this.sky,
      sun,
      new T.HemisphereLight(0xfffaff, 0xc4d8ff, 1.93),
      this.grounding.shadow,
      this.wake.root,
      this.ride.burst,
      this.shell,
    )
    const flowers = petals.map((_, i) => blossom(i))
    for (const item of r.finds) {
      const flower = item.colour !== undefined
      const mesh = new T.Mesh(flower ? flowers[item.colour!] : model(item.k), mat)
      mesh.position.set(item.x, (item.lift ?? 0) + 0.035, item.z)
      mesh.scale.setScalar(item.s)
      if (flower) {
        const marker = new T.Mesh(mesh.geometry, mat)
        marker.position.y = 4.5
        marker.scale.setScalar(3.8)
        mesh.add(marker)
      }
      this.props.set(item, mesh)
      scene.add(mesh)
    }
    g.pickup = (item) => {
      const previous = trimCargo(this.pieces, item, g.elapsed, isLiving(item.k))
      if (previous === -2) return
      if (previous >= 0) this.pieces.splice(previous, 1)[0].removeFromParent()
      const piece = new T.Group()
      piece.add(new T.Mesh(this.props.get(item)!.geometry, mat))
      this.waterline.use(piece)
      piece.userData = { item, d: g.d, at: g.elapsed, original: initialSize(item, g.d) }
      piece.scale.setScalar(piece.userData.original)
      landing(piece, this.shell, this.pieces, item, g.yaw, g.vx, g.vz, g.d, 0.32)
      if (isLiving(item.k)) joinRide(piece, item.id, item.k)
      this.shell.add(piece)
      this.pieces.push(piece)
    }
    this.resize()
  }
  resize() {
    const c = this.camera
    c.aspect = innerWidth / innerHeight
    c.fov = clamp(53 / c.aspect, 76, 90)
    c.updateProjectionMatrix()
    this.renderer.setPixelRatio(
      Math.min(1.6, devicePixelRatio, Math.sqrt(1400000 / (innerWidth * innerHeight))),
    )
    this.renderer.setSize(innerWidth, innerHeight)
  }
  step(dt: number, side: number, forward: number, boost: boolean) {
    const { g } = this.r,
      { x, z } = g
    g.step(dt, side, forward, boost)
    this.support.turn(g.x - x, g.z - z, g.d)
  }
  draw(dt: number) {
    const { r, camera, shell } = this,
      { g, cameraYaw: yaw } = r,
      { x, z, d, streetTime: t, roof } = g
    const age = t - r.earned,
      { lights } = this.garden
    lights.visible = age < 1.35 && !g.steady
    if (lights.visible) {
      lights.position.set(x, roof + d * (0.15 + 1.25 * age), z)
      lights.scale.setScalar(d * (0.65 + age))
    }
    for (const [i, car] of this.garden.cars.entries())
      car.position.y = r.mode === 'lift' && r.lift === i ? roof : height
    for (const [item, obj] of this.props) {
      const flower = item.colour !== undefined
      obj.visible =
        !g.taken.has(item.id) &&
        Math.hypot(item.x - x, item.z - z, roof - (item.lift ?? 0)) < (flower ? 85 : 22)
      if (!obj.visible) continue
      obj.rotation.y = flower ? -yaw : Math.PI / 2 - item.yaw
      if (flower && !g.steady) obj.children[0].position.y = 4.5 + 0.6 * Math.sin(3 * t)
    }
    const wet = this.wake.update(g, 0, d),
      flying = r.mode === 'flight'
    this.waterline.update(x, surfaceHeight(d), z, d, wet ? this.wake.immersion : 0, t)
    this.grounding.update(g, d, 0, wet)
    this.grounding.shadow.visible = !flying
    this.grounding.shadow.position.y = roof + 0.054
    this.grounding.shadow.material.opacity = wet ? 0.17 : 0.48
    shell.position.set(x, roof + d * (0.515 - this.wake.immersion) + (wet ? surfaceHeight(d) : 0), z)
    this.ride.shape(g, shell, d, 0, camera)
    this.face.update(g, t, dt)
    animateRiders(this.pieces, t)
    positionCargo(this.pieces, d, false, g)
    this.support.place(this.grounding, this.pieces, d, dt, wet || flying)
    const portrait = +(camera.aspect < 0.9)
    const approach = 1 - smooth(0.6, 0.84, d)
    const pitch = clamp(
      (r.giant ? 0.66 : flying ? 0.86 : 0.17 - 0.23 * approach + 0.25 * smooth(0, height, roof)) + this.tilt,
      -0.08,
      1.32,
    )
    const reach = (Math.max(2.55, d * 3.1) + d * portrait * 0.35 + (flying ? 2.2 : 0)) * this.zoom
    const { radius, lift } = this.boom.measure(g, d, reach, pitch, roof, dt, portrait)
    const u = Math.sin(yaw),
      v = -Math.cos(yaw),
      back = radius * Math.cos(pitch + lift)
    camera.position.set(
      x - u * back,
      roof + Math.max(0.2, d * 0.6 + radius * Math.sin(pitch + lift)),
      z - v * back,
    )
    const upward = 0.52 * approach + Math.max(0, -this.tilt) * 1.4
    camera.lookAt(x + u * d, roof + d * (wet ? 0.56 : 1.08 + upward) + 0.12, z + v * d)
    this.sky.position.copy(camera.position)
    this.sky.scale.setScalar(camera.far)
    if (!g.steady) this.sky.children[1].rotation.y = t * 0.002
    this.sight.update(camera, shell.position, d)
    this.renderer.render(this.scene, camera)
  }
  dispose() {
    this.r.g.pickup = () => {}
    this.scene.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose()
    })
    this.scene.clear()
    this.props.clear()
    this.pieces.length = 0
    if (this.renderer instanceof T.WebGLRenderer) this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
