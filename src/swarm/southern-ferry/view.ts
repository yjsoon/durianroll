import * as T from 'three'
import { mat } from '../../art'
import { initialSize, landing, positionCargo } from '../../cargo'
import { durian, Expression } from '../../durian'
import { makeFlight, placeFlights, type Flight } from '../../flight'
import { Foam } from '../../foam'
import { Grounding } from '../../grounding'
import { clamp, smooth } from '../../geo'
import { LiteRenderer } from '../../lite'
import { LoadContact } from '../../load-contact'
import { isLiving } from '../../neighbours'
import { model } from '../../props'
import { animateRiders, joinRide } from '../../riders'
import { Sightline } from '../../sightline'
import { tradeWinds } from '../../tropics'
import { Wake } from '../../wake'
import { gangway, landscape, launch, spread } from './art'
import { boatAt, picnic, world, type Ferry } from './trip'

const up = new T.Vector3(0, 1, 0)
export class Crossing {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(60, 1, 0.14, 620)
  shell = durian()
  private face = new Expression(this.shell)
  private load = new LoadContact(this.shell)
  private floor = new Grounding()
  private sky = tradeWinds()
  private boat = launch()
  private ramp = gangway()
  private foam = new Foam()
  private wake: Wake
  private sight = new Sightline()
  private mat = spread()
  private sand = new T.Mesh(new T.BoxGeometry(5, 0.095, 47), new T.MeshBasicMaterial({ color: 0xffdc98 }))
  private cargo: T.Group[] = []
  private flights: Flight[] = []
  private props: T.Mesh[] = []
  private goals: T.Mesh[] = []
  tilt = 0
  zoom = 1
  constructor(
    readonly trip: Ferry,
    readonly renderer: T.WebGLRenderer | LiteRenderer,
  ) {
    const { scene, shell } = this,
      { g } = trip
    const sun = new T.DirectionalLight(0xffefd4, 2.13)
    sun.position.set(-47, 74, 26)
    scene.fog = new T.Fog(0xb1e9fa, 60, 440)
    this.sand.position.set(72, 0.0475, -42.5)
    this.mat.position.set(picnic[0] + 4.3, 0.6, picnic[1] - 0.5)
    this.wake = new Wake({ land: [], water: [] }, [], g.buoyancy)
    const islands = landscape(trip.rings)
    this.sight.use(islands)
    this.sight.use(this.boat)
    this.sight.use(this.ramp)
    this.sight.use(this.mat)
    scene.add(
      this.sky,
      sun,
      new T.HemisphereLight(0xfffaff, 0xc4d8ff, 1.92),
      shell,
      this.floor.shadow,
      this.wake.root,
      this.boat,
      this.ramp,
      this.mat,
      this.sand,
      this.foam.mesh,
      islands,
    )
    const gem = new T.OctahedronGeometry(0.44),
      gold = new T.MeshStandardMaterial({ color: 0xffb400, emissive: 0x974300 })
    for (const item of trip.finds) {
      const mesh = new T.Mesh(model(item.k), mat)
      mesh.scale.setScalar(item.s)
      mesh.rotation.y = item.yaw
      this.props.push(mesh)
      scene.add(mesh)
      if (trip.food.includes(item) || item === trip.cat) {
        const marker = new T.Mesh(gem, gold)
        marker.scale.y = 1.6
        this.goals.push(marker)
        scene.add(marker)
      }
    }
    trip.food.forEach((item, i) => {
      const m = new T.Mesh(model(item.k), mat)
      m.position.set(-0.6, 0.02, i * 0.78 - 1.7)
      m.scale.setScalar(item.s * 2.5)
      this.mat.add(m)
    })
    shell.rotation.set(-0.24, -g.yaw, 0.04, 'YXZ')
    trip.roll = (dx, dz, turn) => {
      if (turn) shell.rotateOnWorldAxis(up, -turn)
      this.load.turn(dx, dz, g.d)
    }
    // The whole trip has fewer finds than the ordinary 86-piece pile.
    g.pickup = (item) => {
      const piece = new T.Group()
      piece.add(new T.Mesh(model(item.k), mat))
      piece.userData = { item, d: g.d, at: g.elapsed, original: initialSize(item, g.d), flying: true }
      piece.scale.setScalar(piece.userData.original)
      if (isLiving(item.k)) joinRide(piece, item.id, item.k)
      landing(piece, shell, this.cargo, item, g.yaw, g.vx, g.vz, g.d, 0.32)
      this.cargo.push(piece)
      shell.add(piece)
      const from = new T.Vector3(item.x, trip.floor(item.x, item.z) + 0.1, item.z)
      this.flights.push(makeFlight(piece, item, from, g.d, 0.32, trip.food.includes(item)))
    }
    this.resize()
  }
  resize() {
    const aspect = innerWidth / innerHeight
    this.camera.aspect = aspect
    this.camera.fov = aspect < 0.92 ? 84 : 60
    this.camera.updateProjectionMatrix()
    const budget = this.renderer instanceof LiteRenderer ? 480000 : 1900000
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.7, Math.sqrt(budget / (innerWidth * innerHeight))),
    )
    this.renderer.setSize(innerWidth, innerHeight)
  }
  private trail(t: number) {
    const foam = this.foam
    foam.begin()
    // Reconstruct the last four seconds of stern positions, including
    // their headings. Nothing keeps moving or emitting during pause.
    let prev = this.trip.boat
    for (let i = 1; i <= 48; i++) {
      const p = boatAt(t - i / 12),
        dir = p.outbound ? -1 : 1
      if (p.dock < 0 && Math.hypot(p.x - prev.x, p.z - prev.z) > 0.06) {
        for (const s of [-1, 1]) {
          const [x, z] = world(prev, s * (3.7 + 0.15 * (i - 1)), dir * 5.7)
          const [u, v] = world(p, s * (3.7 + 0.15 * i), dir * 5.7)
          const w = s * (0.88 + 0.33 * Math.sin(i * 1.9 + t * 6))
          foam.band(
            x,
            0.04,
            z,
            0,
            0,
            w * Math.cos(prev.turn),
            w * Math.sin(prev.turn),
            u,
            0.04,
            v,
            0,
            0,
            w * Math.cos(p.turn),
            w * Math.sin(p.turn),
            1 - i / 48,
            true,
          )
        }
      }
      prev = p
    }
    if (this.trip.atBay) foam.ring(72, 0.05, -42.5, 2 + (t % 3), 0.34, 0.65, t, true)
    foam.end()
  }
  draw(dt: number) {
    const { trip: r, camera: cam, shell } = this,
      { g, boat: b } = r,
      { x, z, d, streetTime: t } = g
    this.boat.position.set(b.x, b.y, b.z)
    this.boat.rotation.y = -b.turn
    this.ramp.visible = b.dock >= 0
    if (this.ramp.visible) {
      this.ramp.position.set(b.x, b.y, b.z + (b.dock ? 6 : -6))
      const slope = (b.y - 0.55) / 4
      this.ramp.rotation.set(Math.atan(slope), b.dock ? 0 : Math.PI, 0, 'YXZ')
      this.ramp.scale.z = Math.hypot(1, slope)
    }
    this.sand.visible = r.low
    this.mat.visible = r.stamped >= 0
    if (this.mat.visible) this.mat.scale.setScalar(g.steady ? 1 : smooth(0, 0.6, t - r.stamped))
    for (let i = 0; i < this.props.length; i++) {
      const o = r.finds[i],
        mesh = this.props[i],
        goal = this.goals[i]
      mesh.visible = r.available(o) && Math.hypot(x - o.x, z - o.z) < (goal ? 85 : 34)
      if (goal) goal.visible = mesh.visible
      if (!mesh.visible) continue
      mesh.position.set(o.x, r.floor(o.x, o.z) + 0.052, o.z)
      if (goal) {
        goal.position.set(o.x, mesh.position.y + 2.2 + (g.steady ? 0 : 0.14 * Math.sin(4 * t)), o.z)
        goal.rotation.y = t * 2
      }
    }
    this.trail(t)
    const wet = this.wake.update(g, 0, d),
      y = r.floor(x, z)
    this.floor.update(g, d, y, wet)
    if (r.ramp) this.floor.slopeZ = ((b.dock ? -1 : 1) * (b.y - 0.55)) / 4
    this.floor.shadow.rotation.x = -Math.atan(this.floor.slopeZ)
    this.floor.shadow.position.y = y + 0.055
    shell.position.set(x, y + d * (0.515 - this.wake.immersion), z)
    shell.scale.setScalar(d)
    this.face.update(g, t, dt)
    const sea = r.aboard && !g.steady ? smooth(0, 5, Math.min(-b.z, b.z + 220)) : 0
    const pitch = clamp(0.51 + this.tilt - 0.18 * sea, 0.07, 1.24)
    const distance = d * (cam.aspect < 0.9 ? 4.15 : 3.85) * this.zoom * (1 + sea * 0.18)
    const sx = Math.sin(g.yaw),
      sz = -Math.cos(g.yaw)
    const level = g.steady && r.aboard ? 0.86 : y
    cam.position.set(
      x - sx * distance * Math.cos(pitch),
      level + d * 0.58 + distance * Math.sin(pitch),
      z - sz * distance * Math.cos(pitch),
    )
    cam.lookAt(x + sx * d, level + d * (wet ? 0.75 : 1.02), z + sz * d)
    this.sky.position.copy(cam.position)
    this.sky.scale.setScalar(cam.far)
    placeFlights(this.flights, shell, cam, dt, t, false)
    animateRiders(this.cargo, t)
    positionCargo(this.cargo, d, false, g)
    this.load.place(this.floor, this.cargo, d, dt, wet)
    this.sight.update(cam, shell.position, d)
    this.renderer.render(this.scene, cam)
  }
  dispose() {
    this.trip.paused = true
    this.trip.g.pickup = this.trip.roll = this.trip.cue = () => {}
    const geometry = new Set<T.BufferGeometry>(),
      materials = new Set<T.Material>()
    this.scene.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      geometry.add(o.geometry)
      if (o.material !== mat) materials.add(o.material)
      if (o instanceof T.InstancedMesh) o.dispose()
    })
    for (const m of materials) m.dispose()
    for (const geo of geometry) geo.dispose()
    this.scene.clear()
    this.shell.clear()
    this.props.length = this.goals.length = this.cargo.length = this.flights.length = 0
    if (this.renderer instanceof T.WebGLRenderer) this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
