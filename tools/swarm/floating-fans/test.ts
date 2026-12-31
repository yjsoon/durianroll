// node --import tsx tools/swarm/floating-fans/test.ts
import assert from 'node:assert/strict'
import * as T from 'three'
import { cheer, grandstand } from '../../../src/swarm/floating-fans/index'

const meshes = (root: T.Object3D) => {
  const list: T.Mesh[] = []
  root.traverse((o) => o instanceof T.Mesh && list.push(o))
  return list
}
const copies = (m: T.Mesh) => (m instanceof T.InstancedMesh ? m.count : 1)
const matrices = (root: T.Object3D) =>
  meshes(root).flatMap((m) => (m instanceof T.InstancedMesh ? [...m.instanceMatrix.array] : []))

// Every vertex of every fan, flag and lamp, in stand space.
function bounds(root: T.Object3D) {
  const box = new T.Box3(), p = new T.Vector3(), im = new T.Matrix4()
  for (const m of meshes(root)) {
    const a = m.geometry.attributes.position
    for (let i = 0; i < copies(m); i++) {
      if (m instanceof T.InstancedMesh) m.getMatrixAt(i, im)
      else im.identity()
      for (let j = 0; j < a.count; j++) box.expandByPoint(p.fromBufferAttribute(a, j).applyMatrix4(im))
    }
  }
  return box
}

const budget = { near: { draws: 14, triangles: 27000 }, far: { draws: 9, triangles: 3500 } }
for (const far of [false, true]) {
  const name = far ? 'far' : 'near'
  const root = grandstand(far), twin = grandstand(far)
  assert(root instanceof T.Group)
  const list = meshes(root)
  const triangles = list.reduce((n, m) => n + (copies(m) * m.geometry.index!.count) / 3, 0)
  const unique = list.reduce((n, m) => {
    const g = m.geometry
    return n + g.index!.array.byteLength + Object.values(g.attributes).reduce((s, a) => s + a.array.byteLength, 0)
  }, 0)
  const moving = matrices(root).length * 4
  console.log(name, { draws: list.length, triangles, sharedKB: +(unique / 1024).toFixed(1), matrixKB: +(moving / 1024).toFixed(1) })
  assert(list.length <= budget[name].draws && triangles <= budget[name].triangles, `${name} is over its phone budget`)

  // Shared buffers and materials, separate poses.
  meshes(twin).forEach((m, i) => {
    assert.equal(m.geometry, list[i].geometry)
    assert.equal(m.material, list[i].material)
  })
  cheer(root, 3.7, false)
  assert.notDeepEqual(matrices(root), matrices(twin), 'one stand must not move another')
  cheer(twin, 3.7, false)
  assert.deepEqual(matrices(root), matrices(twin), 'the pose depends only on time')

  // Both renderers: indexed, finite, unit normals, no textures or shaders.
  root.traverse((o) => assert(!(o as T.Light).isLight && !(o as T.Sprite).isSprite))
  for (const m of list) {
    const material = m.material as T.MeshBasicMaterial, g = m.geometry
    assert(['MeshToonMaterial', 'MeshBasicMaterial'].includes(material.type) && !material.map)
    for (const a of Object.values(g.attributes)) assert([...a.array].every(Number.isFinite))
    assert([...g.index!.array].every((i) => i < g.attributes.position.count))
  }

  // Fans and cloth are one-sided art, so their front faces must meet the road.
  for (const m of list.filter((o) => o.name === 'crowd' || o.name === 'flag')) {
    const { position, normal } = m.geometry.attributes, index = m.geometry.index!.array
    const [a, b, c] = [0, 1, 2].map(() => new T.Vector3())
    let road = 0, total = 0
    for (let i = 0; i < index.length; i += 3) {
      a.fromBufferAttribute(position, index[i])
      b.fromBufferAttribute(position, index[i + 1]).sub(a)
      c.fromBufferAttribute(position, index[i + 2]).sub(a)
      const face = b.cross(c), area = face.length()
      total += area
      if (face.x < 0) road += area
      a.fromBufferAttribute(normal, index[i])
      if (face.x < -area * 0.5) assert(a.x < 0 && a.y > 0, `${m.name} is lit from behind`)
    }
    assert(road / total > (m.name === 'crowd' ? 0.8 : 0.6), `${m.name} faces away: ${road / total}`)
  }

  // 60 × 14 m footprint at rest and through a full stand-up wave.
  const lives = new Set<string>()
  const all = new T.Box3()
  for (let i = 0; i <= 44; i++) {
    cheer(root, i * 0.29, i === 0)
    all.union(bounds(root))
    lives.add(matrices(root).slice(0, 64).join())
  }
  assert(lives.size > 40, 'the crowd stopped moving')
  console.log(name, 'envelope', all.min.toArray().map((n) => +n.toFixed(2)), all.max.toArray().map((n) => +n.toFixed(2)))
  assert(all.min.x >= -1e-6 && all.min.x < 0.01 && all.max.x <= 14, 'depth')
  assert(all.min.z >= -30.001 && all.max.z <= 30.001 && all.max.z - all.min.z > 59.9, 'length')
  assert(all.min.y >= -0.07 && all.max.y < 14, 'height')
  for (const m of list) if (m instanceof T.InstancedMesh) {
    const s = m.boundingSphere!
    assert(all.getBoundingSphere(new T.Sphere()).radius <= s.radius && s.containsPoint(all.min) && s.containsPoint(all.max), 'culling bound')
  }

  // Steady mode ignores the clock, stops uploading and recovers from motion.
  const still = matrices(grandstand(far))
  cheer(root, 12.3, true)
  assert.deepEqual(matrices(root), still)
  const live = list.find((m) => m instanceof T.InstancedMesh) as T.InstancedMesh
  const version = live.instanceMatrix.version
  cheer(root, 99, true)
  assert.equal(live.instanceMatrix.version, version)
  assert.deepEqual(matrices(root), still)
  cheer(root, 99, false)
  assert.notDeepEqual(matrices(root), still)

  // One call on a parent also reaches clones placed along the road.
  const road = new T.Group().add(root, twin.clone())
  cheer(road, 5, false)
  assert.deepEqual(matrices(road.children[0]), matrices(road.children[1]))
}

// No fan or flag may leap between frames at 30 Hz, even late in a session.
const root = grandstand()
cheer(root, 3600, false)
let last = matrices(root), jump = 0
for (let i = 1; i < 400; i++) {
  cheer(root, 3600 + i / 30, false)
  const next = matrices(root)
  next.forEach((n, j) => (jump = Math.max(jump, Math.abs(n - last[j]))))
  last = next
}
assert(jump < 0.2, `jump ${jump}`)
const start = performance.now()
for (let i = 0; i < 2000; i++) cheer(root, i / 60, false)
console.log('cheer', ((performance.now() - start) / 2).toFixed(1), 'µs per stand; largest step', jump.toFixed(3))
console.log('floating-fans passed')
