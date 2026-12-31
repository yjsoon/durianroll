import * as T from 'three'
import { Art, gem, mat } from '../../art'
import { bird } from '../../wildlife'
import { mynah } from '../../neighbours'
import { dress } from '../../crowd'
import { initialSize, landing, positionCargo, trimCargo } from '../../cargo'
import { makeFlight, placeFlights } from '../../flight'
import { clamp, hash, smooth } from '../../geo'
import { airGeo } from '../../jets'
import { walker } from '../../people'
import { animateRiders, joinRide } from '../../riders'
import { Sightline } from '../../sightline'
import type { View } from '../../view'
import { arrivals, bridge, sides, sign, souvenir, tau } from './airport'
import { bearing, height, Jewel, paving, track, type Find } from './trip'
import { canopy, valley } from './valley'
import { vortex } from './water'

function passengers() {
  const root = new T.Group()
  const styles = [0, 3, 5]
  const walk = styles.map(style => Array.from({ length: 8 }, (_, i) => walker(style, i * tau / 8)))
  const alternate = walk.map((set, k) => set.map(m => dress(m, styles[k], 1 + k)))
  const waiting = styles.map(style => walker(style, 0, true))
  const cart = new Art().add(souvenir('cart', 0), 0xffffff, 0, 0, 0)
    .add(souvenir('case', 0xe0554f), 0xffffff, 0.15, 0.214, 0, 0.54).geo()
  const families = Array.from({ length: 6 }, (_, i) => {
    const poses = i % 2 ? alternate : walk
    const group = new T.Group(), members = poses.map((frames, k) => {
      const m = new T.Mesh(frames[0], mat)
      m.scale.setScalar([1.56, 1.04, 1.78][k])
      m.position.set(k === 1 ? 0.15 : 0, 0, (k - 1) * 0.8)
      group.add(m)
      return m
    })
    const hands = new T.Group()
    if (i < 2) {
      const trolley = new T.Mesh(cart, mat)
      trolley.position.set(0.69, 0, 0.8)
      hands.add(trolley)
    }
    if (i === 2) {
      sign(hands, 'HI  MUM!', 0.36, 1.44, 0.81, 1.25, 0.42, Math.PI / 2, '#f55858', '#fffdea')
      for (const side of sides) hands.add(new Art().box(0x8e5937, 0.36, 1.11, 0.81 + side * 0.24, 0.035, 0.5, 0.035).mesh())
    }
    if (i < 3) group.add(hands)
    root.add(group)
    return { group, members, poses, hands }
  })
  return { root, poses: [...walk, ...alternate, waiting], move({ game: g }: Jewel) {
    const t = g.streetTime
    for (const [i, { group, members, poses, hands }] of families.entries()) {
      const f = t * 0.19 + i * 2.2 + 0.54, arc = i >= 4
      const orbit = i === 4 ? 10.7 : 26.5, a = t * 1.32 / orbit + i * 2.78
      const x = arc ? orbit * Math.sin(a) : i === 3 ? 3.2 : i === 2 ? -4 : 8.8 * Math.sin(f)
      const z = arc ? orbit * Math.cos(a) : [90, 74.6, 75, 44 + 9 * Math.sin(f)][i]
      group.visible = Math.hypot(g.x - x, g.z - z) < 28
      if (!group.visible) continue
      group.position.set(x, paving(x, z), z)
      if (i < 2) group.position.z += (i ? -1 : 1) * 0.9 * smooth(3, 0, Math.abs(g.x - x))
      group.rotation.y = arc ? a : i === 2 ? -Math.PI / 2 : Math.atan2(-0.36, Math.cos(f)) - (i === 3 ? Math.PI / 2 : 0)
      // Turn and lift the greeting board, and the bags on the trolley,
      // with the same family. Avoid leaving the sign suspended in midair.
      const alert = smooth(g.d * 0.5 + 2.4, 0.62, Math.hypot(x - g.x, z - g.z))
      if (i === 2) group.rotation.y += Math.sin(t * 1.67) * (0.075 + alert * 0.14)
      const beam = x * Math.sin(bearing) + z * Math.cos(bearing)
      group.updateMatrixWorld()
      for (const [k, m] of members.entries()) {
        const dx = m.matrixWorld.elements[12] - g.x, dz = m.matrixWorld.elements[14] - g.z
        const near = smooth(g.d / 2 + 1.7, 0.2, Math.hypot(dx, dz))
        // Let the family hop clear together. Keep a walking passenger
        // under the viaduct even when a big load passes alongside it.
        const roof = arc && Math.abs(beam - track) < 3 ? 8.93 - group.position.y - m.scale.y : 6
        const rise = Math.min(near * (g.d + 0.27), roof)
        m.position.y = rise
        m.rotation.z = -near * 0.29
        m.geometry = i === 2 ? waiting[k] : poses[k][Math.floor((t * 1.28 + k * 0.3 + i / 5) * 8) % 8]
        if (k === 2) hands.position.y = rise
      }
    }
  } }
}

export class Interior {
  readonly scene = new T.Scene()
  readonly trip: Jewel
  private world = new T.Group()
  private hall = arrivals()
  private link = bridge()
  private forest = valley()
  private families = passengers()
  private roof = canopy()
  private water = vortex()
  private curvedShadow = false
  private sightline = new Sightline()
  private renders = new Map<string, T.InstancedMesh>()
  private models = new Map<Find, T.InstancedMesh>()
  // All the birds use a common, short gait cycle. Their separate hops
  // come from the simulation so flight and collection agree by the pool.
  private birdPoses = Array.from({ length: 6 }, (_, i) =>
    bird(mynah, tau * i / 6, false, i === 5 ? 0.96 : i === 4 ? 0.5 : 0))
  private markers = new T.InstancedMesh(new Art().add(gem, 0xffc508, 0, 0, 0, 0.7, 1.32, 0.7).geo(), mat, 5)
  private pose = new T.Object3D()
  constructor(readonly view: View) {
    const g = view.game
    this.trip = new Jewel(g)
    const sun = new T.DirectionalLight(0xffefcc, 2.25)
    sun.position.set(-8, 16, -4)
    this.scene.background = new T.Color(0x8adeff)
    this.scene.fog = new T.Fog(0xc7effa, 35, 93)
    this.world.add(this.hall.root, this.link.root, this.forest.root, this.families.root, this.roof, this.water.root)
    this.scene.add(sun, new T.HemisphereLight(0xfffbfa, 0xd2ddff, 1.96), this.world, view.shell, view.shadow, view.ride.burst)
    view.shell.rotation.set(-0.24, 0, 0.039, 'YXZ')
    view.d = g.d
    this.markers.frustumCulled = false
    this.world.add(this.markers)
    for (const item of this.trip.items) {
      const colour = item.kind === 'case' ? [0x28dad4, 0xef4854, 0x4f84d7, 0xb064cb][hash(item.id) % 4] : 0xffbd13
      const key = item.kind + colour
      let mesh = this.renders.get(key)
      if (!mesh) {
        const model = item.kind === 'mynah' ? this.birdPoses[0] : souvenir(item.kind, colour)
        mesh = new T.InstancedMesh(model, mat, this.trip.items.length)
        mesh.frustumCulled = false
        this.world.add(mesh)
        this.renders.set(key, mesh)
      }
      this.models.set(item, mesh)
    }
    g.pickup = t => {
      const model = this.models.get(t as Find)!
      const index = trimCargo(view.stickers, t, g.elapsed)
      if (index === -2) return
      if (index >= 0) view.stickers.splice(index, 1)[0].removeFromParent()
      const piece = new T.Group()
      piece.add(new T.Mesh(model.geometry, mat))
      piece.name = t.name
      piece.userData = { item: { ...t }, d: g.d, original: initialSize(t, g.d), at: g.elapsed, flying: true }
      if ((t as Find).kind === 'mynah') joinRide(piece, t.id, t.k)
      landing(piece, view.shell, view.stickers, t, g.yaw, g.vx, g.vz, g.d, 0.32)
      view.stickers.push(piece)
      view.shell.add(piece)
      view.flights.push(makeFlight(piece, t, new T.Vector3(t.x, t.lift, t.z), g.d, 0.32, (t as Find).kind === 'gold'))
    }
    this.sightline.use(this.world)
  }
  private pickups() {
    const { game: g } = this.view, pose = this.pose
    for (const m of this.renders.values()) m.count = 0
    this.markers.count = 0
    for (const [t, m] of this.models) {
      if (g.taken.has(t.id) || Math.abs(t.z - g.z) > 35 || Math.abs(t.x - g.x) > 35) continue
      pose.position.set(t.x, t.lift!, t.z)
      pose.rotation.set(t.z > 56 && t.z < 72 ? Math.atan(6 / 16) : 0, t.yaw, 0)
      if (t.kind === 'mynah') {
        m.geometry = this.birdPoses[Math.floor(g.streetTime * 7.8) % 6]
      }
      pose.scale.setScalar(t.s)
      pose.updateMatrix()
      m.setMatrixAt(m.count++, pose.matrix)
      if (t.kind !== 'gold' && t.kind !== 'orchid') continue
      pose.position.y += 1.16 + Math.sin(g.streetTime * 3 + t.z) * 0.13
      pose.rotation.y = g.streetTime * 2
      pose.scale.setScalar(t.belt ? 0.46 : 0.82)
      pose.updateMatrix()
      this.markers.setMatrixAt(this.markers.count++, pose.matrix)
    }
    this.markers.instanceMatrix.needsUpdate = true
    for (const m of this.renders.values()) {
      m.visible = m.count > 0
      if (m.visible) m.instanceMatrix.needsUpdate = true
    }
  }
  step(dt: number, side: number, forward: number, boost = false) {
    const { game: g } = this.view, { x, z } = g
    this.trip.step(dt, side, forward, boost)
    this.view.roll(g.x - x, g.z - z)
  }
  draw(dt: number) {
    const view = this.view, { camera: cam, game: g, shell, grounding: ground } = view
    const { x, z, streetTime: t } = g, floor = height(x, z)
    const d = view.d += (g.d - view.d) * (1 - Math.exp(-9 * dt))
    this.hall.root.visible = z > 34
    this.link.root.visible = z > -16
    this.forest.root.visible = this.water.root.visible = this.roof.visible = z < 74
    if (this.hall.root.visible) this.hall.move(t)
    if (this.link.root.visible) this.link.move(t)
    if (this.forest.root.visible) {
      this.forest.move(t)
      this.water.move(this.trip)
    }
    this.families.move(this.trip)
    this.pickups()
    ground.update(g, d, floor, false)
    ground.slopeX = (height(x + 0.05, z) - height(x - 0.05, z)) * 10
    ground.slopeZ = (height(x, z + 0.05) - height(x, z - 0.05)) * 10
    // Conform the shadow to the approach at both ends of the travelator
    // and the two circular terraces. The centre tangent alone floats
    // visibly at the crest of each slope with a very large load.
    const shadow = ground.shadow, pos = shadow.geometry.getAttribute('position')
    const distanceToPool = Math.hypot(x, z)
    const curved = (z > 56 - d && z < 72 + d) || (distanceToPool > 12 - d && distanceToPool < 24 + d)
    if (curved) {
      const scale = shadow.scale.x
      for (let i = 0; i < pos.count; i++)
        pos.setY(i, (height(x + pos.getX(i) * scale, z + pos.getZ(i) * scale) - floor) / scale)
      pos.needsUpdate = true
    } else if (this.curvedShadow) {
      for (let i = 0; i < pos.count; i++) pos.setY(i, 0)
      pos.needsUpdate = true
    }
    this.curvedShadow = curved
    shell.position.set(x, floor + 0.039 + d * 0.51, z)
    view.ride.shape(g, shell, d, 0, cam)
    view.expression.update(g, t, dt)
    const vertical = cam.aspect < 0.9
    const tilt = view.tilt, distance = (d * (vertical ? 3.56 : 3.1) + 0.55) * view.zoom
    const pitch = clamp(0.35 + tilt, 0.04, 1.23)
    const dx = -Math.sin(g.yaw), dz = Math.cos(g.yaw)
    let length = distance * Math.cos(pitch)
    // Keep the lens out of the fall, walls and tree crowns. Sightline
    // handles the last few centimetres when backed up against a solid.
    for (let p = 0.2; p < length; p += 0.2) {
      const u = x + p * dx, v = z + p * dz
      const wall = v > 72 ? Math.abs(u) > 12.8 : v > 30 && Math.abs(x) < 5 ? Math.abs(u) > 4.82 : Math.hypot(u, v) > 32.1
      if (v > 97.8 || wall || Math.hypot(u, v) < 3.84) {
        length = Math.max(d * 0.38, p - 0.24)
        break
      }
    }
    const u = x + length * dx, v = z + length * dz
    // As the boom retracts against a wall, lift the eye over the stem.
    const lift = Math.max(Math.sin(pitch) * distance, Math.min(d * 1.8, distance - length))
    const eye = Math.max(height(u, v) + 0.68, floor + d * 0.56 + lift)
    cam.position.set(u, Math.min(v > 72 ? 8.6 : v > 30 ? height(u, v) + 6.26 : 32, eye), v)
    for (const area of [this.hall, this.link, this.forest]) if (area.root.visible) {
      for (const m of area.root.children) if (m instanceof T.Mesh && m.material.map && m.position.x === 0)
        m.visible = Math.abs(m.position.z - v) > 4.2
    }
    if (this.forest.root.visible) this.forest.clearView(x, z, u, v)
    // Look far enough up to see the oculus without losing the fruit.
    const upward = smooth(-0.27, -0.46, tilt)
    cam.fov = (vertical ? 86 + upward * 8 : 63 + upward * 31) + (g.steady ? 0 : g.traction.momentum * 3)
    cam.near = 0.044
    cam.far = 175
    cam.rotation.set(-Math.atan2(cam.position.y - floor - d * 0.56, length) + (vertical ? 0.24 : 0.21) - Math.min(0, tilt + 0.29) * 1.7, -g.yaw, 0, 'YXZ')
    cam.updateProjectionMatrix()
    placeFlights(view.flights, shell, cam, dt, t, false)
    animateRiders(view.stickers, t)
    positionCargo(view.stickers, d, false, g)
    view.support.place(ground, view.stickers, d, dt, false)
    this.sightline.update(cam, shell.position, d)
    view.renderer.render(this.scene, cam)
  }
  dispose() {
    const { game, shell, scene, shadow, stickers } = this.view
    game.pickup = () => {}
    this.trip.leave()
    const points = shadow.geometry.getAttribute('position')
    for (let i = 0; i < points.count; i++) points.setY(i, 0)
    points.needsUpdate = true
    this.view.ride.reset()
    scene.add(shell, shadow, this.view.ride.burst)
    const keep = new Set([airGeo(3), airGeo(0, 1, true, true)])
    for (const piece of stickers) keep.add((piece.children[0] as T.Mesh).geometry)
    const mats = new Set<T.MeshBasicMaterial>()
    const owned = new Set<T.BufferGeometry>([...this.birdPoses, ...this.families.poses.flat()])
    this.world.traverse(o => {
      if (!(o instanceof T.Mesh)) return
      if (o instanceof T.InstancedMesh) o.dispose()
      owned.add(o.geometry)
      if (o.material !== mat) mats.add(o.material)
    })
    for (const geometry of owned) if (!keep.has(geometry)) geometry.dispose()
    for (const m of mats) { m.map?.dispose(); m.dispose() }
    this.scene.clear()
  }
}
