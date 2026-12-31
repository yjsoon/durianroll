import * as T from 'three'
import assert from 'node:assert/strict'
import { growInstances, uploadInstances } from './src/instance-storage'
import { VisibleRows } from './src/visible-rows'
import { GroundPaint } from './src/ground-paint'
import { mulberry } from './src/geo'

// Redraw without repopulating the map. A visibility change can coincide
// with bending, removing a world item or toggling the shadow pass.
const random = mulberry(607)
const cam = new T.PerspectiveCamera(53, 1.777, 0.02, 11100)
const layer = new VisibleRows()
const groups = [
  new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), 6),
  new T.InstancedMesh(new T.IcosahedronGeometry(1), new T.MeshBasicMaterial(), 1000),
]
const world = new T.Matrix4(),
  hidden = new T.Matrix4().makeScale(0, 0, 0)
const originals: T.Matrix4[][] = []
const sphere = new T.Sphere(),
  read = new T.Matrix4(),
  frustum = new T.Frustum()
const tint = new T.Color()
let checked = 0,
  hiddenCount = 0
for (const turn of [1, 2, 3, 4]) {
  layer.begin()
  for (const [g, m] of groups.entries()) {
    const n = (m.count = Math.floor(m.instanceMatrix.count * (turn === 2 ? 0.1 : 1)))
    originals[g] = []
    for (let i = 0; i < n; i++) {
      const yaw = random() * Math.PI * 2
      world.makeRotationY(yaw)
      world.scale(new T.Vector3(0.1 + random() * 4, 1 + random() * 16, 0.25 + random() * 6))
      world.setPosition(i + 1, random() * 6, random() * 240 - 120)
      m.setMatrixAt(i, world)
      if (g) m.setColorAt(i, new T.Color(i / n, 0.41, 0.9))
      originals[g].push(world.clone())
    }
    m.castShadow = g === 1
    layer.record(m)
    if (n) m.geometry.computeBoundingSphere()
  }
  for (let step = 0; step < 120; step++) {
    const angle = step * 0.135
    cam.position.set(18 + 120 * Math.sin(angle * 0.36), 10 + 26 * Math.sin(angle) * 0.4, 7)
    cam.lookAt(cam.position.x + 25 * Math.cos(angle), 0, cam.position.z + 30 * Math.sin(angle))
    cam.aspect = step % 2 ? 9 / 16 : 16 / 9
    cam.updateProjectionMatrix()
    const pos = 3
    const foliage = groups[1]
    const bend = step % 6 < 3
    layer.set(foliage, pos, bend ? hidden : originals[1][pos])
    const lit = step % 3 === 0
    layer.select(cam, lit)
    frustum.setFromProjectionMatrix(world.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
    for (const [g, m] of groups.entries()) {
      const source = originals[g]
      let n = 0
      for (let i = 0; i < source.length; i++) {
        layer.original(m, i, read)
        const changed = g === 1 && i === pos && bend
        if (changed) assert(read.equals(hidden))
        else for (let j = 0; j < 16; j++) assert.equal(read.elements[j], Math.fround(source[i].elements[j]))
        const b = sphere.copy(m.geometry.boundingSphere!).applyMatrix4(source[i])
        const eye = b.center,
          r = b.radius + 0.12
        const draw = frustum.planes.every((p) => {
          const v = p.normal,
            d = p.distanceToPoint(eye)
          return (
            d >= -r - 1e-5 ||
            (lit && m.castShadow && d + eye.y * (0.477273 * v.x - v.y + 0.255682 * v.z) >= -1.15 * r - 1e-5)
          )
        })
        if (!draw) {
          hiddenCount++
          continue
        }
        m.getMatrixAt(n, world)
        assert(read.equals(world), 'wrong packed transform ' + [g, turn, step, i, n])
        if (g) {
          m.getColorAt(n, tint)
          assert.equal(tint.r, Math.fround(i / source.length))
        }
        n++
        checked++
      }
      assert.equal(n, m.count)
      assert.equal(m.visible, n > 0)
    }
  }
}
assert(hiddenCount > checked && checked > 1000)
console.log(
  'Verified',
  checked,
  'visible slots and',
  hiddenCount,
  'hidden slots during camera turns and resizes',
)

const tile = (x: number, z: number) => [x, z, x + 4, z, x + 4, z + 4, x, z + 4]
const paint = new GroundPaint([tile(0, -210), tile(-1700, 0)], [tile(5, 4600), tile(5, -5100)])
cam.aspect = 1.1
cam.updateProjectionMatrix()
cam.position.set(0, 11, 0)
const geo = paint.mesh.geometry,
  indices = geo.index!.array
const sample = (heading: number, fog: number, expected: number, sign?: number) => {
  cam.lookAt(-Math.sin(heading) * 225, 0, Math.cos(heading) * 225)
  paint.select(cam, fog)
  assert.equal(geo.drawRange.count, expected)
  assert.equal(!!expected, paint.mesh.visible)
  if (sign)
    for (let j = 0; j < expected; j++) assert(Math.sign(geo.attributes.position.getZ(indices[j])) === sign)
}
for (let k = 0; k < 3; k++) {
  sample(0, 800, 0)
  sample(0, 5100, 6, 1)
  sample(Math.PI, 1500, 6, -1)
  sample(Math.PI, 6300, 12, -1)
  sample(Math.PI / 2, 1900, 6)
}
console.log('Repeated cuts and restoration of park and water geometry passed')

// Enter a dense tile, drop back to one instance and grow again. Releasing a
// buffer must keep the original mesh and all recorded positions and tints.
for (const tinted of [false, true]) {
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 4)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  let disposals = 0
  mesh.addEventListener('dispose', () => {
    disposals++
    assert.equal(mesh.instanceMatrix.count, mesh.count)
    assert.equal(mesh.instanceColor?.count, tinted ? mesh.count : undefined)
  })
  mesh.geometry.addEventListener('dispose', () => assert.fail('Shared geometry was released'))
  mesh.count = 0
  for (const n of [3, 4, 5, 2701, 1, 5001]) {
    for (let i = mesh.count; i < n; i++) {
      if (mesh.count >= mesh.instanceMatrix.count) growInstances(mesh)
      mesh.setMatrixAt(i, world.makeTranslation(i, i + 2, -30))
      if (tinted) mesh.setColorAt(i, tint.setRGB(i % 31, 1, 0))
      mesh.count++
    }
    mesh.count = n
    uploadInstances(mesh)
    assert.equal(mesh.instanceMatrix.usage, T.DynamicDrawUsage)
    assert.deepEqual(mesh.instanceMatrix.updateRanges, [{ start: 0, count: n * 16 }])
    if (tinted) assert.deepEqual(mesh.instanceColor!.updateRanges, [{ start: 0, count: n * 3 }])
    layer.begin()
    layer.record(mesh)
    for (let i = 0; i < n; i++) {
      mesh.getMatrixAt(i, read)
      assert(read.equals(world.makeTranslation(i, i + 2, -30)))
      if (tinted) {
        mesh.getColorAt(i, tint)
        assert.equal(tint.r, i % 31)
      }
      layer.original(mesh, i, read)
      assert(read.equals(world))
    }
  }
  assert.equal(disposals, 11)
}
console.log('Repeated growth preserves visibility slots, GPU upload ranges, transforms and tints')
