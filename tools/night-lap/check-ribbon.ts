/** Run with node --import tsx tools/night-lap/check-ribbon.ts */
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { at, finish, length, pitEntry, pitExit } from '../../src/night-lap/course'
import { CircuitRoad, laneWidth } from '../../src/night-lap/ribbon'
import { paintBox } from '../../src/night-lap/ribbon-art'

function assert(ok: unknown, message = 'Circuit regression'): asserts ok {
  if (!ok) throw new Error(message)
}

function equal(a: number, b: number) {
  assert(a === b, `Expected ${b}, got ${a}`)
}

Object.assign(globalThis, {
  document: { createElement: () => createCanvas(1, 1) },
})

equal(laneWidth, 7)
const road = new CircuitRoad()
const course = road.root.children.filter((o) => o.name.startsWith('Road '))
assert(road.root.getObjectByName('Pit lane'))
const materials = new Set<T.MeshBasicMaterial>()
const textures = new Set<T.Texture>()
let bytes = 0
let triangles = 0
let meshes = 0
let disposed = 0

road.root.traverse((m) => {
  if (!(m instanceof T.Mesh)) return
  const g = m.geometry as T.BufferGeometry
  const material = m.material as T.MeshBasicMaterial
  materials.add(material)
  textures.add(material.map!)
  meshes++
  assert(!m.matrixAutoUpdate)
  assert(g.index && g.index.count % 3 === 0)
  assert(g.index.array instanceof Uint16Array)
  assert(g.boundingSphere && g.boundingSphere.radius > 0)
  triangles += g.index.count / 3
  bytes += g.index.array.byteLength
  for (const attr of Object.values(g.attributes)) {
    equal(attr.count, g.attributes.position.count)
    assert(attr.array.every(Number.isFinite))
    bytes += attr.array.byteLength
  }
  g.addEventListener('dispose', () => disposed++)
})
equal(materials.size, 3)
equal(textures.size, 3)
assert(bytes < 4e6 && triangles < 75000)
for (const item of materials) item.addEventListener('dispose', () => disposed++)
for (const item of textures) item.addEventListener('dispose', () => disposed++)

// Both renderers need inclusive holes in the mesh. The portable renderer
// flattens alpha in mipmaps when both dimensions exceed sixteen pixels.
function canvas(layer: string) {
  const obj = course[0].getObjectByName(layer) as T.Mesh
  return (obj.material as T.MeshBasicMaterial).map!.image as HTMLCanvasElement
}
const net = canvas('Catch net')
assert(Math.min(net.width, net.height) <= 16)
const pixels = net.getContext('2d')!.getImageData(0, 0, net.width, net.height).data
const alpha = pixels.filter((_, i) => i % 4 === 3)
assert(alpha.some((v) => v > 150) && alpha.filter((v) => v < 110).length > alpha.length / 2)

const surface = canvas('Asphalt')
function brightness(y: number) {
  const rgb = surface.getContext('2d')!.getImageData(20, y, 472, 8).data
  return rgb.reduce((n, value, i) => n + (i % 4 === 1 ? value : 0), 0) / (472 * 8)
}
assert(brightness(0) > brightness(512) + 22)
assert(Math.abs(brightness(0) - brightness(1016)) < 1)

// Check every section against the next including the first/last join. The
// two interior seams must match exactly too or tyre marks pop in chicanes.
type Point = [number, number]
const sections: Point[][] = []
for (const cell of course) {
  const geo = (cell.getObjectByName('Asphalt') as T.Mesh).geometry
  const p = geo.attributes.position
  equal(p.count % 12, 0)
  for (let i = 0; i < p.count; i += 12) {
    const strip: Point[] = []
    for (let j = i; j < i + 12; j++) {
      equal(p.getY(j), 0)
      strip.push([p.getX(j), p.getZ(j)])
    }
    sections.push(strip)
  }
}
function distance(a: Point, b: Point) {
  return Math.hypot(a[0] - b[0], a[1] - b[1])
}
function orientedArea(a: Point, b: Point, c: Point) {
  return (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1])
}
for (const [i, strip] of sections.entries()) {
  const next = sections[(i + 1) % sections.length]
  assert(Math.abs(distance(strip[0], strip[9]) - 2 * laneWidth) < 0.001)
  for (let j = 0; j < 12; j += 4) {
    const [a, b, c, d] = strip.slice(j, j + 4)
    equal(distance(d, next[j]), 0)
    equal(distance(c, next[j + 1]), 0)
    if (j) equal(distance(a, strip[j - 3]), 0)
    assert(orientedArea(a, b, c) > 0.1 && orientedArea(a, c, d) > 0.1)
  }
}

// Query the collision envelope of the art at road height. Only the painted
// apron and grooved divider remain between the two pit walls.
const ray = new T.Raycaster()
function hits(station: number, y: number, side: number) {
  const p = at(station)
  ray.set(new T.Vector3(p.x, y, p.z), new T.Vector3(Math.cos(p.yaw) * side, 0, Math.sin(p.yaw) * side))
  ray.far = 8
  return ray.intersectObject(road.root)
}
road.root.updateMatrixWorld()
for (const s of [0, 5, 230, 411, 810, 1884, 2524, 2923, 3474, 4291, finish]) {
  for (const side of [-1, 1]) {
    const h = hits(s, 0.62, side)
    assert(h.length && Math.abs(h[0].distance - laneWidth) < 0.09, `Misplaced wall at ${s}`)
  }
}
for (const s of [pitEntry + 55, pitExit - 22]) {
  assert(!hits(s, 0.6, -1).length)
  assert(Math.abs(hits(s, 0.16, -1)[0].distance - laneWidth) < 0.09)
}

let flags = 0, markers = 0
for (const cell of course) {
  const geo = (cell.getObjectByName('Circuit graphics') as T.Mesh).geometry
  const { uv, position } = geo.attributes
  for (let i = 0; i < position.count; i += 4) {
    const u = uv.getX(i) * 1024, y = (1 - uv.getY(i)) * 512
    if (y > 500 && u < 470) markers++
    if (u !== paintBox.check[0] + 3 || y !== 381) continue
    const p = at(finish)
    const along = (position.getX(i) - p.x) * Math.sin(p.yaw) - (position.getZ(i) - p.z) * Math.cos(p.yaw)
    assert(Math.abs(along + 0.68) < 0.01)
    flags++
  }
}
equal(flags, 2)
equal(markers, 30)

// Exercise culling with multi-lap and negative distances. The camera trails
// by 7.4 m. The occupied road and the next section must never blink out.
const camera = new T.PerspectiveCamera(64, 16 / 9, 0.08, 700)
let peak = 0
for (const lite of [false, true]) {
  camera.aspect = lite ? 9 / 16 : 16 / 9
  camera.updateProjectionMatrix()
  for (let s = -27; s <= length + 8; s += 2) {
    const a = at(s - 7.4), b = at(s + 4)
    camera.position.set(a.x, 3.9, a.z)
    camera.lookAt(b.x, 1.12, b.z)
    road.update(camera, s - 2 * length, lite)
    for (const delta of [-7, 0, 24]) {
      const station = ((s + delta) % length + length) % length
      assert(course[Math.floor(station / length * course.length)].visible)
    }
    let visible = 0
    road.root.traverseVisible((o) => {
      if (o instanceof T.Mesh) visible += o.geometry.index!.count / 3
    })
    peak = Math.max(peak, visible)
    assert(visible < (lite ? 18000 : 25000))
  }
}
road.dispose()
equal(disposed, meshes + materials.size + textures.size)
equal(road.root.children.length, 0)
console.log(`Circuit · ${sections.length} sealed cross-sections · ${triangles} triangles · ${peak} peak visible · ${bytes} B`)
