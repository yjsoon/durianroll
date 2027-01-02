import * as T from 'three'
import { paintBox } from './skyline'
import { bands } from './art'
import { quality } from './quality'

// Portable CPU triangle path for devices that decline WebGL 2. The game and
// scene graph remain unchanged. Use reciprocal depth for perspective correction.
const sun = new T.Vector3(-0.84, 1.76, -0.45).normalize()
const gamma = Uint8Array.from({ length: 1024 }, (_, i) =>
  Math.min(255, Math.round(255 * Math.pow(i / 800, 1 / 2.2))),
)
// Match the framebuffer's packed RGBA layout. Mip generation and sampling
// share the same words, so each lookup needs one load and no extra copy.
type Level = { w: number; h: number; words: Uint32Array; lower: Level | undefined }
const samples = new WeakMap<T.Texture, Level>()
const versions = new WeakMap<T.Texture, number>()
// The web renderer gets mipmaps from Three. Match them here so rows of HDB
// windows and tiny shophouse roofs don't sparkle as the camera pulls back.
function mip(tex: Level) {
  const w = tex.w >> 1,
    h = tex.h >> 1
  const arr = tex.words
  const out = new Uint32Array(w * h)
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const off = j * tex.w * 2 + i * 2
      const a = arr[off],
        b = arr[off + 1],
        c = arr[off + tex.w],
        d = arr[off + tex.w + 1]
      const rb = ((a & 0xff00ff) + (b & 0xff00ff) + (c & 0xff00ff) + (d & 0xff00ff) + 0x20002) >>> 2
      const g = ((a & 0xff00) + (b & 0xff00) + (c & 0xff00) + (d & 0xff00) + 0x200) >>> 2
      out[j * w + i] = 0xff000000 | (rb & 0xff00ff) | (g & 0xff00)
    }
  }
  return (tex.lower = { w, h, words: out, lower: undefined })
}
function texture(map: T.Texture | undefined) {
  if (!map?.image?.getContext) return
  let t = samples.get(map)
  if (!t || versions.get(map) !== map.version) {
    versions.set(map, map.version)
    const c = map.image as HTMLCanvasElement,
      ctx = c.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    const { data } = ctx.getImageData(0, 0, c.width, c.height)
    t = {
      w: c.width,
      h: c.height,
      words: new Uint32Array(data.buffer, data.byteOffset, data.length / 4),
      lower: undefined,
    }
    samples.set(map, t)
  }
  return t
}
type Tex = ReturnType<typeof texture>
export class LiteRenderer {
  domElement = document.createElement('canvas')
  ctx = this.domElement.getContext('2d', { alpha: false })!
  shadowMap = { enabled: false, type: 0 as number }
  ratio = 1
  backdrop?: number
  private cleared?: (x: number, z: number) => number
  private streetMask = false
  private shoreAtlas = 0 // 0 outside atlas, 1 touches sea level, 2 uphill
  private writeDepth = true
  private eyeY = 0
  private depthScale = 1
  private streetX = new T.Vector4()
  private streetZ = new T.Vector4()
  pane = new Float32Array(48)
  w = 0
  h = 0
  image!: ImageData
  buf!: Uint32Array
  private clearing = false
  private focusX = 0
  private focusY = 0
  private focusReach = Infinity
  private focusRadius = 0
  private focal = 1
  depth!: Float32Array
  projected = new Float32Array(0)
  view = new T.Matrix4()
  screen = new T.Matrix4()
  norm = new T.Matrix3()
  instance = new T.Matrix4()
  model = new T.Matrix4()
  frustum = new T.Frustum()
  sphere = new T.Sphere()
  tint = new T.Color()
  near = 0.01
  far = 500
  fogStart = 100
  fogEnd = 350
  private night = false
  private litInterior = 0
  private mistR = 193
  private mistG = 238
  private mistB = 246
  setPixelRatio(r: number) {
    this.ratio = Math.min(r, Math.sqrt(440000 / (innerWidth * innerHeight)))
    if (this.w) this.setSize(innerWidth, innerHeight)
  }
  getPixelRatio() {
    return this.ratio
  }
  setSize(width: number, height: number) {
    const c = this.domElement
    c.style.width = width + 'px'
    c.style.height = height + 'px'
    const w = Math.max(1, Math.round(width * this.ratio))
    const h = Math.max(1, Math.round(height * this.ratio))
    // Even assigning the same canvas dimensions erases a paused frame.
    if (w === this.w && h === this.h) return
    c.width = this.w = w
    c.height = this.h = h
    this.image = this.ctx.createImageData(this.w, this.h)
    this.buf = new Uint32Array(this.image.data.buffer)
    if (this.depth?.length !== this.buf.length) this.depth = new Float32Array(this.buf.length)
  }
  render(scene: T.Scene, camera: T.PerspectiveCamera) {
    camera.updateMatrixWorld()
    scene.updateMatrixWorld()
    this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    this.frustum.setFromProjectionMatrix(this.view)
    this.focal = 0.5 * this.h * camera.projectionMatrix.elements[5]
    this.eyeY = camera.position.y
    this.near = camera.near
    this.far = camera.far
    const f = scene.fog as T.Fog
    this.fogStart = f.near
    this.fogEnd = f.far
    this.night = !!scene.userData.night
    this.litInterior = scene.userData.litInterior ?? 0
    const haze = this.night ? f.color.getHex() : 0xc1eef6
    this.mistR = haze >> 16
    this.mistG = (haze >> 8) & 255
    this.mistB = haze & 255
    const w = this.w,
      h = this.h
    this.depth.fill(0)
    // The survey roads repeat a lane texture, so those UVs cannot index
    // the cleared land. Invert the perspective ray from pixel and depth.
    const pose = camera.matrixWorld.elements
    const pm = camera.projectionMatrix.elements
    for (const axis of [0, 2]) {
      const a = pose[axis] / pm[0],
        b = pose[axis + 4] / pm[5]
      const row = axis === 0 ? this.streetX : this.streetZ
      row.set((2 * a) / w, (-2 * b) / h, (pm[8] - 1) * a + (pm[9] + 1) * b - pose[axis + 8], pose[axis + 12])
    }
    const pitch = Math.asin(camera.matrixWorld.elements[9])
    for (let y = 0; y < h; y++) {
      const elevation = Math.atan2(1 - y / (h * 0.5), camera.projectionMatrix.elements[5]) - pitch
      const f = Math.max(0, Math.min(1, 1 - (elevation + 0.052) * 3.61))
      const a = f * f * (3 - 2 * f)
      this.buf.fill(
        this.backdrop ??
          (this.night
            ? scene.background
              ? 0xff583512
              : 0xff000000 | ((73 + 63 * a) << 16) | ((23 + 66 * a) << 8) | (13 + 68 * a)
            : scene.background
              ? 0xffd2be39
              : 0xff000000 | ((255 - 9 * a) << 16) | ((169 + 69 * a) << 8) | (46 + 147 * a)),
        y * w,
        y * w + w,
      )
    }
    const transparent: T.Mesh[] = []
    const passes: T.Mesh[][] | undefined = scene.userData.opening ? [[], [], [], []] : undefined
    scene.traverseVisible((o) => {
      if (!(o instanceof T.Mesh) || o.material.isShaderMaterial || o.name === 'Twilight') return
      if (o.material.transparent) {
        transparent.push(o)
        return
      }
      if (passes) {
        let p = o.parent
        while (p && !(p instanceof T.Group)) p = p.parent
        const pass = p?.renderOrder ?? 0
        if (pass >= 1 && pass <= 3) {
          passes[pass].push(o)
          return
        }
      }
      this.draw(o)
    })
    if (passes)
      for (const pass of passes)
        for (const o of pass) {
          this.clearing = !!(o.material as T.Material).userData.mouth
          this.draw(o)
          this.clearing = false
        }
    // Draw the shallow water first and the white crests on top, as in WebGL.
    transparent.sort((a, b) => a.renderOrder - b.renderOrder)
    for (const obj of transparent) this.draw(obj)
    this.ctx.putImageData(this.image, 0, 0)
  }
  draw(m: T.Mesh) {
    const geo = m.geometry,
      material = m.material as T.MeshLambertMaterial
    if (!geo.attributes.position?.count) return
    // Open playground equipment gets the same circular sightline as in
    // WebGL. A back wall, the lower steps and the net behind the fruit stay.
    const centre = material.userData.durianEye as T.Vector4 | undefined
    if (centre && centre.w > 0 && centre.z < -centre.w * 0.21) {
      const pixel = -this.focal / centre.z
      this.focusX = this.w * 0.5 + centre.x * pixel
      this.focusY = this.h * 0.5 - centre.y * pixel
      this.focusReach = -1 / (centre.z + 0.195 * centre.w)
      this.focusRadius = (0.659 * centre.w * pixel) ** 2
    } else this.focusReach = Infinity
    if (!geo.boundingSphere) geo.computeBoundingSphere()
    if (m instanceof T.InstancedMesh) {
      // Leave out anything about three pixels across or smaller.
      const far = (this.h * 0.58) / quality.fleck
      for (let i = 0; i < m.count; i++) {
        m.getMatrixAt(i, this.instance)
        this.model.multiplyMatrices(m.matrixWorld, this.instance)
        this.sphere.copy(geo.boundingSphere!).applyMatrix4(this.model)
        if (this.sphere.radius < 0.0001 || !this.frustum.intersectsSphere(this.sphere)) continue
        const e = this.view.elements,
          p = this.sphere.center
        if (e[3] * p.x + e[7] * p.y + e[11] * p.z + e[15] > far * this.sphere.radius) continue
        this.tint.copy(material.color)
        if (m.instanceColor) {
          if (material.userData.coverage) {
            if (m.instanceColor.getX(i) < 0.47) continue
          } else m.getColorAt(i, this.tint)
        }
        const panel = geo.attributes.panel
        if (panel) paintBox(geo, panel.getX(i), panel.getY(i), panel.getZ(i), panel.getW(i), this.pane)
        this.mesh(geo, this.model, material, panel ? this.pane : undefined)
      }
    } else {
      this.sphere.copy(geo.boundingSphere!).applyMatrix4(m.matrixWorld)
      if (!this.frustum.intersectsSphere(this.sphere)) return
      this.tint.copy(material.color)
      this.mesh(geo, m.matrixWorld, material)
    }
  }
  mesh(g: T.BufferGeometry, m: T.Matrix4, material: T.MeshLambertMaterial, pane?: Float32Array) {
    const a = g.attributes,
      idx = g.index?.array,
      P = a.position.array,
      // Unlit geometry such as a wing trail has no surface normals.
      N = a.normal?.array,
      C = a.color?.array,
      rgba = a.color?.itemSize === 4,
      UV = pane ?? a.uv?.array
    const e = this.screen.multiplyMatrices(this.view, m).elements
    const n = this.norm.getNormalMatrix(m).elements
    if (this.projected.length < P.length) this.projected = new Float32Array(P.length)
    const out = this.projected
    const w = this.w * 0.5,
      h = this.h * 0.5
    const length = g.userData.positionLength ?? P.length
    for (let i = 0; i < length; i += 3) {
      const x = P[i],
        y = P[i + 1],
        z = P[i + 2]
      out[i] = e[0] * x + e[4] * y + e[8] * z + e[12]
      out[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]
      out[i + 2] = e[3] * x + e[7] * y + e[11] * z + e[15]
    }
    this.cleared = material.userData.cleared
    this.streetMask = !!material.userData.streetMask
    this.writeDepth = !material.transparent || material.depthWrite
    // Same reciprocal-depth window as the GPU. Reuse the surface tint on
    // the player, including the original unbatched meshes in this renderer.
    const level = material.userData.waterline as T.Vector4 | undefined
    const diameter = level?.w ?? 0
    const bias =
      diameter && level
        ? Math.min(
            0.58,
            (diameter * material.userData.shallow.x) / Math.max(this.eyeY - level.y, diameter * 0.57),
          )
        : 0
    this.depthScale = 1 + bias
    const shoreAtlas = !!material.userData.shoreAtlas
    this.shoreAtlas = 0
    const tex = texture(material.map || undefined),
      toon = !!(material as unknown as T.MeshToonMaterial).isMeshToonMaterial,
      lit = !!material.isMeshLambertMaterial || toon,
      cf = a.color?.normalized ? 1 / 255 : 1
    // Match the cool city light without touching unlit bulbs, lit rooms
    // or the player. Tint once for the mesh rather than for every pixel.
    if (this.night && lit && !material.userData.waterline && !material.userData.afterDark) {
      const t = this.litInterior
      this.tint.r *= 0.159 + 0.755 * t
      this.tint.g *= 0.233 + 0.39 * t
      this.tint.b *= 0.475 - 0.075 * t
    }
    if (this.night && this.cleared) {
      this.tint.r *= 0.093
      this.tint.g *= 0.15
      this.tint.b *= 0.36
    }
    const ground = !!g.userData.ground && material.fog
    const reservoir = this.night && material.userData.waterField === 1
    const cullBack = material.side === T.FrontSide || g.userData.closed
    const fog = material.fog && !ground
    const { far, fogStart, fogEnd, mistR, mistG, mistB } = this
    const { r: tintR, g: tintG, b: tintB } = this.tint
    const opacity = material.opacity
    const len = Math.min(g.drawRange.count, idx ? idx.length : P.length / 3)
    // Approximate the WebGL vehicle lens dissolve with a near clip.
    // Preserve the visible side of a bus when its mirror passes the eye.
    const near = material.userData.coverage ? Math.max(0.255, this.near) : this.near
    for (let i = 0; i < len; i += 3) {
      const j = (idx ? idx[i] : i) * 3,
        k = (idx ? idx[i + 1] : i + 1) * 3,
        l = (idx ? idx[i + 2] : i + 2) * 3
      const az = out[j + 2],
        bz = out[k + 2],
        cz = out[l + 2]
      if ((az < near && bz < near && cz < near) || (az > far && bz > far && cz > far)) continue
      const ax = out[j],
        ay = out[j + 1],
        bx = out[k],
        by = out[k + 1],
        cx = out[l],
        cy = out[l + 1]
      if (
        (ax > az && bx > bz && cx > cz) ||
        (ax < -az && bx < -bz && cx < -cz) ||
        (ay > az && by > bz && cy > cz) ||
        (ay < -az && by < -bz && cy < -cz)
      )
        continue
      const A = 1 / az,
        B = 1 / bz,
        D = 1 / cz
      const x1 = w * (1 + ax * A),
        y1 = h * (1 - ay * A),
        x2 = w * (1 + bx * B),
        y2 = h * (1 - by * B),
        x3 = w * (1 + cx * D),
        y3 = h * (1 - cy * D)
      const face = (x1 - x3) * (y2 - y3) - (x2 - x3) * (y1 - y3)
      const clipped = az < near || bz < near || cz < near
      if (Math.abs(face) < 0.18 || (cullBack && !clipped && face > 0)) continue
      // In a distant street, tiny window frames and branches can all project
      // between two adjacent pixel centres. Reject those faces before lighting.
      if (
        !clipped &&
        Math.abs(face) < 6 &&
        (Math.ceil(Math.min(x1, x2, x3)) > Math.max(x1, x2, x3) ||
          Math.ceil(Math.min(y1, y2, y3)) > Math.max(y1, y2, y3))
      )
        continue
      let intensity = 1
      if (lit) {
        const nx = N ? N[j] : 0,
          ny = N ? N[j + 1] : 1,
          nz = N ? N[j + 2] : 0
        const u = n[0] * nx + n[3] * ny + n[6] * nz,
          v = n[1] * nx + n[4] * ny + n[7] * nz,
          b = n[2] * nx + n[5] * ny + n[8] * nz
        const dot = (sun.x * u + sun.y * v + sun.z * b) / Math.sqrt(u * u + v * v + b * b)
        // Dividing by a negative depth flips the apparent winding. For a
        // clipped face use the determinant before division and the Y flip.
        const back = clipped
          ? material.side === T.DoubleSide &&
            ax * (by * cz - cy * bz) + bx * (cy * az - ay * cz) + cx * (ay * bz - by * az) < 0
          : face > 0
        const cosine = back ? -dot : dot
        const direct = toon
          ? bands[Math.max(0, Math.min(15, Math.floor((cosine + 1) * 8)))] / 255
          : Math.max(0, cosine)
        intensity = 0.575 + 0.66 * direct
      }
      const mist = fog ? Math.max(0, Math.min(1, ((az + bz + cz) * 0.333 - fogStart) / (fogEnd - fogStart))) : 0
      const mix = tex ? 0 : mist
      const fac = intensity * 800
      const ci = rgba ? (j / 3) * 4 : j
      const alpha = rgba ? opacity * C![ci + 3] * cf : opacity
      const r = gamma[Math.min(1023, ((C ? C[ci] * cf : 1) * fac * tintR) | 0)] * (1 - mix) + mix * mistR
      const green = gamma[Math.min(1023, ((C ? C[ci + 1] * cf : 1) * fac * tintG) | 0)] * (1 - mix) + mix * mistG
      const blue = gamma[Math.min(1023, ((C ? C[ci + 2] * cf : 1) * fac * tintB) | 0)] * (1 - mix) + mix * mistB
      let color = 0xff000000 | (blue << 16) | (green << 8) | r
      if (reservoir && C && (C[ci + 2] - C[ci]) * cf > 0.35) {
        color = 0xff523015
      }
      if (diameter && level) {
        const w = m.elements
        const y =
          w[13] +
          (w[1] * (P[j] + P[k] + P[l]) +
            w[5] * (P[j + 1] + P[k + 1] + P[l + 1]) +
            w[9] * (P[j + 2] + P[k + 2] + P[l + 2])) /
            3
        const h = (level.y - y) / diameter
        if (h > 0) {
          const f = Math.min(0.93, 0.4 + 1.6 * h)
          color =
            0xff000000 |
            (((1 - f) * blue + 189 * f) << 16) |
            (((1 - f) * green + 177 * f) << 8) |
            (((1 - f) * r * 0.76 + 39 * f) | 0)
        } else if (h > -0.013) color = 0xfff4fff2
      }
      // Match the low-lying atlas triangles in Trail.paint before tinting.
      if (shoreAtlas) this.shoreAtlas = P[j + 1] === 0 || P[k + 1] === 0 || P[l + 1] === 0 ? 1 : 2
      if (clipped) {
        // Clip in homogeneous space before projecting triangles crossing the eye.
        const points: number[][] = []
        const clippedUV: number[] = []
        let p = l
        for (const q of [j, k, l]) {
          const a = out[p + 2],
            b = out[q + 2]
          if (a < near !== b < near) {
            const f = (near - a) / (b - a)
            if (tex && UV) {
              const ai = (p / 3) * 2,
                bi = (q / 3) * 2
              clippedUV.push(UV[ai] + f * (UV[bi] - UV[ai]), UV[ai + 1] + f * (UV[bi + 1] - UV[ai + 1]))
            }
            points.push([
              w * (1 + (out[p] + f * (out[q] - out[p])) / near),
              h * (1 - (out[p + 1] + f * (out[q + 1] - out[p + 1])) / near),
              1 / near,
            ])
          }
          if (b >= near) {
            if (tex && UV) clippedUV.push(UV[(q / 3) * 2], UV[(q / 3) * 2 + 1])
            points.push([w * (1 + out[q] / b), h * (1 - out[q + 1] / b), 1 / b])
          }
          p = q
        }
        for (let a = 2; a < points.length; a++) {
          const [x, y, z] = points[0],
            [x2, y2, z2] = points[a - 1],
            [x3, y3, z3] = points[a]
          this.tri(
            x,
            y,
            z,
            x2,
            y2,
            z2,
            x3,
            y3,
            z3,
            color,
            alpha,
            tex,
            clippedUV,
            0,
            (a - 1) * 2,
            a * 2,
            ground ? -1 : mist,
          )
        }
      } else
        this.tri(
          x1,
          y1,
          A,
          x2,
          y2,
          B,
          x3,
          y3,
          D,
          color,
          alpha,
          tex,
          UV,
          (j / 3) * 2,
          (k / 3) * 2,
          (l / 3) * 2,
          ground ? -1 : mist,
        )
    }
  }
  tri(
    x: number,
    y: number,
    a: number,
    s: number,
    t: number,
    b: number,
    u: number,
    v: number,
    c: number,
    color: number,
    opacity: number,
    tex?: Tex,
    uv?: ArrayLike<number>,
    i = 0,
    j = 0,
    k = 0,
    mist = 0,
  ) {
    const x0 = Math.max(0, Math.ceil(Math.min(x, s, u))),
      x1 = Math.min(this.w - 1, Math.floor(Math.max(x, s, u)))
    const y0 = Math.max(0, Math.ceil(Math.min(y, t, v))),
      y1 = Math.min(this.h - 1, Math.floor(Math.max(y, t, v)))
    if (x0 > x1 || y0 > y1) return
    const det = (x - u) * (t - v) - (s - u) * (y - v)
    if (!det) return
    const dx = (t - v) / det,
      ex = (v - y) / det,
      dy = (u - s) / det,
      ey = (x - u) / det
    const pixels = this.buf,
      depth = this.depth
    const wide = (x1 - x0) * (y1 - y0) > 200
    const { clearing, depthScale, focusReach, writeDepth } = this
    const solid =
      !tex && opacity >= 1 && mist >= 0 && focusReach === Infinity && !clearing && writeDepth && depthScale === 1
    const startU = dx * (x0 - u),
      startV = ex * (x0 - u)
    // Most stall and building faces fit in a few pixels. Draw these before
    // setting up texture, fog or scanline clipping. Keep offsets integral
    // after clipping to the canvas, never round the interpolated depth.
    if (solid && !wide) {
      for (let row = y0; row <= y1; row++) {
        let U = startU + dy * (row - v),
          V = startV + ey * (row - v)
        const start = (row * this.w + x0) | 0,
          end = (start + x1 - x0) | 0
        for (let off = start; off <= end; off++, U += dx, V += ex) {
          if (U < 0 || V < 0 || U + V > 1) continue
          const iz = U * a + V * b + (1 - U - V) * c
          if (iz <= depth[off]) continue
          depth[off] = iz
          pixels[off] = color
        }
      }
      return
    }
    // Read the three UV pairs once, including for near-clipped triangles
    // whose coordinates come from a short array rather than the mesh.
    const coords = tex && uv
    const u0 = coords ? coords[i] : 0,
      v0 = coords ? coords[i + 1] : 0,
      u1 = coords ? coords[j] : 0,
      v1 = coords ? coords[j + 1] : 0,
      u2 = coords ? coords[k] : 0,
      v2 = coords ? coords[k + 1] : 0
    if (tex && uv && tex.w > 16 && tex.h > 16) {
      const sampling = Math.abs(((u0 - u2) * (v1 - v2) - (u1 - u2) * (v0 - v2)) / det)
      // Give signs and dishes a little extra sharpness. Take the closest
      // vertex into account on triangles severely foreshortened by a road.
      let area = sampling * tex.w * tex.h
      if (area > 3.2) area *= (Math.min(a, b, c) / Math.max(a, b, c)) ** 0.49
      while (area > 3.2 && tex.w > 16 && tex.h > 16) {
        tex = tex.lower ?? mip(tex)
        area *= 0.25
      }
    }
    const fog = (Math.min(1, Math.max(0, mist)) * 256) | 0
    const red = ((color & 255) * (256 - fog)) | 0,
      green = (((color >> 8) & 255) * (256 - fog)) | 0,
      blue = (((color >> 16) & 255) * (256 - fog)) | 0
    const fogR = fog * this.mistR * 256,
      fogG = fog * this.mistG * 256,
      fogB = fog * this.mistB * 256
    const tw = tex?.w ?? 0,
      th = tex?.h ?? 0,
      words = uv && tex?.words
    const { shoreAtlas, cleared } = this
    const wx = -dx - ex
    for (let row = y0; row <= y1; row++) {
      let U = startU + dy * (row - v),
        V = startV + ey * (row - v)
      let left = x0,
        right = x1
      if (wide) {
        // Intersect the scanline with the three barycentric half-planes.
        // A thin rail or the edge of a roof can span the full screen while
        // covering only one or two pixels on each row.
        let lo = 0,
          hi = x1 - x0
        if (dx > 0) lo = Math.max(lo, -U / dx)
        else if (dx < 0) hi = Math.min(hi, -U / dx)
        else if (U < 0) continue
        if (ex > 0) lo = Math.max(lo, -V / ex)
        else if (ex < 0) hi = Math.min(hi, -V / ex)
        else if (V < 0) continue
        const W = 1 - U - V
        if (wx > 0) lo = Math.max(lo, -W / wx)
        else if (wx < 0) hi = Math.min(hi, -W / wx)
        else if (W < 0) continue
        if (hi < lo) continue
        const d = Math.ceil(lo - 1e-8)
        U += dx * d
        V += ex * d
        left += d
        right = x0 + Math.floor(hi + 1e-8)
      }
      const start = (row * this.w + left) | 0
      if (solid) {
        const end = (start + right - left) | 0
        for (let off = start; off <= end; off++, U += dx, V += ex) {
          const iz = U * a + V * b + (1 - U - V) * c
          if (iz <= depth[off]) continue
          depth[off] = iz
          pixels[off] = color
        }
        continue
      }
      for (let col = left, off = start; col <= right; col++, U += dx, V += ex, off++) {
        if (!wide && (U < 0 || V < 0 || U + V > 1)) continue
        const d0 = U * a,
          d1 = V * b,
          d2 = (1 - U - V) * c,
          iz = d0 + d1 + d2
        if (clearing) {
          depth[off] = 0
          continue
        }
        const zTest = iz * depthScale
        if (zTest <= depth[off]) continue
        if (iz > focusReach && (col - this.focusX) ** 2 + (row - this.focusY) ** 2 < this.focusRadius)
          continue
        if (words) {
          const A = (d0 * u0 + d1 * u1 + d2 * u2) / iz,
            B = 1 - (d0 * v0 + d1 * v1 + d2 * v2) / iz
          // Clamp atlas edges. Exactly 1 on the last row would otherwise
          // repeat the opposite coast in a thin line across the sea.
          const n = shoreAtlas
            ? Math.min(tw - 1, Math.max(0, Math.floor(A * tw))) +
              Math.min(th - 1, Math.max(0, Math.floor(B * th))) * tw
            : (((A - Math.floor(A)) * tw) | 0) + (((B - Math.floor(B)) * th) | 0) * tw
          const sample = words[n]
          if ((sample >>> 24) < 110) continue
          const sr = sample & 255,
            sg = (sample >>> 8) & 255,
            sb = (sample >>> 16) & 255
          if (shoreAtlas === 1 && sb > sr + 74 && sb > sg + 6) continue
          const under = pixels[off]
          pixels[off] =
            0xff000000 |
            (((sb * blue + fogB) >>> 16) << 16) |
            (((sg * green + fogG) >>> 16) << 8) |
            ((sr * red + fogR) >>> 16)
          if (cleared && sg > sb * 0.963) {
            const x = this.streetX,
              z = this.streetZ
            const gain =
              (this.streetMask
                ? cleared(
                    (x.x * col + x.y * row + x.z) / iz + x.w,
                    (z.x * col + z.y * row + z.z) / iz + z.w,
                  )
                : cleared(A, B)) * 0.0032
            if (gain > 0) {
              const org = pixels[off],
                mix = 1 - gain
              pixels[off] =
                0xff000000 |
                ((((org >> 16) & 255) * mix + (this.night ? 116 : 147) * gain) << 16) |
                ((((org >> 8) & 255) * mix + (this.night ? 105 : 208) * gain) << 8) |
                (((org & 255) * mix + (this.night ? 126 : 251) * gain) | 0)
            }
          }
          // A dissolving land atlas shows the vector ground through it.
          if (opacity < 1) {
            const over = pixels[off],
              keep = 1 - opacity
            pixels[off] =
              0xff000000 |
              ((((under >> 16) & 255) * keep + ((over >> 16) & 255) * opacity) << 16) |
              ((((under >> 8) & 255) * keep + ((over >> 8) & 255) * opacity) << 8) |
              ((under & 255) * keep + (over & 255) * opacity)
          }
        } else if (opacity < 1) {
          const base = pixels[off]
          const r = 1 - opacity
          pixels[off] =
            0xff000000 |
            ((((base >> 16) & 255) * r + ((color >> 16) & 255) * opacity) << 16) |
            ((((base >> 8) & 255) * r + ((color >> 8) & 255) * opacity) << 8) |
            ((base & 255) * r + (color & 255) * opacity)
        } else pixels[off] = color
        if (writeDepth) depth[off] = zTest
        if (mist < 0 && iz < 1 / this.fogStart) {
          const f = Math.min(1, (1 / iz - this.fogStart) / (this.fogEnd - this.fogStart))
          const fog = f * f * (3 - 2 * f)
          const base = pixels[off],
            keep = 1 - fog
          pixels[off] =
            0xff000000 |
            ((((base >> 16) & 255) * keep + this.mistB * fog) << 16) |
            ((((base >> 8) & 255) * keep + this.mistG * fog) << 8) |
            ((base & 255) * keep + this.mistR * fog)
        }
      }
    }
  }
}
