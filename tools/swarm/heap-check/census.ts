/** Counting only. Nothing here keeps a game object alive between samples:
 * the container census holds path strings and numbers, and the render
 * ledger holds weak references plus the numbers captured at first sight. */
import v8 from 'node:v8'
import vm from 'node:vm'
import * as T from 'three'

// No --expose-gc on the command line: `node --import tsx` is enough.
v8.setFlagsFromString('--expose-gc')
const gc: () => void = globalThis.gc ?? vm.runInNewContext('gc')
/** Several full collections, with turns of the event loop in between so
 * FinalizationRegistry callbacks and weak references settle. */
export async function collect() {
  for (let i = 0; i < 4; i++) {
    gc()
    await new Promise((r) => setTimeout(r, 5))
  }
}
/** Live instances of a class, counted by V8 after a collection. */
export const instances = (kind: Function) => v8.queryObjects(kind, { format: 'count' }) as number

/** Sizes of every Map, Set, array and typed array reachable from the roots,
 * keyed by property path. Elements of one container share a path, so a
 * growing collection shows up as one row whatever its length. Samples are
 * stored as numbers against interned paths: tens of thousands of fresh path
 * strings per sample would themselves look like a 4 MB leak. */
export class Containers {
  private ids = new Map<string, number>()
  private paths: string[] = []
  private samples: Float64Array[] = []
  visited = 0
  sample(roots: Record<string, unknown>, limit = 6_000_000) {
    const sizes: number[] = []
    const seen = new Set<object>()
    const stack: [unknown, number][] = Object.entries(roots).map(([k, v]) => [v, this.id(k)])
    const note = (path: number, suffix: string, size: number) => {
      const id = this.id(this.paths[path] + suffix)
      sizes[id] = (sizes[id] ?? 0) + size
      return id
    }
    this.visited = 0
    while (stack.length) {
      const [value, path] = stack.pop()!
      if (value === null || (typeof value !== 'object' && typeof value !== 'function')) continue
      if (seen.has(value)) continue
      seen.add(value)
      if (++this.visited > limit) throw Error('census limit at ' + this.paths[path])
      if (ArrayBuffer.isView(value)) {
        note(path, ' bytes', value.byteLength)
        continue
      }
      if (value instanceof ArrayBuffer || value instanceof WeakMap || value instanceof WeakSet) continue
      if (value instanceof WeakRef || value instanceof Promise) continue
      if (Array.isArray(value)) {
        const id = note(path, '[]', value.length)
        for (const item of value) if (item !== null && typeof item === 'object') stack.push([item, id])
        continue
      }
      if (value instanceof Map) {
        const id = note(path, '{}', value.size)
        for (const [k, v] of value) {
          if (k !== null && typeof k === 'object') stack.push([k, id])
          if (v !== null && typeof v === 'object') stack.push([v, id])
        }
        continue
      }
      if (value instanceof Set) {
        const id = note(path, '()', value.size)
        for (const v of value) if (v !== null && typeof v === 'object') stack.push([v, id])
        continue
      }
      // DOM nodes and native canvases have their own trees and budgets.
      const tag = (value as { constructor?: { name?: string } }).constructor?.name ?? ''
      if (/Element|Canvas|Context2D|^Document|^Window|^Text$|Image/.test(tag)) continue
      let keys: string[]
      try {
        keys = Object.getOwnPropertyNames(value)
      } catch {
        continue
      }
      for (const k of keys) {
        if (k === 'parent' || k === 'prototype') continue
        const d = Object.getOwnPropertyDescriptor(value, k)!
        if (!('value' in d)) continue
        const v = d.value
        if (v !== null && (typeof v === 'object' || typeof v === 'function'))
          stack.push([v, this.id(this.paths[path] + '.' + k)])
      }
    }
    this.samples.push(Float64Array.from({ length: this.paths.length }, (_, i) => sizes[i] ?? 0))
  }
  private id(path: string) {
    let id = this.ids.get(path)
    if (id === undefined) {
      id = this.paths.length
      this.paths.push(path)
      this.ids.set(path, id)
    }
    return id
  }
  /** Rows that never shrink across the samples, end above where they began
   * and were still rising in the second half. `floor` drops containers
   * that move by a handful of entries. */
  growing(floor = 8) {
    const out: { path: string; sizes: number[] }[] = []
    const half = Math.floor(this.samples.length / 2)
    for (let id = 0; id < this.paths.length; id++) {
      const sizes = this.samples.map((s) => s[id] ?? 0)
      const end = sizes.at(-1)!
      if (end - sizes[0] < floor || sizes[half] === end) continue
      if (sizes.some((v, i) => i && v < sizes[i - 1])) continue
      out.push({ path: this.paths[id], sizes })
    }
    return out.sort((a, b) => b.sizes.at(-1)! - b.sizes[0] - (a.sizes.at(-1)! - a.sizes[0]))
  }
}

type Entry = { kind: string; label: string; bytes: number; disposed: boolean; drawn: number; ref: WeakRef<object> }
const bytesOf = (g: T.BufferGeometry) => {
  let n = g.index?.array.byteLength ?? 0
  for (const a of Object.values(g.attributes)) n += (a as T.BufferAttribute).array?.byteLength ?? 0
  return n
}
const pixels = (t: T.Texture) => {
  const i = t.image as { width?: number; height?: number; data?: ArrayBufferView } | undefined
  return i?.data?.byteLength ?? (i?.width ?? 0) * (i?.height ?? 0) * 4
}
const where = (o: T.Object3D) => {
  const names: string[] = []
  for (let p: T.Object3D | null = o; p && names.length < 5; p = p.parent)
    names.push(p.name || p.constructor.name.replace(/^_/, ''))
  return names.reverse().join('>')
}

/** What a WebGL renderer would have uploaded. Three r180 keeps a vertex
 * array, its attribute buffers and a `geometries[id]` entry for every
 * geometry it has drawn until that geometry dispatches `dispose`; textures
 * and compiled materials follow the same rule. An entry that is collected
 * without the event is therefore memory the renderer can never give back. */
export class Ledger {
  private entries = new Map<number, Entry>()
  private ids = new WeakMap<object, number>()
  private next = 0
  private frustum = new T.Frustum()
  private matrix = new T.Matrix4()
  private sphere = new T.Sphere()
  lost: Entry[] = []
  private registry = new FinalizationRegistry<number>((id) => {
    const e = this.entries.get(id)
    if (!e) return
    this.entries.delete(id)
    if (!e.disposed) this.lost.push(e)
  })
  origin?: (o: object) => string | undefined
  private see(o: T.BufferGeometry | T.Material | T.Texture, kind: string, owner: T.Object3D, bytes: number) {
    let id = this.ids.get(o)
    if (id === undefined) {
      id = this.next++
      this.ids.set(o, id)
      const entry: Entry = {
        kind,
        label: this.origin?.(o) ?? where(owner),
        bytes,
        disposed: false,
        drawn: 0,
        ref: new WeakRef(o),
      }
      this.entries.set(id, entry)
      // The listener lives on the object and closes over the entry only.
      o.addEventListener('dispose', () => {
        entry.disposed = true
      })
      this.registry.register(o, id)
    }
    const e = this.entries.get(id)
    if (e) {
      e.drawn++
      e.disposed = false
    }
  }
  /** Same visibility rules as WebGLRenderer.projectObject. */
  draw = (scene: T.Scene, camera: T.PerspectiveCamera) => {
    camera.updateMatrixWorld()
    scene.updateMatrixWorld()
    this.frustum.setFromProjectionMatrix(
      this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    const visit = (o: T.Object3D) => {
      if (!o.visible) return
      const m = o as T.Mesh
      if ((m.isMesh || (o as T.Line).isLine || (o as T.Points).isPoints) && m.geometry && o.layers.test(camera.layers)) {
        let inside = true
        if (o.frustumCulled) {
          const g = m.geometry
          if (!g.boundingSphere) g.computeBoundingSphere()
          this.sphere.copy(g.boundingSphere!).applyMatrix4(o.matrixWorld)
          inside = this.frustum.intersectsSphere(this.sphere)
        }
        if (inside && !((o as T.InstancedMesh).isInstancedMesh && (o as T.InstancedMesh).count === 0)) {
          this.see(m.geometry, 'geometry', o, bytesOf(m.geometry))
          for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
            if (!mat) continue
            this.see(mat, 'material', o, 0)
            for (const v of Object.values(mat))
              if (v instanceof T.Texture) this.see(v, 'texture', o, pixels(v))
          }
        }
      }
      for (const c of o.children) visit(c)
    }
    visit(scene)
  }
  /** Live, undisposed entries the renderer would be holding right now. */
  held() {
    const out = { geometry: 0, material: 0, texture: 0, bytes: 0 }
    for (const e of this.entries.values()) {
      if (e.disposed || !e.ref.deref()) continue
      out[e.kind as 'geometry']++
      out.bytes += e.bytes
    }
    return out
  }
  /** Collected without `dispose`, grouped by where they were first drawn. */
  leaks() {
    const groups = new Map<string, { kind: string; label: string; n: number; bytes: number }>()
    for (const e of this.lost) {
      const key = e.kind + ' ' + e.label
      const g = groups.get(key) ?? { kind: e.kind, label: e.label, n: 0, bytes: 0 }
      g.n++
      g.bytes += e.bytes
      groups.set(key, g)
    }
    return [...groups.values()].sort((a, b) => b.bytes - a.bytes || b.n - a.n)
  }
  totals() {
    const out = { geometry: 0, material: 0, texture: 0, bytes: 0 }
    for (const e of this.lost) {
      out[e.kind as 'geometry']++
      out.bytes += e.bytes
    }
    return out
  }
}

/** Remember the first project frame that touched a geometry or material. */
export function traceOrigins() {
  const origins = new WeakMap<object, string>()
  const frame = () => {
    const lines = (new Error().stack ?? '').split('\n').slice(3)
    const own = lines.find((l) => /\/src\//.test(l) && !/node_modules/.test(l))
    return own?.replace(/^.*\/src\//, 'src/').replace(/\)$/, '')
  }
  const set = T.BufferGeometry.prototype.setAttribute
  T.BufferGeometry.prototype.setAttribute = function (...args) {
    if (!origins.has(this)) {
      const at = frame()
      if (at) origins.set(this, at)
    }
    return set.apply(this, args)
  }
  const values = T.Material.prototype.setValues
  T.Material.prototype.setValues = function (...args) {
    if (!origins.has(this)) {
      const at = frame()
      if (at) origins.set(this, at)
    }
    return values.apply(this, args)
  }
  return (o: object) => origins.get(o)
}
