import * as T from 'three'
import { WindWater } from './wind-water'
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
  readonly wind = new WindWater()
  private uv: T.BufferAttribute
  private original: Float32Array
  private pitch = 1
  readonly plane: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>
  constructor() {
    const sea = (this.plane = new T.Mesh(
      new T.PlaneGeometry(1, 1, 16, 16),
      new T.MeshBasicMaterial({ map: glitter(), depthWrite: false }),
    ))
    this.wind.use(sea.material, false)
    this.uv = sea.geometry.getAttribute('uv') as T.BufferAttribute
    this.uv.setUsage(T.DynamicDrawUsage)
    this.original = Float32Array.from(this.uv.array)
  }
  // Offshore the sky can be culled only if the whole frame is covered.
  // Intersect the four frustum corners with the finite plane, using view
  // depth along each ray. Sightline.update has already updated matrixWorld.
  coversSky(camera: T.PerspectiveCamera) {
    const sea = this.plane
    const eye = camera.position
    const above = eye.y - sea.position.y
    const half = sea.scale.x * 0.499
    const p = camera.projectionMatrix.elements
    const m = camera.matrixWorld.elements
    for (let i = 0; i < 4; i++) {
      const u = ((i & 1 ? 1 : -1) + p[8]) / p[0]
      const v = ((i & 2 ? 1 : -1) + p[9]) / p[5]
      const down = m[9] - u * m[1] - v * m[5]
      if (down * camera.far <= above) return false
      const depth = above / down
      if (
        depth <= camera.near ||
        Math.abs(eye.x - sea.position.x + depth * (u * m[0] + v * m[4] - m[8])) > half ||
        Math.abs(eye.z - sea.position.z + depth * (u * m[2] + v * m[6] - m[10])) > half
      )
        return false
    }
    return true
  }
  // Keep the open edge beyond the fog on ultra-wide displays. Each ray
  // extended to the end of the fog fits in this ball about the camera.
  extend(camera: T.PerspectiveCamera, far: number) {
    const p = camera.projectionMatrix.elements
    const plane = this.plane
    const dx = camera.position.x - plane.position.x
    const dz = camera.position.z - plane.position.z
    const half = far * Math.hypot(1, 1 / p[0], 1 / p[5]) + Math.hypot(dx, dz)
    const extra = half - plane.scale.x * 0.5
    if (extra <= 0) return
    // Preserve the pitch and phase of highlights in survey coordinates.
    plane.scale.setScalar(half * 2)
    const grow = (extra * 2) / this.pitch
    const coords = this.uv.array
    for (let i = 0; i < coords.length; i++) coords[i] += (this.original[i] - 0.5) * grow
    this.uv.needsUpdate = true
  }
  update(x: number, z: number, d: number, time: number) {
    this.wind.update(x, z, d, time)
    const sea = this.plane
    const side = Math.max(6900, d * 69)
    sea.position.set(x, -Math.max(0.26, Math.min(15, d * 0.018)), z)
    sea.scale.setScalar(side)
    // Increase motif size in broad steps. In a moving view keep the
    // texture anchored and let the smallest glints fade through mipmaps.
    const pitch = d < 5 ? 30 : d < 32 ? 111 : d < 145 ? 358 : d < 540 ? 1330 : d < 2700 ? 4960 : 15850
    this.pitch = pitch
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

type Yard = {
  minX: number
  minZ: number
  maxX: number
  maxZ: number
  patches: number[][]
  lanes: number[][]
  mesh?: T.Mesh
}
type Berth = {
  x: number
  z: number
  angle: number
  c: number
  s: number
  l: number
  base?: T.Mesh
  strips: { start: number; mesh?: T.Mesh }[]
}

// Index the survey once. A roll out of the market shouldn't have to
// triangulate the port in Tuas, or build bollards 20 km away.
export class Wharves {
  root = new T.Group()
  private docks: Berth[] = []
  private surfaces: Yard[]
  private concrete = new T.MeshBasicMaterial({ vertexColors: true })

  constructor(data: HarbourData) {
    const areas = new Map<number, Yard>()
    const cell = 768
    const area = (x: number, z: number, X: number, Z: number) => {
      const key = Math.floor((x + X) / (2 * cell)) * 1000 + Math.floor((z + Z) / (2 * cell))
      let tile = areas.get(key)
      if (!tile) {
        tile = { minX: x, minZ: z, maxX: X, maxZ: Z, patches: [], lanes: [] }
        areas.set(key, tile)
      } else {
        tile.minX = Math.min(tile.minX, x)
        tile.minZ = Math.min(tile.minZ, z)
        tile.maxX = Math.max(tile.maxX, X)
        tile.maxZ = Math.max(tile.maxZ, Z)
      }
      return tile
    }
    for (const pts of data.yards) {
      let x = Infinity,
        z = Infinity,
        X = -Infinity,
        Z = -Infinity
      for (let i = 0; i < pts.length; i += 2) {
        x = Math.min(x, pts[i])
        z = Math.min(z, pts[i + 1])
        X = Math.max(X, pts[i])
        Z = Math.max(Z, pts[i + 1])
      }
      area(x, z, X, Z).patches.push(pts)
    }
    for (const row of data.rows) {
      const [x, z, h, n] = row
      const a = Math.PI * (0.5 - h / 1800),
        half = n * 6.3 + 2,
        c = Math.abs(Math.cos(a)),
        s = Math.abs(Math.sin(a)),
        dx = half * c + 11.57 * s,
        dz = half * s + 11.57 * c
      area(x / 10 - dx, z / 10 - dz, x / 10 + dx, z / 10 + dz).lanes.push(row)
    }
    this.surfaces = [...areas.values()]
    for (const [x, z, h, len] of data.quays) {
      const angle = Math.PI * (0.5 - h / 1800),
        l = len / 10
      this.docks.push({
        x: x / 10,
        z: z / 10,
        angle,
        c: Math.cos(angle),
        s: Math.sin(angle),
        l,
        strips: Array.from({ length: Math.ceil((l - 4) / 480) }, (_, i) => ({ start: i * 480 })),
      })
    }
  }

  private surface(tile: Yard) {
    const yards = new Art()
    for (const pts of tile.patches) {
      const geo = polygon(pts)
      yards.add(geo, 0xafa99d, 0, -0.045, 0)
      geo.dispose()
    }
    for (const [x, z, h, n] of tile.lanes) {
      // The gaps mark the neighbouring tractor lanes.
      const a = Math.PI * (0.5 - h / 1800)
      yards.ground(0xb9b6ae, x / 10, -0.031, z / 10, n * 12.6 + 4, 23.14, a)
      yards.ground(0x938f89, x / 10, -0.019, z / 10, n * 12.6 + 1, 16.5, a)
    }
    const mesh = new T.Mesh(yards.geo(), this.concrete)
    mesh.name = 'Container terminal'
    this.root.add(mesh)
    return mesh
  }

  private place(art: Art, dock: Berth, name: string) {
    const m = art.mesh(false)
    m.name = name
    m.position.set(dock.x, 0, dock.z)
    m.rotation.y = dock.angle
    this.root.add(m)
    return m
  }

  private quay(dock: Berth) {
    const { l } = dock,
      base = new Art()
    // The survey stores the quay edge with water to starboard.
    base.ground(0xb0aea8, l * 0.5, -0.012, -27, l, 54)
    base.ground(0x908e87, l * 0.5, 0.002, -18, l, 31)
    base.box(0x827971, l * 0.5, -1.27, -0.68, l, 2.86, 1.5)
    for (const d of [3, 33]) {
      base.ground(0x615955, l * 0.5, 0.031, -d, l, 0.65)
      base.ground(0xffedbf, l * 0.5, 0.036, -d - 1, l, 0.18)
    }
    return this.place(base, dock, 'Quay')
  }

  private fittings(dock: Berth, start: number) {
    const detail = new Art()
    // Each strip starts on the same 12 m interval as the whole quay.
    const end = Math.min(dock.l - 1, start + 480)
    for (let u = start + 3; u < end; u += 12) {
      detail.ground(0xffd047, u, 0.041, -2, 5, 0.45)
      detail.ground(0xf5efda, u, 0.042, -8, 5, 0.25)
      detail.ground(0xf5efda, u, 0.042, -26, 5, 0.25)
      detail.box(0x364455, u, -0.54, 0.31, 2.6, 1.87, 0.93)
      detail.box(0xffb011, u, 0.34, -1, 0.89, 0.62, 0.67)
    }
    return this.place(detail, dock, 'Quay fittings')
  }

  update(x: number, z: number, d: number, fog: number) {
    this.root.visible = d < 150 && z > -6800 && z < 9500 && x < 2800
    if (!this.root.visible) return
    for (const t of this.surfaces) {
      const dx = Math.max(0, t.minX - x, x - t.maxX),
        dz = Math.max(0, t.minZ - z, z - t.maxZ)
      const here = dx * dx + dz * dz < fog * fog
      if (here && !t.mesh) t.mesh = this.surface(t)
      if (t.mesh) t.mesh.visible = here
    }
    for (const p of this.docks) {
      // Transform into the same alongshore / cross-shore frame as the art.
      const u = (x - p.x) * p.c - (z - p.z) * p.s,
        v = (x - p.x) * p.s + (z - p.z) * p.c,
        dz = Math.max(0, -54 - v, v - 1),
        dx = Math.max(0, -u, u - p.l)
      const here = dx * dx + dz * dz < fog * fog
      if (here && !p.base) p.base = this.quay(p)
      if (p.base) p.base.visible = here
      for (const strip of p.strips) {
        const du = Math.max(0, strip.start - u, u - Math.min(p.l, strip.start + 480))
        const near = here && d < 55 && du * du + dz * dz < 550 * 550
        if (near && !strip.mesh) strip.mesh = this.fittings(p, strip.start)
        if (strip.mesh) strip.mesh.visible = near
      }
    }
  }
}
