// Compare GPU data against source models, including compaction and slot reuse.
// Run without WebGL. The portable renderer always uses the original objects.
import assert from 'node:assert/strict'
import * as T from 'three'
import { pocketLandmark, landmarks } from './src/landmarks'
import { Pile } from './src/cargo-draw'
import { maxCargo } from './src/cargo'
import { mat, cube, Art, white } from './src/art'
import { model } from './src/props'
import { mulberry } from './src/geo'

const lighter = new Set<string>()
for (const l of landmarks) {
  const item = pocketLandmark(l.name)
  if (!item) continue
  lighter.add(l.name)
  const span = (o: T.Object3D) => new T.Box3().setFromObject(o, true).getSize(new T.Vector3())
  const ratio = span(item).divide(span(l.make()))
  for (const dim of ratio.toArray()) assert(dim >= 0.92 && dim <= 1.08)
  const mesh = item.children[0] as T.Mesh
  assert(mesh.geometry.attributes.position.count / 3 < 2400)
}
assert.deepEqual(
  lighter,
  new Set([
    'Singapore Flyer',
    'ArtScience Museum',
    'Supertree Grove',
    'Jewel Changi Airport',
    'Marina Bay Sands',
    'ION Orchard',
  ]),
)
const pile = new Pile(),
  on: T.Group[] = []
const r = mulberry(9212)
const toy = [0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 13, 16, 17, 22, 23, 24, 27, 42].map((i) => model(i))
const island = new T.MeshBasicMaterial({ color: 0x338899, side: T.DoubleSide })
const tile = new T.MeshBasicMaterial({ transparent: true, opacity: 0.5 })
const a = new Art()
a.box(white, 0, 0.5, 0, 1, 1, 1)
const variant = a.geo().toNonIndexed()
function add(i: number) {
  const original = i % 8 === 2 ? cube : i % 7 === 0 ? variant : toy[Math.floor(r() * toy.length)]
  const material = original === cube ? island : mat
  const obj = new T.Group(),
    inner = new T.Group()
  const m = new T.Mesh(original, material)
  m.position.set(0, 0.41, 0)
  m.rotation.z = 0.67
  inner.rotation.y = r() * 6
  inner.scale.set(1, 0.76, 0.44)
  inner.add(m)
  obj.add(inner)
  // Transparent objects retain their original renderer path.
  const glass = new T.Mesh(cube, tile)
  obj.add(glass)
  obj.position.set(r(), r(), r())
  obj.scale.setScalar(0.2)
  obj.rotation.set(r() * 4, r() * 6, r() * 4)
  obj.visible = i % 11 !== 0
  pile.add(obj)
  assert.equal(glass.layers.mask, 1)
  assert.equal(m.layers.mask, 0)
  on.push(obj)
}
const GPU = new T.Vector3(),
  CPU = new T.Vector3(),
  norm = new T.Vector3()
function check() {
  pile.update()
  const chunks = [...(pile as any).planes, (pile as any).unlit].filter(Boolean)
  const poses = (pile as any).buffer
  let count = 0
  for (const s of chunks) {
    const geo = s.mesh.geometry
    let until = 0
    const idx = geo.index.array
    for (const p of s.parts) {
      assert(on.includes(p.pivot))
      assert(p.start >= until)
      for (let i = until; i < p.start; i++) assert.equal(idx[i], 0)
      const matrix = new T.Matrix4().fromArray(poses, p.slot * 16)
      if (!p.pivot.visible) assert(matrix.elements.every((a) => !a))
      else {
        const source = p.source.geometry
        const last = source.attributes.position.count - 1
        p.pivot.updateMatrixWorld()
        for (const j of [0, last >> 1, last]) {
          CPU.fromBufferAttribute(source.attributes.position, j).applyMatrix4(p.source.matrixWorld)
          GPU.fromBufferAttribute(geo.attributes.position, j + p.base).applyMatrix4(matrix)
          assert(CPU.distanceTo(GPU) < 0.000004)
          assert.equal(geo.attributes.souvenir.getX(j + p.base), p.slot)
          if (geo.attributes.normal) {
            norm
              .fromBufferAttribute(source.attributes.normal, j)
              .applyNormalMatrix(new T.Matrix3().getNormalMatrix(p.transform))
            assert(GPU.fromBufferAttribute(geo.attributes.normal, j + p.base).distanceTo(norm) < 0.009)
          }
        }
        for (const j of [0, p.count - 1, p.count >> 1]) {
          assert.equal(idx[j + p.start], (source.index?.getX(j) ?? j) + p.base)
        }
      }
      until = p.start + p.count
      count++
    }
    assert(until <= geo.drawRange.count)
  }
  assert.equal(count, on.length)
}
for (let i = 0; i < maxCargo; i++) add(i)
check()
for (let j = 0; j < 685; j++) {
  const [gone] = on.splice(Math.floor(r() * on.length), 1)
  pile.drop(gone)
  add(j + maxCargo)
  if (j % 9 === 0) check()
}
for (const item of on.splice(0)) pile.drop(item)
check()
assert(pile.root.children.every((m) => !m.visible))
console.log(
  'Checked nested transforms, normals, indices, pose texture, fallback, 685 replacements and empty pile',
)
