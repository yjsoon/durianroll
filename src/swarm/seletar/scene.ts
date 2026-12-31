import * as T from 'three'
import { Art, mat } from '../../art'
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
import { aircraft, field } from './field'
import { departure, flights, Trail } from './trail'

export class Boardwalk {
  readonly scene = new T.Scene()
  readonly camera = new T.PerspectiveCamera(62, 1, 0.04, 430)
  private shell = durian()
  private support = new LoadContact(this.shell)
  private face = new Expression(this.shell)
  private ground = new Grounding()
  private sight = new Sightline()
  private sky = tradeWinds()
  private park
  private planes = flights.map((_, i) => aircraft(i))
  private salute = flights.map(({ colour }, i) => {
    const plane = this.planes[1].group.clone()
    plane.children.at(-1)!.visible = false
    plane.add(new Art().box(colour, -1.69, 0, 0, 2.4, 0.046, 0.046).mesh(false))
    return plane
  })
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
      ...this.planes.map((p) => p.group),
      ...this.salute,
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
      landing(piece, this.shell, this.cargo, t, g.yaw, g.vx, g.vz, g.d, 0.32)
      if (isLiving(t.k)) joinRide(piece, t.id, t.k)
      this.shell.add(piece)
      this.cargo.push(piece)
      this.arrivals.push(makeFlight(piece, t, new T.Vector3(t.x, 0.03, t.z), g.d, 0.32, false))
      g.cue('pick')
    }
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
  draw(dt: number) {
    const { g, park, shell, camera, pose } = this,
      { x, z, d, streetTime: t } = g
    park.windsock.rotation.z = -0.14 + (g.steady ? 0 : Math.sin(t * 3) * 0.095)
    for (const [i, p] of this.planes.entries()) {
      park.gates[i].visible = g.spots.has(i)
      const a = departure(i, t)
      p.group.visible = a.t < 12
      p.group.position.set(a.x, a.y + flights[i].size * 0.123, -34)
      p.group.rotation.z = a.pitch
      p.wheels.visible = i === 1 || a.y < 6
      for (const blade of p.blades) blade.rotation.x = t * (g.steady ? 1 : 27)
      const age = t - g.finished,
        salute = this.salute[i]
      salute.visible = age > 0 && age < 10
      if (salute.visible) {
        salute.position.set((age - 4.5) * 17 - Math.abs(i - 1) * 11, 14 + (i - 1) * 3.4, -54 + (i - 1) * 12)
        salute.rotation.x = g.steady ? 0 : Math.sin(age * 1.8) * 0.32
        salute.children[0].rotation.x = t * (g.steady ? 1 : 27)
      }
    }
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
    this.sky.position.copy(camera.position)
    this.sky.scale.setScalar(camera.far)
    placeFlights(this.arrivals, shell, camera, dt, t, false)
    animateRiders(this.cargo, t)
    positionCargo(this.cargo, d, false, g)
    this.support.place(this.ground, this.cargo, d, dt, false)
    this.sight.update(camera, shell.position, d)
    this.renderer.render(this.scene, camera)
  }
  dispose() {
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
