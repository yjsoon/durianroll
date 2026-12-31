import * as T from 'three'
import { Batch } from '../../landmarks'
import { clamp, mulberry } from '../../geo'
import { tau } from './airport'
import { hole, pool, type Jewel } from './trip'

// The sheet contracts below the roof and flares out into spray. Strands
// over the void fall to B2. Spray hits the apron or the top of the fruit.
export function impact(x: number, z: number, px: number, pz: number, radius: number) {
  const floor = x * x + z * z >= hole * hole ? 0.12 : -15.5
  const chord = radius ** 2 - (x - px) ** 2 - (z - pz) ** 2
  return chord > 0 ? radius + Math.sqrt(chord) : floor
}

export function vortex() {
  const root = new T.Group(), b = new Batch(), random = mulberry(40)
  root.name = 'Rain Vortex'
  const ring = (r: number, y: number) => Array.from({ length: 40 }, (_, i): [number, number, number] =>
    [r * Math.sin(i * tau / 40), y, r * Math.cos(i * tau / 40)])
  const profile = [[2.54, -15.5], [2.56, 0], [2.25, 6], [2.36, 17], [2.88, 22.5], [3.62, 24.55]]
  for (let i = 1; i < profile.length; i++) {
    const [u, h] = profile[i - 1], [r, y] = profile[i]
    b.skin(ring(u, h), ring(r, y), [0x13b9ed, 0x75f4fe, 0x4bd8ec, 0xa4fbff, 0x26bce7])
  }
  b.skin(ring(hole, -15.5), ring(hole, 0.12), 0x11748c)
  b.skin(ring(hole, 0.12), ring(pool, 0.12), [0x5ae2e9, 0x43cedf, 0x50dbe9, 0x5ddfe8])
  b.skin(ring(pool, 0.12), ring(pool, 0), 0x86fcff)
  const fall = b.build('Sheet')
  const material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true, opacity: 0.73 })
  ;(fall.children[0] as T.Mesh).material = material
  const spray = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial(), 320)
  spray.frustumCulled = false
  spray.renderOrder = 2
  const seeds = Array.from({ length: spray.count }, (_, i) => {
    const angle = i * 2.4
    spray.setColorAt(i, new T.Color(i % 3 ? 0xf5ffff : 0x9cfaff))
    return { phase: random(), size: random(), x: Math.sin(angle), z: Math.cos(angle) }
  })
  const glints = new Batch()
  for (let i = 0; i < 116; i++) {
    const a = random() * tau, r = 3.6 + random() * 3.67
    glints.box(Math.sin(a) * r, 0.13, Math.cos(a) * r, 0.2 + random() * 1.1, 0.013, 0.055, i % 3 ? 0xb5ffff : 0x309ec4, -a)
  }
  const shine = glints.build('Reflected light')
  const mirror = new T.Mesh(new T.IcosahedronGeometry(0.5, 1), new T.MeshBasicMaterial({ color: 0x208876 }))
  // Four short-lived ripples share one draw and stay at their point of
  // contact. Leave them behind when the fruit climbs out of the water.
  const ripples = Array.from({ length: 4 }, () => ({ t: -10, x: 0, z: 0, size: 0 }))
  const wake = new T.InstancedMesh(new T.RingGeometry(0.94, 1, 36).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide }), ripples.length)
  wake.name = 'Ripples'
  wake.frustumCulled = false
  let latest = 0
  root.add(fall, spray, shine, wake, mirror)
  const pose = new T.Matrix4()
  return { root, move(trip: Jewel) {
    const g = trip.game, t = g.streetTime, r = g.d / 2
    shine.rotation.y = 0.13 * t
    const radialDistance = Math.hypot(g.x, g.z)
    const speed = clamp(Math.hypot(g.vx, g.vz) / (g.d * 3), 0, 1)
    const depth = Math.min(pool - radialDistance, radialDistance - hole)
    mirror.visible = trip.wet && depth > 0
    mirror.position.set(g.x, 0.037, g.z)
    mirror.scale.setScalar(Math.min(g.d, depth * 1.9))
    mirror.scale.y = 0.064
    if (trip.wet && (trip.splash > ripples[latest].t || t - ripples[latest].t > 0.42 - 0.21 * speed)) {
      latest = (latest + 1) % ripples.length
      const ring = ripples[latest]
      ring.t = t
      ring.size = Math.min(r * 0.65 + 0.47 + 0.24 * speed, Math.max(0.68, depth - 0.04))
      const limit = clamp(radialDistance, hole + ring.size + 0.04, pool - ring.size - 0.04) / radialDistance
      ring.x = g.x * limit
      ring.z = g.z * limit
    }
    wake.count = 0
    for (const ring of ripples) {
      const age = (t - ring.t) / 0.84
      if (age >= 1) continue
      const size = ring.size * (0.3 + 0.7 * Math.sqrt(age))
      wake.setMatrixAt(wake.count++, pose.makeScale(size, 1, size).setPosition(ring.x, 0.158, ring.z))
    }
    wake.visible = wake.count > 0
    if (wake.visible) wake.instanceMatrix.needsUpdate = true
    for (let i = 0; i < seeds.length; i++) {
      const { phase, size, x, z } = seeds[i]
      const drop = i < 170, local = i >= 282
      if (local && !trip.wet) break
      const f = (phase + t * (drop ? 0.59 : 1.37)) % 1
      const radial = local ? r * (0.75 + f * 0.7) : drop ? 2.61 + size * 1.31 : 3.62 + size * f * 1.95
      const u = radial * x + (local ? g.x : 0), v = radial * z + (local ? g.z : 0)
      const end = impact(u, v, g.x, g.z, r)
      const w = 0.023 + 0.074 * size, h = drop ? 0.4 + 1.65 * size : 0.09 + size * 0.12
      const lift = local ? 0.14 + speed * 0.65 + Math.max(0, 1 - (t - trip.splash) * 2.2) : 1
      const y = drop ? end + (24.4 - end - h * 2) * (1 - f * f)
        : (local ? 0.16 : end) + lift * 4 * f * (1 - f) * (size + 0.28)
      spray.setMatrixAt(i, pose.makeScale(w, h, w).setPosition(u, y + h, v))
    }
    spray.count = trip.wet ? seeds.length : 282
    spray.instanceMatrix.needsUpdate = true
  } }
}
