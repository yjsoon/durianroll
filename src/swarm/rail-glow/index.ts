import * as T from 'three'
import type { Item } from '../../items'
import { trainGeo } from '../../mrt-art'
import { mrtColours, railCode, trainCar } from '../../mrt-data'

// Lit panes, line trim and lamps for the live trains (one draw) and the
// carriages on the durian (one more). Six liveries and cab ends differ in
// colour, so instancing would need a draw for each. Copy the few quads of
// each carriage into one buffer instead, using the matrix of its body.
type Part = { p: Float32Array; c: Float32Array }
type Slot = { from: number; to: number }
const parts = new Map<string, Part>()
const warm = [0xffd48a, 0xffe2ad, 0xf0b566, 0xffd99a, 0xd99f56]
const tint = new T.Color()

function part(line: string, end: 'head' | 'tail' | '', far: boolean) {
  const key = line + end + far
  const saved = parts.get(key)
  if (saved) return saved
  const p: number[] = [],
    c: number[] = []
  const paint = (hex: number) => {
    tint.set(hex)
    for (let i = 0; i < 4; i++) c.push(tint.r, tint.g, tint.b)
  }
  const side = (hex: number, x: number, y: number, w: number, h: number, z: number) => {
    const u = (Math.sign(z) * w) / 2,
      v = h / 2
    p.push(x - u, y - v, z, x + u, y - v, z, x + u, y + v, z, x - u, y + v, z)
    paint(hex)
  }
  const nose = (hex: number, x: number, y: number, z: number, w: number, h: number) => {
    const u = w / 2,
      v = h / 2
    p.push(x, y - v, z + u, x, y - v, z - u, x, y + v, z - u, x, y + v, z + u)
    paint(hex)
  }
  const colour = mrtColours[line] ?? mrtColours.EW
  for (const s of [-1, 1]) {
    // The glass is at 1.60 m and the far body's stripe reaches 1.62 m.
    if (far) side(0xd9a45c, 0, 2.2, 20.6, 0.86, s * 1.65)
    else {
      for (let i = 0; i < 4; i++) side(warm[(i * 2 + (s > 0 ? 1 : 0)) % 5], (i - 1.5) * 4.9, 2.29, 1.18, 0.88, s * 1.65)
      // Stop below the tinted top strip. The destination board on each cab
      // hangs there, over the window at x = 4.9, and has to stay readable.
      for (let i = -1; i <= 1; i++) side(warm[(i + 3 + (s > 0 ? 2 : 0)) % 5], i * 4.9, 2.165, 2.3, 0.6, s * 1.65)
      for (const x of [-9.37, 9.37]) side(warm[x > 0 ? 2 : 4], x, 2.165, 1.24, 0.6, s * 1.65)
    }
    side(colour, 0, 1.61, 21.9, far ? 0.17 : 0.075, s * 1.66)
  }
  if (end) {
    const lens = end === 'head' ? 0xfff3cf : 0xff4036
    if (!far) nose(colour, 11.9, 1.5, 0, 2.5, 0.055)
    for (const s of [-1, 1]) {
      if (!far) nose(end === 'head' ? 0x80633a : 0x641a1c, 11.905, 1.72, s * 0.924, 0.65, 0.34)
      nose(lens, 11.94, 1.729, s * 0.924, far ? 0.62 : 0.47, far ? 0.34 : 0.19)
    }
  }
  const made = { p: new Float32Array(p), c: new Float32Array(c) }
  parts.set(key, made)
  return made
}

const light = new T.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })
light.name = 'rail-glow'

// MRTView draws no carriage beyond 655 m at street size. Past this range a
// lit strip covers less than a pixel from the chase camera.
export const reach = (d: number) => Math.min(2400, Math.max(655, d * 4))

export class RailGlow {
  readonly mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  private xyz: T.BufferAttribute
  private rgb: T.BufferAttribute
  private used = 0
  /** Capacity is in quads. A near cab needs 25 and a distant one 6. */
  constructor(
    private capacity = 1536,
    radius = 1e6,
  ) {
    const g = new T.BufferGeometry()
    const index = new Uint16Array(capacity * 6)
    for (let i = 0; i < capacity; i++) index.set([0, 1, 2, 0, 2, 3].map((v) => v + i * 4), i * 6)
    this.xyz = new T.BufferAttribute(new Float32Array(capacity * 12), 3).setUsage(T.DynamicDrawUsage)
    this.rgb = new T.BufferAttribute(new Float32Array(capacity * 12), 3).setUsage(T.DynamicDrawUsage)
    g.setAttribute('position', this.xyz)
    g.setAttribute('color', this.rgb)
    g.setIndex(new T.BufferAttribute(index, 1))
    g.boundingSphere = new T.Sphere(new T.Vector3(), radius)
    this.mesh = new T.Mesh(g, light)
    this.mesh.name = 'Rail glow'
    this.mesh.visible = false
  }
  // Keep vertices relative to the player. The island is 50 km across.
  begin(x = 0, z = 0) {
    this.used = 0
    this.mesh.position.set(x, 0, z)
  }
  /** `pose` must be the finished matrix of this carriage's body. */
  car(a: Item, pose: T.Matrix4, tail: boolean, far = false, fade = 1): Slot | undefined {
    const n = trainCar(a)
    const { p, c } = part(railCode(a).slice(0, 2), n === 0 || n === 5 ? (tail ? 'tail' : 'head') : '', far)
    const from = this.used,
      to = from + p.length
    if (to > this.capacity * 12) return
    const e = pose.elements,
      out = this.xyz.array,
      rgb = this.rgb.array
    const x = e[12] - this.mesh.position.x,
      z = e[14] - this.mesh.position.z
    for (let i = 0; i < p.length; i += 3) {
      const u = p[i],
        v = p[i + 1],
        w = p[i + 2]
      out[from + i] = e[0] * u + e[4] * v + e[8] * w + x
      out[from + i + 1] = e[1] * u + e[5] * v + e[9] * w + e[13]
      out[from + i + 2] = e[2] * u + e[6] * v + e[10] * w + z
      rgb[from + i] = c[i] * fade
      rgb[from + i + 1] = c[i + 1] * fade
      rgb[from + i + 2] = c[i + 2] * fade
    }
    this.used = to
    return { from, to }
  }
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

const pose = new T.Matrix4()
/** Copy the seats, flights and squash of the carriages on the shell. */
export function glowHaul(glow: RailGlow, stickers: T.Object3D[]) {
  glow.begin()
  for (const o of stickers) {
    const a = o.userData.item as Item
    if (a?.k !== -8 || !o.visible) continue
    const root = o.children[0],
      body = root.children[0] as T.Mesh
    // A kept item forgets which way it ran, but its model does not.
    const n = trainCar(a),
      same = body.geometry === trainGeo(a, 'sticker')
    o.updateMatrix()
    root.updateMatrix()
    body.updateMatrix()
    pose.multiplyMatrices(o.matrix, root.matrix).multiply(body.matrix)
    glow.car(a, pose, same === (n === 5))
  }
  glow.end()
}
