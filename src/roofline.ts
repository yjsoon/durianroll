import * as T from 'three'
import type { Game } from './game'
import type { RoofData } from './roof-data'
import { BlockPainter, type BlockMesh } from './roof-model'
import { facadeAtlas } from './skyline'
import { cbd } from './cbd'
import { malls } from './malls'
import { ways } from './wayfinding'
import { smooth } from './geo'

type Slot = {
  id: number
  block: BlockMesh
  sphere: T.Sphere
  start: number
  count: number
  visible: boolean
  offset: number
}

// A short-lived ring of survey silhouettes between street architecture and
// the distant boxes. Storage and cold generation are capped independently.
// Each block occupies one span in the same mesh and can disappear immediately.
const maxVertices = 86000
const maxIndices = 180000
const update = (attr: T.BufferAttribute, start: number, length: number) => {
  if (length === 0) return
  if (attr.updateRanges.length === 0) attr.addUpdateRange(start, length)
  else {
    const r = attr.updateRanges[0]
    const end = Math.max(start + length, r.start + r.count)
    r.start = Math.min(start, r.start)
    r.count = end - r.start
  }
  attr.needsUpdate = true
}

export class Roofline {
  private readonly painter = new BlockPainter()
  private readonly positions = new T.BufferAttribute(new Float32Array(maxVertices * 3), 3).setUsage(
    T.DynamicDrawUsage,
  )
  private readonly normals = new T.BufferAttribute(new Int8Array(maxVertices * 3), 3, true).setUsage(
    T.DynamicDrawUsage,
  )
  private readonly colors = new T.BufferAttribute(new Uint8Array(maxVertices * 3), 3, true).setUsage(
    T.DynamicDrawUsage,
  )
  private readonly uvs = new T.BufferAttribute(new Float32Array(maxVertices * 2), 2).setUsage(
    T.DynamicDrawUsage,
  )
  private readonly source = new Uint32Array(maxIndices)
  private readonly indices = new T.BufferAttribute(new Uint32Array(maxIndices), 1).setUsage(
    T.DynamicDrawUsage,
  )
  private readonly geometry = new T.BufferGeometry()
  // Three r180 remembers the shadow pass under the following frame's
  // number. Toggling off that pass after a jump can otherwise leave new
  // indices reading old positions for one frame. Separate binding state,
  // shared vertex buffers. There is still only one building draw.
  private readonly shadowGeometry = new T.BufferGeometry()
  readonly mesh = new T.Mesh(
    this.geometry,
    new T.MeshLambertMaterial({ map: facadeAtlas(), vertexColors: true }),
  )
  // The atlas is unlit. Project the same front faces towards the
  // ground once shadows stop reaching it. No extra geometry, no second
  // texture or shadow map. Match the sun direction in View.draw.
  readonly shade = new T.Mesh(
    this.geometry,
    new T.MeshBasicMaterial({
      color: 0x344960,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -0.3,
      polygonOffsetUnits: -2,
    }),
  )
  private blocks = new Map<number, Slot>()
  private queue: number[] = []
  private cursor = 0
  private vertices = 0
  private count = 0
  private changed = false
  private camera = new T.Matrix4()
  private frustum = new T.Frustum()
  private roofs?: RoofData
  private game?: Game
  private housing?: Game['housing']
  private terrain = (x: number, z: number) => 0
  constructor() {
    this.geometry.setAttribute('position', this.positions)
    this.geometry.setAttribute('normal', this.normals)
    this.geometry.setAttribute('color', this.colors)
    this.geometry.setAttribute('uv', this.uvs)
    this.geometry.setIndex(this.indices)
    this.geometry.setDrawRange(0, 0)
    this.geometry.boundingSphere = new T.Sphere(new T.Vector3(), 2200)
    for (const [key, attribute] of Object.entries(this.geometry.attributes))
      this.shadowGeometry.setAttribute(key, attribute)
    this.shadowGeometry.setIndex(this.indices)
    this.shadowGeometry.boundingSphere = this.geometry.boundingSphere
    this.shadowGeometry.drawRange = this.geometry.drawRange
    this.mesh.frustumCulled = false
    this.mesh.receiveShadow = true
    this.mesh.visible = false
    this.mesh.name = 'Neighbourhood buildings'
    this.shade.name = 'Neighbourhood shadows'
    this.shade.frustumCulled = false
    this.shade.visible = false
    this.shade.renderOrder = -1
    this.shade.material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        vec3 transformed=vec3(position.x+position.y*.47727,.057,position.z+position.y*.25568);
      `,
      )
    }
  }

  owns(i: number) {
    return this.blocks.has(i)
  }
  get waiting() {
    return this.cursor < this.queue.length
  }
  get size() {
    return this.blocks.size
  }

  private add(id: number, block: BlockMesh) {
    const [x, z, w, d, h] = this.game!.sky[id]
    const floor = this.terrain(x, z)
    const start = this.count,
      first = this.vertices
    const { p, n, c, uv, index } = block
    if (first + p.length / 3 > maxVertices || start + index.length > maxIndices) return false
    this.positions.array.set(p, first * 3)
    if (floor > 0.001) {
      const dst = this.positions.array
      for (let j = first * 3 + 1; j < first * 3 + p.length; j += 3) if (dst[j] > 0) dst[j] += floor
    }
    this.normals.array.set(n, first * 3)
    this.colors.array.set(c, first * 3)
    this.uvs.array.set(uv, first * 2)
    for (let i = 0; i < index.length; i++) this.source[start + i] = index[i] + first
    const sphere = new T.Sphere(
      new T.Vector3(x, (h + floor) * 0.5, z),
      0.5 * Math.sqrt(w * w + d * d + (h + floor) ** 2) + 10,
    )
    this.blocks.set(id, { id, block, sphere, start, count: index.length, visible: false, offset: -1 })
    this.vertices += p.length / 3
    this.count += index.length
    return true
  }
  private flush(first: number) {
    const count = this.vertices - first
    if (!count) return
    // LiteRenderer only transforms the populated prefix of this pool.
    this.geometry.userData.positionLength = this.shadowGeometry.userData.positionLength = this.vertices * 3
    update(this.positions, first * 3, count * 3)
    update(this.normals, first * 3, count * 3)
    update(this.colors, first * 3, count * 3)
    update(this.uvs, first * 2, count * 2)
    this.changed = true
  }

  // Reuse only the last neighbourhood. A jump to a new district releases
  // every old facade, including the cached arrays of blocks no longer seen.
  prepare(
    g: Game,
    details: Map<number, T.Group>,
    roofs: RoofData | undefined,
    floor: (x: number, z: number) => number,
    inside: boolean,
  ) {
    const previous = this.blocks
    this.blocks = new Map()
    this.queue.length = 0
    this.cursor = this.count = this.vertices = 0
    this.mesh.visible = false
    this.geometry.setDrawRange(0, 0)
    this.changed = true
    const d = g.visual
    if (inside || g.sea || d > 234) return
    const reuse = roofs === this.roofs && g.housing === this.housing
    this.game = g
    this.housing = g.housing
    this.roofs = roofs
    this.terrain = floor
    const x = g.x,
      z = g.z
    this.geometry.boundingSphere!.center.set(x, 0, z)
    const range = Math.min(880, Math.max(480, 340 + d * 3.85))
    const near: { id: number; cost: number }[] = []
    g.nearby(x, z, range, (id) => {
      if (g.taken.buildings[id] || details.has(id) || !g.footprints.has(id) || cbd.has(id) || malls.has(id))
        return
      const [u, v, w, len, h, , , , style = 0] = g.sky[id]
      const extent = Math.max(w, len, h)
      const deltaX = Math.max(0, Math.abs(x - u) - w * 0.5),
        deltaZ = Math.max(0, Math.abs(z - v) - len * 0.5)
      const small = style === 15 || (style >= 1 && style <= 3)
      const reach = small ? Math.min(460, range) : range
      const distance = deltaX * deltaX + deltaZ * deltaZ
      if (distance > reach * reach || extent < Math.max(6, d * 0.083)) return
      // Mapped offices and housing need their wings beyond the radius
      // where a two-storey house already projects to a few pixels.
      const cost = (distance + 400) / (1 + Math.min(1.25, h * 0.013) + (style === 7 ? 0.52 : 0))
      near.push({ id, cost })
    })
    near.sort((a, b) => a.cost - b.cost)
    let estimate = 0
    for (const { id } of near) {
      const known = reuse ? previous.get(id)?.block : undefined
      if (known) {
        if (!this.add(id, known)) break
        estimate += known.p.length / 3
      } else {
        this.queue.push(id)
        const k = g.sky[id][8] ?? 0
        estimate +=
          g.footprints.get(id)!.length * 5 +
          (k === 15 || (k >= 1 && k <= 3) ? 12 : k >= 4 && k <= 6 ? 196 : 120)
      }
      if (estimate > maxVertices * 0.98) break
    }
    this.flush(0)
  }

  // A usable box is kept until the last triangle of its replacement is
  // ready. Bound both cold model count and variable-complexity footprint work.
  paint(hide: (id: number) => void) {
    if (!this.waiting) return
    const g = this.game!,
      first = this.vertices
    const max = g.moving ? 3700 : 8400
    const stop = Math.min(this.queue.length, this.cursor + (g.moving ? 48 : 128))
    while (this.cursor < stop && this.vertices - first < max) {
      const id = this.queue[this.cursor++]
      const outline = g.footprints.get(id)
      if (!outline || g.taken.buildings[id]) continue
      const [wall, cap] = ways.finishes[id] ?? []
      const hue = this.roofs?.colour[id] ?? -1
      const block = this.painter.paint(
        id,
        g.sky[id],
        outline,
        g.housing?.byIndex.get(id),
        g.rows?.tint[id],
        this.roofs?.flags[id],
        hue >= 0 ? hue : (cap ?? -1),
        wall ?? -1,
      )
      if (!block) continue
      if (!this.add(id, block)) {
        this.cursor = this.queue.length
        break
      }
      hide(id)
    }
    this.flush(first)
  }

  remove(id: number) {
    const slot = this.blocks.get(id)
    if (!slot) return
    this.blocks.delete(id)
    if (slot.offset >= 0) {
      this.indices.array.fill(0, slot.offset, slot.offset + slot.count)
      update(this.indices, slot.offset, slot.count)
    }
    this.changed = true
  }

  select(cam: T.PerspectiveCamera, shadows: boolean, gpu: boolean) {
    this.shade.visible = false
    const g = this.game
    if (!g || g.sea || !this.blocks.size) {
      this.mesh.visible = false
      return
    }
    cam.updateMatrixWorld()
    const d = g.visual
    this.mesh.castShadow = shadows && d > 10 && d <= 56
    this.shade.material.opacity = 0.3 * smooth(48, 65, d) * (1 - smooth(128, 150, d))
    this.shade.visible = gpu && this.shade.material.opacity > 0 && !this.mesh.castShadow
    this.mesh.geometry = this.mesh.castShadow ? this.shadowGeometry : this.geometry
    this.frustum.setFromProjectionMatrix(
      this.camera.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    )
    for (const slot of this.blocks.values()) {
      if (g.taken.buildings[slot.id]) {
        this.remove(slot.id)
        continue
      }
      const { sphere } = slot
      let on = this.frustum.intersectsSphere(sphere)
      if (!on && (this.mesh.castShadow || this.shade.visible)) {
        const { x, y, z } = sphere.center
        sphere.center.set(x + y * 0.47727, 0, z + y * 0.25568)
        sphere.radius *= 1.15
        on = this.frustum.intersectsSphere(sphere)
        sphere.radius /= 1.15
        sphere.center.set(x, y, z)
      }
      if (on !== slot.visible) {
        slot.visible = on
        this.changed = true
      }
    }
    if (!this.changed) return
    this.changed = false
    let end = 0
    for (const slot of this.blocks.values()) {
      if (slot.visible) {
        slot.offset = end
        this.indices.array.set(this.source.subarray(slot.start, slot.start + slot.count), end)
        end += slot.count
      } else slot.offset = -1
    }
    this.geometry.setDrawRange(0, end)
    this.mesh.visible = end !== 0
    update(this.indices, 0, end)
  }
}
