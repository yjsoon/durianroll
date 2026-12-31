import * as T from 'three'
import type { Item } from '../../items'
import { stationGeo } from '../../mrt-art'
import { colonial, lobby, mrtColours, railCode } from '../../mrt-data'

// Lit trim around the names on MRT entrances. wayfinding() already draws
// the lettering unlit, so it stays bright at night. The line-colour band and
// pale strip beside it are ordinary paint and go dark. Repeat those faces
// here, just proud of the model, in one buffer for every sign in reach.
type Part = { p: number[]; c: number[] }
export type Slot = { from: number; to: number }
const parts = new Map<string, Part>()
const lamp = 0xffe3ab
const proud = 0.01
// These roofs cover the coloured band. Only the ends show any sign trim.
const roofed = (a: Item) => a.id === 'mE:TE16:1' || a.id === 'mE:EW16:8' || railCode(a) === 'TE18'

function trim(a: Item): Part {
  const p: number[] = [],
    c: number[] = []
  const quad = (colour: T.Color, corners: number[]) => {
    p.push(...corners)
    for (let i = 0; i < 4; i++) c.push(colour.r, colour.g, colour.b)
  }
  // From x0 to x1 on a face looking along Z, and centred on one along X.
  const front = (colour: T.Color, x0: number, x1: number, y0: number, y1: number, z: number, s: number) => {
    const [l, r] = s > 0 ? [x0, x1] : [x1, x0]
    quad(colour, [l, y0, z, r, y0, z, r, y1, z, l, y1, z])
  }
  const end = (colour: T.Color, x: number, y0: number, y1: number, w: number, s: number) => {
    const u = (s * w) / 2
    quad(colour, [x, y0, u, x, y0, -u, x, y1, -u, x, y1, u])
  }
  const warm = new T.Color(lamp)
  if (a.k === -5) {
    const line = new T.Color(mrtColours[railCode(a).slice(0, 2)])
    for (const s of [-1, 1]) {
      if (roofed(a)) {
        end(line, s * (4.878 + proud), 3.352, 3.388, 4.88, s)
        end(warm, s * (4.905 + proud), 3.392, 3.432, 5.04, s)
        continue
      }
      front(line, -4.81, 4.81, 3.54, 3.84, s * (2.68 + proud), s)
      front(warm, -4.9, 4.9, 3.395, 3.528, s * (2.695 + proud), s)
      end(line, s * (4.815 + proud), 3.54, 3.84, 5.35, s)
      end(warm, s * (4.905 + proud), 3.395, 3.528, 5.38, s)
    }
    return { p, c }
  }
  // Elevated stations: the band over the fare gates, between the columns and
  // clear of the name board, with a strip along the foot of the board.
  const [x, z, length, width] = lobby(railCode(a))
  const band = z + width / 2 + 0.145
  const { position, color } = stationGeo(a, 'detail').attributes
  let i = 0
  while (Math.abs(position.getZ(i) - band) > 1e-3 || Math.abs(position.getY(i) - 4.649) > 1e-3) i++
  const paint = new T.Color().fromBufferAttribute(color as T.BufferAttribute, i)
  const pitch = (length - 0.663) / 12
  for (const s of [-1, 1]) {
    const face = z + s * (width / 2 + 0.145 + proud)
    for (const bay of [0, 1]) {
      const from = Math.max(4.88, bay * pitch + 0.29),
        to = (bay + 1) * pitch - 0.29
      if (from >= to) continue
      front(paint, x + from, x + to, 3.86, 4.64, face, s)
      front(paint, x - to, x - from, 3.86, 4.64, face, s)
    }
    front(warm, x - 4.85, x + 4.85, 3.602, 3.65, z + s * (width / 2 + 0.463 + proud), s)
  }
  return { p, c }
}

function part(a: Item) {
  const key = a.k === -6 ? a.id : railCode(a).slice(0, 2) + roofed(a)
  let saved = parts.get(key)
  if (!saved) parts.set(key, (saved = trim(a)))
  return saved
}

const light = new T.MeshBasicMaterial({
  vertexColors: true,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -4,
})
light.name = 'heartland-signs'

// MRTView swaps to a plain model without a name at these limits. Settle to
// about the brightness of the unlit paint before then.
const dim = (a: Item, radius: number, d: number) =>
  0.3 + 0.7 * Math.max(0, Math.min(1, 4 - (4 * radius) / (a.k === -6 ? 330 : 115), (95 - d) / 20))

export class SignGlow {
  readonly mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  private xyz: T.BufferAttribute
  private rgb: T.BufferAttribute
  private used = 0
  /** Capacity is in quads. An entrance needs 8 and an elevated station 10. */
  constructor(private capacity = 128) {
    const g = new T.BufferGeometry()
    const index = new Uint16Array(capacity * 6)
    for (let i = 0; i < capacity; i++) index.set([0, 1, 2, 0, 2, 3].map((v) => v + i * 4), i * 6)
    this.xyz = new T.BufferAttribute(new Float32Array(capacity * 12), 3).setUsage(T.DynamicDrawUsage)
    this.rgb = new T.BufferAttribute(new Float32Array(capacity * 12), 3).setUsage(T.DynamicDrawUsage)
    g.setAttribute('position', this.xyz)
    g.setAttribute('color', this.rgb)
    g.setIndex(new T.BufferAttribute(index, 1))
    g.boundingSphere = new T.Sphere(new T.Vector3(), 500)
    this.mesh = new T.Mesh(g, light)
    this.mesh.name = 'Heartland signs'
    this.mesh.visible = false
  }
  // Vertices stay relative to the player. The island is 50 km across.
  begin(x: number, z: number) {
    this.used = 0
    this.mesh.position.set(x, 0, z)
  }
  /** `pose` is the matrix MRTView has just given this entrance or station. */
  add(a: Item, pose: T.Matrix4, radius: number, d: number): Slot | undefined {
    // The Raffles Place pavilions have no coloured trim. Leave them dark.
    if (colonial(a)) return
    const { p, c } = part(a)
    const from = this.used,
      to = from + p.length
    if (to > this.capacity * 12) return
    const e = pose.elements,
      out = this.xyz.array,
      rgb = this.rgb.array,
      level = dim(a, radius, d)
    const x = e[12] - this.mesh.position.x,
      z = e[14] - this.mesh.position.z
    for (let i = 0; i < p.length; i += 3) {
      out[from + i] = e[0] * p[i] + e[8] * p[i + 2] + x
      out[from + i + 1] = p[i + 1] + e[13]
      out[from + i + 2] = e[2] * p[i] + e[10] * p[i + 2] + z
      for (let k = 0; k < 3; k++) rgb[from + i + k] = c[i + k] * level
    }
    this.used = to
    return { from, to }
  }
  /** Collapse one sign when its building is cut away from the camera. */
  hide(slot: Slot) {
    this.xyz.array.fill(0, slot.from, slot.to)
  }
  end() {
    this.mesh.visible = this.used > 0
    this.mesh.geometry.setDrawRange(0, this.used / 2)
    if (!this.used) return
    for (const a of [this.xyz, this.rgb]) {
      a.clearUpdateRanges()
      a.addUpdateRange(0, this.used)
      a.needsUpdate = true
    }
  }
}
