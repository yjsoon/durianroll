import * as T from 'three'
import { walker } from './people'
import { mat } from './art'
import type { PlatformQueue } from './boarding'
import type { Game } from './game'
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
// Camera occlusion affects presentation only. The simulation owns the
// waiting line and both curves between the bus and the kerb.
class Queue {
  root = new T.Group()
  line: T.Mesh
  exit: T.Mesh
  constructor(public queue: PlatformQueue) {
    for (const p of queue.waiting) {
      const mesh = commuter(p.style)
      mesh.scale.setScalar(p.item.s)
      this.root.add(mesh)
    }
    this.line = this.root.children[0] as T.Mesh
    this.exit = this.root.children[1] as T.Mesh
  }
  get boarding() {
    return this.queue.boarding
  }
  get left() {
    return this.queue.left
  }
  render(q: PlatformQueue, cam: T.Vector3, t: number) {
    this.queue = q
    this.root.position.set(q.x, 0, q.z)
    this.root.rotation.y = q.stop.yaw
    for (let i = 0; i < q.waiting.length; ++i) {
      const p = q.waiting[i]
      const mesh = this.root.children[i] as T.Mesh
      mesh.visible = p.visible && Math.hypot(cam.x - p.item.x, cam.z - p.item.z) > 1.31
      if (!mesh.visible) continue
      mesh.position.set(p.along, p.deck, p.across)
      mesh.rotation.y = p.yaw
      mesh.scale.y = p.item.s + (i === 2 ? 0.012 * Math.sin(2.58 * t) : 0)
      mesh.geometry = p.stride ? walking(p.stride, p.style) : waiting.get(p.style)!
    }
  }
}
export class Passengers {
  root = new T.Group()
  active = new Map<string, Queue>()
  update(g: Game, cam: T.Vector3) {
    for (const q of this.active.values()) q.root.visible = false
    for (const [id, queue] of g.queues.nearby) {
      if (g.taken.has(id)) continue
      let q = this.active.get(id)
      if (!q) {
        q = new Queue(queue)
        this.root.add(q.root)
        this.active.set(id, q)
      }
      q.root.visible = true
      q.render(queue, cam, g.streetTime)
    }
    for (const [id, q] of this.active)
      if (!q.root.visible) {
        q.root.removeFromParent()
        this.active.delete(id)
      }
  }
}
