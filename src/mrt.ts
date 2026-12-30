import * as T from 'three'
import { mat } from './art'
import { beamGeo, beamScale, endGeo, pierGeo, stationGeo, trainGeo, wayfinding } from './mrt-art'
import { type RailItem, MRT, mrtBounds, mrtConcourse } from './mrt-data'
export * from './mrt-data'
export { mrtModel, type RailLod } from './mrt-art'

type Plate = NonNullable<ReturnType<typeof wayfinding>>
type Copy = { mesh: T.InstancedMesh; slot: number }
type Cut = { a: RailItem; copy: Copy; base: number; sign?: Plate; pier?: Copy; portal?: Copy }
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
  ) {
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
      ob.position.set(a.x, y, a.z)
      ob.rotation.set(0, a.yaw, 0, 'YXZ')
      ob.scale.set(1, 1, 1)
      if (station || sign) {
        // A near gate has an individual sign. Keep sign textures only
        // for the handful currently legible at pavement level.
        copy = this.instance(stationGeo(a, lod), station ? 1 : 185, near)
        if (near) {
          plate = this.signs.get(a.id)
          if (!plate) {
            plate = wayfinding(a)
            if (plate) {
              this.signs.set(a.id, plate)
              this.root.add(plate)
            }
          }
          if (plate) {
            plate.visible = true
            plate.position.copy(ob.position)
            plate.rotation.copy(ob.rotation)
          }
        }
      } else if (train) {
        ob.position.y += a.lift || 0
        ob.rotation.z = a.tilt
        ob.scale.x = a.visibleLength ?? 1
        copy = this.instance(trainGeo(a, lod), near ? 96 : 420, near)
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
        this.cuts.push({ a, base: y, copy, sign: plate, pier, portal })
    }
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
        if (cut.portal) cut.portal.mesh.setMatrixAt(cut.portal.slot, hidden)
      }
      if (pier && a.pier && hit(a.pier.x, a.pier.z, a.yaw, 1.88, 1.88, base, a.pier.height))
        pier.mesh.setMatrixAt(pier.slot, hidden)
    }
  }
}
