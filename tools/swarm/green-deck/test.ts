// Run after applying integrate.patch. Expected boards, door poses and extents
// were recorded from the base commit, 72a340a, before the cabin existed.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { mat } from '../../../src/art'
import { busBody, BusDoors, distantBus, exitDoor } from '../../../src/bus-body'
import { batteryBus, singleDeck } from '../../../src/fleet'
import type { Network } from '../../../src/traffic'

const digest = (values: number[]) => createHash('sha256').update(values.join()).digest('hex').slice(0, 16)
const triangles = (g: T.BufferGeometry) => g.index!.count / 3
const metres = new T.Matrix4().makeScale(12, 12, 12)

// Every panel in one paint below 3 m, to the nearest millimetre.
function painted(g: T.BufferGeometry, hex: number) {
  const paint = new T.Color(hex),
    p = g.attributes.position.array,
    c = g.attributes.color.array
  const list: number[] = []
  for (let i = 0; i < c.length; i += 3)
    if (Math.abs(c[i] - paint.r) + Math.abs(c[i + 1] - paint.g) + Math.abs(c[i + 2] - paint.b) < 1e-5 && p[i + 1] * 12 < 3)
      for (let j = 0; j < 3; j++) list.push(Math.round(p[i + j] * 12000))
  return digest(list)
}
function extents(g: T.BufferGeometry) {
  g.computeBoundingBox()
  const { min, max } = g.boundingBox!
  return [min.x, min.y, max.x, max.y, max.z].map((n) => +(n * 12).toFixed(3))
}
// First surface along the ray. Kerb side is -Z.
function hit(g: T.BufferGeometry, from: number[], to: number[]) {
  const mesh = new T.Mesh(g, mat)
  mesh.applyMatrix4(metres)
  mesh.updateMatrixWorld()
  const a = new T.Vector3().fromArray(from),
    b = new T.Vector3().fromArray(to)
  const first = new T.Raycaster(a, b.sub(a).normalize(), 0, 40).intersectObject(mesh)[0]
  return first?.point.z ?? Infinity
}

const wall = -1.273
for (const [route, dest, front, side, doorPoses, size, exits] of [
  ['106', 'SHENTON WAY', '1209e8a722d5cd50', 'a65255cfc0abf016', '0625c70f2529a2d9', [-6.015, 0, 6.134, 4.408, 1.583], 1],
  ['33', 'BEDOK', 'f2672f269e8f55d7', 'ccaa02e72f613d67', '0625c70f2529a2d9', [-6.015, 0, 6.134, 3.268, 1.583], 1],
  ['107M', 'MARINA CTR', '5f3f37bebbb7537a', '2cb8675aaef594b6', '95af3c4eea140dd9', [-6.015, 0, 6.095, 3.256, 1.487], 2],
] as const) {
  const shut = busBody(route, dest),
    open = busBody(route, dest, true),
    single = singleDeck(route),
    far = distantBus(single, batteryBus(route))
  for (const g of [shut, open]) {
    assert.equal(painted(g, 0xffb425), front, route + ' front and rear boards moved')
    assert.equal(painted(g, 0xffb52e), side, route + ' side board moved')
  }
  for (const g of [shut, open, far]) assert.deepEqual(extents(g), [...size], route + ' extents')

  const doors = new BusDoors(),
    pose = new T.Matrix4(),
    poses: number[] = []
  for (const phase of [0, 0.05, 0.1, 0.5, 0.9, 1]) {
    doors.begin()
    doors.place(metres, route, phase)
    doors.end()
    for (let i = 0; i < doors.mesh.count; i++) {
      doors.mesh.getMatrixAt(i, pose)
      poses.push(...pose.elements.map((n) => Math.round(n * 1000)))
    }
  }
  assert.equal(digest(poses), doorPoses, route + ' door travel')
  // All leaves on all buses are still one instanced draw of one mesh.
  assert.equal(doors.mesh.geometry, new BusDoors().mesh.geometry)
  assert.equal(doors.mesh.instanceMatrix.count, 96)
  assert.equal(doors.mesh.count, 2 + exits * 2)

  // Look through an open door at standing height, then through the glass.
  for (const x of [4.93, exitDoor(route)]) {
    for (const y of [0.6, 1.2, 1.9])
      for (const across of [-0.3, 0, 0.3])
        assert(hit(open, [x + across, y, -4], [x + across, y, 0]) > wall + 0.45, `${route} blocked door ${x + across},${y}`)
    assert(hit(shut, [x + 0.35, 0.4, -4], [x + 0.35, 0.4, 0]) < wall, route + ' shut leaf missing')
  }
  // A clear part of the pane between the mullions, glints and seats.
  const views = single ? [[1.6, 1.98]] : [[1.6, 1.98], [1.6, 3.68], [-3.4, 3.68]]
  // The triangular landing window looks in over the stairs.
  if (!single) assert(hit(shut, [2.55, 1.95, 4], [2.55, 1.9, 0]) < -wall - 0.1, 'blocked stair window')
  for (const [x, y] of views)
    assert(hit(shut, [x, y, -4], [x, y - 0.05, 0]) > wall + 0.1, `${route} painted window ${x},${y}`)
}

// The far double-decker keeps its lime band between the two rows of glass.
const lime = new T.Color(0x89d526)
const far = new T.Mesh(distantBus(false, false), mat)
far.applyMatrix4(metres)
far.updateMatrixWorld()
const band = new T.Raycaster(new T.Vector3(3, 2.5, -9), new T.Vector3(0, 0, 1)).intersectObject(far)[0]
const tint = far.geometry.attributes.color
assert(Math.abs(tint.getX(band.face!.a) - lime.r) < 1e-5 && Math.abs(tint.getZ(band.face!.a) - lime.b) < 1e-5)

// Phone budget over every service and destination in the shipped network.
// Lettering sets the tail: the base already spends 4808 on its longest name.
const life: Network = JSON.parse(gunzipSync(readFileSync('public/map/life.bin')).toString())
const seen = new Set<string>()
JSON.stringify(life, (_, v) => {
  if (Array.isArray(v) && typeof v[0] === 'string' && typeof v[1] === 'string' && /^\d{1,3}[A-Za-z]?$/.test(v[0]) && /^[A-Z][A-Z .\/'&()-]{2,}$/.test(v[1]))
    seen.add(v[0] + '|' + v[1])
  return v
})
assert(seen.size > 300, 'found only ' + seen.size)
let worst = 0,
  name = '',
  bytes = 0
const decks: number[] = []
for (const key of seen) {
  const [route, dest] = key.split('|')
  const g = busBody(route, dest),
    n = triangles(g)
  if (n > worst) {
    worst = n
    name = key
  }
  bytes = Math.max(bytes, g.attributes.position.array.byteLength * 3 + g.index!.array.byteLength)
  assert(g.index!.array instanceof Uint16Array, key + ' needs 32-bit indices')
  assert(n < (singleDeck(route) ? 3800 : 5000), key + ' ' + n)
  if (!singleDeck(route)) decks.push(n)
  g.dispose()
}
decks.sort((a, b) => a - b)
assert(decks[Math.floor(decks.length * 0.95)] < 4800)
for (const [single, electric] of [[true, true], [true, false], [false, false]])
  assert(triangles(distantBus(single, electric)) < 280)
assert(triangles(new BusDoors().mesh.geometry) <= 26)
console.log(`${seen.size} liveries, heaviest ${name}: ${worst} triangles; largest buffer ${(bytes / 1024).toFixed(0)} KiB`)
