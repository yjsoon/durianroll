import * as T from 'three'
import { walker } from './people'
import { mat } from './art'
import { clamp, hash, smooth } from './geo'
import type { Game, Item } from './game'
import { doorFraction, exitDoor } from './bus-body'
import { tau } from './motion'

const waiting = new Map<number, T.BufferGeometry>()
function commuter(style: number) {
  if (!waiting.has(style)) waiting.set(style, walker(style, 0, true))
  const mesh = new T.Mesh(waiting.get(style), mat)
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}
const footsteps = new Map<number, T.BufferGeometry>()
function walking(metres: number, style = 5) {
  const frame = Math.floor(metres * 14) % 16
  const key = style * 16 + frame
  if (!footsteps.has(key)) footsteps.set(key, walker(style, (tau * frame) / 16))
  return footsteps.get(key)!
}
// Passengers are scenery. They only step towards an actual, stationary
// matching vehicle on the kerb side of a shelter, never into through traffic.
class Queue {
  root = new T.Group()
  line = commuter(5)
  other: T.Mesh
  friend?: T.Mesh
  exit = commuter(2)
  boarding = false
  arrived = -Infinity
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
    this.exit.scale.setScalar(1.59)
    this.root.add(this.other, this.line, this.exit)
    const u = item.platform?.[2] ?? 0,
      v = item.platform?.[3] ?? 0
    const c = Math.cos(item.yaw),
      s = Math.sin(item.yaw)
    this.root.position.set(item.x - c * u + s * v, 0, item.z + s * u + c * v)
    if (!item.platform?.[0] && item.platform) {
      this.other.visible = false
      this.friend?.removeFromParent()
    }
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
    const sheltered = this.item.platform?.[0] !== 0
    // Walk along the platform first, then curve around the post to
    // step through the open door. At a pole-only stop, queue kerbside.
    const startX = sheltered ? 1.59 : 2.24
    const startZ = sheltered ? 0.132 : Math.max(0.76, -(this.item.platform?.[3] ?? 0) + 0.82)
    m.position.set(startX, 0.14, startZ)
    m.rotation.y = -2.25 + 0.25 * Math.sin(shift * 1.7)
    m.geometry = waiting.get(5)!
    m.visible = this.left < t
    this.boarding = false
    // A commuter alights at the centre door while the next one boards.
    // Leave the alighter beside the bench for the departure, then let
    // her walk away along the platform, clear of the waiting line.
    const held = t - this.arrived
    const off = clamp((held - 2.1) / 2.55, 0, 1)
    const depart = this.exit
    depart.visible = held < 4.65
    depart.position.set(-0.34 + off * 3.48, 0.14, 0.07)
    depart.geometry = off ? walking(off * 3.48, 2) : waiting.get(2)!
    depart.rotation.y = off ? 0 : -1.02
    depart.scale.setScalar(1.59 * (1 - smooth(0.865, 1, off)))
    for (const bus of parked) {
      if (this.item.placard?.[2] !== bus.route || Math.cos(bus.yaw - this.item.yaw) < 0.9) continue
      const x = bus.x - this.root.position.x,
        z = bus.z - this.root.position.z
      const behind = x * c - z * s,
        across = x * s + z * c
      if (Math.abs(behind) > 2 || across < 2.5 || across > 7.6) continue
      const phase = bus.motion!.boarding!
      const tx = behind + bus.s * 0.411,
        tz = across - bus.s * 0.113
      const open = doorFraction(phase)
      this.boarding = open > 0.01
      if (phase > 0.11) {
        const p = clamp((phase - 0.11) / 0.608, 0, 1)
        const x0 = behind + exitDoor(bus.route!)
        const z0 = tz + 0.053
        depart.visible = true
        depart.scale.setScalar(1.59)
        depart.position.set(
          x0 + (-0.34 - x0) * p * p,
          0.14 + 0.231 * (1 - smooth(0, 0.26, p)),
          z0 + (0.07 - z0) * p,
        )
        depart.geometry = p < 1 ? walking(p * z0, 2) : waiting.get(2)!
        depart.rotation.y = p < 1 ? Math.atan2(z0, (-0.34 - x0) * 2 * p) : -1.02
        this.arrived = t
      }
      if (!m.visible) break
      if (phase >= 0.84) {
        this.left = t + 9
        m.visible = false
        break
      }
      const p = clamp((phase - 0.046) / 0.792, 0, 1)
      const deltaX = tx - startX,
        deltaZ = tz - startZ
      const turn = sheltered ? 0.95 : 0.14
      const curve = turn * p * (1 - p)
      const tangent = turn * (1 - 2 * p)
      m.rotation.y = -Math.atan2(deltaZ * (1 - tangent), deltaX * (1 + tangent))
      if (p > 0) {
        m.position.x += deltaX * (p + curve)
        m.position.z += deltaZ * (p - curve) + 0.094 * smooth(0.9, 1, p)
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
  update(g: Game, cam: T.Vector3, parked: Item[]) {
    for (const q of this.active.values()) q.root.visible = false
    if (!g.indoors && !g.tunnel && g.d < 13) {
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
          const { x, z } = b.position,
            c = Math.cos(it.yaw),
            s = Math.sin(it.yaw)
          const visible =
            (b !== q.other || it.platform?.[0] !== 0) &&
            Math.hypot(cam.x - q.root.position.x - c * x - s * z, cam.z - q.root.position.z + s * x - c * z) >
              1.31
          b.visible = visible && ((b !== q.line && b !== q.exit) || b.visible)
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
