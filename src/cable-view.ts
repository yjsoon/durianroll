import * as T from 'three'
import { Batch } from './landmarks'
import { gondolaModel } from './cable-sites'
import { cableLines, connected, hang, spot, type Line } from './ropeway'
import type { Game } from './game'

function wires(line: Line, i: number, hills: boolean) {
  const a = line.stops[i],
    b = line.stops[i + 1]
  const samples = [a.s]
  if (a.level) samples.push(a.s + a.level)
  const gap = b.s - a.s - a.level - b.level
  const count = Math.ceil(gap / (hills ? 9 : 23))
  for (let j = 1; j <= count; j++) samples.push(a.s + a.level + (gap * j) / count)
  if (b.level) samples.push(b.s)
  const shape = new Batch()
  for (const lane of [-line.half, line.half]) {
    let last = spot(line, a.s, lane, hills, i)
    for (let j = 1; j < samples.length; j++) {
      const end = spot(line, samples[j], lane, hills, i)
      shape.rod(
        [last.x, last.y, last.z],
        [end.x, end.y, end.z],
        hills ? 0.127 : 0.084,
        hills ? 0x233551 : 0x364456,
        hills ? 6 : 4,
      )
      if (hills) {
        shape.rod(
          [last.x, last.y + 0.089, last.z],
          [end.x, end.y + 0.089, end.z],
          0.064,
          lane < 0 ? 0xffdd65 : 0x60f4ed,
          4,
        )
      }
      last = end
    }
  }
  const mesh = shape.build('Span ' + i).children[0] as T.Mesh
  const pos = mesh.geometry.getAttribute('position') as T.BufferAttribute
  const old = new Float32Array(pos.array)
  let low = 0,
    high = 0
  function lift(y: number, z: number) {
    if (low === y && high === z) return
    low = y
    high = z
    for (let j = 0; j < pos.count; j++) {
      const f = ((pos.getX(j) - a.x) * (b.x - a.x) + (pos.getZ(j) - a.z) * (b.z - a.z)) / (b.s - a.s) ** 2
      pos.setY(j, old[j * 3 + 1] + y + (z - y) * f)
    }
    pos.needsUpdate = true
    mesh.geometry.computeBoundingSphere()
  }
  mesh.castShadow = mesh.receiveShadow = false
  return { mesh, lift }
}
const colours = [0xffd326, 0xe83851, 0x08bed1, 0x9ee533, 0xfa6b33]
export class CableView {
  readonly root = new T.Group()
  private spans: ReturnType<typeof wires>[][]
  private models = new Map<number, T.InstancedMesh>()
  private dummy = new T.Object3D()
  private hills = false
  constructor(high = false) {
    this.hills = high
    this.spans = cableLines.map((line) => line.stops.slice(1).map((_, i) => wires(line, i, high)))
    this.root.name = 'Singapore Cable Car'
    for (const spans of this.spans) for (const s of spans) this.root.add(s.mesh)
  }
  private model(id: number) {
    let m = this.models.get(id)
    if (!m) {
      const full = id >= 10,
        variant = id % 10
      const model = gondolaModel(
        variant === 5 ? 1 : variant === 3 || variant === 4 ? 2 : 0,
        !full,
        colours[variant],
      )
      const mesh = model.children[0] as T.Mesh
      m = new T.InstancedMesh(mesh.geometry, mesh.material, 132)
      m.frustumCulled = false
      m.name = model.name
      m.instanceMatrix.setUsage(T.DynamicDrawUsage)
      this.models.set(id, m)
      this.root.add(m)
    }
    return m
  }
  update(g: Game, floor?: (x: number, z: number) => number) {
    for (const m of this.models.values()) m.count = 0
    const elevated = !!floor && g.d > 150
    const { x, z, taken } = g
    for (let i = 0; i < cableLines.length; i++) {
      const line = cableLines[i]
      const spans = this.spans[i]
      for (const [j, s] of spans.entries()) {
        const a = line.stops[j],
          b = line.stops[j + 1]
        s.mesh.visible = connected(line, j, taken)
        if (s.mesh.visible && floor) s.lift(elevated ? floor(a.x, a.z) : 0, elevated ? floor(b.x, b.z) : 0)
      }
      const radius = this.hills ? 685 : g.d < 120 ? 758 : 1280
      for (const [j, car] of g.cables!.run(i, g.streetTime, this.hills, taken).entries()) {
        if (taken.has(car.id) || !spans[car.span].mesh.visible) continue
        const d2 = (x - car.x) ** 2 + (z - car.z) ** 2
        if (d2 > radius * radius) continue
        const type = car.idx === 1 ? 5 : car.idx === 2 ? 3 + (j % 2) : j % 3
        const m = this.model(type + (d2 < 122 ** 2 && g.d < 100 ? 10 : 0))
        const scale = car.scale
        const obj = this.dummy
        let lift = 0
        if (elevated) {
          const a = line.stops[car.span],
            b = line.stops[car.span + 1]
          const f = ((car.x - a.x) * (b.x - a.x) + (car.z - a.z) * (b.z - a.z)) / (b.s - a.s) ** 2
          lift = (1 - f) * floor!(a.x, a.z) + f * floor!(b.x, b.z)
        }
        obj.scale.setScalar(scale)
        obj.rotation.set(0, -car.yaw, car.lean, 'YXZ')
        obj.position.set(car.x, car.lift + lift + (1 - scale) * hang, car.z)
        obj.updateMatrix()
        m.setMatrixAt(m.count++, obj.matrix)
      }
    }
    for (const m of this.models.values()) {
      m.visible = m.count > 0
      if (m.visible) m.instanceMatrix.needsUpdate = true
    }
  }
}
