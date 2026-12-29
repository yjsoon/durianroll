import * as T from 'three'
import { Art, mat, polygon, cream, teal, white, ink, cube, gem } from './art'
import {
  Game,
  ring,
  bounds,
  type Overview,
  type Chunk,
  type Sky,
  type Item,
  extras,
  opening,
  marketSites,
} from './game'
import { mulberry, inPoly, clamp } from './geo'
import { flats, market, road, world, local, start } from './market'
import { model, smallModel } from './props'
import { Relief } from './relief'
import { landmarks } from './landmarks'
const callbacks = new Map<string, (a: any) => void>()
const failures = new Map<string, number>()
const worker = new Worker(new URL('./load.worker.ts', import.meta.url), { type: 'module' })
worker.onmessage = ({ data: { name, data, error } }) => {
  if (error) {
    const n = (failures.get(name) || 0) + 1
    failures.set(name, n)
    if (n === 3) {
      const notice = document.getElementById('loadtext')
      if (notice) notice.textContent = 'Map download interrupted. Retrying…'
    }
    setTimeout(() => worker.postMessage(name), Math.min(10000, n * 1250))
    return
  }
  callbacks.get(name)?.(data)
  callbacks.delete(name)
}
export const load = <T>(name: string) =>
  new Promise<T>((resolve) => {
    callbacks.set(name, resolve)
    worker.postMessage(name)
  })
const near = (x: number, z: number, x1: number, z1: number, r: number) =>
  Math.abs(x - x1) < r && Math.abs(z - z1) < r
const palette = [0xf0e2c9, 0xfff3db, 0xe6e7de, 0xd6dcd5, 0xeac9af, 0xf7eee0, 0xd2e6e8]
const skyPalette = [0x6695af, 0x7ab0c3, 0x99b6c6, 0x789bb8]
const layers = new Map<number, T.MeshLambertMaterial>()
function facade(style: number) {
  if (layers.has(style)) return layers.get(style)!
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const p = c.getContext('2d')!,
    glass = style === 1,
    shop = style === 2
  const rect = (col: string, x: number, y: number, w: number, h: number) => {
    p.fillStyle = col
    p.fillRect(x, y, w, h)
  }
  rect('#ffffff', 0, 0, 128, 128)
  rect(glass ? '#d1e8f5' : '#63889a', glass ? 2 : 14, glass ? 2 : 17, glass ? 124 : 100, glass ? 119 : 76)
  if (!glass) {
    rect('#3c5967', 14, 17, 100, 12)
    rect('#97b8c1', 15, 66, 98, 26)
    for (let i = 0; i < 4; i++) rect(shop ? '#206f6e' : '#fffdf7', 12 + 33 * i, 17, 5, 78)
    rect('#ffffff', 7, 93, 114, 7)
    rect('#b3babb', 7, 100, 114, 6)
    rect(shop ? '#2a9f93' : '#edb590', 0, 114, 128, 14)
  } else rect('#98b8ce', 3, 5, 123, 14)
  const map = new T.CanvasTexture(c)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 2
  const m = new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide })
  layers.set(style, m)
  return m
}
function architecture(height: number, type: string, id: number, r: number[], x: number, z: number) {
  const g = new T.Group(),
    a = new Art(),
    s = type === 'shophouse' ? 2 : height > 59 && !type.startsWith('hdb') ? 1 : 0
  const h = Math.max(height, 2),
    floors = Math.max(1, Math.round(h / 3.25))
  const flat = r.map((v, i) => v - (i % 2 ? z : x))
  const roof = polygon(flat),
    tint = s === 1 ? skyPalette[id % 4] : palette[id % 7]
  a.add(roof, s === 2 ? 0xd77548 : 0xeee6cf, 0, h, 0)
  roof.dispose()
  const details = new Art(),
    hdb = type.startsWith('hdb')
  const accent = [0x3eaaaa, 0xf1a263, 0xe67b5a, 0x699ec9, 0x7ca95d][id % 5]
  const uvs: number[] = []
  for (let i = 0; i < flat.length; i += 2) {
    const j = (i + 2) % flat.length,
      ax = flat[i],
      az = flat[i + 1],
      bx = flat[j],
      bz = flat[j + 1],
      width = Math.hypot(bx - ax, bz - az)
    const n = Math.max(1, Math.round(width / 3.5))
    const wall = new T.PlaneGeometry(width, h)
    const angle = Math.atan2(az - bz, bx - ax)
    a.add(wall, tint, (ax + bx) / 2, h / 2, (az + bz) / 2, 1, 1, 1, angle)
    wall.dispose()
    if (width > 3.9) {
      const cx = (ax + bx) * 0.5,
        cz = (az + bz) * 0.5
      details.box(s === 2 ? 0xbe4d2e : cream, cx, h - 0.052, cz, width + 0.14, 0.233, 0.49, angle)
      if (hdb) {
        // Painted stair cores, horizontal bands and recessed ground-floor arcades
        details.box(0x55646b, cx, 1.454, cz, width, 2.871, 0.11, angle)
        const count = Math.ceil(width / 5.2)
        for (let j = 0; j <= count; j++)
          details.box(
            cream,
            ax + ((bx - ax) * j) / count,
            1.6,
            az + ((bz - az) * j) / count,
            0.531,
            3.2,
            0.51,
            angle,
          )
        details.box(accent, cx, 3.111, cz, width + 0.24, 0.441, 1.97, angle)
        details.box(accent, ax, h * 0.5, az, 0.55, h, 0.58, angle)
        if (width > 12) {
          for (let k = 3; k < floors; k += 4)
            details.box(white, cx, (k * h) / floors, cz, width, 0.24, 0.619, angle)
          const ux = ax + (bx - ax) * 0.28,
            uz = az + (bz - az) * 0.28
          details.box(accent, ux, h * 0.5 + 1.48, uz, 1.95, h - 2.41, 0.51, angle)
          details.box(white, ux, h + 0.41, uz, 2.29, 0.6, 0.805, angle)
        }
      } else if (s === 2) {
        details.box(accent, cx, 2.93, cz, width, 0.293, 2.088, angle)
        details.box(white, ax, h * 0.5, az, 0.325, h, 0.382, angle)
        details.box(0x315366, cx, 1.41, cz, width - 0.42, 2.68, 0.154, angle)
      } else if (h > 14) {
        details.box(tint, cx, 3.516, cz, width, 0.36, 1.12, angle)
        if (s === 1 && width > 12)
          for (let j = 0; j < 5; j++)
            details.box(
              0xdde7ed,
              ax + ((bx - ax) * j) / 5,
              h * 0.5,
              az + ((bz - az) * j) / 5,
              0.24,
              h,
              0.29,
              angle,
            )
      }
    }
    uvs.push(0, floors, n, floors, 0, 0, n, 0)
  }
  const top = a.p.length / 3 - uvs.length / 2
  if (h > 9 && inPoly(0, 0, ring(flat))) {
    details.box(cream, 0, h + 0.613, 0, 3.88, 1.3, 3.017)
    details.box(0xb5c8c5, 0, h + 1.347, 0, 4.112, 0.19, 3.314)
    if (hdb) details.cyl(0x8fa9b4, 0, h + 2.401, 0, 2.385, 1.974)
  }
  const extras = details.geo()
  a.add(extras, 0xffffff, 0, 0, 0)
  const geo = a.geo()
  const coords = new Float32Array(geo.attributes.position.count * 2)
  coords.set(uvs, top * 2)
  extras.dispose()
  geo.setAttribute('uv', new T.BufferAttribute(coords, 2))
  const m = new T.Mesh(geo, facade(s))
  m.castShadow = true
  m.receiveShadow = true
  g.add(m)
  g.position.set(x, 0, z)
  return g
}
function strip(a: Art, line: number[], w: number, x: number, z: number, bound: number) {
  for (let j = 2; j < line.length; j += 2) {
    const ax = line[j - 2],
      az = line[j - 1],
      dx = line[j] - ax,
      dz = line[j + 1] - az,
      l = Math.hypot(dx, dz),
      u = ax + dx / 2,
      v = az + dz / 2
    if (!near(x, z, u, v, bound + l * 0.5) || l < 0.2) continue
    const ry = Math.atan2(-dz, dx)
    const { f, r } = local(u, v)
    if (f > -16 && f < 98 && r > -3.3 && r < 8 && l < 65) continue
    a.box(0xd2c7ae, u, -0.064, v, l + 1, 0.067, w + 2.36, ry)
    a.box(0x93989c, u, -0.02, v, l + 0.71, 0.036, w, ry)
    if (w >= 5 && near(u, v, x, z, 180)) {
      for (let side of [-1, 1]) {
        const off = side * (w * 0.5 - 0.23)
        a.box(0xffd443, u - (dz / l) * off, 0.002, v + (dx / l) * off, l, 0.004, 0.105, ry)
      }
      for (let d = 1; d < l; d += 6)
        a.box(white, ax + (dx * d) / l, 0.001, az + (dz * d) / l, 2, 0.005, 0.115, ry)
    }
  }
}
function clear(o: T.Object3D) {
  o.traverse((c) => {
    if (c instanceof T.Mesh) c.geometry.dispose()
  })
  o.removeFromParent()
}
function terrain(r: number[], y: number, color: number) {
  const m = new T.Mesh(polygon(r), new T.MeshLambertMaterial({ color, side: T.DoubleSide }))
  m.position.y = y
  m.receiveShadow = true
  return m
}
function skylineBatch() {
  // Repeat the same window module at approximate storey height on the
  // instanced skyline. The roof uses the blank corner of the facade atlas.
  const box = cube.clone(),
    uv = box.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    const roof = Math.abs(box.attributes.normal.getY(i)) > 0.5
    uv.setXY(i, roof ? 0 : uv.getX(i) * 5, roof ? 0 : uv.getY(i) * 6)
  }
  const material = new T.MeshLambertMaterial({ map: facade(0).map })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      `#include <uv_vertex>
    float facadeLength=abs(normal.x)>0.5?length(instanceMatrix[2].xyz):length(instanceMatrix[0].xyz);
    vMapUv*=vec2(max(1.,floor(facadeLength/4.+.5))/5.,max(1.,floor(length(instanceMatrix[1].xyz)/3.3+.5))/6.);
   `,
    )
  }
  return new T.InstancedMesh(box, material, 135000)
}
export class IslandMap {
  relief?: Relief
  chunks = new Map<string, Chunk>()
  pending = new Set<string>()
  terrain = new T.Group()
  layers: T.Mesh[] = []
  land: T.Mesh[] = []
  specials = new Map<string, T.Group>()
  details = new Map<number, T.Group>()
  sample = new T.Object3D()
  horizon = skylineBatch()
  props = new Map<number, T.InstancedMesh>()
  street = road()
  routes?: T.Mesh
  oldx = Infinity
  oldz = Infinity
  oldD = 0
  skyX = Infinity
  skyZ = Infinity
  skyD = 0
  indices = new Map<number, number>()
  next = 0
  dirty = false
  lastX = Infinity
  lastZ = Infinity
  lastD = 0
  propsDirty = false
  startup = opening()
  ready = false
  constructor(
    public scene: T.Scene,
    public game: Game,
    public data: Overview,
    sky: Sky[],
  ) {
    const things = marketSites()
    this.specials.set('market', market())
    this.specials.set('71', flats(71))
    this.specials.set('58', flats(58))
    for (const l of landmarks) {
      const id = 'L' + l.name
      things.push({ id, k: -2, x: l.x, z: l.z, s: l.size, r: l.radius, name: l.name, yaw: 0 })
      const g = l.make()
      g.position.set(l.x, 0, l.z)
      this.specials.set(id, g)
    }
    game.configure(data, sky, things)
    scene.add(this.street, this.terrain, this.horizon, ...this.specials.values())
    this.horizon.count = 0
    this.horizon.frustumCulled = false
    for (let i = 0; i < data.land.length; i++) {
      const m = terrain(data.land[i], -0.114, 0xaed673)
      this.land.push(m)
      this.terrain.add(m)
    }
    for (const [rs, y, c] of [
      [data.green, -0.09, 0x70c368],
      [data.water, -0.072, 0x4ecad6],
    ] as const) {
      const a = new Art()
      for (const r of rs) {
        const p = polygon(r)
        a.add(p, c, 0, y, 0)
        p.dispose()
      }
      const layer = a.mesh(false)
      this.layers.push(layer)
      this.terrain.add(layer)
    }
    const sea = new T.Mesh(
      new T.PlaneGeometry(300000, 300000),
      new T.MeshBasicMaterial({ color: 0x39bed2 }),
    )
    sea.rotation.x = -Math.PI / 2
    sea.position.y = -15
    scene.add(sea)
  }
  async request(key: string) {
    if (this.pending.has(key) || this.chunks.has(key) || !this.data.chunks.includes(key)) return
    this.pending.add(key)
    const c = await load<Chunk>(key)
    this.chunks.set(key, c)
    this.pending.delete(key)
    this.dirty = true
    this.game.passages.add(c.r)
    for (const [h, f, n, r, i] of c.b) {
      this.game.footprints.set(i, ring(r))
      this.game.names.set(
        i,
        n ||
          (f.startsWith('hdb')
            ? 'HDB block'
            : f === 'shophouse'
              ? 'Shophouse'
              : h > 35
                ? 'Tower block'
                : 'Building'),
      )
    }
  }
  async init() {
    load<{ h: number[][] }>('relief').then((data) => {
      this.relief = new Relief(data.h)
      this.scene.add(this.relief.mesh)
    })
    await Promise.all([this.request('-2_0'), this.request('-2_-1')])
    this.update(0)
    this.ready = true
  }
  async jump(x: number, z: number) {
    const g = this.game
    const key = Math.floor(x / 2048) + '_' + Math.floor(z / 2048)
    await this.request(key)
    let best = Infinity,
      bx = x,
      bz = z
    if (g.d < 10)
      for (const [, , p] of this.chunks.get(key)?.r || []) {
        for (let i = 2; i < p.length; i += 2) {
          const u = (p[i - 2] + p[i]) / 2,
            v = (p[i - 1] + p[i + 1]) / 2,
            d = Math.hypot(x - u, z - v)
          if (d < best) {
            best = d
            bx = u
            bz = v
          }
        }
      }
    g.x = x === start.x ? x : bx
    g.z = z === start.z ? z : bz
    g.vx = g.vz = 0
    this.dirty = true
    this.update(0)
  }
  update(t: number) {
    const g = this.game,
      { x, z } = g,
      d = g.visual
    this.relief?.setScale(d, g.sea)
    for (const [id, b] of this.specials) b.position.y = this.relief?.at(b.position.x, b.position.z) || 0
    this.street.visible = near(x, z, start.x, start.z, Math.max(680, d * 9)) && d < 310
    for (const s of g.special)
      this.specials.get(s.id)!.visible =
        !g.taken.has(s.id) && near(x, z, s.x, s.z, Math.max(1500, d * 12)) && !g.sea
    for (const a of g.islands) this.land[a.idx!].visible = !g.taken.has(a.id)
    for (const [i, b] of this.details)
      if (g.taken.has('b' + i)) {
        clear(b)
        this.details.delete(i)
      }
    if (g.sea) {
      this.horizon.visible = false
      this.terrain.visible = !g.won
      this.land[18].visible = !g.taken.has('i17')
      for (const l of this.layers) l.visible = false
    }
    this.terrain.scale.y = Math.max(1, d * 0.02)
    if (this.propsDirty) {
      this.propsDirty = false
      this.updateProps()
    }
    if (
      !this.dirty &&
      Math.hypot(x - this.lastX, z - this.lastZ) < Math.max(5, d * 0.61) &&
      Math.abs(d - this.lastD) < d * 0.14 &&
      this.next > t
    )
      return
    this.lastX = x
    this.lastZ = z
    this.lastD = d
    this.next = t + 60
    this.dirty = false
    if (d < 250) {
      const r = Math.max(360, d * 5)
      for (let i = Math.floor((x - r) / 2048); i <= Math.floor((x + r) / 2048); i++)
        for (let j = Math.floor((z - r) / 2048); j <= Math.floor((z + r) / 2048); j++)
          void this.request(i + '_' + j)
    }
    const chunks = [...this.chunks.entries()]
      .filter(([k]) => {
        const [i, j] = k.split('_').map(Number)
        return near(x, z, i * 2048 + 1024, j * 2048 + 1024, 2050)
      })
      .map(([, v]) => v)
    if (d < 150) g.items = this.startup.concat(extras(x, z, d, chunks))
    else g.items = []
    this.updateProps()
    const distance = Math.hypot(x - this.oldx, z - this.oldz)
    if (
      !this.routes ||
      distance > Math.max(100, d * 3) ||
      Math.abs(d - this.oldD) > d * 0.32 ||
      this.chunks.size !== this.routes.userData.version
    ) {
      this.oldx = x
      this.oldz = z
      this.oldD = d
      if (this.routes) clear(this.routes)
      const a = new Art()
      if (d < 145)
        for (const chunk of chunks)
          for (const [w, , line] of chunk.r) strip(a, line, w, x, z, Math.max(260, d * 5))
      this.routes = a.mesh(false)
      this.routes.userData.version = this.chunks.size
      this.scene.add(this.routes)
    }
    if (g.sea) {
      for (const m of this.details.values()) m.visible = false
    } else if (
      Math.hypot(x - this.skyX, z - this.skyZ) > Math.max(36, d * 0.65) ||
      Math.abs(d - this.skyD) > d * 0.12
    ) {
      this.skyline(chunks)
      this.skyX = x
      this.skyZ = z
      this.skyD = d
      this.horizon.userData.last = g.count
    }
  }
  skyline(chunks: Chunk[]) {
    const g = this.game,
      { x, z } = g,
      d = g.visual,
      focus = d < 40 ? 175 : 0
    for (const [i, b] of this.details)
      if (!focus || !near(x, z, b.position.x, b.position.z, focus + 40)) {
        clear(b)
        this.details.delete(i)
      }
    if (focus)
      for (const chunk of chunks)
        for (const [h, f, , r, id] of chunk.b) {
          const [u, v] = g.sky[id]
          if (
            id === 57235 ||
            id === 57247 ||
            this.details.has(id) ||
            !near(x, z, u, v, focus) ||
            g.taken.has('b' + id)
          )
            continue
          const b = architecture(h, f, id, r, u, v)
          this.scene.add(b)
          this.details.set(id, b)
        }
    const m = this.horizon,
      ob = this.sample,
      col = new T.Color()
    let count = 0
    this.indices.clear()
    ob.rotation.set(0, 0, 0)
    g.nearby(x, z, Math.max(860, d * 9), (i) => {
      if (this.details.has(i) || g.taken.has('b' + i)) return
      const [u, v, w, b, h, width, depth, angle] = g.sky[i]
      if (d > 350 && Math.max(w, b, h) < 0.026 * d && Math.hypot(x - u, z - v) > d * 3) return
      const ground = this.relief?.at(u, v) || 0
      ob.rotation.y = (angle * Math.PI) / 180
      ob.position.set(u, h * 0.5 + ground * 0.5, v)
      ob.scale.set(width, h + ground, depth)
      ob.updateMatrix()
      this.indices.set(i, count)
      m.setMatrixAt(count, ob.matrix)
      m.setColorAt(count++, col.set(h > 60 ? skyPalette[i % 4] : palette[i % 7]))
    })
    m.count = count
    m.instanceMatrix.clearUpdateRanges()
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }
  removeBuilding(i: number) {
    const index = this.indices.get(i)
    if (index === undefined) return
    this.horizon.setMatrixAt(index, new T.Matrix4().makeScale(0, 0, 0))
    this.horizon.instanceMatrix.addUpdateRange(index * 16, 16)
    this.horizon.instanceMatrix.needsUpdate = true
  }
  blobs = new T.InstancedMesh(
    new T.CircleGeometry(0.5, 12).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x253443, transparent: true, opacity: 0.235, depthWrite: false }),
    1600,
  )
  updateProps() {
    const blobs = this.blobs
    if (!blobs.parent) {
      blobs.frustumCulled = false
      this.scene.add(blobs)
    }
    blobs.count = 0
    const g = this.game,
      d = g.visual,
      ob = this.sample
    for (const m of this.props.values()) m.count = 0
    for (const s of g.items) {
      if (
        (s.s < 0.6 && Math.hypot(g.x - s.x, g.z - s.z) > Math.max(12, d * 4) && s.id.startsWith('a')) ||
        s.s < d * 0.02 ||
        !near(g.x, g.z, s.x, s.z, Math.max(s.s > 2 ? 145 : s.s > 0.39 ? 42 : 18, d * 7)) ||
        g.taken.has(s.id)
      )
        continue
      const coarse =
        Math.max(Math.abs(s.x - g.x), Math.abs(s.z - g.z), d * 2) >
        Math.max(s.s * ([17, 18].includes(s.k) ? 5 : [13, 15, 16, 19, 21].includes(s.k) ? 7 : 18), 9)
      const key = s.k + (coarse ? 100 : 0)
      let m = this.props.get(key)
      if (!m) {
        m = new T.InstancedMesh(coarse ? smallModel(s.k) : model(s.k), mat, 2600)
        m.count = 0
        m.castShadow = !coarse
        m.receiveShadow = true
        m.frustumCulled = false
        this.scene.add(m)
        this.props.set(key, m)
      }
      if (m.count >= 2600) continue
      const { r, f } = local(s.x, s.z)
      const pavement = f > -16 && f < 100 && ((r < -3.53 && r > -7.55) || (r > 8 && r < 11.7))
      const verge = f > -6 && f < 100 && r > 1.25 && r < 3.25
      const floor = verge ? 0.224 : pavement ? 0.066 : 0.03
      ob.position.set(s.x, floor, s.z)
      ob.rotation.set(0, s.yaw, 0)
      ob.scale.setScalar(s.s)
      ob.updateMatrix()
      m.setMatrixAt(m.count++, ob.matrix)
      if (!coarse && blobs.count < 1600 && d < 95) {
        const vehicle = [13, 15, 16, 19, 21].includes(s.k),
          shade = [17, 18].includes(s.k)
        ob.position.set(
          s.x + s.s * (shade ? 0.205 : 0.08),
          floor + 0.002,
          s.z + s.s * (shade ? 0.105 : 0.041),
        )
        ob.scale.set(
          s.s * (vehicle ? 1.15 : shade ? 0.79 : 1.02),
          1,
          s.s * (vehicle ? 0.53 : shade ? 0.621 : 0.77),
        )
        ob.updateMatrix()
        blobs.setMatrixAt(blobs.count++, ob.matrix)
      }
    }
    blobs.instanceMatrix.needsUpdate = true
    blobs.visible = blobs.count > 0
    for (const m of this.props.values()) {
      m.instanceMatrix.needsUpdate = true
      m.visible = !!m.count
    }
  }
}
