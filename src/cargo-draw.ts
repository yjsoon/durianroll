import * as T from 'three'
import { mat } from './art'
import { maxCargo } from './cargo'

// Each attachment has its own local pose, contact compression and flight.
// The model under that pivot is static. Upload its vertices once and let
// the vertex shader apply the pivot. No multi-draw extension is required.
const rows = maxCargo + 1
type Chunk = {
  source: T.Mesh
  pivot: T.Object3D
  transform: T.Matrix4
  slot: number
  start: number
  count: number
  base: number
  length: number
}
const point = new T.Vector3(),
  normal = new T.Vector3(),
  inverseT = new T.Matrix3()
const poseShader = `
attribute float souvenir;
uniform highp sampler2D poses;
mat4 cargoPose() {
  int i = int(souvenir);
  return mat4(texelFetch(poses,ivec2(0,i),0),texelFetch(poses,ivec2(1,i),0),
              texelFetch(poses,ivec2(2,i),0),texelFetch(poses,ivec2(3,i),0));
}
`
function dirty(a: T.BufferAttribute, start: number, count: number) {
  if (count <= 0) return
  a.addUpdateRange(start * a.itemSize, count * a.itemSize)
  a.needsUpdate = true
}
export function sheetMaterial(texture: T.DataTexture | null, unlit: boolean) {
  const source = unlit ? new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }) : mat.clone()
  source.onBeforeCompile = (shader) => {
    shader.uniforms.poses = { value: texture }
    shader.vertexShader =
      poseShader +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          '#include <beginnormal_vertex>\nobjectNormal = mat3(cargoPose()) * objectNormal;',
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\ntransformed = (cargoPose() * vec4(transformed, 1.)).xyz;',
        )
  }
  return source
}
class Sheet {
  mesh: T.Mesh
  parts: Chunk[] = []
  private xyz: T.BufferAttribute
  private norm: T.BufferAttribute
  private color: T.BufferAttribute
  private id: T.BufferAttribute
  private indices: T.BufferAttribute
  private vertices = 0
  private offset = 0
  private vacant = 0
  constructor(
    private length: number,
    texture: T.DataTexture,
    unlit: boolean,
  ) {
    const source = sheetMaterial(texture, unlit)
    const geo = new T.BufferGeometry()
    this.xyz = new T.BufferAttribute(new Float32Array(length * 3), 3)
    this.norm = new T.BufferAttribute(new Int8Array(length * 3), 3, true)
    this.color = new T.BufferAttribute(new Uint8Array(length * 3), 3, true)
    this.id = new T.BufferAttribute(new Uint8Array(length), 1)
    const I = length >= 65536 ? Uint32Array : Uint16Array
    this.indices = new T.BufferAttribute(new I(length * 2), 1)
    geo.setAttribute('position', this.xyz)
    if (!unlit) geo.setAttribute('normal', this.norm)
    geo.setAttribute('color', this.color)
    geo.setAttribute('souvenir', this.id)
    geo.setIndex(this.indices)
    for (const a of [this.xyz, this.norm, this.color, this.id, this.indices]) a.setUsage(T.DynamicDrawUsage)
    geo.setDrawRange(0, 0)
    this.mesh = new T.Mesh(geo, source)
    this.mesh.name = unlit ? 'Pile • shores' : 'Pile • toys'
    this.mesh.frustumCulled = false
    this.mesh.matrixAutoUpdate = false
    this.mesh.visible = false
  }
  hasSpace(v: number, n: number) {
    return this.vertices + v <= this.length && this.offset + n <= this.indices.count
  }
  remove(o: T.Object3D) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i]
      if (p.pivot !== o) continue
      // Clear triangles before lending the pose to a different object.
      this.indices.array.fill(0, p.start, p.start + p.count)
      dirty(this.indices, p.start, p.count)
      this.vacant += p.count
      this.parts.splice(i, 1)
    }
    if (!this.parts.length) {
      this.vertices = this.offset = this.vacant = 0
      this.mesh.visible = false
      this.mesh.geometry.setDrawRange(0, 0)
    }
  }
  fits(v: number, n: number) {
    if (this.vacant > this.offset * 0.089 || (!this.hasSpace(v, n) && this.vacant > this.offset * 0.055))
      this.compact()
    return this.hasSpace(v, n)
  }
  // Parts always follow insertion order. Slide live ranges to the
  // left, preserving the baked local coordinates and packed normals.
  private compact() {
    let v = 0,
      i = 0
    let base = -1,
      first = -1
    const attrs = Object.values(this.mesh.geometry.attributes) as T.BufferAttribute[]
    for (const p of this.parts) {
      if (p.start !== i) {
        if (first < 0) {
          base = v
          first = i
        }
        for (const a of attrs) {
          const size = a.itemSize
          a.array.copyWithin(v * size, p.base * size, (p.base + p.length) * size)
        }
        const ids = this.indices.array,
          delta = p.base - v
        for (let j = 0; j < p.count; j++) ids[i + j] = ids[p.start + j] - delta
        p.start = i
        p.base = v
      }
      i += p.count
      v += p.length
    }
    if (first >= 0) {
      for (const a of attrs) dirty(a, base, v - base)
      dirty(this.indices, first, i - first)
    }
    this.vacant = 0
    this.offset = i
    this.vertices = v
    this.mesh.geometry.setDrawRange(0, i)
  }
  add(p: Chunk) {
    this.parts.push(p)
    this.pack(p)
    this.mesh.visible = true
    // The original geometry and material belong to the collection or
    // prop cache. Leave that resource intact and skip its individual draw.
    p.source.layers.disableAll()
  }
  private pack(part: Chunk) {
    const { source: mesh, slot, transform } = part
    const { position: p, color: c, normal: n } = mesh.geometry.attributes
    const { index } = mesh.geometry
    const base = this.vertices
    const material = mesh.material as T.MeshBasicMaterial
    const tint = material.color
    const normalMatrix = inverseT.getNormalMatrix(transform)
    for (let i = 0; i < p.count; i++) {
      const j = base + i
      point.fromBufferAttribute(p, i).applyMatrix4(transform)
      this.xyz.setXYZ(j, point.x, point.y, point.z)
      this.id.setX(j, slot)
      if (n && !material.isMeshBasicMaterial) {
        normal.fromBufferAttribute(n, i).applyNormalMatrix(normalMatrix)
        this.norm.setXYZ(j, normal.x, normal.y, normal.z)
      }
      if (c && material.vertexColors)
        this.color.setXYZ(j, c.getX(i) * tint.r, c.getY(i) * tint.g, c.getZ(i) * tint.b)
      else this.color.setXYZ(j, tint.r, tint.g, tint.b)
    }
    dirty(this.xyz, base, p.count)
    if (!material.isMeshBasicMaterial) dirty(this.norm, base, p.count)
    dirty(this.id, base, p.count)
    dirty(this.color, base, p.count)
    const count = index?.count ?? p.count
    part.base = base
    part.length = p.count
    part.start = this.offset
    part.count = count
    for (let i = 0; i < count; i++) this.indices.array[this.offset + i] = base + (index ? index.array[i] : i)
    dirty(this.indices, this.offset, count)
    this.vertices += p.count
    this.offset += count
    this.mesh.geometry.setDrawRange(0, this.offset)
  }
}

export class Pile {
  readonly root = new T.Group()
  private slots = new Map<T.Object3D, number>()
  private free = Array.from({ length: rows - 1 }, (_, i) => rows - 1 - i)
  private planes: Sheet[] = []
  private unlit?: Sheet
  private buffer = new Float32Array(16 * rows)
  private texture = new T.DataTexture(this.buffer, 4, rows, T.RGBAFormat, T.FloatType)
  constructor(private readonly onSheet?: (sheet: T.Mesh) => void) {
    // A sampled data texture only. There is no floating point render
    // target and no need to request EXT_color_buffer_float.
    this.texture.internalFormat = 'RGBA32F'
    this.root.name = 'Pile'
    this.root.matrixAutoUpdate = false
  }
  drop(obj: T.Object3D) {
    const slot = this.slots.get(obj)
    if (!slot) return
    for (const plane of this.planes) plane.remove(obj)
    this.unlit?.remove(obj)
    this.slots.delete(obj)
    this.free.push(slot)
  }
  add(obj: T.Object3D) {
    if (!this.free.length || this.slots.has(obj)) return
    const slot = this.free.pop()!
    this.slots.set(obj, slot)
    const include = (o: T.Object3D) => {
      if (!(o instanceof T.Mesh) || o instanceof T.InstancedMesh || !o.layers.isEnabled(0)) return
      const m = o.material
      const unlit =
        m.isMeshBasicMaterial && !m.transparent && !m.map && !m.alphaMap && m.side === T.DoubleSide
      if (!(unlit || m === mat)) return
      const geo = o.geometry as T.BufferGeometry
      const v = geo.attributes.position?.count
      if (
        !v ||
        geo.drawRange.start !== 0 ||
        geo.drawRange.count !== Infinity ||
        (!unlit && !geo.attributes.normal)
      )
        return
      const n = geo.index?.count ?? v
      const local = new T.Matrix4()
      for (let p: T.Object3D | null = o; p && p !== obj; p = p.parent) {
        if (p.matrixAutoUpdate) p.updateMatrix()
        local.premultiply(p.matrix)
      }
      if (local.determinant() <= 0) return
      const part = { source: o, pivot: obj, transform: local, slot, start: 0, count: 0, base: 0, length: 0 }
      let sheet = unlit ? this.unlit : this.planes.find((b) => b.fits(v, n))
      if (!sheet) {
        if (v > 62000 || n > 124000) return
        sheet = new Sheet(unlit ? 46100 : 62000, this.texture, unlit)
        if (unlit) this.unlit = sheet
        else this.planes.push(sheet)
        this.onSheet?.(sheet.mesh)
        this.root.add(sheet.mesh)
      }
      if (sheet.fits(v, n)) sheet.add(part)
    }
    for (const child of obj.children) child.traverseVisible(include)
  }
  update() {
    if (!this.slots.size) return
    for (const [o, slot] of this.slots) {
      if (!o.visible || !o.scale.x) this.buffer.fill(0, slot * 16, slot * 16 + 16)
      else {
        o.updateMatrix()
        o.matrix.toArray(this.buffer, slot * 16)
      }
    }
    this.texture.needsUpdate = true
  }
}
