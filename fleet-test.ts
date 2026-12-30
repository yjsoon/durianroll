/** Models are in visual metres, then normalised to the solver's 12 m length. */
import assert from 'node:assert/strict'
import * as T from 'three'
import { busBody, BusDoors, doorFraction, exitDoor } from './src/bus-body'
import { batteryBus, singleDeck, vehicleDimensions } from './src/fleet'
import { roadModel } from './src/vehicles'

for (const n of ['15', '66', '86', '107', '159', '300', '307', '372', '107M', '159A']) {
  assert(batteryBus(n) && singleDeck(n))
}
for (const n of ['33', '80', '106', '858', '123M']) assert(!batteryBus(n))
assert(!singleDeck('80') && !singleDeck('106') && singleDeck('33') && singleDeck('858'))
const body = new T.Matrix4().makeScale(12, 12, 12)
const doors = new BusDoors()
const matrix = new T.Matrix4()
for (const [n, endpoint] of [
  ['33', 'KENT RIDGE'],
  ['106', 'SHENTON WAY'],
  ['86', 'ANG MO KIO'],
  ['107M', 'MARINA CTR'],
]) {
  const ev = batteryBus(n)
  const single = singleDeck(n)
  const [w, h] = vehicleDimensions(19, n)
  const states = [busBody(n, endpoint), busBody(n, endpoint, true), roadModel(19, 0, true, single, ev)]
  const triangles = states.map((g) => {
    g.computeBoundingBox()
    const { min, max } = g.boundingBox!
    assert(min.y >= -0.004 && min.y < 0.004)
    assert(Math.abs(max.y * 12 - h) < 0.046, n + ' roof')
    assert(Math.abs(max.x - min.x - 1) < 0.016, n + ' length')
    assert(Math.max(Math.abs(min.z * 12 + w / 2), Math.abs(max.z * 12 - w / 2)) < 0.33, n + ' mirrors')
    const position = g.getAttribute('position')
    for (const attr of ['color', 'normal', 'position']) {
      const a = g.getAttribute(attr)
      assert(a.count === position.count && a.array.every(Number.isFinite))
    }
    assert(g.index && g.index.array.every((i) => i < position.count))
    return g.index.count / 3
  })
  assert(triangles[0] > triangles[1] && triangles[0] < 4800)
  assert(triangles[2] < 280)
  assert.equal(states[2], roadModel(19, 0, true, single, ev))
  const panels = ev ? 6 : 4
  const opening = (phase: number) => {
    doors.begin()
    doors.place(body, n, phase)
    doors.end()
    assert(doors.mesh.visible && doors.mesh.count === panels)
    const leaves = []
    for (let i = 0; i < panels; i++) {
      doors.mesh.getMatrixAt(i, matrix)
      const shift = matrix.elements[12]
      assert(matrix.elements.every(Number.isFinite))
      assert(matrix.elements[14] < -w / 2, 'exit must face kerb')
      assert(Math.abs(shift) < 5.99)
      leaves.push(shift)
    }
    return leaves
  }
  const closed = opening(0)
  const open = opening(0.49)
  assert.deepEqual(open, opening(0.79))
  assert.deepEqual(closed, opening(1))
  assert(Math.abs(0.5 * (open[2] + open[3]) - exitDoor(n)) < 1e-5)
  for (let i = 0; i < panels; i += 2) assert(open[i + 1] - open[i] > closed[i + 1] - closed[i] + 0.4)
  assert.equal(doorFraction(0.55), 1)
  doors.begin()
  doors.end()
  assert(!doors.mesh.visible)
  console.log('Bus', n, 'panels', panels, 'triangles', triangles)
}
assert.notEqual(roadModel(19, 0, true, true, true), roadModel(19, 0, true, true, false))
assert.notEqual(roadModel(19, 0, true, false, false), roadModel(19, 0, true, true, false))
