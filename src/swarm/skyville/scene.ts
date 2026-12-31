import * as T from 'three'
import { Art, gem, gold, mat } from '../../art'
import { initialSize, landing, positionCargo, trimCargo } from '../../cargo'
import { makeFlight, placeFlights } from '../../flight'
import { clamp, smooth, segDist } from '../../geo'
import { mynah } from '../../neighbours'
import { model, smallModel } from '../../props'
import { animateRiders, joinRide, riderPose } from '../../riders'
import { Sightline } from '../../sightline'
import { roadModel } from '../../vehicles'
import type { View } from '../../view'
import { cabin, terrace, type Survey } from './dawson'
import { district, guides, souvenir } from './estate'
import { height, levels, side, stops, type Find, type SkyVille } from './trip'

export class Gardens {
  readonly scene = new T.Scene()
  private sight = new Sightline()
  private decks = levels.map(terrace)
  private cabins = [cabin(), cabin()]
  private batches = new Map<number, T.InstancedMesh>()
  private pose = new T.Object3D()
  private marker = new T.Group()
  private prize = false
  private shafts = [-16, 0, 16].map(guides)
  private traffic = [19, 15, 55, 21, 15, 16].map((kind, i) => {
    const mesh = new T.Mesh(roadModel(kind, i % 3, true), mat)
    mesh.rotation.y = i % 2 ? Math.PI : 0
    mesh.scale.setScalar(kind === 19 ? 11.96 : kind === 21 ? 6.6 : 4.6)
    return mesh
  })
  private x: number
  private z: number
  constructor(
    readonly trip: SkyVille,
    readonly v: View,
    survey: Survey,
  ) {
    const g = trip.game
    this.x = g.x
    this.z = g.z
    v.homeYaw = 0
    v.renderer.shadowMap.enabled = false
    v.sunlight.position.set(-28, 70, 18)
    this.scene.fog = new T.Fog(0xb3e6fb, 48, 480)
    this.scene.add(
      ...this.shafts,
      ...this.traffic,
      v.shell,
      v.shadow,
      v.ride.burst,
      v.sky,
      v.sunlight,
      new T.HemisphereLight(0xfffaff, 0xc3d6ff, 1.94),
    )
    for (const { root, walls, silhouette } of this.decks) {
      this.scene.add(root, silhouette)
      this.sight.use(walls)
    }
    for (const { root } of this.cabins) {
      this.scene.add(root)
      this.sight.use(root)
    }
    for (const t of trip.items)
      if (!this.batches.has(t.k)) {
        const m = new T.InstancedMesh(
          t.k === 140 || t.k === 141 ? smallModel(t.k) : model(t.k),
          mat,
          trip.items.filter((u) => u.k === t.k).length,
        )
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
    // Submit the district last. Lite can reject occluded windows and
    // roads against the already populated player and terrace depth buffer.
    this.scene.add(this.marker, district(survey))
    g.pickup = (t) => {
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
  private reward() {
    // A keepsake shares the normal landing, rolling and ground-contact
    // solver. It is a reward, so it does not inflate the number of finds.
    const { v, trip } = this,
      g = trip.game
    this.prize = true
    const piece = new T.Group()
    const item = {
      id: 'skyville/keepsake',
      name: 'SkyVille miniature',
      k: -1,
      x: g.x,
      z: g.z,
      s: 0.43,
      r: 0.16,
      yaw: 0.29,
    }
    piece.name = 'SkyVille miniature'
    piece.userData = { item, d: g.d, original: 0.324, at: g.elapsed, flying: true }
    piece.add(new T.Mesh(souvenir(), mat))
    landing(piece, v.shell, v.stickers, item, g.yaw, g.vx, g.vz, g.d, 0.92)
    v.stickers.push(piece)
    v.shell.add(piece)
    v.pile?.add(piece)
    v.flights.push(makeFlight(piece, item, new T.Vector3(g.x, trip.floor + 1.41, g.z), g.d, 0.92, true))
  }
  private pickups() {
    const { trip: t, pose } = this,
      g = t.game
    for (const m of this.batches.values()) m.count = 0
    this.marker.visible = false
    const level = t.ride && t.ride.time > t.ride.duration / 2 ? t.ride.to : t.level
    if (Math.abs(t.floor - height(level)) < 7)
      for (const p of t.items) {
        if (
          p.level !== level ||
          g.taken.has(p.id) ||
          Math.abs(g.x - p.x) > 22 ||
          Math.hypot(g.x - p.x, g.z - p.z) > 23
        )
          continue
        const m = this.batches.get(p.k)!
        if (p.k === mynah) m.geometry = riderPose(p.k, Math.floor(g.streetTime * 23) % 18)
        pose.position.set(p.x, height(p.level) + 0.061, p.z)
        pose.rotation.set(0, p.yaw, 0)
        if (p.k === 141) {
          const breeze = g.steady ? 0 : Math.sin(g.streetTime * 2.38 + p.x)
          pose.position.y += 0.146 + breeze * 0.025
          pose.rotation.set(0.08 * breeze, p.yaw, 0.56 + breeze * 0.09, 'YXZ')
        }
        pose.scale.setScalar(p.s)
        pose.updateMatrix()
        m.setMatrixAt(m.count++, pose.matrix)
        if (t.blooms.includes(p)) {
          this.marker.visible = true
          this.marker.rotation.y = -g.yaw
          this.marker.position.set(
            p.x,
            height(p.level) + 1.34 + (g.steady ? 0 : Math.sin(g.streetTime * 3) * 0.12),
            p.z,
          )
        }
      }
    for (const m of this.batches.values()) {
      m.visible = m.count > 0
      if (m.visible) m.instanceMatrix.needsUpdate = true
    }
  }
  draw(dt: number) {
    const { trip: t, v } = this,
      { game: g, camera: cam, shell } = v
    const { x, z, streetTime: time } = g
    v.roll(x - this.x, z - this.z)
    this.x = x
    this.z = z
    const d = (v.d += (g.d - v.d) * (1 - Math.exp(-10 * dt)))
    const level = t.ride && t.ride.time > t.ride.duration / 2 ? t.ride.to : t.level
    for (const [i, deck] of this.decks.entries()) {
      const gap = Math.abs(height(levels[i]) - t.floor)
      deck.root.visible = levels[i] === level && gap < 9
      deck.silhouette.visible = !deck.root.visible && height(levels[i]) < t.floor + 20
    }
    // Left-hand traffic on the illustrative arrival drive. Each lane has
    // constant speed so cars cannot phase through one another.
    for (const [i, car] of this.traffic.entries()) {
      const dir = i % 2 ? -1 : 1
      car.position.set(
        dir * (((time * (6.7 + dir * 0.63) + i * 34 + 76) % 204) - 102),
        -0.108,
        28 - dir * 1.93,
      )
      car.visible = t.floor < 68 || !!t.ride
    }
    for (const shaft of this.shafts) shaft.visible = !!t.ride && shaft.position.x === t.ride.x
    for (const [i, car] of this.cabins.entries()) {
      const cx = stops[level][i].x,
        moving = t.ride?.x === cx
      car.root.visible = moving || Math.abs(height(level) - t.floor) < 8
      car.root.position.set(cx, moving ? t.floor : height(level), 0)
      car.ceiling.visible = (Math.abs(g.x - cx) > 4 || Math.abs(g.z) > 5) && !t.ride
      car.panels.forEach((m, j) => {
        const dir = j % 2 ? 1 : -1,
          end = j < 2 ? 1 : -1
        const closed = end === side(level) ? (t.ride ? (moving ? t.door : 1) : t.panels[i]) : 1
        m.visible = closed > 0 && (end * Math.cos(g.yaw) < 0 || Math.abs(z) > 3)
        m.position.set(dir * (3.75 - 2.5 * closed), 0, 2.927 * end)
        m.rotation.y = dir === 1 ? Math.PI : 0
      })
    }
    if (!this.prize && t.found === 2) this.reward()
    this.pickups()
    // The highest inlay on the cabin floor is 62 mm above the slab.
    v.grounding.update(g, d, t.floor + 0.024, false)
    shell.position.set(x, t.floor + 0.05 + d * 0.51, z)
    v.ride.shape(g, shell, d, 0, cam)
    v.expression.update(g, time, dt)
    const portrait = cam.aspect < 0.9
    const journey = t.ride ? smooth(0.28, 1.01, Math.min(t.ride.time, t.ride.duration - t.ride.time)) : 0
    const overlook =
      level === 1 ? 0 : smooth(13.6, 20.3, z * side(level)) * Math.max(0, -Math.cos(g.yaw) * side(level))
    const pitch = clamp(0.38 + v.tilt + (g.steady ? 0 : 0.148 * journey + 0.285 * overlook), 0.04, 1.18)
    const distance = (d * (portrait ? 3.6 : 3.08) + 0.53) * v.zoom
    const length = distance * Math.cos(pitch)
    cam.position.set(
      x - length * Math.sin(g.yaw),
      t.floor + d * 0.57 + distance * Math.sin(pitch),
      z + length * Math.cos(g.yaw),
    )
    // With a basket-sized load the boom reaches through the whole lobby.
    // Cut away only foreground batches, never the paving or the player.
    const deck = this.decks[levels.indexOf(level)],
      eye = cam.position
    deck.canopy.visible = eye.y - t.floor < 4.8 && !t.ride
    deck.lobby.visible =
      Math.abs(height(level) - t.floor) < 0.25 &&
      (eye.z * side(level) > 3.3 ||
        (z * side(level) < 3 && eye.z * side(level) > 0 && Math.abs(eye.x - x) < 2))
    for (const p of deck.plants) {
      const behind = (p.x - x) * (eye.x - x) + (p.z - z) * (eye.z - z) > 0
      p.mesh.visible = !behind || segDist(p.x, p.z, [x, z], [eye.x, eye.z]) > 2.7
    }
    cam.fov = (portrait ? 86 : 63) + (g.steady ? 0 : g.traction.momentum * 3)
    cam.near = Math.max(0.046, d * 0.049)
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
    const maps = new Set<T.Texture>(),
      materials = new Set<T.Material>(),
      geometries = new Set<T.BufferGeometry>()
    this.scene.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      if (o instanceof T.InstancedMesh) o.dispose()
      if (o.material.map) maps.add(o.material.map)
      if (o.material !== mat) materials.add(o.material)
      geometries.add(o.geometry)
    })
    for (const map of maps) map.dispose()
    for (const material of materials) material.dispose()
    for (const geo of geometries) geo.dispose()
    this.batches.clear()
    this.scene.clear()
    if (this.v.renderer instanceof T.WebGLRenderer) this.v.renderer.dispose()
  }
}
