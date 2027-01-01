import * as T from 'three'
import type { IslandMap } from '../map'
import { clamp } from '../geo'
import { satayCart } from '../satay'

// Read the already culled, floor-adjusted draws. A lamp that has been
// rolled up, or hidden to reveal the player, cannot leave a floating light.
const limit = 180
const holder = new T.Matrix4(),
  origin = new T.Vector3()
function disk(radius: number, flat: boolean, tint: number, opacity: number) {
  const colour = new T.Color(tint),
    p: number[] = [],
    c: number[] = []
  const push = (x: number, y: number, a: number) => {
    p.push(x * radius, flat ? 0 : y * radius, flat ? y * radius : 0)
    c.push(colour.r, colour.g, colour.b, opacity * a)
  }
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6,
      b = a + Math.PI / 6
    push(0, 0, 1)
    push(Math.cos(a), Math.sin(a), 0)
    push(Math.cos(b), Math.sin(b), 0)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(c, 4))
  const mesh = new T.InstancedMesh(
    g,
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      forceSinglePass: true,
    }),
    limit,
  )
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.count = 0
  mesh.renderOrder = flat ? 1 : 2
  mesh.frustumCulled = false
  return mesh
}

export class LampGlow {
  root = new T.Group()
  private lamps = disk(1.5, false, 0xffdb90, 0.52)
  private pools = disk(5.85, true, 0xffc98b, 0.17)
  private bulbs = new T.InstancedMesh(
    new T.BoxGeometry(0.81, 0.175, 0.32),
    new T.MeshBasicMaterial({ color: 0xfffac6 }),
    limit,
  )
  constructor() {
    this.root.name = 'Street lighting'
    this.bulbs.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.bulbs.frustumCulled = false
    this.root.add(this.lamps, this.pools, this.bulbs)
  }
  update(map: IslandMap, camera: T.PerspectiveCamera, diameter: number) {
    const { lamps, pools, bulbs } = this
    lamps.count = pools.count = bulbs.count = 0
    const halo = holder.makeRotationFromQuaternion(camera.quaternion)
    if (diameter < 70)
      for (const key of [20, 3020, satayCart, satayCart + 3000]) {
        const unit = map.props.get(key)
        if (!unit?.visible) continue
        // A pair of small work lights just under each cart's awning.
        const cart = key === satayCart || key === satayCart + 3000
        const array = unit.instanceMatrix.array
        for (let i = 0; i < unit.count && lamps.count < limit; i++) {
          const j = i * 16,
            x = array[j + 12],
            floor = array[j + 13],
            z = array[j + 14]
          const dx = x - camera.position.x,
            dz = z - camera.position.z
          const range2 = dx * dx + dz * dz
          const scale = array[j + 5]
          if (scale < 2 || range2 > 235 * 235) continue
          const side = key === 3020 ? 0 : 0.236
          if (range2 < 78 * 78) {
            origin.set(x, floor + 0.092, z)
            holder.identity().setPosition(origin)
            if (cart) holder.scale(size.setScalar(0.5))
            pools.setMatrixAt(pools.count++, holder)
          }
          for (let k = 1; k >= -1; k -= 2) {
            if (lamps.count === limit) break
            origin.set(
              x + array[j] * k * side,
              floor + scale * (cart ? 0.76 : side ? 0.99 : 1),
              z + array[j + 2] * k * side,
            )
            const r = clamp(scale / 8, 0.5, 2)
            holder
              .makeRotationY(Math.atan2(-array[j + 2], array[j]))
              .scale(size.setScalar(r))
              .setPosition(origin)
            bulbs.setMatrixAt(bulbs.count++, holder)
            halo.makeRotationFromQuaternion(camera.quaternion).scale(size.setScalar(r)).setPosition(origin)
            lamps.setMatrixAt(lamps.count++, halo)
            if (!side) break
          }
        }
      }
    for (const m of [bulbs, lamps, pools]) {
      m.visible = m.count > 0
      if (m.visible) m.instanceMatrix.needsUpdate = true
    }
  }
}
const size = new T.Vector3()
