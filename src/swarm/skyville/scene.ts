import * as T from 'three'
import { Art, gem, gold, mat } from '../../art'
import { initialSize, landing, positionCargo, trimCargo } from '../../cargo'
import { makeFlight, placeFlights } from '../../flight'
import { clamp, segDist } from '../../geo'
import { mynah } from '../../neighbours'
import { model } from '../../props'
import { animateRiders, joinRide, riderPose } from '../../riders'
import { Sightline } from '../../sightline'
import type { View } from '../../view'
import { cabin, district, terrace, type Survey } from './dawson'
import { height, levels, side, stops, type Find, type SkyVille } from './trip'

export class Gardens {
  readonly scene = new T.Scene()
  private sight = new Sightline()
  private decks = levels.map(terrace)
  private cabins = [cabin(), cabin()]
  private batches = new Map<number, T.InstancedMesh>()
  private pose = new T.Object3D()
  private marker = new T.Group()
  private x: number
  private z: number
  constructor(readonly trip: SkyVille, readonly v: View, survey: Survey) {
    const g = trip.game
    this.x = g.x
    this.z = g.z
    v.homeYaw = 0
    v.renderer.shadowMap.enabled = false
    v.sunlight.position.set(-28, 70, 18)
    this.scene.fog = new T.Fog(0xb3e6fb, 48, 480)
    this.scene.add(district(survey), v.shell, v.shadow, v.ride.burst, v.sky, v.sunlight,
      new T.HemisphereLight(0xfffaff, 0xc3d6ff, 1.94))
    for (const { root, walls } of this.decks) {
      this.scene.add(root)
      this.sight.use(walls)
    }
    for (const { root } of this.cabins) this.scene.add(root)
    for (const t of trip.items) if (!this.batches.has(t.k)) {
      const m = new T.InstancedMesh(model(t.k), mat, trip.items.filter(u => u.k === t.k).length)
      m.frustumCulled = false
      this.scene.add(m)
      this.batches.set(t.k, m)
    }
    const flower = new Art().add(gem, gold, 0, 0, 0.12, 0.36)
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 0.4
      flower.add(gem, 0xff4360, Math.sin(a) * 0.32, Math.cos(a) * 0.32, 0, 0.44, 0.59, 0.25, 0, -a)
    }
    flower.add(new T.ConeGeometry(0.19, 0.32, 6), gold, 0, -0.82, 0, 1, 1, 1, 0, Math.PI)
    this.marker.add(flower.mesh(false))
    this.scene.add(this.marker)
    g.pickup = t => {
      const bloom = trip.blooms.includes(t as Find)
      const index = trimCargo(v.stickers, t, g.elapsed, bloom)
      if (index === -2) return
      if (index >= 0) {
        const old = v.stickers.splice(index, 1)[0]
        v.pile?.drop(old)
        old.removeFromParent()
      }
      const piece = new T.Group()
      piece.add(new T.Mesh(model(t.k), mat))
      piece.userData = { item: t, d: g.d, original: initialSize(t, g.d), at: g.elapsed, flying: true }
      if (t.k === mynah) joinRide(piece, t.id, t.k)
      else v.pile?.add(piece)
      landing(piece, v.shell, v.stickers, t, g.yaw, g.vx, g.vz, g.d, 0.32)
      v.stickers.push(piece)
      v.shell.add(piece)
      v.flights.push(makeFlight(piece, t, new T.Vector3(t.x, trip.floor + 0.06, t.z), g.d, 0.32, bloom))
    }
  }
  private pickups() {
    const { trip: t, pose } = this, g = t.game
    for (const m of this.batches.values()) m.count = 0
    this.marker.visible = false
    if (!t.ride) for (const p of t.items) {
      if (p.level !== t.level || g.taken.has(p.id) || Math.abs(g.x - p.x) > 26) continue
      const m = this.batches.get(p.k)!
      if (p.k === mynah) m.geometry = riderPose(p.k, Math.floor(g.streetTime * 23) % 18)
      pose.position.set(p.x, t.floor + 0.061, p.z)
      pose.rotation.y = p.yaw
      pose.scale.setScalar(p.s)
      pose.updateMatrix()
      m.setMatrixAt(m.count++, pose.matrix)
      if (t.blooms.includes(p)) {
        this.marker.visible = true
        this.marker.rotation.y = -g.yaw
        this.marker.position.set(p.x, t.floor + 1.34 + (g.steady ? 0 : Math.sin(g.streetTime * 3) * 0.12), p.z)
      }
    }
    for (const m of this.batches.values()) {
      m.visible = m.count > 0
      if (m.visible) m.instanceMatrix.needsUpdate = true
    }
  }
  draw(dt: number) {
    const { trip: t, v } = this, { game: g, camera: cam, shell } = v
    const { x, z, streetTime: time } = g
    v.roll(x - this.x, z - this.z)
    this.x = x
    this.z = z
    const d = v.d += (g.d - v.d) * (1 - Math.exp(-10 * dt))
    const level = t.ride && t.ride.time > t.ride.duration / 2 ? t.ride.to : t.level
    for (const [i, deck] of this.decks.entries()) deck.root.visible = levels[i] === level && Math.abs(height(level) - t.floor) < 0.01
    for (const [i, car] of this.cabins.entries()) {
      const cx = stops[level][i].x, moving = t.ride?.x === cx
      car.root.visible = moving || !t.ride
      car.root.position.set(cx, t.floor, 0)
      car.panels.forEach((m, j) => {
        const dir = j % 2 ? 1 : -1, end = j < 2 ? 1 : -1
        const closed = end === side(level) ? t.door : 1
        m.visible = closed > 0 && (end * Math.cos(g.yaw) < 0 || Math.abs(z) > 3)
        m.scale.x = closed
        m.position.set(dir * (2.5 - 1.25 * closed), 0, 2.96 * end)
        m.rotation.y = dir === 1 ? Math.PI : 0
      })
    }
    this.pickups()
    v.grounding.update(g, d, t.floor, false)
    shell.position.set(x, t.floor + 0.05 + d * 0.51, z)
    v.ride.shape(g, shell, d, 0, cam)
    v.expression.update(g, time, dt)
    const portrait = cam.aspect < 0.9, pitch = clamp(0.38 + v.tilt, 0.04, 1.18)
    const distance = (d * (portrait ? 3.6 : 3.08) + 0.53) * v.zoom
    const length = distance * Math.cos(pitch)
    cam.position.set(x - length * Math.sin(g.yaw), t.floor + d * 0.57 + distance * Math.sin(pitch), z + length * Math.cos(g.yaw))
    // With a basket-sized load the boom reaches through the whole lobby.
    // Cut away only foreground batches, never the paving or the player.
    const deck = this.decks[levels.indexOf(level)], eye = cam.position
    deck.canopy.visible = eye.y - t.floor < 4.8
    deck.lobby.visible = eye.z * side(level) > 3.3 || z * side(level) < 3 && eye.z * side(level) > 0 && Math.abs(eye.x - x) < 2
    for (const p of deck.plants) {
      const behind = (p.x - x) * (eye.x - x) + (p.z - z) * (eye.z - z) > 0
      p.mesh.visible = !behind || segDist(p.x, p.z, [x, z], [eye.x, eye.z]) > 2.7
    }
    cam.fov = (portrait ? 86 : 63) + (g.steady ? 0 : g.traction.momentum * 3)
    cam.far = 730
    cam.rotation.set(-pitch + (portrait ? 0.26 : 0.19), -g.yaw, 0, 'YXZ')
    cam.updateProjectionMatrix()
    v.sky.scale.setScalar(cam.far)
    v.sky.position.copy(cam.position)
    placeFlights(v.flights, shell, cam, dt, time, false)
    animateRiders(v.stickers, time)
    positionCargo(v.stickers, d, false, g)
    v.support.place(v.grounding, v.stickers, d, dt, false)
    v.pile?.update()
    this.sight.update(cam, shell.position, d)
    v.renderer.render(this.scene, cam)
  }
  leave() {
    this.trip.paused = true
    this.trip.game.pickup = () => {}
    this.scene.clear()
    if (this.v.renderer instanceof T.WebGLRenderer) this.v.renderer.dispose()
  }
}
