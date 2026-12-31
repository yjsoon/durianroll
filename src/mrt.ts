import * as T from 'three'
import { mat } from './art'
import { beamGeo, beamScale, endGeo, pierGeo, stationGeo, trainGeo, wayfinding } from './mrt-art'
import { type RailItem, MRT, mrtBounds, mrtConcourse, trainCar } from './mrt-data'
import { destination, display, gangway, tailPin } from './swarm/mrt-snake/coach'
import { RailGlow, reach } from './swarm/rail-glow'
import { SignGlow, type Slot } from './swarm/heartland-signs'
export * from './mrt-data'
export { mrtModel, type RailLod } from './mrt-art'

type Plate = NonNullable<ReturnType<typeof wayfinding>>
type Copy = { mesh: T.InstancedMesh; slot: number }
type Cut = { a: RailItem; copy: Copy; base: number; sign?: Plate; pier?: Copy; portal?: Copy; joint?: Copy } & {
  glow?: ReturnType<RailGlow['car']>
  trim?: Slot
}
const hidden = new T.Matrix4().makeScale(0, 0, 0)
const ob = new T.Object3D()
const atZero = () => 0

/** World geometry only. Stickers and museum displays are independent,
 * so removing a span here won't release a model carried by the player. */
export class MRTView {
  root = new T.Group()
  private batches = new Map<T.BufferGeometry, T.InstancedMesh>()
  private active = new Set<T.InstancedMesh>()
  private signs = new Map<string, Plate>()
  private cuts: Cut[] = []
  private glow?: RailGlow
  private signGlow?: SignGlow
  constructor(
    scene: T.Scene,
    public network: MRT,
  ) {
    this.root.name = 'Singapore MRT'
    scene.add(this.root)
  }
  private instance(geometry: T.BufferGeometry, n: number, shadow: boolean) {
    let mesh = this.batches.get(geometry)
    if (!mesh) {
      mesh = new T.InstancedMesh(geometry, mat, n)
      mesh.frustumCulled = false
      mesh.castShadow = shadow
      mesh.receiveShadow = true
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.count = 0
      this.root.add(mesh)
      this.batches.set(geometry, mesh)
    }
    mesh.visible = true
    this.active.add(mesh)
    if (mesh.count === mesh.instanceMatrix.count) throw Error('MRT instance limit')
    const slot = mesh.count++
    ob.updateMatrix()
    mesh.setMatrixAt(slot, ob.matrix)
    return { mesh, slot }
  }
  update(
    x: number,
    z: number,
    d: number,
    time: number,
    taken: ReadonlySet<string>,
    ground: (x: number, z: number) => number = atZero,
    night = false,
  ) {
    if (night && !this.glow) this.root.add((this.glow = new RailGlow()).mesh)
    this.glow?.begin(x, z)
    if (night && !this.signGlow) this.root.add((this.signGlow = new SignGlow()).mesh)
    this.signGlow?.begin(x, z)
    const lit = night ? reach(d) : 0
    this.cuts.length = 0
    for (const m of this.active) {
      m.visible = false
      m.count = 0
    }
    this.active.clear()
    for (const m of this.signs.values()) m.visible = false
    this.network.schedule(time, taken)
    const range = Math.min(5700, Math.max(655, d * 9.5))
    const scaled = d > 56 && ground !== atZero
    const all = this.network.near(x, z, range)
    for (const a of all) {
      if (taken.has(a.id) || (a.span && taken.has(a.span))) continue
      const deltaX = a.x - x,
        deltaZ = a.z - z
      const radius2 = deltaX * deltaX + deltaZ * deltaZ
      const sign = a.k === -5,
        station = a.k === -6,
        train = a.k === -8
      if (sign && (d > 565 || radius2 > Math.max(500, d * 3) ** 2)) continue
      const near = d < 95 && radius2 < (station ? 330 : sign ? 115 : train ? 225 : 159) ** 2
      const lod = near ? 'detail' : 'far'
      const y = scaled ? ground(a.x, a.z) : 0
      let plate: Plate | undefined, pier: Copy | undefined, portal: Copy | undefined, copy: Copy
      let joint: Copy | undefined, glow: Cut['glow'], trim: Slot | undefined
      ob.position.set(a.x, y, a.z)
      ob.rotation.set(0, a.yaw, 0, 'YXZ')
      ob.scale.set(1, 1, 1)
      const n = train ? trainCar(a) : -1
      if (train) {
        ob.position.y += a.lift || 0
        ob.rotation.z = a.tilt
        ob.scale.x = a.visibleLength ?? 1
      }
      // Only keep signs close enough to read. A turning train changes
      // destination at the same instant its driving lights switch ends.
      const cab = (n === 0 || n === 5) && ob.scale.x === 1 && radius2 < 120 ** 2
      if (near && (station || sign || cab) && typeof document !== 'undefined') {
        const title = cab ? destination(a) : '', key = a.id + title
        plate = this.signs.get(key)
        if (!plate) {
          plate = cab ? display(title) : wayfinding(a)
          if (plate) {
            this.signs.set(key, plate)
            this.root.add(plate)
          }
        }
        if (plate) {
          plate.visible = true
          plate.position.copy(ob.position)
          plate.rotation.copy(ob.rotation)
        }
      }
      if (station || sign) {
        copy = this.instance(stationGeo(a, lod), station ? 1 : 185, near)
        if (night && plate) trim = this.signGlow!.add(a, ob.matrix, Math.sqrt(radius2), d)
      } else if (train) {
        copy = this.instance(trainGeo(a, lod), near ? 96 : 420, near)
        if (radius2 < lit * lit) {
          // Dim over the last quarter of the range, never in one frame.
          const fade = Math.min(1, 4 - (4 * Math.sqrt(radius2)) / lit)
          glow = this.glow!.car(a, ob.matrix, (n === 5) !== a.reversed, !near, fade)
        }
        if (near && ob.scale.x === 1) {
          const neighbour = this.network.trains[a.set!].cars[n - 1]
          if (neighbour?.active && neighbour.visibleLength === 1)
            joint = this.instance(gangway(ob, a, neighbour, n), 350, false)
        }
        if (a.tail && d >= 4 * a.s && d < 200 && radius2 < 400 ** 2) {
          ob.position.set(a.x, y + a.lift!, a.z)
          ob.rotation.y = a.yaw + ((n === 5) !== a.reversed ? Math.PI : 0)
          this.instance(tailPin(ob, d, time), 70, false)
        }
      } else {
        let slope = a.tilt
        // At low zoom the relief interpolates the endpoint ground heights.
        // Match both ends so a curve doesn't turn into steps on a hillside.
        const h = a.railY!
        ob.position.y = y + h
        if (scaled) {
          const u = (Math.cos(a.yaw) * a.s) / 2,
            v = (-Math.sin(a.yaw) * a.s) / 2
          const left = ground(a.x - u, a.z - v),
            right = ground(a.x + u, a.z + v)
          slope = Math.atan(Math.tan(a.tilt) + (right - left) / a.s)
          ob.position.y = (left + right) / 2 + h
        }
        ob.rotation.z = slope
        ob.scale.x = beamScale(a.s) / Math.cos(slope)
        copy = this.instance(beamGeo(lod), near ? 192 : 5031, near)
        if (a.end && radius2 < 670 ** 2) {
          const side = Math.sign(a.end)
          const half = a.s * 0.5 * side
          ob.position.x += Math.cos(a.yaw) * half
          ob.position.z -= Math.sin(a.yaw) * half
          ob.position.y += Math.tan(slope) * half
          ob.rotation.y = a.yaw + (side > 0 ? 0 : Math.PI)
          ob.rotation.z = side * slope
          ob.scale.x = Math.min(1, a.s / 11.88)
          portal = this.instance(endGeo(Math.abs(a.end) === 1, near), 36, near)
        }
        const p = a.pier
        if (p && d < 510 && radius2 < Math.max(800, d * 6) ** 2) {
          ob.position.set(p.x, scaled ? ground(p.x, p.z) : 0, p.z)
          ob.rotation.set(0, a.yaw, 0, 'YXZ')
          ob.scale.set(1, p.height, 1)
          pier = this.instance(pierGeo(near), near ? 192 : 3702, near)
        }
      }
      if (d < 82 && radius2 < (a.r + Math.max(9, d * 7)) ** 2)
        this.cuts.push({ a, base: y, copy, sign: plate, pier, portal, joint, glow, trim })
    }
    this.glow?.end()
    this.signGlow?.end()
    for (const [id, m] of this.signs) {
      if (m.visible) continue
      m.material.map!.dispose()
      m.material.dispose()
      m.geometry.dispose()
      m.removeFromParent()
      this.signs.delete(id)
    }
    for (const m of this.active) {
      const attr = m.instanceMatrix
      attr.clearUpdateRanges()
      attr.addUpdateRange(0, m.count * 16)
      attr.needsUpdate = true
    }
  }
  // Suppress just the copies that occlude the player's face. A rail
  // bridge stays fully visible when the camera passes underneath it.
  cover(camera: T.Vector3, target: T.Vector3, d: number) {
    const tx = target.x,
      tz = target.z,
      ty = target.y
    const dx = camera.x - tx,
      dz = camera.z - tz,
      dy = camera.y - ty
    const hit = (x: number, z: number, yaw: number, l: number, w: number, y: number, height: number) => {
      const c = Math.cos(yaw),
        s = Math.sin(yaw)
      const ax = (tx - x) * c - (tz - z) * s,
        az = (tx - x) * s + (tz - z) * c
      const vx = dx * c - dz * s,
        vz = dx * s + dz * c
      let start = 0.012,
        end = 1.02
      const clip = (u: number, v: number, h: number) => {
        if (Math.abs(v) < 1e-7) return Math.abs(u) <= h
        let a = (-h - u) / v,
          b = (h - u) / v
        if (a > b) {
          const q = a
          a = b
          b = q
        }
        start = Math.max(a, start)
        end = Math.min(b, end)
        return end > start
      }
      const r = Math.max(0.075, d * 0.29)
      return (
        clip(ax, vx, l / 2 + r) && clip(az, vz, w / 2 + r) && clip(ty - y - height / 2, dy, height / 2 + r)
      )
    }
    for (const cut of this.cuts) {
      const { a, base, copy, pier, sign } = cut
      const b = mrtBounds(a)
      let blocked = false
      if (a.k === -6) {
        const hall = mrtConcourse(a)
        blocked =
          hit(hall.x, hall.z, a.yaw, hall.length, hall.width, base, hall.height) ||
          hit(a.x, a.z, a.yaw, b.length, b.width, base + hall.height, b.height - hall.height)
      } else {
        blocked = hit(a.x, a.z, a.yaw, b.length, b.width, base + b.bottom, b.height)
      }
      if (blocked) {
        copy.mesh.setMatrixAt(copy.slot, hidden)
        if (sign) sign.visible = false
        if (cut.glow) this.glow!.hide(cut.glow)
        if (cut.trim) this.signGlow!.hide(cut.trim)
        if (cut.portal) cut.portal.mesh.setMatrixAt(cut.portal.slot, hidden)
        if (cut.joint) cut.joint.mesh.setMatrixAt(cut.joint.slot, hidden)
      }
      if (pier && a.pier && hit(a.pier.x, a.pier.z, a.yaw, 1.88, 1.88, base, a.pier.height))
        pier.mesh.setMatrixAt(pier.slot, hidden)
    }
  }
}
