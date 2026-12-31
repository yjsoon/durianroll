// Headless occlusion meter. It draws the real scene into an object-ID
// buffer, the way the WebGL path would: same visibility flags, same
// sightline discard (ported from src/sightline.ts), same vehicle dissolve.
// No lighting, textures or shadows: only who covers which pixel.
import * as T from 'three'

export type Tag = (mesh: T.Mesh, instance: number) => string
export type Shot = {
  /** Pixels of the fruit's disc that are on screen. */
  disc: number
  /** Share of that disc covered by something nearer, by class. */
  hidden: Record<string, number>
  hiddenTotal: number
  /** Share of the frame covered by things nearer than the fruit, by class. */
  cover: Record<string, number>
  /** Largest share of the frame taken by one object nearer than the fruit. */
  largest: { share: number; tag: string }
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const fract = (x: number) => x - Math.floor(x)
/** The screen-door pattern shared by the sightline and the vehicle ink. */
export const cell = (px: number, py: number) => fract(52.982 * fract(px * 0.06711 + py * 0.00583))
/** src/sightline.ts fragment rule. View-space fragment, view-space centre. */
export function sightlineDiscards(
  x: number,
  y: number,
  z: number,
  centre: T.Vector4,
  px: number,
  py: number,
) {
  const d = centre.w
  if (!(d > 0 && z > centre.z + 0.025 * d)) return false
  const depth = z / centre.z
  const k = d * Math.max(0.001, depth)
  const ox = (x - centre.x * depth) / k,
    oy = ((y - centre.y * depth) / k) * 0.94
  const radius = Math.hypot(ox, oy)
  const edge = 0.63 + 0.12 * (1 - depth) + 0.33 * (1 - smoothstep(0.04, 0.3, depth))
  if (radius >= edge + 0.135) return false
  return radius < edge || cell(px, py) > smoothstep(edge, edge + 0.135, radius)
}

/** src/lite.ts keeps a plain screen circle in front of the fruit. */
export function liteDiscards(w: number, px: number, py: number, centre: T.Vector4, focal: number, W: number, H: number) {
  const d = centre.w
  if (!(d > 0 && centre.z < -d * 0.21)) return false
  if (!(1 / w > -1 / (centre.z + 0.195 * d))) return false
  const pixel = -focal / centre.z
  const fx = W * 0.5 + centre.x * pixel,
    fy = H * 0.5 - centre.y * pixel
  return (px - fx) ** 2 + (py - fy) ** 2 < (0.659 * d * pixel) ** 2
}

const model = new T.Matrix4(),
  instance = new T.Matrix4(),
  mvp = new T.Matrix4(),
  tint = new T.Color()
export class Meter {
  w: number
  h: number
  depth: Float32Array
  id: Int32Array
  owners: { tag: string }[] = []
  private clip = new Float32Array(0)
  /** Which renderer's sightline rule to apply to cut materials. */
  lite = false
  constructor(w: number, h: number) {
    this.w = w
    this.h = h
    this.depth = new Float32Array(w * h)
    this.id = new Int32Array(w * h)
  }
  /** Rasterise every visible opaque mesh. `tag` names its owner. */
  render(scene: T.Scene, cam: T.PerspectiveCamera, tag: Tag) {
    scene.updateMatrixWorld()
    cam.updateMatrixWorld()
    this.depth.fill(Infinity)
    this.id.fill(-1)
    this.owners.length = 0
    const pv = new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    scene.traverseVisible((o) => {
      if (!(o instanceof T.Mesh)) return
      const material = o.material as T.Material
      if (Array.isArray(material) || !material.visible || !material.colorWrite) return
      // Blob shadows, steam and water glints tint what is behind them.
      if (material.transparent && material.opacity < 0.6) return
      const geo = o.geometry as T.BufferGeometry
      if (!geo.attributes.position?.count) return
      if (o instanceof T.InstancedMesh) {
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, instance)
          model.multiplyMatrices(o.matrixWorld, instance)
          let ink = 1
          if (material.userData.coverage && o.instanceColor) {
            o.getColorAt(i, tint)
            ink = tint.r
          }
          this.draw(geo, model, pv, cam, material, tag(o, i), ink)
        }
      } else this.draw(geo, o.matrixWorld, pv, cam, material, tag(o, -1), 1)
    })
  }
  private draw(
    geo: T.BufferGeometry,
    m: T.Matrix4,
    pv: T.Matrix4,
    cam: T.PerspectiveCamera,
    material: T.Material,
    tag: string,
    ink: number,
  ) {
    if (!tag) return
    const P = geo.attributes.position.array as ArrayLike<number>,
      stride = geo.attributes.position.itemSize
    if ((geo.attributes.position as T.InterleavedBufferAttribute).isInterleavedBufferAttribute) return
    const n = geo.attributes.position.count
    if (this.clip.length < n * 3) this.clip = new Float32Array(n * 3)
    const out = this.clip,
      e = mvp.multiplyMatrices(pv, m).elements
    let behind = 0
    const near = cam.near
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      const x = P[i * stride],
        y = P[i * stride + 1],
        z = P[i * stride + 2]
      out[j] = e[0] * x + e[4] * y + e[8] * z + e[12]
      out[j + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]
      const w = (out[j + 2] = e[3] * x + e[7] * y + e[11] * z + e[15])
      if (w < near) behind++
    }
    if (behind === n) return
    const owner = this.owners.length
    this.owners.push({ tag })
    const index = geo.index?.array
    const total = index ? index.length : n
    const start = Math.max(0, geo.drawRange.start),
      end = Math.min(total, start + geo.drawRange.count)
    const centre = material.userData.durianEye as T.Vector4 | undefined
    const coverage = !!material.userData.coverage
    const cull = material.side === T.DoubleSide ? 0 : (material.side === T.BackSide ? -1 : 1) * Math.sign(m.determinant())
    const a = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      b = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    for (let t = start; t + 2 < end; t += 3) {
      const i0 = (index ? index[t] : t) * 3,
        i1 = (index ? index[t + 1] : t + 1) * 3,
        i2 = (index ? index[t + 2] : t + 2) * 3
      const w0 = out[i0 + 2],
        w1 = out[i1 + 2],
        w2 = out[i2 + 2]
      if (w0 < near && w1 < near && w2 < near) continue
      if (w0 >= near && w1 >= near && w2 >= near) {
        this.fill(out[i0], out[i0 + 1], w0, out[i1], out[i1 + 1], w1, out[i2], out[i2 + 1], w2, owner, cam, centre, coverage, ink, cull)
        continue
      }
      // Clip against the near plane, keeping the winding.
      a[0] = out[i0]; a[1] = out[i0 + 1]; a[2] = w0
      a[3] = out[i1]; a[4] = out[i1 + 1]; a[5] = w1
      a[6] = out[i2]; a[7] = out[i2 + 1]; a[8] = w2
      let count = 0
      for (let k = 0; k < 3; k++) {
        const p = k * 3,
          q = ((k + 1) % 3) * 3
        const inP = a[p + 2] >= near,
          inQ = a[q + 2] >= near
        if (inP) {
          b[count++] = a[p]; b[count++] = a[p + 1]; b[count++] = a[p + 2]
        }
        if (inP !== inQ) {
          const f = (near - a[p + 2]) / (a[q + 2] - a[p + 2])
          b[count++] = a[p] + (a[q] - a[p]) * f
          b[count++] = a[p + 1] + (a[q + 1] - a[p + 1]) * f
          b[count++] = near
        }
      }
      for (let k = 3; k + 5 < count; k += 3)
        this.fill(b[0], b[1], b[2], b[k], b[k + 1], b[k + 2], b[k + 3], b[k + 4], b[k + 5], owner, cam, centre, coverage, ink, cull)
    }
  }
  private fill(
    cx0: number, cy0: number, w0: number,
    cx1: number, cy1: number, w1: number,
    cx2: number, cy2: number, w2: number,
    owner: number,
    cam: T.PerspectiveCamera,
    centre: T.Vector4 | undefined,
    coverage: boolean,
    ink: number,
    cull: number,
  ) {
    const W = this.w,
      H = this.h
    // Pixel space with y down, like the canvas. Fragment centres are at +0.5.
    const x0 = (cx0 / w0 + 1) * 0.5 * W,
      y0 = (1 - cy0 / w0) * 0.5 * H,
      x1 = (cx1 / w1 + 1) * 0.5 * W,
      y1 = (1 - cy1 / w1) * 0.5 * H,
      x2 = (cx2 / w2 + 1) * 0.5 * W,
      y2 = (1 - cy2 / w2) * 0.5 * H
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
    if (!area) return
    // With y down, a counter-clockwise front face has a negative area.
    if (cull && Math.sign(-area) !== cull) return
    const minX = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - 0.5)),
      maxX = Math.min(W - 1, Math.floor(Math.max(x0, x1, x2) - 0.5)),
      minY = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - 0.5)),
      maxY = Math.min(H - 1, Math.floor(Math.max(y0, y1, y2) - 0.5))
    if (minX > maxX || minY > maxY) return
    const inv = 1 / area,
      r0 = 1 / w0,
      r1 = 1 / w1,
      r2 = 1 / w2
    const tx = 1 / cam.projectionMatrix.elements[0],
      ty = 1 / cam.projectionMatrix.elements[5]
    for (let py = minY; py <= maxY; py++) {
      const y = py + 0.5
      for (let px = minX; px <= maxX; px++) {
        const x = px + 0.5
        const e0 = ((x1 - x) * (y2 - y) - (x2 - x) * (y1 - y)) * inv,
          e1 = ((x2 - x) * (y0 - y) - (x0 - x) * (y2 - y)) * inv,
          e2 = 1 - e0 - e1
        if (e0 < 0 || e1 < 0 || e2 < 0) continue
        const w = 1 / (e0 * r0 + e1 * r1 + e2 * r2)
        const at = py * W + px
        if (w >= this.depth[at]) continue
        // gl_FragCoord counts rows from the bottom.
        const fy = H - 1 - py
        if (centre) {
          const nx = (x / W) * 2 - 1,
            ny = 1 - (y / H) * 2
          if (
            this.lite
              ? liteDiscards(w, px, py, centre, (0.5 * H) / ty, W, H)
              : sightlineDiscards(nx * w * tx, ny * w * ty, -w, centre, px, fy)
          )
            continue
        }
        if (coverage) {
          const k = ink * smoothstep(0.11, 0.4, w)
          if (k < 0.999 && (k === 0 || k < cell(px, fy))) continue
        }
        this.depth[at] = w
        this.id[at] = owner
      }
    }
  }
  /** Compare the frame with the fruit's sphere. `self` is the fruit and its own effects;
   * `ground` never counts as cover of the frame. */
  read(cam: T.PerspectiveCamera, fruit: T.Vector3, diameter: number, ground: Set<string>, self: Set<string>): Shot {
    const W = this.w,
      H = this.h
    const c = fruit.clone().applyMatrix4(cam.matrixWorldInverse)
    const r = diameter * 0.5
    const tx = 1 / cam.projectionMatrix.elements[0],
      ty = 1 / cam.projectionMatrix.elements[5]
    const hidden: Record<string, number> = {},
      cover: Record<string, number> = {},
      each = new Map<number, number>()
    let disc = 0,
      blocked = 0
    const reach = -c.z
    for (let py = 0; py < H; py++)
      for (let px = 0; px < W; px++) {
        const at = py * W + px
        const owner = this.id[at]
        const tag = owner < 0 ? '' : this.owners[owner].tag
        const w = this.depth[at]
        // Ray through the pixel: (dx, dy, -1) * w, in view space.
        const dx = (((px + 0.5) / W) * 2 - 1) * tx,
          dy = (1 - ((py + 0.5) / H) * 2) * ty
        const A = dx * dx + dy * dy + 1,
          B = dx * c.x + dy * c.y - c.z,
          C = c.x * c.x + c.y * c.y + c.z * c.z - r * r
        const disk = B * B - A * C
        if (disk > 0) {
          const front = (B - Math.sqrt(disk)) / A
          if (front > cam.near) {
            disc++
            if (tag && !self.has(tag) && w < front - 0.03 * diameter) {
              blocked++
              hidden[tag] = (hidden[tag] ?? 0) + 1
            }
          }
        }
        if (tag && !self.has(tag) && !ground.has(tag) && w < reach) {
          cover[tag] = (cover[tag] ?? 0) + 1
          each.set(owner, (each.get(owner) ?? 0) + 1)
        }
      }
    for (const k in hidden) hidden[k] /= disc || 1
    for (const k in cover) cover[k] /= W * H
    let largest = { share: 0, tag: '' }
    for (const [owner, n] of each)
      if (n / (W * H) > largest.share) largest = { share: n / (W * H), tag: this.owners[owner].tag }
    return { disc, hidden, hiddenTotal: disc ? blocked / disc : 0, cover, largest }
  }
  /** A flat-colour picture of who owns each pixel, for eyeballing a frame. */
  picture(colour: (tag: string) => [number, number, number]) {
    const rgba = new Uint8ClampedArray(this.w * this.h * 4)
    for (let i = 0; i < this.id.length; i++) {
      const owner = this.id[i]
      const [r, g, b] = owner < 0 ? [176, 222, 246] : colour(this.owners[owner].tag)
      // Shade by depth so shapes read without lighting.
      const k = owner < 0 ? 1 : 0.55 + 0.45 / (1 + this.depth[i] * 0.12)
      rgba[i * 4] = r * k
      rgba[i * 4 + 1] = g * k
      rgba[i * 4 + 2] = b * k
      rgba[i * 4 + 3] = 255
    }
    return rgba
  }
}
