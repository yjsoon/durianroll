import * as T from 'three'

// Portable CPU triangle path for devices that decline WebGL 2. The game and
// scene graph remain unchanged. Use reciprocal depth for perspective correction.
const sun = new T.Vector3(-0.84, 1.76, -0.45).normalize()
const gamma = Uint8Array.from({ length: 1024 }, (_, i) =>
  Math.min(255, Math.round(255 * Math.pow(i / 800, 1 / 2.2))),
)
const samples = new WeakMap<T.Texture, { w: number; h: number; bytes: Uint8ClampedArray }>()
function texture(map: T.Texture | undefined) {
  if (!map?.image?.getContext) return
  let t = samples.get(map)
  if (!t) {
    const c = map.image as HTMLCanvasElement,
      ctx = c.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    t = { w: c.width, h: c.height, bytes: ctx.getImageData(0, 0, c.width, c.height).data }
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
  w = 0
  h = 0
  image!: ImageData
  buf!: Uint32Array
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
  setPixelRatio(r: number) {
    this.ratio = Math.min(r, Math.sqrt(600000 / (innerWidth * innerHeight)))
    if (this.w) this.setSize(innerWidth, innerHeight)
  }
  getPixelRatio() {
    return this.ratio
  }
  setSize(width: number, height: number) {
    const c = this.domElement
    c.width = this.w = Math.max(1, Math.round(width * this.ratio))
    c.height = this.h = Math.max(1, Math.round(height * this.ratio))
    c.style.width = width + 'px'
    c.style.height = height + 'px'
    this.image = this.ctx.createImageData(this.w, this.h)
    this.buf = new Uint32Array(this.image.data.buffer)
    this.depth = new Float32Array(this.buf.length)
  }
  render(scene: T.Scene, camera: T.PerspectiveCamera) {
    camera.updateMatrixWorld()
    scene.updateMatrixWorld()
    this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    this.frustum.setFromProjectionMatrix(this.view)
    this.near = camera.near
    this.far = camera.far
    const f = scene.fog as T.Fog
    this.fogStart = f.near
    this.fogEnd = f.far
    const w = this.w,
      h = this.h
    this.depth.fill(0)
    const pitch = Math.asin(camera.matrixWorld.elements[9])
    for (let y = 0; y < h; y++) {
      const a = Math.max(0, Math.min(1, (y / h) * 2 + pitch))
      this.buf.fill(
        scene.background ? 0xffd2be39 : 0xffff0000 | ((182 + 62 * a) << 8) | (56 + 161 * a),
        y * w,
        y * w + w,
      )
    }
    const transparent: T.Mesh[] = []
    scene.traverseVisible((o) => {
      if (!(o instanceof T.Mesh) || o.material.isShaderMaterial) return
      if (o.material.transparent) {
        transparent.push(o)
        return
      }
      this.draw(o)
    })
    for (const obj of transparent) this.draw(obj)
    this.ctx.putImageData(this.image, 0, 0)
  }
  draw(m: T.Mesh) {
    const geo = m.geometry,
      material = m.material as T.MeshLambertMaterial
    if (!geo.attributes.position?.count) return
    if (!geo.boundingSphere) geo.computeBoundingSphere()
    if (m instanceof T.InstancedMesh) {
      for (let i = 0; i < m.count; i++) {
        m.getMatrixAt(i, this.instance)
        this.model.multiplyMatrices(m.matrixWorld, this.instance)
        this.sphere.copy(geo.boundingSphere!).applyMatrix4(this.model)
        if (this.sphere.radius < 0.0001 || !this.frustum.intersectsSphere(this.sphere)) continue
        const e = this.view.elements,
          p = this.sphere.center
        if (e[3] * p.x + e[7] * p.y + e[11] * p.z + e[15] > this.sphere.radius * this.h * 0.58) continue
        this.tint.copy(material.color)
        if (m.instanceColor) m.getColorAt(i, this.tint)
        this.mesh(geo, this.model, material)
      }
    } else {
      this.sphere.copy(geo.boundingSphere!).applyMatrix4(m.matrixWorld)
      if (!this.frustum.intersectsSphere(this.sphere)) return
      this.tint.copy(material.color)
      this.mesh(geo, m.matrixWorld, material)
    }
  }
  mesh(g: T.BufferGeometry, m: T.Matrix4, material: T.MeshLambertMaterial) {
    const a = g.attributes,
      idx = g.index?.array,
      P = a.position.array,
      N = a.normal.array,
      C = a.color?.array,
      UV = a.uv?.array
    const e = this.screen.multiplyMatrices(this.view, m).elements
    const n = this.norm.getNormalMatrix(m).elements
    if (this.projected.length < P.length) this.projected = new Float32Array(P.length)
    const out = this.projected
    const w = this.w * 0.5,
      h = this.h * 0.5
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i],
        y = P[i + 1],
        z = P[i + 2]
      out[i] = e[0] * x + e[4] * y + e[8] * z + e[12]
      out[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]
      out[i + 2] = e[3] * x + e[7] * y + e[11] * z + e[15]
    }
    const tex = texture(material.map || undefined),
      lit = !!material.isMeshLambertMaterial,
      cf = a.color?.normalized ? 1 / 255 : 1
    const len = idx ? idx.length : P.length / 3
    const near = this.near
    for (let i = 0; i < len; i += 3) {
      const j = (idx ? idx[i] : i) * 3,
        k = (idx ? idx[i + 1] : i + 1) * 3,
        l = (idx ? idx[i + 2] : i + 2) * 3
      const az = out[j + 2],
        bz = out[k + 2],
        cz = out[l + 2]
      if ((az < near && bz < near && cz < near) || (az > this.far && bz > this.far && cz > this.far))
        continue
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
      if (Math.abs(face) < 0.18) continue
      const nx = N[j],
        ny = N[j + 1],
        nz = N[j + 2]
      const u = n[0] * nx + n[3] * ny + n[6] * nz,
        v = n[1] * nx + n[4] * ny + n[7] * nz,
        b = n[2] * nx + n[5] * ny + n[8] * nz
      const dot = (sun.x * u + sun.y * v + sun.z * b) / Math.sqrt(u * u + v * v + b * b)
      const intensity = lit
        ? 0.575 + 0.66 * Math.max(0, dot * (az < near || bz < near || cz < near ? 1 : face > 0 ? -1 : 1))
        : 1
      const mix = material.fog
        ? Math.max(0, Math.min(1, ((az + bz + cz) * 0.333 - this.fogStart) / (this.fogEnd - this.fogStart)))
        : 0
      const fac = intensity * 800
      const r = gamma[Math.min(1023, ((C ? C[j] * cf : 1) * fac * this.tint.r) | 0)] * (1 - mix) + mix * 193
      const green =
        gamma[Math.min(1023, ((C ? C[j + 1] * cf : 1) * fac * this.tint.g) | 0)] * (1 - mix) + mix * 238
      const blue =
        gamma[Math.min(1023, ((C ? C[j + 2] * cf : 1) * fac * this.tint.b) | 0)] * (1 - mix) + mix * 246
      const color = 0xff000000 | (blue << 16) | (green << 8) | r
      if (az < near || bz < near || cz < near) {
        // Clip in homogeneous space before projecting triangles crossing the eye.
        const points: number[][] = []
        let p = l
        for (const q of [j, k, l]) {
          const a = out[p + 2],
            b = out[q + 2]
          if (a < near !== b < near) {
            const f = (near - a) / (b - a)
            points.push([
              w * (1 + (out[p] + f * (out[q] - out[p])) / near),
              h * (1 - (out[p + 1] + f * (out[q + 1] - out[p + 1])) / near),
              1 / near,
            ])
          }
          if (b >= near) points.push([w * (1 + out[q] / b), h * (1 - out[q + 1] / b), 1 / b])
          p = q
        }
        for (let a = 2; a < points.length; a++) {
          const [x, y, z] = points[0],
            [x2, y2, z2] = points[a - 1],
            [x3, y3, z3] = points[a]
          this.tri(x, y, z, x2, y2, z2, x3, y3, z3, color, material.opacity)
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
          material.opacity,
          tex,
          UV,
          (j / 3) * 2,
          (k / 3) * 2,
          (l / 3) * 2,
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
    for (let row = y0; row <= y1; row++) {
      let U = dx * (x0 - u) + dy * (row - v),
        V = ex * (x0 - u) + ey * (row - v)
      for (let col = x0, off = row * this.w + x0; col <= x1; col++, U += dx, V += ex, off++) {
        if (U < 0 || V < 0 || U + V > 1) continue
        const W = 1 - U - V,
          iz = U * a + V * b + W * c
        if (iz <= depth[off]) continue
        depth[off] = iz
        if (tex && uv) {
          const A = (U * a * uv[i] + V * b * uv[j] + W * c * uv[k]) / iz,
            B = 1 - (U * a * uv[i + 1] + V * b * uv[j + 1] + W * c * uv[k + 1]) / iz
          const n =
            (Math.floor((A - Math.floor(A)) * tex.w) + Math.floor((B - Math.floor(B)) * tex.h) * tex.w) * 4
          const rgba = tex.bytes
          pixels[off] =
            0xff000000 |
            (((rgba[n + 2] * ((color >> 16) & 255)) >> 8) << 16) |
            (((rgba[n + 1] * ((color >> 8) & 255)) >> 8) << 8) |
            ((rgba[n] * (color & 255)) >> 8)
        } else if (opacity < 1) {
          const base = pixels[off]
          pixels[off] = 0xff000000 | (((base & 0xfcfcfc) >>> 2) * 3 + ((color & 0xfcfcfc) >>> 2))
        } else pixels[off] = color
      }
    }
  }
}
