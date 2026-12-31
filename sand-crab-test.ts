import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { sandCrab, sandCrabSpec, crabModel, scuttleFrames } from './src/sand-crab'

assert.equal(sandCrab, 154)
assert.equal(sandCrabSpec[1], 0.143)
const turn = 2 * Math.PI
const hero = crabModel(),
  distant = crabModel(undefined, false, true)
const scuttle = Array.from({ length: scuttleFrames }, (_, i) => crabModel((turn * i) / scuttleFrames))
const riding = Array.from({ length: 18 }, (_, i) => crabModel((turn * i) / 18, true))
const seen = new Set([hero, distant, ...scuttle, ...riding])
assert.equal(seen.size, 24)
const a = new Vector3(),
  b = new Vector3(),
  c = new Vector3()
function span(list: number[]) {
  return Math.max(...list) - Math.min(...list)
}
const clawY = [[], []] as number[][]
const toes: number[] = []
for (const object of seen) {
  const max = object.boundingBox!.max,
    min = object.boundingBox!.min
  assert(Math.abs(min.y) < 1e-6)
  assert(max.y <= 0.362 && max.y >= 0.29)
  assert(max.x - min.x >= 0.95 && max.x - min.x <= 1.0001)
  assert(max.z - min.z >= 0.4 && max.z - min.z <= 0.5)
  assert(object.userData.closed)
  const { position: p, color, normal } = object.attributes
  const index = object.index!
  assert(index.count / 3 <= (object === distant ? 160 : 1050))
  assert.equal(color.count, p.count)
  assert.equal(normal.count, p.count)
  assert(color.array.every(Number.isFinite))
  let left = 0,
    right = 0,
    foot = Infinity
  for (let i = 0; i < p.count; i++) {
    assert(Math.abs(a.fromBufferAttribute(normal, i).length() - 1) < 1e-5, 'unit normals')
    a.fromBufferAttribute(p, i)
    if (a.z > 0.11 && a.x > 0.265) right = Math.max(right, a.y)
    if (a.z > 0.11 && a.x < -0.265) left = Math.max(left, a.y)
    if (a.z < -0.205 && a.x > 0.195) foot = Math.min(foot, a.y)
  }
  for (let i = 0; i < index.count; i += 3) {
    a.fromBufferAttribute(p, index.getX(i))
    b.fromBufferAttribute(p, index.getX(i + 1))
    c.fromBufferAttribute(p, index.getX(i + 2))
    assert(b.sub(a).cross(c.sub(a)).lengthSq() > 1e-13, 'valid triangle')
  }
  if (riding.includes(object)) {
    clawY[0].push(left)
    clawY[1].push(right)
  }
  if (scuttle.includes(object)) toes.push(foot)
}
assert(span(toes) > 0.04)
assert(
  clawY.every((y) => span(y) > 0.07),
  'both claws wave on the shell',
)
for (let i = -500; i < 500; i++) {
  const phase = i * 0.031
  assert(scuttle.includes(crabModel(phase)))
  assert(riding.includes(crabModel(phase, true)))
  assert.equal(crabModel(phase, false, true), distant)
  assert.equal(crabModel(phase + turn), crabModel(phase))
}
console.log(
  'Ghost crab checked',
  seen.size,
  'shared meshes,',
  scuttle.length,
  'scuttle poses and',
  riding.length,
  'claw poses',
)
