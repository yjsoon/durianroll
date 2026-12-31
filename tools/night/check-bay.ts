// Run with node --import tsx tools/night/check-bay.ts
import assert from 'node:assert/strict'
import * as T from 'three'
import { BayLights } from '../../src/night/bay-lights'
import { landmarks } from '../../src/landmarks'
import { Flyer } from '../../src/flyer'
import { Sightline } from '../../src/sightline'
import { flyerPlan as f } from '../../src/flyer-plan'
import type { Game } from '../../src/game'

const world = new T.Scene()
const camera = new T.PerspectiveCamera(65, 16 / 9, 0.1, 4200)
const specials = new Map<string, T.Group>()
const lights = new BayLights((name) => specials.get('L' + name))
world.add(lights.root)
const known = [
  'Marina Bay Sands',
  'The Fullerton Hotel',
  'Esplanade',
  'Singapore Flyer',
  'ArtScience Museum',
  'Supertree Grove',
]
for (const name of known) {
  const l = landmarks.find((site) => site.name === name)!
  const root = l.make()
  root.position.set(l.x, 4.8, l.z)
  specials.set('L' + name, root)
  world.add(root)
}
const flyer = new Flyer(specials.get('LSingapore Flyer')!)
const taken = new Set<string>()
const hidden = (name: string) => taken.has('L' + name)
const pose = (x: number, y: number, z: number, target: T.Vector3) => {
  camera.position.set(x, y, z)
  camera.lookAt(target)
}
function visible(root: T.Object3D) {
  const draws: T.Mesh[] = []
  root.traverseVisible((o) => {
    if (o instanceof T.Mesh) draws.push(o)
  })
  return draws
}
function count(draws: T.Mesh[]) {
  return draws.reduce(
    (sum, o) => sum + (o.geometry.index!.count / 3) * (o instanceof T.InstancedMesh ? o.count : 1),
    0,
  )
}
function update(t: number, range = 200, steady = false) {
  flyer.update({ visual: 1, roof: 0, streetTime: t } as Game, range)
  lights.update(camera, t, hidden, steady)
  world.updateMatrixWorld()
}

// No per-lamp work, mesh building or model lookups needed outside the bay.
pose(0, 12, 5000, new T.Vector3())
assert.equal(lights.root.visible, false)
let calls = 0
lights.update(
  camera,
  0,
  () => {
    calls++
    return false
  },
  true,
)
assert.equal(calls, 0)
for (const a of lights.root.children) assert.equal(a.children.length, 0)
assert.equal(lights.root.visible, false)

// Every site follows the map's ground height and independently disappears
// on pickup, while unloaded, when hidden and when behind the camera.
for (const name of known) {
  const model = specials.get('L' + name)!
  const lit = lights.root.getObjectByName(name)!
  assert(lit)
  const { x, z } = model.position
  pose(x - 190, 25, z, model.position)
  update(3)
  assert(lit.visible && lit.position.equals(model.position), name)
  assert(visible(lit).length > 0)
  model.position.y = 8.934
  update(3)
  assert(lit.position.equals(model.position))
  taken.add('L' + name)
  update(4)
  assert.equal(visible(lit).length, 0)
  taken.delete('L' + name)
  model.visible = false
  update(5)
  assert(!lit.visible)
  model.visible = true
  specials.delete('L' + name)
  update(6)
  assert(!lit.visible)
  specials.set('L' + name, model)
  update(6)
  assert(lit.visible)
  pose(x - 320, 25, z, new T.Vector3(x - 450, 22, z))
  update(7)
  assert(!lit.visible)
  pose(x - 2600, model.position.y, z, model.position)
  update(8, 2600)
  assert(lit.visible, name + ' at the cutoff')
  camera.position.x -= 0.01
  update(8, 2601)
  assert(!lit.visible, name + ' beyond the cutoff')
}

pose(f.x - 176, 38, f.z - 210, new T.Vector3(f.x, f.hub, f.z))
const site = lights.root.getObjectByName('Singapore Flyer')!
const a = new T.Matrix4(),
  b = new T.Matrix4()
for (const t of [0, 29, 115, 239.99, 242.9]) {
  // Even in reduced motion, follow the displayed physical pose exactly.
  update(t, 220, true)
  const draws = visible(site)
  assert.equal(draws.length, 3)
  const rim = draws.find((o) => o.name === 'Rim lights')!
  assert(rim.matrixWorld.equals(flyer.rim.matrixWorld))
  assert.equal((rim.material as T.MeshBasicMaterial).color.getHex(), 0xffffff)
  const pods = draws.find((o) => o instanceof T.InstancedMesh)!
  assert(pods instanceof T.InstancedMesh)
  assert.equal(pods.count, f.capsules)
  for (let i = 0; i < pods.count; i++) {
    pods.getMatrixAt(i, a)
    flyer.pods.getMatrixAt(i, b)
    assert(a.premultiply(pods.matrixWorld).equals(b.premultiply(flyer.pods.matrixWorld)))
  }
}

update(35, 910)
const fixed = visible(site)
assert.equal(fixed.length, 3)
const doors = fixed.find((o) => o instanceof T.InstancedMesh)!
assert(doors instanceof T.InstancedMesh)
for (let i = 0; i < f.capsules; i++) {
  doors.getMatrixAt(i, a)
  const phi = (2 * Math.PI * i) / f.capsules
  const pos = new T.Vector3().setFromMatrixPosition(a)
  assert(pos.distanceTo(new T.Vector3(f.cabin * Math.cos(phi), f.cabin * Math.sin(phi), 0)) < 0.00001)
}
update(72, 910)
assert.equal(
  visible(site).find((o) => o instanceof T.InstancedMesh),
  doors,
)
update(72, 260)
assert(!visible(site).includes(doors))
assert(visible(site).some((o) => o.matrixWorld.equals(flyer.rim.matrixWorld)))

// Flat race maps can use the replica directly, with no special map lookup.
const race = new BayLights()
race.update(camera, 59, () => false, true)
assert.equal(visible(race.root.getObjectByName('Singapore Flyer')!).length, 3)
assert.equal(race.root.getObjectByName('Singapore Flyer')!.position.y, 0)
race.update(camera, 60, () => true, false)
assert(!race.root.visible)
race.dispose()

// Sightline caches roots once, so register every new mesh separately.
const cuts = new Sightline()
const registered = new Set<T.Mesh>()
const display = new BayLights(
  (name) => specials.get('L' + name),
  (mesh) => {
    assert(!registered.has(mesh))
    cuts.use(mesh)
    registered.add(mesh)
  },
)
for (const range of [233, 244, 904, 190]) {
  update(17, range)
  display.update(camera, 0, hidden, false)
  const meshes = visible(display.root)
  for (const mesh of meshes)
    assert(mesh.material instanceof T.MeshBasicMaterial && mesh.material.userData.durianEye)
  const ring = meshes.find((mesh) => mesh.name === 'Rim lights')!
  assert(ring.material instanceof T.MeshBasicMaterial)
  assert(ring.material.color.r < 1)
  display.update(camera, 0, hidden, true)
  assert.equal(ring.material.color.r, 1)
}
assert(registered.size >= 5)
display.dispose()

const resources = new Set<T.BufferGeometry | T.Material | T.InstancedMesh>()
const paints = new Set<T.Material>()
let bytes = 0
lights.root.traverse((o) => {
  if (!(o instanceof T.Mesh)) return
  const { geometry: g, material: m } = o
  assert(m.isMeshBasicMaterial && m.vertexColors && m.side === T.DoubleSide)
  const p = g.getAttribute('position')
  const c = g.getAttribute('color')
  assert(p.count === c.count && p.count > 0 && c.normalized)
  assert(p.array.every(Number.isFinite) && g.index.array.every((i: number) => i < p.count))
  assert(Number.isFinite(g.boundingSphere.radius) && g.boundingSphere.radius < 255)
  resources.add(g)
  resources.add(m)
  paints.add(m)
  bytes += p.array.byteLength + c.array.byteLength + g.index.array.byteLength
  if (o instanceof T.InstancedMesh) {
    resources.add(o)
    bytes += o.instanceMatrix.array.byteLength
  }
})
assert.equal(paints.size, 2)
assert(bytes < 750000)
pose(-150, 10, -205, new T.Vector3(500, 78, -145))
camera.fov = 40
camera.updateProjectionMatrix()
update(0, 950)
const frames = 3000
function measure() {
  const start = performance.now()
  for (let i = 0; i < frames; i++) lights.update(camera, i / 60, hidden, false)
  return ((performance.now() - start) / frames).toFixed(4)
}
const local = measure()
const shots = visible(lights.root)
assert(shots.length <= 8 && count(shots) < 10000 && count(shots) > 3000)
pose(0, 0, 5000, new T.Vector3())
const distant = measure()
assert.equal(visible(lights.root).length, 0)

let disposed = 0
const noteDisposal = (resource: T.EventDispatcher<{ dispose: {} }>) => {
  resource.addEventListener('dispose', () => {
    disposed++
  })
}
for (const resource of resources) noteDisposal(resource)
lights.dispose()
lights.dispose()
lights.update(camera, 1, hidden, false)
assert.equal(disposed, resources.size)
assert(!lights.root.parent && !lights.root.visible && lights.root.children.length === 0)
assert.equal(flyer.pods.count, f.capsules)
console.log('BayLights OK', {
  materials: paints.size,
  bytes,
  MerlionView: { calls: shots.length, triangles: count(shots) },
  localMs: local,
  distantMs: distant,
  disposed,
})

// Exercise the ordinary day/night scene at street scale and offshore.
await import('./check-moon')
await import('./check-shore')
