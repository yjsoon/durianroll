import * as T from 'three'
import { TexturePatch } from './texture-patch'
import type { Game } from './game'
import { Art } from './art'
import { standingBox } from './skyline'
import { smooth } from './geo'
import { quality } from './quality'
import { tintInstance } from './instance-storage'
import { Peel } from './swarm/peel-island/peel'
import { routes } from './swarm/peel-island/routes'
import { coarseFrom, fineShare } from './swarm/scale-bridge'
import { Survey, lean, limit, reserve, room, showAt } from './swarm/light-load'

type Grove = [number, number, number, number, number, number]
export type Forest = { canopy: Grove[]; street: Grove[]; coast: Record<string, number[]> }

const crownGeo = () => {
  const a = new Art()
  // Profile of a group of trees. Keep it extremely small, as entire
  // nature reserves fit on the screen during the last crossings.
  const canopy = new T.OctahedronGeometry(0.5)
  const p = canopy.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    p.setXYZ(i, x * 1.19, y < -0.24 ? -0.38 : y, z * 1.11)
  }
  a.add(canopy, 0xffffff, 0, 0.383, 0)
  return a.geo()
}
const streetColours = [0x8dbd2b, 0x97d242, 0x69bb31, 0x98cb41, 0x59a438, 0x65b338, 0x81b345]
const forestColours = [0x146344, 0x268051, 0x72ae30, 0x268542, 0x145c49, 0x50962b, 0x197647]
const roofs = [
  0xe5c796, 0xf6a555, 0xbfa47a, 0xcd6840, 0xfffaed, 0xfce3b3, 0xf8e8c3, 0xf3f2e6, 0x88c2df, 0xc3e6f4,
  0x7bb7d6, 0xe6d9a9, 0x99b3c3, 0xcecdc4, 0xe2be84, 0xde683a,
]
function geometry() {
  const g = standingBox()
  const c: T.Color = new T.Color()
  const values: number[] = []
  const n = g.attributes.normal
  for (let i = 0; i < n.count; i++) {
    if (n.getY(i) > 0.5) c.setRGB(1.18, 1.18, 1.12)
    else if (n.getX(i) < -0.5 || n.getZ(i) < -0.5) c.setRGB(0.81, 0.87, 0.86)
    else c.setRGB(0.42, 0.535, 0.655)
    values.push(c.r, c.g, c.b)
  }
  g.setAttribute('color', new T.Float32BufferAttribute(values, 3))
  return g
}
function batch(geo: T.BufferGeometry, mat: T.Material, count: number) {
  // Storage follows what the view needs, up to the original pool size.
  const result = lean(new T.InstancedMesh(geo, mat, 0), count)
  result.frustumCulled = false
  result.instanceMatrix.setUsage(T.DynamicDrawUsage)
  result.count = 0
  return result
}
function finish(mesh: T.InstancedMesh) {
  mesh.visible = mesh.count > 0
  for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
    if (!attr) continue
    attr.clearUpdateRanges()
    if (mesh.count) attr.addUpdateRange(0, mesh.count * attr.itemSize)
    attr.needsUpdate = true
  }
}
const pigment = new Map<number, T.Color>()
function tone(hex: number) {
  let col = pigment.get(hex)
  if (!col) {
    col = new T.Color(hex)
    pigment.set(hex, col)
  }
  return col
}
const fullView = 5500
const entryScale = smooth(800, fullView, 1600)
function instance(
  mesh: T.InstancedMesh,
  x: number,
  y: number,
  z: number,
  yaw: number,
  w: number,
  h: number,
  b: number,
  c?: number,
) {
  if (!room(mesh)) return
  // Rotation is always about the Y axis. Avoid allocating a transform
  // or composing quaternions for tens of thousands of far-away rooftops.
  const a = Math.cos(yaw),
    s = Math.sin(yaw),
    v = mesh.instanceMatrix.array,
    k = mesh.count * 16
  v[k] = w * a
  v[k + 2] = -w * s
  v[k + 5] = h
  v[k + 8] = b * s
  v[k + 10] = b * a
  v[k + 12] = x
  v[k + 13] = y
  v[k + 14] = z
  if (c !== undefined) tintInstance(mesh, mesh.count, tone(c))
  mesh.count++
}

const groupSize = 64
// Precompiling only needs the shader. Leave the atlas and draw order alone
// until the skyline actually switches to grouped buildings.
export function surveyMaterial(source: T.InstancedMesh, texture: T.Texture | null) {
  const vertices = source.geometry.attributes.position.count
  const material = (source.material as T.Material).clone()
  material.onBeforeCompile = (shader) => {
    shader.uniforms.survey = { value: texture }
    shader.vertexShader = `uniform highp sampler2D survey;\n` + shader.vertexShader.replace(
      'void main() {', `void main() {
      int slot = gl_InstanceID * ${groupSize} + gl_VertexID / ${vertices};
      ivec2 uvSlot = ivec2((slot % 256) * 3, slot / 256);
      vec4 axes = texelFetch(survey, uvSlot, 0);
      vec4 origin = texelFetch(survey, uvSlot + ivec2(1,0), 0);
      vec4 tint = texelFetch(survey, uvSlot + ivec2(2,0), 0);
      if (origin.w == 0.) { gl_Position = vec4(2.,2.,2.,1.); return; }
      mat4 instanceMatrix = mat4(vec4(axes.x,0.,axes.y,0.), vec4(0.,tint.w,0.,0.),
                                 vec4(axes.z,0.,axes.w,0.), origin);
      vec3 instanceColor = tint.rgb;
      #define USE_INSTANCING
      #ifdef USE_COLOR
        #define USE_INSTANCING_COLOR
      #endif
    `)
  }
  return material
}

// A strait view can submit 75,000 instances of just 2–10 triangles each.
// Draw 64 neighbours per WebGL instance. Keep the original slot order,
// geometry and lighting, including the transparent shadows. Lite and the
// pickup ledger still use the individual matrices.
function groupInstances(source: T.InstancedMesh, root: T.Group) {
  const size = groupSize, geo = new T.InstancedBufferGeometry()
  const vertices = source.geometry.attributes.position.count
  for (const [name, attr] of Object.entries(source.geometry.attributes)) {
    const data = new Float32Array(size * attr.array.length)
    for (let i = 0; i < size; i++) data.set(attr.array, i * attr.array.length)
    geo.setAttribute(name, new T.BufferAttribute(data, attr.itemSize))
  }
  const indices = source.geometry.index?.array
  if (indices) {
    const all: number[] = []
    for (let i = 0; i < size; i++) for (const index of indices) all.push(i * vertices + index)
    geo.setIndex(all)
  }
  // Each row holds 256 slots. The unused end of the final group has w=0.
  const height = Math.ceil(limit(source) / 256)
  const data = new Float32Array(256 * height * 12)
  const atlas = new TexturePatch(data, 768, height, T.RGBAFormat, T.FloatType)
  const material = surveyMaterial(source, atlas.texture)
  const mesh = new T.Mesh(geo, material)
  mesh.frustumCulled = false
  mesh.onBeforeRender = (renderer) => atlas.send(renderer)
  root.add(mesh)
  let version = -1, count = 0, previous: T.InstancedBufferAttribute | undefined
  return (enabled: boolean) => {
    mesh.visible = enabled && source.count > 0
    source.visible = !enabled && source.count > 0
    if (!mesh.visible) return
    mesh.scale.copy(source.scale)
    material.opacity = (source.material as T.Material).opacity
    const matrix = source.instanceMatrix, color = source.instanceColor?.array
    // Removing the last slot doesn't dirty any remaining matrix.
    if (previous === matrix && version === matrix.version && count === source.count) return
    previous = matrix
    version = matrix.version
    count = source.count
    geo.instanceCount = Math.ceil(count / size)
    const m = matrix.array
    // Compare while writing and send only the slots that changed. Slots
    // past the count up to the end of the last group clear to zero.
    for (let i = 0, j = 0, k = 0, end = geo.instanceCount * size; i < end; i++, j += 16, k += 12) {
      let c = false
      if (i < count) {
        c = data[k] !== (data[k] = m[j]) || c
        c = data[k + 1] !== (data[k + 1] = m[j + 2]) || c
        c = data[k + 2] !== (data[k + 2] = m[j + 8]) || c
        c = data[k + 3] !== (data[k + 3] = m[j + 10]) || c
        c = data[k + 4] !== (data[k + 4] = m[j + 12]) || c
        c = data[k + 5] !== (data[k + 5] = m[j + 13]) || c
        c = data[k + 6] !== (data[k + 6] = m[j + 14]) || c
        c = data[k + 7] !== (data[k + 7] = 1) || c
        if (color) {
          c = data[k + 8] !== (data[k + 8] = color[i * 3]) || c
          c = data[k + 9] !== (data[k + 9] = color[i * 3 + 1]) || c
          c = data[k + 10] !== (data[k + 10] = color[i * 3 + 2]) || c
        }
        c = data[k + 11] !== (data[k + 11] = m[j + 5]) || c
      } else
        for (let n = k; n < k + 12; n++)
          if (data[n] !== 0) {
            data[n] = 0
            c = true
          }
      if (c) atlas.mark(i >> 8, (i & 255) * 3, (i & 255) * 3 + 2)
    }
  }
}
export class AerialCity {
  root = new T.Group()
  private canopy?: (enabled: boolean) => void
  private buildings?: ((enabled: boolean) => void)[]
  select(webgl: boolean) {
    const enabled = webgl && this.root.visible
    if (enabled && this.trees.count > 4096) this.canopy ??= groupInstances(this.trees, this.root)
    this.canopy?.(enabled)
    if (enabled && this.game.sea)
      this.buildings ??= [this.shade, this.blocks].map((m) => groupInstances(m, this.root))
    if (this.buildings) for (const show of this.buildings) show(enabled && this.game.sea)
  }
  private peel?: Peel
  private roads?: T.Mesh
  coast: Uint8Array
  trees = batch(crownGeo(), new T.MeshLambertMaterial({ vertexColors: true }), 31000)
  blocks = batch(geometry(), new T.MeshBasicMaterial({ vertexColors: true }), 24000)
  shade = batch(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x484851, transparent: true, opacity: 0.31, depthWrite: false }),
    24000,
  )
  lastX = Infinity
  lastZ = Infinity
  lastD = 0
  lastSea = false
  lastIslands = -1
  lastTime = -1
  constructor(
    scene: T.Scene,
    readonly game: Game,
    private source: Forest,
    readonly skyline = new Survey(game).list(),
  ) {
    this.coast = new Uint8Array(game.sky.length)
    for (const [idx, list] of Object.entries(source.coast))
      for (const id of list) this.coast[id] = Number(idx)
    this.root.visible = false
    this.root.add(this.trees, this.shade, this.blocks)
    scene.add(this.root)
  }
  // Switching to sea scale makes city and canopy positions independent
  // of the camera. Only edit the buildings that were collected and the
  // crowns intersecting the new stamps. Rebuild on a new size band.
  private cacheRadius = 0
  private seaScale = -1
  private visited = new Uint8Array(81)
  private islands() {
    this.visited.fill(0)
    for (const island of this.game.islands) if (this.game.taken.has(island.id)) this.visited[island.idx!] = 1
    return this.visited
  }
  private primed = 0
  private roof(i: number, scale: number) {
    const [u, v, , , height, length, depth, angle, style] = this.game.sky[i]
    // Far away, use a minimum legible footprint and lift the relief
    // like a tabletop map. Collision dimensions always remain in metres.
    const w = length * (1 + 0.65 * scale) + 22 + 27 * scale
    const b = depth * (1 + 0.68 * scale) + 16 + 27 * scale
    const h = height * (1.5 + 2.1 * scale) + scale * 36 + 14
    const a = (angle * Math.PI) / 180
    instance(this.blocks, u, h * 0.5, v, a, w, h, b, roofs[style ?? 6])
    instance(this.shade, u + h * 0.39, 1, v + h * 0.236, a, w * 1.31, 1, b * 1.29)
  }
  update(floor: (x: number, z: number) => number) {
    const g = this.game,
      { x, z, visual: d } = g
    this.root.visible = d > showAt && !g.won
    if (!this.root.visible) return
    if (g.sea && g.express && !this.roads) this.root.add((this.roads = routes(g.express)))
    if (this.roads) this.roads.visible = g.sea
    const far = d > coarseFrom()
    const rows = far ? this.source.canopy : this.source.street
    const changed = this.peel?.rows !== rows || this.peel.restored !== g.taken.restored
    if (changed) this.peel = new Peel(g, this.source, rows, this.trees, this.blocks, this.shade)
    const peel = this.peel!
    // These two buffers are idle until sea entry. Stage a small slice
    // at the entry scale without drawing or uploading any of it yet.
    if (!g.sea && d > 1100 && !this.lastSea) {
      reserve(this.blocks, this.shade)
      const end = Math.min(this.primed + 256, this.skyline.length, this.blocks.instanceMatrix.count)
      this.blocks.count = this.shade.count = this.primed
      while (this.primed < end) this.roof(this.skyline[this.primed++], entryScale)
      this.blocks.count = this.shade.count = 0
    }
    const scale = smooth(800, fullView, d)
    const change = Math.hypot(x - this.lastX, z - this.lastZ)
    const reach = Math.max(1010, d * 10.5)
    // A margin beyond the draw range is cheap compared to
    // rebuilding every matrix on each small change of the camera centre.
    if (
      !changed &&
      g.sea &&
      this.lastSea &&
      ((this.seaScale === 1 && scale === 1) ||
        (Math.abs(this.seaScale - scale) < 0.06 && scale < 1 && reach + change < this.cacheRadius))
    )
      return peel.sync(false)
    if (
      !changed &&
      !g.sea &&
      !this.lastSea &&
      g.collectedIslands === this.lastIslands &&
      Math.abs(d - this.lastD) < d * 0.054 &&
      change < Math.max(37, d * 0.124) &&
      (change < Math.min(2, d * 0.013) || g.streetTime - this.lastTime < quality.canopy)
    )
      return peel.sync(false)
    this.lastX = x
    this.lastZ = z
    this.lastD = d
    this.lastSea = g.sea
    this.lastIslands = g.collectedIslands
    this.lastTime = g.streetTime
    const gone = this.islands()
    peel.sync(true)
    this.seaScale = scale
    const window = (this.cacheRadius = g.sea ? (scale === 1 ? 70000 : reach + Math.max(2600, d * 2)) : reach)
    const alive = (i: number) => !(this.coast[i] && gone[this.coast[i]]) && !g.taken.buildings[i]
    this.blocks.count = this.shade.count = 0
    if (g.sea) {
      reserve(this.blocks, this.shade)
      // Apply the current removal mask and window, not the ones on the
      // approach. Compaction only moves left, preserving the unread suffix.
      const prepared = scale === entryScale ? this.primed : 0
      this.primed = 0
      for (let k = 0; k < this.skyline.length; k++) {
        const i = this.skyline[k]
        if (!alive(i)) continue
        const [u, v] = g.sky[i]
        if (Math.abs(u - x) > window || Math.abs(v - z) > window) continue
        const dest = this.blocks.count
        if (dest >= this.blocks.instanceMatrix.count) break
        peel.blocks.record(i, dest)
        if (k >= prepared) this.roof(i, scale)
        else {
          this.blocks.instanceMatrix.array.copyWithin(dest * 16, k * 16, k * 16 + 16)
          this.shade.instanceMatrix.array.copyWithin(dest * 16, k * 16, k * 16 + 16)
          this.blocks.instanceColor!.array.copyWithin(dest * 3, k * 3, k * 3 + 3)
          this.blocks.count++
          this.shade.count++
        }
      }
    }
    finish(this.blocks)
    finish(this.shade)
    const m = this.trees
    m.count = 0
    for (
      let i = Math.max(-29, Math.floor((x - window) / 1024));
      i <= Math.min(27, Math.floor((x + window) / 1024));
      i++
    ) {
      for (
        let j = Math.max(-22, Math.floor((z - window) / 1024));
        j <= Math.min(15, Math.floor((z + window) / 1024));
        j++
      ) {
        const list = peel.cells.get(i * 1000 + j)
        if (!list) continue
        for (const index of list) {
          if (peel.bare[index]) continue
          const row = rows[index],
            u = row[0],
            v = row[1],
            id = row[5]
          if (gone[id] || Math.abs(u - x) > window || Math.abs(v - z) > window) continue
          const w = row[2],
            h = row[3],
            green = row[4]
          const distance = d > 175 ? 0 : Math.hypot(u - x, v - z)
          // Fill the horizon first. Keep grouped crowns outside the playable
          // street until individual trees give way to the aerial survey.
          const horizon = smooth(showAt, 26, d) * smooth(160, 290, distance)
          const fade = Math.max(horizon, smooth(72, 175, d + distance * 0.13)) * (far ? 1 : fineShare(d))
          if (fade < 0.08) continue
          const width =
            w * fade * (far ? (green ? 0.76 : 0.53) : (green ? 0.94 : 0.73)) * (1 + 0.78 * scale)
          const height = (h * (green ? 1.4 : 1.08) + scale * (green ? 92 : 52)) * fade
          const tint = (green ? forestColours : streetColours)[Math.abs(u * 7 + v) % 7]
          if (!room(m)) break
          peel.trees.record(index, m.count)
          instance(m, u, g.sea ? 0 : floor(u, v), v, (v % 22) * 0.14, width, height, width * 0.91, tint)
        }
      }
    }
    finish(m)
  }
}
