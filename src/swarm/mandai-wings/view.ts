import * as T from 'three'
import { mat } from '../../art'
import { initialSize, landing, positionCargo } from '../../cargo'
import { durian, Expression } from '../../durian'
import { makeFlight, placeFlights, type Flight } from '../../flight'
import { keruing } from '../../forest-art'
import { smooth } from '../../geo'
import { Grounding } from '../../grounding'
import { LoadContact } from '../../load-contact'
import { model } from '../../props'
import { tradeWinds } from '../../tropics'
import { LiteRenderer } from '../../lite'
import { makeBird } from './bird'
import { park } from './park'
import { birds, flight, level, Trail } from './trail'

export class Aviary {
  readonly scene = new T.Scene()
  readonly camera = new T.PerspectiveCamera(62, 1, 0.034, 120)
  private park: ReturnType<typeof park>
  private flock: ReturnType<typeof makeBird>[]
  private shell = durian()
  private face = new Expression(this.shell)
  private support = new LoadContact(this.shell)
  private ground = new Grounding()
  private sky = tradeWinds()
  private cargo: T.Object3D[] = []
  private arrivals: Flight[] = []
  private cast = new T.Raycaster()
  private target = new T.Vector3()
  private centre = new T.Vector3()
  private hull = new T.Sphere()
  private pose = new T.Object3D()
  private fruit: T.InstancedMesh
  tilt = 0

  constructor(
    readonly g: Trail,
    readonly renderer: LiteRenderer | T.WebGLRenderer,
  ) {
    this.park = park(this.scene, renderer instanceof LiteRenderer)
    this.flock = birds.map((_, i) => makeBird(this.scene, i))
    const sun = new T.DirectionalLight(0xfff3cc, 2.1)
    sun.position.set(-20, 47, 30)
    this.scene.fog = new T.Fog(0xb1e5ff, 15, 48)
    this.sky.scale.setScalar(this.camera.far)
    this.shell.rotation.set(-0.24, 0, 0.04, 'YXZ')
    this.fruit = new T.InstancedMesh(model(keruing), mat, g.fruit.length)
    this.fruit.frustumCulled = false
    this.scene.add(
      this.sky,
      sun,
      new T.HemisphereLight(0xfffaff, 0xaccaff, 1.95),
      this.fruit,
      this.shell,
      this.ground.shadow,
    )
    g.pickup = (item) => {
      const piece = new T.Group()
      piece.add(new T.Mesh(this.fruit.geometry, mat))
      piece.userData = { item, d: g.d, at: g.elapsed, original: initialSize(item, g.d), flying: true }
      landing(piece, this.shell, this.cargo, item, g.yaw, g.vx, g.vz, g.d, 0.32)
      this.shell.add(piece)
      this.cargo.push(piece)
      const from = new T.Vector3(item.x, item.lift! + 0.04, item.z)
      this.arrivals.push(makeFlight(piece, item, from, g.d, 0.32, false))
      g.cue([660])
    }
    this.resize()
  }
  resize() {
    const { camera, renderer } = this
    camera.aspect = innerWidth / innerHeight
    camera.fov = camera.aspect < 0.9 ? 82 : 62
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6, Math.sqrt(1500000 / (innerWidth * innerHeight))))
    renderer.setSize(innerWidth, innerHeight)
  }
  step(dt: number, side: number, forward: number, boost: boolean) {
    const { g } = this,
      { x, z } = g
    g.step(dt, side, forward, boost)
    this.support.turn(g.x - x, g.z - z, g.d)
  }
  private obstacle(a: T.Vector3, b: T.Vector3) {
    const { cast } = this
    cast.ray.origin.copy(a)
    cast.ray.direction.subVectors(b, a)
    cast.far = cast.ray.direction.length()
    cast.ray.direction.normalize()
    return cast.intersectObject(this.park.walls, false)[0]?.distance ?? Infinity
  }
  // Check the actual lens, and the line from the fruit. A camera poking
  // round a corner cannot earn an observation through the timber hide.
  visible(i: number) {
    const { g, camera, centre, target, hull } = this
    const p = flight(i, g.streetTime)
    target.set(p.x, p.y, p.z)
    if (target.distanceTo(centre) > 5.8) return false
    if (this.obstacle(centre, target) < Infinity || this.obstacle(camera.position, target) < Infinity)
      return false
    hull.set(centre, g.d * 0.54)
    if (this.cast.ray.intersectsSphere(hull)) return false
    target.project(camera)
    return Math.abs(target.x) < 0.87 && target.y > -0.65 && target.y < 0.72 && Math.abs(target.z) <= 1
  }
  update(dt: number) {
    const { g, camera, pose, fruit, shell, ground, centre } = this
    const { x, z, d, streetTime: t } = g
    this.park.animate(t, g.stamped, g.z < -11 || g.wind > 0)
    for (const move of this.flock) move(t)
    fruit.count = 0
    for (const item of g.fruit) {
      if (g.taken.has(item.id) || Math.hypot(item.x - x, item.z - z) > 10) continue
      pose.position.set(item.x, item.lift! + 0.041, item.z)
      pose.rotation.y = item.yaw
      pose.scale.setScalar(item.s)
      pose.updateMatrix()
      fruit.setMatrixAt(fruit.count++, pose.matrix)
    }
    fruit.instanceMatrix.needsUpdate = true
    ground.update(g, d, 0, false)
    const floor = g.upper ? level(z) : 0
    ground.shadow.position.y = floor + 0.044
    ground.slopeZ = g.upper ? (level(z + 0.01) - level(z - 0.01)) / 0.02 : 0
    ground.shadow.rotation.x = -Math.atan(ground.slopeZ)
    shell.position.set(x, g.roof + d * 0.515 + 0.039, z)
    shell.scale.setScalar(d)
    this.face.update(g, t, dt)
    centre.set(x, g.roof + d * 0.62, z)
    // Ease the camera with lift above the deck, so the gust cannot snap
    // the lens at either end, even when resuming or resizing in flight.
    const lift = g.wind && !g.steady ? smooth(0, 1.4, g.roof - floor) : 0
    const dist = d * 3.1 + 0.56,
      pitch = 0.41 + this.tilt + 0.21 * lift
    camera.position
      .set(-Math.sin(g.yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(g.yaw) * Math.cos(pitch))
      .multiplyScalar(dist)
      .add(centre)
    const hit = this.obstacle(centre, camera.position)
    if (hit < dist) camera.position.lerp(centre, 1 - Math.max(d * 1.12, hit - 0.1) / dist)
    camera.rotation.set(-pitch + (camera.aspect < 0.9 ? 0.31 : 0.22), -g.yaw, 0, 'YXZ')
    camera.updateMatrixWorld()
    this.sky.position.copy(camera.position)
    placeFlights(this.arrivals, shell, camera, dt, t, false)
    positionCargo(this.cargo, d, false, g)
    this.support.place(ground, this.cargo, d, dt, false)
    if (dt > 0 && g.moving)
      for (let i = 0; i < birds.length; i++) if (!g.seen.has(i)) g.observe(i, this.visible(i), dt)
  }
  dispose() {
    this.g.pickup = this.g.cue = () => {}
    const materials = new Set<T.Material>(),
      geometries = new Set<T.BufferGeometry>()
    this.scene.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      if (o instanceof T.InstancedMesh) o.dispose()
      geometries.add(o.geometry)
      if (o.material !== mat) materials.add(o.material)
    })
    for (const geo of geometries) geo.dispose()
    for (const m of materials) {
      if (m instanceof T.MeshBasicMaterial) m.map?.dispose()
      m.dispose()
    }
    this.scene.clear()
    this.arrivals.length = this.cargo.length = this.flock.length = 0
    if ('dispose' in this.renderer) this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
