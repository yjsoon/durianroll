import assert from 'node:assert/strict'
import * as T from 'three'
import { createCanvas } from '@napi-rs/canvas'
import { anderson } from '../../../src/swarm/bay-arcs'
import { LiteRenderer } from '../../../src/lite'
import { stage, views } from './stage'

const root = anderson()
assert(root instanceof T.Group)
root.updateMatrixWorld(true)
const meshes: T.Mesh[] = []
root.traverse((o) => {
  assert(!(o instanceof T.Light) && !(o instanceof T.Sprite), 'no lights or sprites')
  if (o instanceof T.Mesh) meshes.push(o)
})

// Seventy metres long, 23 m wide, bows about 30 ft above the road.
const near = (got: number, want: number, slack: number, what: string) =>
  assert(Math.abs(got - want) <= slack, `${what}: ${got}, expected ${want}`)
const box = new T.Box3().setFromObject(root)
near(box.min.z, -35, 0.001, 'far end')
near(box.max.z, 35, 0.001, 'near end')
near(box.max.x - box.min.x, 23, 0.1, 'width')
near(box.min.y, 0, 0.001, 'ground')
near(box.max.y, 9.6, 0.4, 'height')

// Sample every triangle's extent against the road, not only its vertices, so a
// member spanning the road from kerb to kerb cannot slip through.
let triangles = 0, bytes = 0, overhead = Infinity
const p = [new T.Vector3(), new T.Vector3(), new T.Vector3()]
const cut = new T.Vector3()
const reach = [Infinity, -Infinity]
for (const mesh of meshes) {
  const g = mesh.geometry, { position } = g.attributes
  const n = g.index?.count ?? position.count
  triangles += n / 3
  for (const a of Object.values(g.attributes)) {
    bytes += a.array.byteLength
    for (const x of a.array) assert(Number.isFinite(x), `${mesh.name}: finite buffers`)
  }
  bytes += g.index?.array.byteLength ?? 0
  for (let i = 0; i < n; i += 3) {
    p.forEach((v, j) => v.fromBufferAttribute(position, g.index?.getX(i + j) ?? i + j))
    const low = (v: T.Vector3) => (overhead = Math.min(overhead, v.y))
    for (let j = 0; j < 3; j++) {
      const a = p[j], b = p[(j + 1) % 3]
      if (Math.abs(a.x) < 7) low(a)
      for (const edge of [-7, 7])
        if ((a.x - edge) * (b.x - edge) < 0) low(cut.lerpVectors(a, b, (edge - a.x) / (b.x - a.x)))
    }
    if (mesh.name === 'Anderson amber lines') {
      reach[0] = Math.min(reach[0], ...p.map((v) => v.z))
      reach[1] = Math.max(reach[1], ...p.map((v) => v.z))
    }
  }
}
assert(overhead >= 6.5, `road envelope: lowest member over |x| < 7 is at ${overhead}`)
assert.deepEqual(reach, [-35, 35], 'amber rail lines run end to end')

// Phone budget.
assert.equal(meshes.length, 3, 'draw calls')
assert(triangles <= 9_000, `${triangles} triangles`)
assert(bytes <= 800 * 1024, `${bytes} bytes`)
const again = anderson().children as T.Mesh[]
again.forEach((mesh, i) => {
  assert.equal(mesh.material, meshes[i].material, 'materials are shared')
  assert.notEqual(mesh.geometry, meshes[i].geometry, 'each caller may dispose its geometry')
})

// Render the portable path and look for lit steel and amber in every view.
Object.assign(globalThis, {
  innerWidth: 422,
  innerHeight: 195,
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const lite = new LiteRenderer()
lite.setSize(422, 195)
lite.backdrop = 0xff30170a
for (const name of Object.keys(views)) {
  const { scene, camera } = stage(name, 422 / 195)
  lite.render(scene, camera)
  let amber = 0
  for (const c of lite.buf) {
    const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255
    if (r > 190 && r - b > 90 && g > b) amber++
  }
  assert(amber > 60, `${name}: ${amber} amber pixels in LiteRenderer`)
}
console.log(
  `Anderson Bridge: 70 m × ${(box.max.x - box.min.x).toFixed(1)} m × ${box.max.y.toFixed(1)} m; ` +
    `${overhead.toFixed(2)} m clear over the road; ${meshes.length} draws, ${triangles} triangles, ${(bytes / 1024).toFixed(0)} KiB.`,
)
