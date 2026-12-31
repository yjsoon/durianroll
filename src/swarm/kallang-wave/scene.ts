import * as T from 'three'
import { Art, mat } from '../../art'
import { positionCargo } from '../../cargo'
import { placeFlights } from '../../flight'
import { smooth } from '../../geo'
import { model } from '../../props'
import { Sightline } from '../../sightline'
import type { View } from '../../view'
import { bowl, ground, roof, skyline } from './bowl'
import { shade, type Stadium } from './trip'

export class Arena {
  readonly scene = new T.Scene()
  private sight = new Sightline()
  private stands = new T.Group()
  private canopy = new T.Group()
  private wave = bowl(this.stands)
  private lamps = new T.Mesh(new Art()
    .box(0xffdc25, 0, 2.57, -52.5, 7.8, 0.22, 0.2)
    .box(0xffdc25, -3.8, 1.25, -52.5, 0.23, 2.5, 0.2)
    .box(0xffdc25, 3.8, 1.25, -52.5, 0.23, 2.5, 0.2).geo(),
    new T.MeshBasicMaterial({ vertexColors: true }))
  private focus = new T.Mesh(new T.RingGeometry(0.38, 0.5, 32).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xffde26 }))
  private snacks: T.Mesh[]
  private x: number
  private z: number

  constructor(readonly trip: Stadium, readonly v: View) {
    const g = trip.game
    this.x = g.x
    this.z = g.z
    v.homeYaw = 0
    v.renderer.shadowMap.enabled = false
    v.sunlight.position.set(-50, 82, -30)
    this.scene.fog = new T.Fog(0xb3e4ff, 115, 425)
    this.scene.add(v.sky, v.sunlight, new T.HemisphereLight(0xfffaff, 0xc3d6ff, 1.92),
      v.shell, v.shadow, v.match.root, v.sparks.mesh, v.ride.burst, this.focus, this.lamps)
    // Cut away obstructions between camera and fruit, never the floor under its shadow.
    this.scene.add(ground(this.stands, this.canopy), this.stands, roof(), skyline())
    this.snacks = [trip.goal, ...trip.snacks].map(item => {
      const mesh = new T.Mesh(model(item.k), mat)
      mesh.position.set(item.x, 0.03, item.z)
      mesh.scale.setScalar(item.s)
      this.scene.add(mesh)
      return mesh
    })
    this.sight.use(this.stands)
    this.sight.use(this.snacks[0])
    g.pickup = item => v.attach(item)
  }

  draw(dt: number) {
    const { v, trip: t } = this, { game: g, shell, camera: cam } = v
    const { x, z, streetTime: time } = g
    v.roll(x - this.x, z - this.z)
    this.x = x
    this.z = z
    const d = v.d += (g.d - v.d) * (1 - Math.exp(-12 * dt))
    v.sunlight.intensity = 2 - 1.46 * shade(x, z)
    this.wave(t)
    this.lamps.visible = t.lit
    this.focus.visible = t.lit && !t.caught && !g.play.moving.size
    this.focus.position.set(t.ball.x, 0.035, t.ball.z)
    t.snacks.forEach((item, i) => { this.snacks[i + 1].visible = !g.taken.has(item.id) })
    v.match.update(g, dt, time)
    v.sparks.update(dt, d)
    v.grounding.update(g, d, 0, false)
    shell.position.set(x, g.roof + 0.04 + d * 0.51, z)
    v.pop *= Math.exp(-dt * 8)
    v.ride.shape(g, shell, d, v.pop, cam)
    v.expression.update(g, time, dt)
    const upright = cam.aspect < 0.9
    // Frame both ends of the pass as we run into the goalmouth. Keep
    // steering live, and leave the boom alone in steady camera mode.
    const approach = t.lit && !g.steady ? smooth(17, 7, Math.hypot(x, z + 50)) : 0
    const net = approach * smooth(41, 51, -z)
    const distance = (d * (upright ? 3.95 : 3.3) + 0.37) * v.zoom + approach + 8 * net
    const track = smooth(53, 71, Math.hypot(x, z)) * smooth(1, 3, d)
    const pitch = Math.max(0.08 + 0.69 * track, Math.min(1.1, 0.37 + 0.5 * track + 0.29 * approach + 0.26 * net + v.tilt))
    const length = distance * Math.cos(pitch)
    cam.position.set(x - length * Math.sin(g.yaw), d * 0.57 + distance * Math.sin(pitch), z + length * Math.cos(g.yaw))
    cam.rotation.set(-pitch + (upright ? 0.29 : 0.215) - 0.72 * net, -g.yaw, 0, 'YXZ')
    cam.near = Math.max(0.065, d * 0.049)
    cam.far = 520
    cam.fov = (upright ? 86 : 64) + (g.steady ? 0 : g.traction.momentum * 3)
    cam.updateProjectionMatrix()
    v.sky.scale.setScalar(cam.far)
    v.sky.position.copy(cam.position)
    placeFlights(v.flights, shell, cam, dt, time, false)
    positionCargo(v.stickers, d, false, g)
    v.support.place(v.grounding, v.stickers, d, dt, false)
    v.pile?.update()
    // The high lap camera can look straight through the tunnel roof at
    // the finish. Open the canopy before it obscures the lane and cargo.
    this.canopy.visible = z < 48 || cam.position.y < 6.6
    this.sight.update(cam, shell.position, d)
    v.renderer.render(this.scene, cam)
  }

  leave() {
    const { trip, v } = this
    trip.paused = true
    trip.game.play.clear()
    trip.game.pickup = () => {}
    window.removeEventListener('resize', v.onResize)
    const materials = new Set<T.Material>(), geometries = new Set<T.BufferGeometry>()
    this.scene.traverse(o => {
      if (!(o instanceof T.Mesh)) return
      if (o instanceof T.InstancedMesh) o.dispose()
      if (o.material !== mat) materials.add(o.material)
      geometries.add(o.geometry)
    })
    for (const material of materials) {
      if (material instanceof T.MeshBasicMaterial) material.map?.dispose()
      material.dispose()
    }
    for (const geometry of geometries) geometry.dispose()
    this.scene.clear()
    if (v.renderer instanceof T.WebGLRenderer) v.renderer.dispose()
    v.renderer.domElement.remove()
  }
}
