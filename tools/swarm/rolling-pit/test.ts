// node --import tsx tools/swarm/rolling-pit/test.ts
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'

const innerWidth = 480, innerHeight = 300
Object.assign(globalThis, {
  innerWidth, innerHeight, devicePixelRatio: 1,
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { LiteRenderer } = await import('../../../src/lite')
const { mat } = await import('../../../src/art')
const { crew, work, period } = await import('../../../src/swarm/rolling-pit/index')
const { shots, stage, aim, act } = await import('./stage')

const root = crew()
const meshes = root.children as T.Mesh[]
const many = meshes.filter((o): o is T.InstancedMesh => o instanceof T.InstancedMesh)
const single = meshes.filter((o) => !(o instanceof T.InstancedMesh))
const m = new T.Matrix4(), v = new T.Vector3()

// Rules and phone budget
let triangles = 0, bytes = 0
root.traverse((o) => assert(o === root || o instanceof T.Mesh, 'only meshes, no lights or sprites'))
for (const o of meshes) {
  const g = o.geometry
  assert(o.material === mat || o.material instanceof T.MeshBasicMaterial)
  assert(!(o.material as T.MeshBasicMaterial).map)
  const n = o instanceof T.InstancedMesh ? o.count : 1
  triangles += ((g.index?.count ?? g.attributes.position.count) / 3) * n
  for (const a of Object.values(g.attributes)) bytes += a.array.byteLength
  bytes += g.index?.array.byteLength ?? 0
}
assert(meshes.length <= 16, `${meshes.length} draws`)
assert(triangles <= 10200, `${triangles} triangles`)
assert(bytes < 300_000, `${bytes} bytes`)

// Find parts by instance count and place in the root, not by private names.
const [tyres, trims, , helmets, , gloves] = many
const place = (o: T.InstancedMesh, i: number) => {
  o.getMatrixAt(i, m)
  return new T.Vector3().setFromMatrixPosition(m)
}
function snapshot(seconds: number, steady = false) {
  work(root, seconds, steady)
  root.updateMatrixWorld()
  return [...many.flatMap((o) => [...o.instanceMatrix.array]), ...single.flatMap((o) => [...o.matrixWorld.elements])]
}
const gap = (a: number[], b: number[]) => a.reduce((n, x, i) => Math.max(n, Math.abs(x - b[i])), 0)

// Every vertex of every pose stays inside the 4 × 5 m bay and above ground.
const box = new T.Box3()
for (let t = 0; t < 2 * period; t += 0.1) {
  snapshot(t)
  for (const o of meshes) {
    const p = o.geometry.attributes.position
    for (let i = 0; i < (o instanceof T.InstancedMesh ? o.count : 1); i++) {
      if (o instanceof T.InstancedMesh) o.getMatrixAt(i, m)
      else m.copy(o.matrixWorld)
      for (let j = 0; j < p.count; j++) {
        box.expandByPoint(v.fromBufferAttribute(p, j).applyMatrix4(m))
        assert(Number.isFinite(v.x + v.y + v.z))
      }
    }
  }
}
console.log('Bounds', box.min.toArray().map((n) => n.toFixed(2)), box.max.toArray().map((n) => n.toFixed(2)))
assert(box.min.x >= -2 && box.max.x <= 2 && box.min.z >= -2.5 && box.max.z <= 2.5)
assert(box.min.y >= -0.02 && box.max.y < 2.6)

// Tyres roll without slipping, never overlap, and hands stay on their work.
const up = new T.Vector3(), before = new T.Vector3()
let slip = 0, apart = Infinity, travel = 0
const axis = new T.Vector3()
for (let i = 0; i < 2; i++) {
  const dt = 1 / 240
  for (let t = 0; t < 2 * period; t += dt) {
    work(root, t, false)
    tyres.getMatrixAt(i, m)
    before.setFromMatrixPosition(m)
    const spin = new T.Quaternion().setFromRotationMatrix(m)
    apart = Math.min(apart, before.distanceTo(place(tyres, 1 - i)))
    work(root, t + dt, false)
    tyres.getMatrixAt(i, m)
    const after = new T.Vector3().setFromMatrixPosition(m)
    const turn = new T.Quaternion().setFromRotationMatrix(m).multiply(spin.invert())
    axis.setFromMatrixColumn(m, 0)
    // Angular velocity about the axle, against ground distance along the tread.
    const angle = 2 * (turn.x * axis.x + turn.y * axis.y + turn.z * axis.z) * Math.sign(turn.w)
    const heading = up.set(axis.z, 0, -axis.x).normalize()
    const forward = after.sub(before).dot(heading)
    slip = Math.max(slip, Math.abs(Math.abs(forward) - Math.abs(angle) * 0.34) / dt)
    travel += Math.abs(forward)
  }
}
console.log('Worst slip (m/s), closest tyre centres (m), travel (m)', slip.toFixed(3), apart.toFixed(2), travel.toFixed(2))
assert(slip < 0.02 && apart > 0.69 && travel > 16)
assert.deepEqual([...tyres.instanceMatrix.array], [...trims.instanceMatrix.array], 'stripes stay on the rubber')

const grip = new T.Vector3()
let miss = 0
for (let t = 0; t < 2 * period; t += 1 / 30) {
  snapshot(t)
  const cycle = t % period
  // The gunner's right hand never leaves the gun; gun is the third solid mesh with a yellow body.
  const gun = single.find((o) => o.position.x > 0.3 && o.position.x < 1.05 && o.position.y > 0.4)!
  grip.set(-0.36, -0.12, 0).applyMatrix4(gun.matrixWorld)
  miss = Math.max(miss, grip.distanceTo(place(gloves, 1)))
  if (cycle < 1.15 || cycle > 2.7) {
    const lever = single.find((o) => o.position.z === 1.12)!
    for (const side of [-1, 1]) {
      grip.set(side * 0.12, 0, 0.85).applyMatrix4(lever.matrixWorld)
      miss = Math.max(miss, grip.distanceTo(place(gloves, side < 0 ? 2 : 3)))
    }
  }
}
console.log('Worst hand miss (m)', miss.toFixed(3))
assert(miss < 0.07)
for (const [t, helper] of [[6.85, 2], [4, 3], [6.85 + period, 2], [4 + period, 3]]) {
  work(root, t, false)
  const hand = place(gloves, helper * 2)
  const reach = Math.min(...[0, 1].map((i) => Math.abs(place(tyres, i).distanceTo(hand) - 0.37)))
  assert(reach < 0.07, `helper ${helper} touches the tyre at ${t}: ${reach}`)
  assert(place(helmets, helper).y > 1.1)
}

// The loop closes, nothing jumps, and any clock gives the same pose.
const start = snapshot(3.3)
assert(gap(snapshot(3.3 + 2 * period), start) < 1e-3)
assert(gap(snapshot(3.3 - 6 * period), start) < 1e-3)
assert(gap(snapshot(3.3 + 7200 * period), start) < 1e-3)
let jump = 0, when = 0
const smooth = many.filter((o) => o.material === mat || o.count === 10)
const poseOf = (t: number) => (work(root, t, false), [...smooth.flatMap((o) => [...o.instanceMatrix.array]), ...single.flatMap((o) => (o.updateMatrix(), [...o.matrix.elements]))])
let last = poseOf(0)
for (let i = 1; i <= 2 * period * 240; i++) {
  const next = poseOf(i / 240), d = gap(next, last)
  if (d > jump) [jump, when] = [d, i / 240]
  last = next
}
console.log('Largest step in 1/240 s', jump.toFixed(3), 'at', when.toFixed(2))
assert(jump < 0.08)

// Reduced motion holds one pose, and returns to work afterwards.
const still = snapshot(1, true)
assert.deepEqual(snapshot(77.7, true), still)
assert(gap(snapshot(1.9), still) > 0.1)

// Two boxes share buffers but keep their own time.
const other = crew()
other.children.forEach((o, i) => assert.equal((o as T.Mesh).geometry, meshes[i].geometry))
const held = snapshot(2)
work(other, 6, false)
assert.deepEqual(snapshot(2), held)
assert.throws(() => work(new T.Group(), 0, false))

let from = performance.now()
for (let i = 0; i < 6000; i++) work(root, i / 60, false)
console.log('work() mean (ms)', ((performance.now() - from) / 6000).toFixed(4))

// Real night frames through the game's software renderer.
const lite = new LiteRenderer()
lite.setSize(innerWidth, innerHeight)
lite.backdrop = 0xff30170b
const set = stage(true)
const draw = (name: string) => {
  act(set.root, shots[name])
  lite.render(set.scene, aim(shots[name], innerWidth / innerHeight))
  return lite.buf.slice()
}
set.root.visible = false
const empty = draw('tighten')
set.root.visible = true
const differ = (a: Uint32Array, b: Uint32Array) => a.reduce((n, x, i) => n + +(x !== b[i]), 0) / a.length
const work1 = draw('tighten'), cheer = draw('cheer')
const bright = work1.reduce((n, x) => n + +((x & 255) + ((x >> 8) & 255) + ((x >> 16) & 255) > 540), 0) / work1.length
console.log('Lite coverage, change between poses, bright pixels', differ(work1, empty).toFixed(3), differ(work1, cheer).toFixed(3), bright.toFixed(4))
assert(differ(work1, empty) > 0.25 && differ(work1, cheer) > 0.03 && bright > 0.01)
from = performance.now()
for (let i = 0; i < 60; i++) {
  work(set.root, i / 10, false)
  lite.render(set.scene, aim(shots.track, innerWidth / innerHeight))
}
console.log('Lite track view mean (ms)', ((performance.now() - from) / 60).toFixed(2))
console.log(`OK: ${meshes.length} draws, ${triangles} triangles, ${(bytes / 1024).toFixed(0)} KB shared geometry`)
