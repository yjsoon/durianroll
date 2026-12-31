import * as T from 'three'
import type { View } from '../../view'
import type { Contact } from '../../contact'
import { parts } from '../../load-contact'
import { deckContacts, soffit } from '../../void-deck'
import { passageContacts } from '../../passages'
import { hallLocal, heading } from '../../market'

const local = new T.Matrix4(), strain = new T.Matrix4()
const normal = new T.Vector3(), start = new T.Vector3(), end = new T.Vector3(), slide = new T.Vector3()
const row = new T.Matrix3()

// Maximum projection onto a wall normal, in shell coordinates. Reject an
// entire oriented box before considering any of its actual painted vertices.
function projection(n: T.Vector3, part: ReturnType<typeof parts>[number], best: number) {
  const m = local.elements, { min, max } = part.box
  const x = n.x * m[0] + n.y * m[1] + n.z * m[2]
  const y = n.x * m[4] + n.y * m[5] + n.z * m[6]
  const z = n.x * m[8] + n.y * m[9] + n.z * m[10]
  const w = n.x * m[12] + n.y * m[13] + n.z * m[14]
  if (w + x * (x > 0 ? max.x : min.x) + y * (y > 0 ? max.y : min.y) + z * (z > 0 ? max.z : min.z) <= best)
    return best
  const v = part.points.array
  for (let j = 0; j < v.length; j += 3) {
    const h = w + x * v[j] + y * v[j + 1] + z * v[j + 2]
    if (h > best) best = h
  }
  return best
}

// One shell, one rolling frame. Squeeze only along the contact normal,
// leaving steering, score, saved seats and the next pickup radius alone.
export class Clearance {
  private previous = new T.Quaternion()
  private delta = new T.Quaternion()
  private rolling = false
  // Reuse the closest solid facades from Game.resolve. Store a plane in
  // world space since resolving this wall or a later one can shift the
  // physics centre before the next draw. Never mutate the original contact.
  private faces = Array.from({ length: 3 }, () => ({ nx: 0, nz: 0, distance: 0, top: 0, offset: 0 }))
  private count = 0
  begin() {
    this.count = 0
  }
  wall(hit: Contact, x: number, z: number) {
    const { nx, nz, distance, top } = hit
    const offset = distance - x * nx - z * nz
    let far = 0
    for (let i = 0; i < this.count; i++) {
      const p = this.faces[i]
      if (Math.abs(nx - p.nx) + Math.abs(nz - p.nz) < 1e-6) {
        if (offset < p.offset) {
          p.offset = offset
          p.distance = distance
          p.top = top
        }
        return
      }
      if (p.distance > this.faces[far].distance) far = i
    }
    if (this.count === this.faces.length && distance >= this.faces[far].distance) return
    const p = this.faces[this.count < this.faces.length ? this.count++ : far]
    p.nx = nx
    p.nz = nz
    p.distance = distance
    p.offset = offset
    p.top = top
  }

  private walls: Contact[] = []
  private collect = (hit: Contact) => {
    const walls = this.walls
    let i = 0
    while (i < walls.length && hit.distance >= walls[i].distance) i++
    if (i < 3) {
      walls.splice(i, 0, hit)
      if (walls.length > 3) walls.pop()
    }
  }

  private reach(v: View, limit: number) {
    const { shell } = v, { delta } = this
    end.copy(normal).applyMatrix3(row.setFromMatrix4(shell.matrix).transpose())
    start.copy(end).applyQuaternion(delta)
    // An airborne piece can hit the lintel before the peel. Slide it in
    // world space; its saved seat and the weight on the floor don't move.
    for (const { obj } of v.flights) {
      obj.updateMatrix()
      let far = limit
      for (const part of parts(obj)) {
        if (!part.node.visible) continue
        local.multiplyMatrices(obj.matrix, part.matrix)
        far = projection(end, part, far)
      }
      if (far > limit) {
        slide.copy(normal).applyMatrix3(row.setFromMatrix4(shell.matrix).invert())
        obj.position.addScaledVector(slide, limit - far)
      }
    }
    // For a rotating vertex the chord misses the arc by at most
    // radius * (1 - cos(angle/2)). Bound the radius by its local box.
    const sag = end.length() * Math.max(0, 1 - Math.abs(delta.w))
    let best = limit
    const check = (o: T.Object3D) => {
      if (!o.visible || o.userData.flying) return
      for (const part of parts(o)) {
        if (!part.node.visible) continue
        local.multiplyMatrices(o.matrix, part.matrix)
        const { min, max } = part.box, m = local.elements
        const pad = sag * (Math.hypot(m[12], m[13], m[14]) + local.getMaxScaleOnAxis() *
          Math.hypot(Math.max(-min.x, max.x), Math.max(-min.y, max.y), Math.max(-min.z, max.z)))
        const last = projection(end, part, best - pad)
        best = (sag > 1e-8 ? projection(start, part, last) : last) + pad
      }
    }
    for (const o of v.stickers) check(o)
    for (const o of shell.children) {
      if (o.name === 'husk') check(o)
      if (o.name === 'custard') for (const face of o.children) check(face)
    }
    return best
  }

  reset() {
    this.rolling = false
    this.begin()
  }

  fit(v: View, terrain: number, dt: number) {
    const { game: g, d, shell, grounding } = v
    // Paused redraws repeat the last swept arc. Forgetting that arc
    // releases the shoulder prematurely when the view refreshes at dt=0.
    if (!this.rolling) this.delta.identity()
    else if (dt) this.delta.copy(this.previous).invert().multiply(shell.quaternion)
    this.previous.copy(shell.quaternion)
    this.rolling = true
    const span = d * (v.flights.length ? 1.6 : 1.1)
    const deck = g.underBlock, link = g.underLink
    if (!g.indoors) {
      for (let i = 0; i < this.count; i++) {
        const p = this.faces[i]
        p.distance = p.offset + g.x * p.nx + g.z * p.nz
        if (p.distance < span && p.top > g.roof) this.collect(p)
      }
    }
    if (deck) deckContacts(deck, g.x, g.z, span, this.collect)
    if (link) passageContacts(link, g.x, g.z, span, this.collect)
    if (g.indoors && grounding.hallU >= 35 - 1.1 * d && grounding.hallU <= 45 + 1.1 * d) {
      const { v: across } = hallLocal(g.x, g.z)
      for (const sign of [-1, 1]) {
        const distance = 2.381 - sign * across
        if (distance < span) this.collect({ nx: -sign * Math.cos(heading), nz: -sign * Math.sin(heading), distance, top: 0 })
      }
    }
    for (const { nx, nz, distance } of this.walls) {
      const room = Math.max(0.4 * d, distance + nx * (shell.position.x - g.x) + nz * (shell.position.z - g.z))
      normal.set(-nx, 0, -nz)
      const extent = this.reach(v, room)
      if (extent <= room + 1e-8) continue
      // Anchor just inside the opposite shoulder. This moves the centre
      // away from a jamb without inflating the far side into a second wall.
      const anchor = 0.29 * d, k = (extent - room) / (extent + anchor)
      strain.makeScale(1, 1, 1)
      const m = strain.elements
      m[0] -= k * nx * nx
      m[10] -= k * nz * nz
      m[2] = m[8] = -k * nx * nz
      shell.position.addScaledVector(normal, -anchor * k)
      shell.matrix.premultiply(strain).setPosition(shell.position)
      shell.matrixAutoUpdate = false
    }
    this.walls.length = 0
    const roof = terrain + Math.min(deck ? soffit : Infinity, link?.clearance ?? Infinity)
    const floor = grounding.floor
    if (roof > floor && roof - shell.position.y < span) {
      normal.set(0, 1, 0)
      const height = shell.position.y - floor
      const extent = this.reach(v, roof - shell.position.y)
      const scale = (roof - floor) / (height + extent)
      if (scale < 1) {
        shell.position.y = floor + height * scale
        shell.matrix.premultiply(strain.makeScale(1, scale, 1)).setPosition(shell.position)
        shell.matrixAutoUpdate = false
      }
    }
  }
}
