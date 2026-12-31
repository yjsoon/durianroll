// Navigation lights and lit windows for the ships under way at night. One
// merged unlit mesh, rebuilt from the instance matrices the harbour just drew,
// so course, scale, swell, culling and collection come from the hull itself.
import * as T from 'three'
import { smooth } from '../../geo'
import type { Game } from '../../game'
import type { PortItem } from '../../harbour'
import type { Sightline } from '../../sightline'
import { fittings, masthead, port, starboard, type Lamp, type Row } from './fittings'

const degree = Math.PI / 180
const corners = 8,
  lampVertices = 3 * (corners - 2) * 3
// Flat discs. Lite shades a whole face, so a gradient would not match WebGL.
const discs = [
  [3.6, 0.1],
  [2.1, 0.24],
  [1, 1],
]
const wheel = Array.from({ length: corners }, (_, i) => {
  const a = ((i + 0.5) * 2 * Math.PI) / corners
  return [Math.cos(a), Math.sin(a)]
})
// Vertex colours are linear bytes in both renderers.
const bytes = new Map<number, number[]>()
function linear(hex: number) {
  let c = bytes.get(hex)
  if (!c) bytes.set(hex, (c = new T.Color(hex).toArray().map((v) => Math.round(v * 255))))
  return c
}
const lampColors = [0xfff4dc, 0xff3a2c, 0x27f596, 0xfff4dc]

/** Ordinary night play only. Island play and the cable ride keep their own look. */
export const shipsLit = (g: Game) => !!(g as Game & { night?: boolean }).night && !g.sea && !g.cableRide

/** How much of a lamp shows at a bearing off the bow, starboard positive. */
export function arc(kind: number, bearing: number) {
  const a = bearing / degree
  if (kind === port || kind === starboard) {
    const b = kind === starboard ? a : -a
    return smooth(-4, 0, b) * smooth(116.5, 112.5, b)
  }
  const ahead = smooth(116.5, 112.5, Math.abs(a))
  return kind === masthead ? ahead : 1 - ahead
}

export class QuayLights {
  mesh?: T.Mesh<T.BufferGeometry, T.Material>
  private on = false
  private count = 0
  private position!: T.BufferAttribute
  private color!: T.BufferAttribute
  private eye = new T.Vector3()
  private right = new T.Vector3()
  private up = new T.Vector3()
  private lens = 0
  private fog = 0
  private m: ArrayLike<number> = []
  private o = 0

  constructor(private root: T.Object3D) {}

  begin(g: Game, cam: T.PerspectiveCamera, fog: number) {
    this.on = shipsLit(g)
    if (this.mesh) this.mesh.visible = false
    if (!this.on) return
    if (!this.mesh) this.build(g)
    this.count = 0
    this.eye.copy(cam.position)
    this.right.setFromMatrixColumn(cam.matrixWorld, 0)
    this.up.setFromMatrixColumn(cam.matrixWorld, 1)
    this.lens = cam.near
    this.fog = fog
  }

  private build(g: Game) {
    // Every ship at once, with every pane and lamp lit.
    let size = 0
    for (const { it } of g.port!.underway) {
      const f = fittings(it.idx)
      if (f) size += f.lamps.length * lampVertices + f.rows.reduce((n, r) => n + 6 * (r.count + 1), 0)
    }
    const geo = new T.BufferGeometry()
    this.position = new T.BufferAttribute(new Float32Array(size * 3), 3).setUsage(T.DynamicDrawUsage)
    this.color = new T.BufferAttribute(new Uint8Array(size * 4), 4, true).setUsage(T.DynamicDrawUsage)
    geo.setAttribute('position', this.position).setAttribute('color', this.color)
    geo.boundingSphere = new T.Sphere(new T.Vector3(), Infinity)
    // Own fade instead of scene fog: a light carries further than its hull.
    const mesh = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false }),
    )
    mesh.name = 'Ship lights'
    mesh.frustumCulled = false
    mesh.matrixAutoUpdate = false
    mesh.renderOrder = 3
    this.mesh = mesh
    this.root.add(mesh)
  }

  /** Call straight after the hull joins `hulls`; its matrix is the last one. */
  ship(it: PortItem, hulls: T.InstancedMesh) {
    if (!this.on) return
    const f = fittings(it.idx)
    if (!f) return
    const m = (this.m = hulls.instanceMatrix.array),
      o = (this.o = (hulls.count - 1) * 16),
      { eye } = this
    const dx = eye.x - m[o + 12],
      dy = eye.y - m[o + 13],
      dz = eye.z - m[o + 14],
      distance = Math.hypot(dx, dy, dz)
    const fade = smooth(this.fog, this.fog * 0.55, distance)
    if (fade < 0.01) return
    // The eye in the hull's own frame picks the visible walls and lamp arcs.
    const local = (c: number) => {
      const x = m[o + c],
        y = m[o + c + 1],
        z = m[o + c + 2]
      return (dx * x + dy * y + dz * z) / (x * x + y * y + z * z)
    }
    const x = local(0),
      z = local(8)
    // Small panes would shimmer from far away. Blend each row into one strip.
    const far = smooth(5, 10, distance / it.s)
    f.rows.forEach((row, i) => {
      if (row.side * ((row.axis ? z : x) - row.at) > 0) this.row(row, distance, fade, far, it.paint * 31 + i * 7)
    })
    const bearing = Math.atan2(z * Math.hypot(m[o + 8], m[o + 9], m[o + 10]), x * Math.hypot(m[o], m[o + 1], m[o + 2]))
    // Coloured sidelights go last, on top of the white ones where they meet.
    for (const colored of [false, true])
      for (const lamp of f.lamps)
        if ((lamp[0] === port || lamp[0] === starboard) === colored)
          this.lamp(lamp, f.size, fade * arc(lamp[0], bearing))
  }

  // Depth steps grow with distance. Slide along the view ray to clear them;
  // the point stays on the same pixel.
  private lift(distance: number) {
    return Math.min(0.04 * distance, Math.max(0.1, (distance * distance) / (this.lens * 4194304)))
  }

  private vertex(x: number, y: number, z: number, c: number[], alpha: number) {
    const n = this.count++,
      p = this.position.array,
      q = this.color.array
    p[n * 3] = x
    p[n * 3 + 1] = y
    p[n * 3 + 2] = z
    q[n * 4] = c[0]
    q[n * 4 + 1] = c[1]
    q[n * 4 + 2] = c[2]
    q[n * 4 + 3] = Math.round(alpha * 255)
  }

  private quad(r: Row, mid: number, halfWidth: number, halfHeight: number, slide: number, alpha: number) {
    if (alpha < 0.01) return
    const { m, o, eye } = this,
      c = linear(r.color),
      turn = r.axis ? r.side : -r.side
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const u = mid + (i === 1 || i === 2 ? turn : -turn) * halfWidth,
        y = r.y + (i > 1 ? halfHeight : -halfHeight),
        x = r.axis ? u : r.at,
        z = r.axis ? r.at : u
      const wx = m[o] * x + m[o + 4] * y + m[o + 8] * z + m[o + 12],
        wy = m[o + 1] * x + m[o + 5] * y + m[o + 9] * z + m[o + 13],
        wz = m[o + 2] * x + m[o + 6] * y + m[o + 10] * z + m[o + 14]
      this.vertex(
        wx + (eye.x - wx) * slide,
        wy + (eye.y - wy) * slide,
        wz + (eye.z - wz) * slide,
        c,
        alpha,
      )
    }
  }

  private row(r: Row, distance: number, fade: number, far: number, seed: number) {
    const slide = this.lift(distance) / distance,
      half = r.width / 2
    if (far < 1)
      for (let i = 0; i < r.count; i++) {
        // The same cabins stay lit for as long as the ship sails.
        const roll = Math.sin((seed + i) * 12.9898) * 43758.5453
        if (roll - Math.floor(roll) < r.share)
          this.quad(r, r.mid + (i - (r.count - 1) / 2) * r.pitch, half, r.height / 2, slide, fade * (1 - far))
      }
    if (far > 0) {
      // Never thinner than about a pixel, so a far bridge does not flicker.
      const { m, o } = this,
        k = r.axis ? 0 : 8,
        least = distance * 0.0011
      this.quad(
        r,
        r.mid,
        Math.max(((r.count - 1) * r.pitch) / 2 + half, least / Math.hypot(m[o + k], m[o + k + 1], m[o + k + 2])),
        Math.max(r.height / 2, least / Math.hypot(m[o + 4], m[o + 5], m[o + 6])),
        slide,
        fade * far * (0.35 + 0.5 * r.share),
      )
    }
  }

  private lamp([kind, lx, ly, lz]: Lamp, size: number, strength: number) {
    const { m, o, eye, right, up } = this
    let x = m[o] * lx + m[o + 4] * ly + m[o + 8] * lz + m[o + 12],
      y = m[o + 1] * lx + m[o + 5] * ly + m[o + 9] * lz + m[o + 13],
      z = m[o + 2] * lx + m[o + 6] * ly + m[o + 10] * lz + m[o + 14]
    const distance = Math.hypot(eye.x - x, eye.y - y, eye.z - z)
    let r = Math.max(size, distance * 0.0022)
    // Dissolve before the lens passes through the glow.
    strength *= smooth(4 * r, 12 * r, distance)
    if (strength < 0.01) return
    // Bring the whole glow in front of the mast or wall that carries it.
    const slide = Math.min(0.3, (this.lift(distance) + discs[0][0] * r) / distance)
    x += (eye.x - x) * slide
    y += (eye.y - y) * slide
    z += (eye.z - z) * slide
    r *= 1 - slide
    const c = linear(lampColors[kind])
    for (const [radius, alpha] of discs)
      for (let i = 1; i < corners - 1; i++)
        for (const j of [0, i, i + 1]) {
          const a = wheel[j][0] * radius * r,
            b = wheel[j][1] * radius * r
          this.vertex(
            x + right.x * a + up.x * b,
            y + right.y * a + up.y * b,
            z + right.z * a + up.z * b,
            c,
            strength * alpha,
          )
        }
  }

  end(cut?: Sightline) {
    if (!this.on || !this.count) return
    const mesh = this.mesh!
    mesh.visible = true
    cut?.use(mesh)
    mesh.geometry.setDrawRange(0, this.count)
    // Lite projects only the used part of the buffer.
    mesh.geometry.userData.positionLength = this.count * 3
    for (const a of [this.position, this.color]) {
      a.clearUpdateRanges()
      a.addUpdateRange(0, this.count * a.itemSize)
      a.needsUpdate = true
    }
  }
}
