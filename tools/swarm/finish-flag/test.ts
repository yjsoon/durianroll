import assert from 'node:assert/strict'
import * as T from 'three'

// A canvas that only holds pixels: enough for LiteRenderer, with no native package.
const width = 480,
  height = 360
const context = {
  createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
  putImageData() {},
}
Object.assign(globalThis, {
  innerWidth: width,
  innerHeight: height,
  document: { createElement: () => ({ style: {}, width: 0, height: 0, getContext: () => context }) },
})
const { LiteRenderer } = await import('../../../src/lite')
const { loop, marshal, period, wave } = await import('../../../src/swarm/finish-flag')

const root = marshal()
const mesh = (name: string, of = root) => of.getObjectByName(name) as T.Mesh<T.BufferGeometry, T.Material>
const [post, body, cloth] = ['Marshal post', 'Marshal', 'Chequered cloth'].map((n) => mesh(n))
const at = (m: T.Mesh, i: number, key = 'position') =>
  new T.Vector3().fromBufferAttribute(m.geometry.attributes[key] as T.BufferAttribute, i)
const box = (m: T.Mesh) => new T.Box3().setFromBufferAttribute(m.geometry.attributes.position as T.BufferAttribute)
const copy = (of = root) =>
  ['Marshal', 'Chequered cloth'].flatMap((n) =>
    ['position', 'normal'].map((k) => (mesh(n, of).geometry.attributes[k].array as Float32Array).slice()),
  )
const versions = () => [body, cloth].flatMap((m) => ['position', 'normal'].map((k) => (m.geometry.attributes[k] as T.BufferAttribute).version))

// Budget, counted from the graph.
const meshes: T.Mesh[] = []
root.traverse((o) => {
  if (o instanceof T.Mesh) meshes.push(o)
  else assert(o instanceof T.Group, `unexpected ${o.type}`)
})
const triangles = meshes.reduce((n, m) => n + m.geometry.index!.count / 3, 0),
  draws = meshes.length + meshes.filter((m) => m.castShadow).length
assert(triangles <= 4500, `${triangles} triangles`)
assert(draws <= 4, `${draws} draws including the shadow pass`)
assert(meshes.every((m) => !(m.material as T.MeshToonMaterial).map && !(m.material as T.Material).transparent))

// Only black and cream on the cloth, each check one colour, neighbours different.
const paint = cloth.geometry.attributes.color,
  index = cloth.geometry.index!
const shades = new Set<string>()
for (let i = 0; i < index.count; i += 3) {
  const keys = [0, 1, 2].map((k) => new T.Color().fromBufferAttribute(paint as T.BufferAttribute, index.getX(i + k)).getHexString())
  assert(keys[0] === keys[1] && keys[1] === keys[2], 'a face mixes two colours')
  shades.add(keys[0])
}
assert.deepEqual([...shades].sort(), ['15171d', 'fff2d6'])

// The post stays off the road, and she stands within a metre of the rail.
assert(box(post).min.x > 0 && box(post).min.y >= 0, 'post crosses the rail')

// Sweep the whole performance.
const steps = 256
const swept = new T.Box3(),
  spreads: number[] = []
let bend = 0,
  jump = 0,
  before: Float32Array | undefined
const size = new T.Vector3()
const a = new T.Vector3(),
  b = new T.Vector3()
const lengths = () => {
  // Edge lengths along the fly, in vertex order.
  const out: number[] = []
  for (let i = 0; i < index.count; i += 6) out.push(at(cloth, index.getX(i)).distanceTo(at(cloth, index.getX(i + 1))))
  return out
}
const threads = lengths()
for (let i = 0; i < steps; i++) {
  wave(root, (i / steps) * loop, false)
  for (const m of [body, cloth]) {
    const bounds = box(m)
    assert([...bounds.min, ...bounds.max].every(Number.isFinite), 'non-finite vertex')
    assert(bounds.min.x >= -1, `${m.name} reaches ${bounds.min.x} m over the road at step ${i}`)
    assert(bounds.min.y > 3.3, `${m.name} drops to ${bounds.min.y}`)
    swept.union(bounds)
    const sphere = m.geometry.boundingSphere!,
      p = m.geometry.attributes.position
    for (let j = 0; j < p.count; j++) assert(sphere.distanceToPoint(at(m, j)) <= 0, `${m.name} leaves its culling sphere`)
  }
  for (const [j, l] of lengths().entries()) assert(Math.abs(l - threads[j]) < 1e-4, 'cloth stretches')
  // Folds: how far the normals of one pose spread apart.
  let min = 1
  const first = at(cloth, 0, 'normal')
  for (let j = 0; j < cloth.geometry.attributes.normal.count; j += 7) min = Math.min(min, first.dot(at(cloth, j, 'normal')))
  bend = Math.max(bend, (Math.acos(Math.max(-1, min)) * 180) / Math.PI)
  spreads.push(box(cloth).getSize(size).z)
  const now = cloth.geometry.attributes.position.array as Float32Array
  if (before)
    for (let j = 0; j < now.length; j += 3)
      jump = Math.max(jump, a.fromArray(now, j).distanceTo(b.fromArray(before, j)))
  before = now.slice()
}
assert(Math.max(...spreads) > 0.3 && bend > 60, `cloth is too flat: ${Math.max(...spreads)} m, ${bend}°`)
// 25 ms apart, so this is a speed limit: no vertex may teleport.
assert(jump < 0.35, `cloth jumps ${jump} m in one step`)

// The lowest vertices are her soles.
const soles = new T.Box3()
for (let i = 0; i < body.geometry.attributes.position.count; i++) {
  const p = at(body, i)
  if (p.y < swept.min.y + 0.01) soles.expandByPoint(p)
}
assert(soles.min.x > 0 && soles.max.x < 1, `she stands ${soles.min.x} to ${soles.max.x} m from the rail`)

// Four sweeps per loop: the finial crosses the centre twice in each.
const finial = (t: number) => {
  wave(root, t, false)
  let top = 0,
    x = 0
  const { array } = body.geometry.attributes.position
  for (let i = 0; i < array.length; i += 3) if (array[i + 1] > top) [top, x] = [array[i + 1], array[i]]
  return x
}
const xs = Array.from({ length: 128 }, (_, i) => finial(((i + 0.5) / 128) * loop))
const middle = (Math.max(...xs) + Math.min(...xs)) / 2
const crossings = xs.filter((x, i) => x > middle !== xs[(i + 1) % xs.length] > middle).length
assert.equal(crossings, (2 * loop) / period)

// A pure function of time: seeking, negative time and the loop seam agree.
const same = (p: Float32Array[], q: Float32Array[], message: string) =>
  p.forEach((v, i) => v.forEach((n, j) => assert(Math.abs(n - q[i][j]) < 1e-4, message)))
wave(root, 1.1, false)
const pose = copy()
wave(root, 4.7, false)
wave(root, 1.1 + loop * 3, false)
same(pose, copy(), 'loop differs')
wave(root, 1.1 - loop, false)
same(pose, copy(), 'negative time differs')
wave(root, loop - 1e-6, false)
const end = copy()
wave(root, 0, false)
same(end, copy(), 'loop seam jumps')

// Reduced motion: one pose from any moment, uploaded once, then motion resumes.
wave(root, 2.3, true)
const held = copy(),
  uploaded = versions()
for (const t of [0, 0.4, 99, -3]) wave(root, t, true)
assert.deepEqual(versions(), uploaded, 'steady pose uploads again')
wave(root, 0.9, false)
assert.notDeepEqual(copy(), held)
wave(root, 5, true)
assert.deepEqual(copy(), held, 'steady pose depends on time')

// Two marshals do not share motion.
const other = marshal()
wave(other, 0.3, false)
assert.deepEqual(copy(), held, 'a second marshal moves the first')

// Lite, seen past a solid 3 m barrier from the road. Compare with an open view.
const { ink } = await import('../../../src/art')
const scene = new T.Scene()
scene.fog = new T.Fog(0, 400, 900)
const wall = new T.Mesh(new T.BoxGeometry(0.02, 3, 60), new T.MeshBasicMaterial({ color: ink }))
wall.position.set(-0.01, 1.5, 0)
scene.add(root, wall)
const lite = new LiteRenderer()
lite.setSize(width, height)
const sky = 0xff000000
lite.backdrop = sky
const covered = (only: T.Mesh, barrier: boolean) => {
  for (const m of meshes) m.visible = m === only
  wall.visible = barrier
  lite.render(scene, camera)
  const seen = new Uint8Array(lite.buf.length)
  lite.buf.forEach((p, i) => (seen[i] = p !== sky ? 1 : 0))
  if (!barrier) return seen
  only.visible = false
  lite.render(scene, camera)
  lite.buf.forEach((p, i) => (seen[i] = p !== sky ? 0 : seen[i]))
  return seen
}
const camera = new T.PerspectiveCamera(24, width / height, 0.1, 300)
const report: string[] = []
for (const [name, x, y, z] of [
  ['driver, 12 m out', -4, 1.2, 12],
  ['driver, far side', -11, 1.2, 14],
  ['chase camera', -6, 2.6, 16],
  ['passing, wide', -7, 1.2, 0.5],
] as const) {
  camera.position.set(x, y, z)
  camera.lookAt(0.3, 4.3, 0)
  for (const t of [0, 0.4, 0.8, 1.2, 'steady'] as const) {
    wave(root, t === 'steady' ? 0 : t, t === 'steady')
    for (const m of [body, cloth]) {
      const open = covered(m, false),
        shut = covered(m, true)
      const sum = (v: Uint8Array) => v.reduce((n, p) => n + p, 0)
      const total = sum(open)
      assert(total > 60, `${m.name} is lost from ${name} at ${t}: ${total} px`)
      assert.equal(sum(shut), total, `the barrier hides part of ${m.name} from ${name} at ${t}`)
    }
  }
  report.push(name)
}
for (const m of meshes) m.visible = true

// Lite lights both checks apart on the held pose.
wall.visible = false
camera.position.set(-2.6, 4.3, 4.6)
camera.lookAt(0.2, 4.9, 0)
wave(root, 0, true)
for (const m of meshes) m.visible = m === cloth
lite.render(scene, camera)
let dark = 0,
  pale = 0
lite.buf.forEach((p) => {
  if (p === sky) return
  const g = (p >> 8) & 255
  if (g < 70) dark++
  else if (g > 150) pale++
})
assert(dark > 500 && pale > 500 && dark / pale > 0.6 && dark / pale < 1.7, `checks read ${dark} dark, ${pale} pale`)
for (const m of meshes) m.visible = true

const bytes = meshes.reduce(
  (n, { geometry: g }) => n + g.index!.array.byteLength + Object.values(g.attributes).reduce((s, v) => s + v.array.byteLength, 0),
  0,
)
const perFrame = [body, cloth].reduce((n, m) => n + 2 * m.geometry.attributes.position.array.byteLength, 0)
const started = performance.now()
for (let i = 0; i < 2000; i++) wave(root, i / 60, false)
const each = (performance.now() - started) / 2000
const f = (v: T.Vector3) => v.toArray().map((n) => n.toFixed(2)).join(', ')
console.log(`${draws} draws with the shadow pass, ${meshes.length} without; ${triangles} triangles (${meshes.map((m) => `${m.name} ${m.geometry.index!.count / 3}`).join(', ')})`)
console.log(`Geometry ${(bytes / 1024).toFixed(0)} KiB, ${(perFrame / 1024).toFixed(0)} KiB uploaded per moving frame, 0 when steady; wave() ${each.toFixed(3)} ms here`)
console.log(`Swept box ${f(swept.min)} to ${f(swept.max)}; cloth depth up to ${Math.max(...spreads).toFixed(2)} m, bend ${bend.toFixed(0)}°, fastest step ${jump.toFixed(2)} m`)
console.log(`Marshal and cloth fully visible in Lite over a solid 3 m barrier: ${report.join('; ')}`)
