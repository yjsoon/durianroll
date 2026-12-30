import * as T from 'three'
import { mulberry } from './geo'
import { Art, polygon } from './art'
import type { HarbourData } from './harbour'

function glitter() {
  // A tile of painted highlights. Repeat in world space, so the waves
  // move with the current instead of running away under the camera.
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 1024
  const p = c.getContext('2d')!,
    rnd = mulberry(30149)
  p.fillStyle = '#36bdce'
  p.fillRect(0, 0, 1024, 1024)
  for (let i = 0; i < 1810; i++) {
    const x = rnd() * 1024,
      y = rnd() * 1024,
      w = 7 + rnd() ** 1.7 * 45,
      h = 1.2 + rnd() * 4.04
    const weight = rnd()
    p.fillStyle =
      weight < 0.033 ? '#baf5ed' : weight < 0.23 ? '#6edcdd' : weight < 0.68 ? '#32b7ca' : '#4ecbce'
    for (const u of [x, x - 1024])
      for (const v of [y, y - 1024]) {
        if (u + w < 0 || v + 9 < 0) continue
        p.beginPath()
        p.moveTo(u, v + h * 0.71)
        p.lineTo(u + w * 0.43, v)
        p.lineTo(u + w, v + h * 0.31)
        p.lineTo(u + w * 0.83, v + h)
        p.lineTo(u + w * 0.21, v + h * 1.1)
        p.fill()
        if (weight < 0.053) p.fillRect(u + w * 0.21, v + 6, w * 0.44, 1.71)
      }
  }
  const map = new T.CanvasTexture(c)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  return map
}
export class Strait {
  private uv: T.BufferAttribute
  private original: Float32Array
  readonly plane: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>
  constructor() {
    const sea = (this.plane = new T.Mesh(
      new T.PlaneGeometry(1, 1, 16, 16),
      new T.MeshBasicMaterial({ map: glitter(), depthWrite: false }),
    ))
    this.uv = sea.geometry.getAttribute('uv') as T.BufferAttribute
    this.uv.setUsage(T.DynamicDrawUsage)
    this.original = Float32Array.from(this.uv.array)
  }
  update(x: number, z: number, d: number, time: number) {
    const sea = this.plane
    const side = Math.max(6900, d * 69)
    sea.position.set(x, -Math.max(0.26, Math.min(15, d * 0.018)), z)
    sea.scale.setScalar(side)
    // Increase motif size in broad steps. In a moving view keep the
    // texture anchored and let the smallest glints fade through mipmaps.
    const pitch = d < 5 ? 30 : d < 32 ? 111 : d < 145 ? 358 : d < 540 ? 1330 : d < 2700 ? 4960 : 15850
    const du = ((x - side * 0.5) / pitch - time * 0.0045) % 1,
      dv = ((-z - side * 0.5) / pitch + time * 0.0018) % 1
    const coords = this.uv.array
    const k = side / pitch
    for (let i = 0; i < coords.length; i += 2) {
      coords[i] = du + this.original[i] * k
      coords[i + 1] = dv + this.original[i + 1] * k
    }
    this.uv.needsUpdate = true
  }
}

export class Wharves {
  root = new T.Group()
  private docks: { x: number; z: number; r: number; detail: T.Mesh; base: T.Mesh }[] = []
  private surfaces: T.Mesh[] = []
  private built = false
  constructor(private data: HarbourData) {}
  private build() {
    this.built = true
    const areas = new Map<number, Art>()
    const getArea = (x: number, z: number) => {
      const key = Math.floor(x / 1152) * 1000 + Math.floor(z / 1152)
      if (!areas.has(key)) areas.set(key, new Art())
      return areas.get(key)!
    }
    for (const pts of this.data.yards) {
      const geo = polygon(pts)
      getArea(pts[0], pts[1]).add(geo, 0xafa99d, 0, -0.045, 0)
      geo.dispose()
    }
    for (const [x, z, h, n] of this.data.rows) {
      const yards = getArea(x / 10, z / 10)
      // The gaps mark the neighbouring tractor lanes.
      const a = Math.PI * (0.5 - h / 1800)
      yards.ground(0xb9b6ae, x / 10, -0.031, z / 10, n * 12.6 + 4, 23.14, a)
      yards.ground(0x938f89, x / 10, -0.019, z / 10, n * 12.6 + 1, 16.5, a)
    }
    const concrete = new T.MeshBasicMaterial({ vertexColors: true })
    for (const a of areas.values()) {
      const mesh = a.mesh(false)
      mesh.material = concrete
      mesh.geometry.computeBoundingSphere()
      this.surfaces.push(mesh)
      this.root.add(mesh)
    }
    for (const [x, z, h, len] of this.data.quays) {
      const a = Math.PI * (0.5 - h / 1800),
        c = Math.cos(a),
        s = Math.sin(a),
        l = len / 10
      const base = new Art(),
        detail = new Art()
      // The survey stores the quay edge with water to starboard.
      base.ground(0xb0aea8, l * 0.5, -0.012, -27, l, 54)
      base.ground(0x908e87, l * 0.5, 0.002, -18, l, 31)
      base.box(0x827971, l * 0.5, -1.27, -0.68, l, 2.86, 1.5)
      for (const d of [3, 33]) {
        base.ground(0x615955, l * 0.5, 0.031, -d, l, 0.65)
        base.ground(0xffedbf, l * 0.5, 0.036, -d - 1, l, 0.18)
      }
      for (let u = 3; u < l - 1; u += 12) {
        detail.ground(0xffd047, u, 0.041, -2, 5, 0.45)
        detail.ground(0xf5efda, u, 0.042, -8, 5, 0.25)
        detail.ground(0xf5efda, u, 0.042, -26, 5, 0.25)
        detail.box(0x364455, u, -0.54, 0.31, 2.6, 1.87, 0.93)
        detail.box(0xffb011, u, 0.34, -1, 0.89, 0.62, 0.67)
      }
      const mesh = base.mesh(false),
        fine = detail.mesh(false)
      for (const m of [mesh, fine]) {
        m.position.set(x / 10, 0, z / 10)
        m.rotation.y = a
        m.receiveShadow = true
        this.root.add(m)
      }
      this.docks.push({
        x: x / 10 + c * l * 0.5,
        z: z / 10 - s * l * 0.5,
        r: l * 0.51,
        detail: fine,
        base: mesh,
      })
    }
  }
  update(x: number, z: number, d: number, fog: number) {
    this.root.visible = d < 150 && z > -6800 && z < 9500 && x < 2800
    if (!this.root.visible) return
    if (!this.built) this.build()
    for (const mesh of this.surfaces) {
      const { center, radius } = mesh.geometry.boundingSphere!
      mesh.visible = (x - center.x) ** 2 + (z - center.z) ** 2 < (fog + radius) ** 2
    }
    for (const p of this.docks) {
      const q = (p.x - x) ** 2 + (p.z - z) ** 2
      p.base.visible = q < (fog + p.r) ** 2
      p.detail.visible = d < 55 && q < (550 + p.r) ** 2
    }
  }
}
