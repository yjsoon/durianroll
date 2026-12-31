import * as T from 'three'
import type { Item } from './items'
import type { Game } from './game'
import { firstLanding, floorCue } from './spill'
import { floorAt } from './actors'
import { clamp, hash, mulberry, smooth } from './geo'

const flavours = new Map(
  [
    [2, [0x77392c, 0xda8752]],
    [24, [0xff388c, 0xff9cc1]],
    [27, [0x88c133, 0xd8f25b]],
    [58, [0xff9c05, 0xffed63]],
  ].map(([k, pair]) => [k as number, (pair as number[]).map((c) => new T.Color(c))] as const),
)
const ice = new T.Color(0xe8feff),
  foam = new T.Color(0xfff1cc)
const count = 64
const up = new T.Vector3(0, 1, 0)
type Drop = {
  x: number
  y: number
  z: number
  ground: number
  vx: number
  vy: number
  vz: number
  ink: T.Color
  scale: number
  life: number
  at: number
  ice: boolean
}
/** Small jets of bandung, kopi and sugarcane on impact. A loaded
 * glass can also be seen arcing toward the landing marker. */
export class Drinks {
  readonly drops = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial(), count)
  private particles: Drop[] = []
  private focus?: Item
  private stamp = -1
  private object = new T.Object3D()
  private direction = new T.Vector3()
  private ring = new T.Mesh(
    new T.RingGeometry(0.136, 0.172, 30).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xffdf43, side: T.DoubleSide }),
  )
  readonly root = new T.Group()
  constructor() {
    const m = this.drops
    m.name = 'Drinks and ice'
    m.frustumCulled = false
    m.setColorAt(0, foam)
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.instanceColor!.setUsage(T.DynamicDrawUsage)
    this.root.add(m, this.ring)
    this.clear()
  }
  clear() {
    this.focus = undefined
    this.stamp = -1
    this.root.visible = this.ring.visible = false
    this.particles.length = this.drops.count = 0
  }
  burst(g: Game, t: Item, served = false) {
    const palette = flavours.get(t.k)
    if (!palette || g.d > 3.42 || !t.indoor) return
    const now = g.elapsed
    const catchIt = g.delivery.scored(g, t)
    if (!catchIt && !served && g.elapsed - this.stamp < 0.151) return
    this.stamp = now
    if (served) this.focus = t
    const r = mulberry(hash(t.id))
    const y = floorAt(t),
      a = Math.atan2(t.z - g.z, t.x - g.x)
    const pieces = Math.min(count - this.particles.length, catchIt ? 19 : served ? 15 : 10)
    for (let i = 0; i < pieces; i++) {
      const angle = a + i * 2.39 + 0.22 * r()
      const impulse = 0.41 + 0.83 * r()
      const height = 0.25 + 0.19 * r()
      const vy = (served ? 1.04 : catchIt ? 1.26 : 0.935) * Math.sqrt(19.6 * height)
      const cube = i % 5 === 1
      const isFoam = i % 7 === 3
      // Aim a few droplets ahead of the fruit. The thin spray spreads
      // around the sides even when a drink disappears behind the husk.
      this.particles.push({
        x: t.x,
        z: t.z,
        y: y + (t.lift || 0) + 0.111,
        ground: y,
        vx: Math.cos(angle) * impulse + g.vx * 0.24,
        vy,
        vz: Math.sin(angle) * impulse + g.vz * 0.24,
        ink: cube ? ice : isFoam ? foam : palette[i % 2],
        ice: cube,
        life: 0.61 + r() * 0.16,
        scale: (0.014 + r() * 0.016) * (catchIt ? 1.25 : 1),
        at: now,
      })
    }
  }
  update(g: Game) {
    if (!g.indoors) {
      this.clear()
      return
    }
    const age = g.elapsed
    const item = this.focus
    const o = this.object,
      m = this.drops
    this.ring.visible = false
    m.count = 0
    const dropped = g.delivery.dropped(g)
    if (dropped) {
      const end = dropped.toss ?? dropped
      const f = (age - g.delivery.landed) / floorCue
      this.ring.visible = true
      this.ring.position.set(end.x, floorAt(dropped) + 0.012, end.z)
      this.ring.scale.setScalar((1.24 + 0.16 * Math.sin(4 * Math.PI * f)) * (1 - smooth(0.86, 1, f)))
      this.ring.material.color.setHex(0xffca29)
    }
    if (item && !dropped) {
      const toss = item.toss
      if (!toss || g.taken.has(item.id)) this.focus = undefined
      else {
        const u = clamp((age - toss.start) / toss.duration, 0, 1)
        this.ring.visible = u < firstLanding
        this.ring.position.set(toss.x, floorAt(item) + 0.012, toss.z)
        this.ring.scale.setScalar(1 + 0.94 * (1 - u))
        this.ring.material.color.setHex(toss.airborne ? 0xffb01f : 0x33c3a4)
        // One corona travels with the cup. White becomes gold once
        // it can be caught. The ring stays below the landing point.
        for (let i = 0; i < 7; i++) {
          const a = (6.283185 * i) / 7 + age * 4.8
          o.position.set(
            item.x + 0.126 * Math.cos(a),
            floorAt(item) + (item.lift || 0) + 0.065 + 0.022 * Math.sin(a * 2),
            item.z + 0.126 * Math.sin(a),
          )
          o.rotation.set(0, a, 0.61)
          const s = 0.017 * (1 - smooth(firstLanding, 0.98, u))
          o.scale.set(s, 1.86 * s, s)
          o.updateMatrix()
          m.setColorAt(m.count, toss.airborne ? ice : flavours.get(58)![1])
          m.setMatrixAt(m.count++, o.matrix)
        }
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]
      const t = age - p.at
      const h = p.y + p.vy * t - 4.9 * t * t
      if (h < p.ground || t > p.life) {
        this.particles[i] = this.particles.at(-1)!
        this.particles.pop()
        continue
      }
      if (m.count >= count) continue
      o.position.set(p.x + p.vx * t, h, p.z + p.vz * t)
      const s = p.scale * (1 - smooth(0.58, 1, t / p.life))
      o.scale.set(s, p.ice ? s : s * (1 + Math.abs(p.vy - 9.8 * t) * 0.33), s)
      this.direction.set(p.vx, p.vy - 9.8 * t, p.vz).normalize()
      o.quaternion.setFromUnitVectors(up, this.direction)
      o.updateMatrix()
      m.setColorAt(m.count, p.ink)
      m.setMatrixAt(m.count++, o.matrix)
    }
    m.visible = m.count > 0
    this.root.visible = m.visible || this.ring.visible
    if (m.visible) m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = true
  }
}
