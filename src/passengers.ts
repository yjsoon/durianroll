import * as T from 'three'
import { walker } from './people'
import { Art, gold, ink, mat } from './art'
import { clamp, hash, smooth } from './geo'
import type { Game, Item } from './game'
import { tau } from './motion'

const waiting = new Map<number, T.BufferGeometry>()
function commuter(style: number) {
  if (!waiting.has(style)) waiting.set(style, walker(style, 0, true))
  const mesh = new T.Mesh(waiting.get(style), mat)
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}
const footsteps = new Map<number, T.BufferGeometry>()
function walking(metres: number) {
  const frame = Math.floor(metres * 14) % 16
  if (!footsteps.has(frame)) footsteps.set(frame, walker(5, (tau * frame) / 16))
  return footsteps.get(frame)!
}
function doorway() {
  const a = new Art()
  // Front entrance on the left, with a bright step and two grab rails.
  a.box(0x132334, 0, 1.21, 0, 1.29, 1.88, 0.018)
  a.box(0x69828a, 0, 0.41, -0.03, 1.26, 0.27, 0.024)
  a.box(gold, 0, 0.36, -0.11, 1.26, 0.047, 0.21)
  for (const sign of [-1, 1]) {
    a.box(ink, sign * 0.57, 1.26, -0.036, 0.17, 1.72, 0.03)
    a.box(gold, sign * 0.49, 1.19, -0.056, 0.032, 1.48, 0.023)
  }
  return a.geo()
}
let door: T.BufferGeometry | undefined

// Passengers are scenery. They only step towards an actual, stationary
// matching vehicle on the kerb side of a shelter, never into through traffic.
class Queue {
  root = new T.Group()
  line = commuter(5)
  other: T.Mesh
  friend?: T.Mesh
  door = new T.Mesh((door ??= doorway()), mat)
  salt: number
  left = -Infinity
  constructor(public item: Item) {
    this.salt = hash(item.id)
    this.other = commuter(this.salt % 2 ? 0 : 3)
    this.other.position.set(-1.51, 0.14, 0.5)
    this.other.scale.setScalar(1.63)
    this.line.scale.setScalar(1.72)
    this.other.rotation.y = -2
    if (this.salt % 3 !== 1) {
      this.friend = commuter(this.salt % 2 ? 3 : 4)
      this.friend.position.set(-2.64, 0.14, 0.26)
      this.friend.scale.setScalar(1.64)
      this.root.add(this.friend)
    }
    this.root.add(this.other, this.line, this.door)
    this.root.position.set(item.x, 0, item.z)
    this.root.rotation.y = item.yaw
  }
  tick(g: Game, parked: Item[]) {
    const t = g.streetTime,
      s = Math.sin(this.item.yaw),
      c = Math.cos(this.item.yaw)
    const shift = t + (this.salt % 75)
    this.other.rotation.y = -2.07 + 0.26 * Math.sin(1.29 * shift)
    this.other.scale.y = 1.63 + 0.012 * Math.sin(2.58 * shift)
    if (this.friend) this.friend.rotation.y = -1.59 + 0.51 * Math.sin(shift * 0.76)
    const m = this.line
    m.position.set(1.38, 0.14, 0.63)
    m.rotation.y = -2.25 + 0.25 * Math.sin(shift * 1.7)
    m.geometry = waiting.get(5)!
    m.visible = this.left < t
    this.door.visible = false
    for (const bus of parked) {
      if (this.item.placard?.[2] !== bus.route || Math.cos(bus.yaw - this.item.yaw) < 0.9) continue
      const x = bus.x - this.item.x,
        z = bus.z - this.item.z
      const behind = x * c - z * s,
        across = x * s + z * c
      if (Math.abs(behind) > 2 || across < 2.5 || across > 7.6) continue
      const phase = bus.motion!.boarding!
      const tx = behind + bus.s * 0.411,
        tz = across - bus.s * 0.113
      const open = smooth(0, 0.11, phase) * (1 - smooth(0.86, 0.99, phase))
      this.door.visible = open > 0.01
      this.door.scale.x = Math.max(0.01, open)
      this.door.position.set(tx, 0.039, tz)
      if (!m.visible) break
      if (phase >= 0.84) {
        this.left = t + 9
        m.visible = false
        break
      }
      const p = clamp((phase - 0.046) / 0.792, 0, 1)
      const deltaX = tx - 1.38,
        deltaZ = tz - 0.63
      m.rotation.y = -Math.atan2(deltaZ, deltaX)
      if (p > 0) {
        m.position.x += deltaX * p
        m.position.z += deltaZ * smooth(0, 0.78, p)
        m.position.y -= 0.055 * smooth(0, 0.14, p)
        m.position.y += 0.29 * smooth(0.8, 1, p)
        m.geometry = walking(Math.hypot(deltaX, deltaZ) * p)
      }
      break
    }
  }
}
export class Passengers {
  root = new T.Group()
  active = new Map<string, Queue>()
  update(g: Game, cam: T.Vector3) {
    for (const q of this.active.values()) q.root.visible = false
    if (!g.indoors && !g.tunnel && g.d < 13) {
      const parked = g.actors.filter(
        (a) => a.k === 19 && a.motion?.boarding !== undefined && !g.taken.has(a.id),
      )
      for (const it of g.items) {
        if (it.k !== 35 || g.taken.has(it.id) || Math.hypot(it.x - g.x, it.z - g.z) > 42) continue
        let q = this.active.get(it.id)
        if (!q) {
          q = new Queue(it)
          this.root.add(q.root)
          this.active.set(it.id, q)
        }
        q.item = it
        q.root.visible = true
        q.tick(g, parked)
        // Keep the lens clear when the player ducks under a shelter.
        for (const b of q.root.children) {
          if (b === q.door) continue
          const { x, z } = b.position,
            c = Math.cos(it.yaw),
            s = Math.sin(it.yaw)
          const visible = Math.hypot(cam.x - it.x - c * x - s * z, cam.z - it.z + s * x - c * z) > 1.31
          b.visible = visible && (b !== q.line || b.visible)
        }
      }
    }
    for (const [id, q] of this.active)
      if (!q.root.visible) {
        q.root.removeFromParent()
        this.active.delete(id)
      }
  }
}
