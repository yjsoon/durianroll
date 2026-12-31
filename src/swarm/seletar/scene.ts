import * as T from 'three'
import { mat } from '../../art'
import { initialSize, landing, positionCargo, trimCargo } from '../../cargo'
import { durian, Expression } from '../../durian'
import { makeFlight, placeFlights, type Flight } from '../../flight'
import { Grounding } from '../../grounding'
import { LoadContact } from '../../load-contact'
import { isLiving } from '../../neighbours'
import { model } from '../../props'
import { animateRiders, joinRide } from '../../riders'
import { Sightline } from '../../sightline'
import { tradeWinds } from '../../tropics'
import { LiteRenderer } from '../../lite'
import { field } from './field'
import { Airshow, flightPosition } from './airshow'
import { Pins } from './pins'
import { Trail, trees } from './trail'

export class Boardwalk {
  readonly scene = new T.Scene()
  readonly camera = new T.PerspectiveCamera(62, 1, 0.04, 430)
  private shell = durian()
  private airshow = new Airshow(this.scene)
  private pins = new Pins(this.shell)
  private focal = new T.Vector3()
  private sphere = new T.Sphere()
  private sightRay = new T.Ray()
  private support = new LoadContact(this.shell)
  private face = new Expression(this.shell)
  private ground = new Grounding()
  private sight = new Sightline()
  private sky = tradeWinds()
  private park
  private cargo: T.Object3D[] = []
  private arrivals: Flight[] = []
  private props = new Map<number, T.InstancedMesh>()
  private pose = new T.Object3D()
  tilt = 0
  zoom = 1

  constructor(
    readonly g: Trail,
    readonly renderer: LiteRenderer | T.WebGLRenderer,
  ) {
    const sun = new T.DirectionalLight(0xffefd0, 2.05)
    sun.position.set(-38, 65, 32)
    this.scene.fog = new T.Fog(0xb1e5ff, 47, 185)
    this.park = field(this.scene, g.giant)
    this.sight.use(this.park.world)
    this.shell.rotation.set(-0.243, 0, 0.039, 'YXZ')
    this.scene.add(
      this.sky,
      sun,
      new T.HemisphereLight(0xfffaff, 0xc4d8ff, 1.93),
      this.shell,
      this.ground.shadow,
    )
    for (const { k } of g.items)
      if (!this.props.has(k)) {
        const mesh = new T.InstancedMesh(model(k), mat, g.items.filter((t) => t.k === k).length)
        mesh.frustumCulled = false
        this.scene.add(mesh)
        this.props.set(k, mesh)
      }
    g.pickup = (t) => {
      const index = trimCargo(this.cargo, t, g.elapsed)
      if (index === -2) return
      if (index >= 0) this.cargo.splice(index, 1)[0].removeFromParent()
      const piece = new T.Group()
      piece.add(new T.Mesh(model(t.k), mat))
      piece.userData = { item: t, d: g.d, at: g.elapsed, original: initialSize(t, g.d), flying: true }
      landing(piece, this.shell, this.pins.pack(this.cargo), t, g.yaw, g.vx, g.vz, g.d, 0.32)
      if (isLiving(t.k)) joinRide(piece, t.id, t.k)
      this.shell.add(piece)
      this.cargo.push(piece)
      this.arrivals.push(makeFlight(piece, t, new T.Vector3(t.x, 0.03, t.z), g.d, 0.32, false))
      g.cue('pick')
    }
    g.visiblePass = (i) => this.canSpot(i)
    this.resize()
  }
  resize() {
    const { camera, renderer } = this
    camera.aspect = innerWidth / innerHeight
    camera.fov = camera.aspect < 0.9 ? 84 : 62
    camera.near = this.g.giant ? 0.7 : 0.04
    camera.updateProjectionMatrix()
    const pixels = renderer instanceof LiteRenderer ? 480000 : 1500000
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6, Math.sqrt(pixels / (innerWidth * innerHeight))))
    renderer.setSize(innerWidth, innerHeight)
  }
  step(dt: number, side: number, forward: number, boost: boolean) {
    const { g } = this,
      { x, z } = g
    g.step(dt, side, forward, boost)
    this.support.turn(g.x - x, g.z - z, g.d)
  }
  private positionCamera() {
    const { g, camera } = this
    const { x, z, d } = g
    const distance = (d * 3.18 + 0.6) * this.zoom
    // Clear the stem and cargo when the small trainer passes directly abeam.
    const pitch = (g.giant ? 0.78 : 0.33) + this.tilt
    const radius = distance * Math.cos(pitch)
    camera.position.set(
      x - Math.sin(g.yaw) * radius,
      d * 0.55 + Math.sin(pitch) * distance,
      z + Math.cos(g.yaw) * radius,
    )
    camera.rotation.set(-pitch + (camera.aspect < 0.9 ? 0.33 : 0.24), -g.yaw, 0, 'YXZ')
  }
  // Use the same camera as the live view, including user tilt, zoom and
  // phone aspect ratio. Only probe on the matching pad during a flypast.
  canSpot(index: number) {
    const { g, camera, sightRay, sphere, focal } = this
    this.positionCamera()
    camera.updateMatrixWorld()
    const p = flightPosition(index, g.streetTime)
    focal.set(p.x, p.y, p.z)
    sightRay.origin.copy(camera.position)
    sightRay.direction.copy(focal).sub(camera.position)
    const range = sightRay.direction.length()
    sightRay.direction.normalize()
    focal.project(camera)
    if (Math.abs(focal.x) > 0.95 || focal.y < -0.82 || focal.y > 0.89 || Math.abs(focal.z) > 1) return false
    // The crowns and rolling husk are the only substantial obstructions
    // between the camera and the runway from these viewing spots.
    const blocked = (x: number, y: number, z: number, r: number) => {
      sphere.center.set(x, y, z)
      sphere.radius = r
      return sightRay.intersectSphere(sphere, focal) !== null && focal.distanceTo(sightRay.origin) < range
    }
    if (blocked(g.x, g.d * 0.53, g.z, g.d * 0.5)) return false
    for (const x of trees) if (blocked(x, 6.15, 16, 4.3)) return false
    return true
  }
  draw(dt: number) {
    const { g, park, shell, camera, pose } = this,
      { x, z, d, streetTime: t } = g
    park.windsock.rotation.z = -0.14 + (g.steady ? 0 : Math.sin(t * 3) * 0.095)
    this.airshow.update(g)
    for (let i = 0; i < park.gates.length; i++) park.gates[i].visible = g.spots.has(i)
    for (const m of this.props.values()) m.count = 0
    for (const item of g.items) {
      if (g.taken.has(item.id) || Math.hypot(item.x - x, item.z - z) > 10 + d * 2) continue
      pose.position.set(item.x, 0.031, item.z)
      pose.rotation.y = item.yaw
      pose.scale.setScalar(item.s)
      pose.updateMatrix()
      const m = this.props.get(item.k)!
      m.setMatrixAt(m.count++, pose.matrix)
    }
    for (const m of this.props.values()) {
      m.visible = m.count > 0
      if (m.visible) m.instanceMatrix.needsUpdate = true
    }
    this.ground.update(g, d, 0, false)
    shell.position.set(x, g.roof + d * 0.515 + 0.034, z)
    shell.scale.setScalar(d)
    this.face.update(g, t, dt)
    this.positionCamera()
    this.sky.position.copy(camera.position)
    this.sky.scale.setScalar(camera.far)
    placeFlights(this.arrivals, shell, camera, dt, t, false)
    animateRiders(this.cargo, t)
    positionCargo(this.cargo, d, false, g)
    this.pins.update(g, this.cargo, camera)
    this.support.place(this.ground, this.pins.pack(this.cargo), d, dt, false)
    this.sight.update(camera, shell.position, d)
    this.renderer.render(this.scene, camera)
  }
  dispose() {
    this.g.visiblePass = undefined
    this.g.pickup = () => {}
    const materials = new Set<T.Material>()
    this.scene.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      if (o instanceof T.InstancedMesh) o.dispose()
      o.geometry.dispose()
      if (o.material !== mat) materials.add(o.material)
    })
    for (const m of materials) {
      if (m instanceof T.MeshBasicMaterial) m.map?.dispose()
      m.dispose()
    }
    this.scene.clear()
    this.props.clear()
    this.arrivals.length = this.cargo.length = 0
    if (this.renderer instanceof T.WebGLRenderer) this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
