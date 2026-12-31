import assert from 'node:assert/strict'
import * as T from 'three'
import { mat } from '../../../src/art'
import { lamps, pitch } from '../../../src/swarm/lamp-posts'

type Part = T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
const budget = { near: { triangles: 560, bytes: 36 * 1024 }, far: { triangles: 90, bytes: 8 * 1024 } }

for (const far of [false, true]) {
  const name = far ? 'far' : 'near'
  const group = lamps(far)
  assert(group instanceof T.Group)
  assert.equal(group.children.length, 2, `${name}: two draws per bay`)
  const [steel, glow] = group.children as Part[]
  const again = lamps(far)
  assert.notEqual(again, group)
  group.children.forEach((o, i) => {
    const part = o as Part,
      twin = again.children[i] as Part
    assert(part.geometry === twin.geometry && part.material === twin.material, `${name}: shared for instancing`)
    // An instancing parent copies only geometry, so nothing may hide in the pose.
    part.updateMatrix()
    assert(part.matrix.equals(new T.Matrix4()), `${name}: baked transform`)
  })
  assert.equal(steel.material, mat as T.Material)
  assert(glow.material.isMeshBasicMaterial && glow.material.transparent && !glow.material.depthWrite)
  assert.equal(glow.material.blending, T.NormalBlending, 'LiteRenderer has no additive blending')

  let triangles = 0,
    bytes = 0
  for (const { geometry: g, name: part } of [steel, glow]) {
    triangles += g.index!.count / 3
    bytes += g.index!.array.byteLength
    for (const a of Object.values(g.attributes)) {
      bytes += a.array.byteLength
      assert(Array.from(a.array).every(Number.isFinite), `${name} ${part}: finite`)
    }
    const p = g.attributes.position,
      n = g.attributes.normal
    const [a, b, c, m] = Array.from({ length: 4 }, () => new T.Vector3())
    for (let i = 0; i < g.index!.count; i += 3) {
      const [j, k, l] = [0, 1, 2].map((o) => g.index!.getX(i + o))
      a.fromBufferAttribute(p, j)
      b.fromBufferAttribute(p, k).sub(a)
      c.fromBufferAttribute(p, l).sub(a)
      b.cross(c)
      assert(b.length() > 1e-6, `${name} ${part}: degenerate triangle`)
      if (!n) continue
      // A reversed face lights from the wrong side under the toon material.
      m.set(0, 0, 0)
      for (const v of [j, k, l]) m.add(c.fromBufferAttribute(n, v))
      assert(b.dot(m) > 0, `${name} ${part}: winding opposes normal at triangle ${i / 3}`)
    }
  }

  const box = new T.Box3().setFromBufferAttribute(steel.geometry.attributes.position as T.BufferAttribute)
  assert(Math.abs(box.min.y) < 1e-6, `${name}: stands on the ground`)
  assert(box.max.x <= 0.5, `${name}: nothing behind the post`)
  assert(box.min.z >= -pitch / 2 && box.max.z <= pitch / 2, `${name}: bays do not overlap`)
  assert(box.max.z - box.min.z > pitch - 1, `${name}: truss reads as continuous`)

  // Everything over the road stays well above cars, and the post is at x=0.
  const p = steel.geometry.attributes.position
  for (let i = 0; i < p.count; i++)
    if (p.getY(i) < 7) assert(Math.hypot(p.getX(i), p.getZ(i)) < 0.65, `${name}: low steel away from the post`)
  const lit = glow.geometry.attributes.position,
    color = glow.geometry.attributes.color
  assert.equal(color.itemSize, 4)
  const lenses: number[] = []
  for (let i = 0; i < lit.count; i++) {
    assert(lit.getY(i) > 7.5 && lit.getX(i) < -3, `${name}: light over the track`)
    if (color.getX(i) > 0.999 && color.getW(i) === 1) lenses.push(i)
  }
  assert.equal(lenses.length, 24, `${name}: six white lenses`)
  const centres: number[] = []
  for (let i = 0; i < lenses.length; i += 4) {
    const v = [0, 1, 2].map((o) => new T.Vector3().fromBufferAttribute(lit, lenses[i + o]))
    const normal = v[1].sub(v[0]).cross(v[2].sub(v[0])).normalize()
    if (normal.y > 0) normal.negate()
    assert(normal.x < -0.3 && normal.y < -0.7, `${name}: lens aims in and down`)
    centres.push([0, 1, 2, 3].reduce((s, o) => s + lit.getZ(lenses[i + o]) / 4, 0))
  }
  centres.sort((a, b) => a - b)
  centres.push(centres[0] + pitch)
  for (let i = 1; i < centres.length; i++)
    assert(Math.abs(centres[i] - centres[i - 1] - 4) < 1e-4, `${name}: even spacing across the join`)

  assert(triangles <= budget[name].triangles && bytes <= budget[name].bytes, `${name}: ${triangles} tris, ${bytes} B`)
  console.log(`${name}: 2 draws, ${triangles} triangles, ${bytes} geometry bytes`)
}
