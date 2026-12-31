/** node --import tsx district-roads-test.ts */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { DistrictRoads } from './src/district-roads'
import { Game, type Chunk } from './src/game'
import { LiteRenderer } from './src/lite'
import { Relief } from './src/relief'
import { lineLength, segDist, type Pt } from './src/geo'
import { Survey, type SurveyData } from './src/survey'
import paintMask from './src/paint-mask.json'
import gaps from './src/lane-gaps.json'
import shifts from './src/kerb-shifts.json'
const read = (id: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + id + '.bin')).toString())
Object.assign(globalThis, {
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const g = new Game()
const roads = new DistrictRoads(g.trail),
  geo = roads.mesh.geometry
const relief = new Relief(read('relief').h)
const scene = new T.Scene(),
  w = 336,
  h = 189
const cam = new T.PerspectiveCamera(64, w / h, 1, 2800)
scene.fog = new T.Fog(0xbdeeff, 760, 2200)
scene.add(roads.mesh)
const renderer = new LiteRenderer()
renderer.setSize(w, h)
const chunks: Chunk[] = ['-2_-1', '-2_0', '-1_-1', '-1_0'].map(read)
g.x = -2129
g.z = 117

let pieces = 0
for (const d of [9, 34, 62, 67.99, 68, 92, 142, 150, 154, 205, 239, 240]) {
  g.d = d
  relief.mesh.visible = d > 56
  relief.mesh.scale.y = Math.max(0.00001, (d - 150) / 125)
  roads.prepare(g, chunks, relief)
  const full = geo.drawRange.count
  if (d < 12 || d >= 240) {
    assert.equal(full, 0)
    assert(!roads.mesh.visible)
    continue
  }
  assert(full > 0 && full <= 14000 * 6)
  assert.equal(full % 6, 0)
  pieces += full / 6
  const v = geo.attributes.position,
    uv = geo.attributes.uv
  for (const i of geo.index!.array.subarray(0, full)) {
    assert(i < v.count && i * 3 + 2 < geo.userData.positionLength)
    const x = v.getX(i),
      y = v.getY(i),
      z = v.getZ(i)
    assert(Number.isFinite(x + y + z + uv.getX(i) + uv.getY(i)))
    if (d > 145) assert(Math.abs(y * roads.mesh.scale.y - relief.at(x, z)) < 0.001)
    else if (d < 68) assert(Math.max(Math.abs(x - g.x), Math.abs(z - g.z)) > 225)
  }
  let last: T.TypedArray | undefined
  for (let i = 0; i <= 8; i++) {
    const t = ((i % 8) * Math.PI) / 4
    cam.position.set(g.x + Math.sin(t) * 2.8 * d, 2.05 * d, g.z + Math.cos(t) * 2.8 * d)
    cam.lookAt(g.x, 0.5 * d, g.z)
    roads.select(cam)
    assert(roads.mesh.visible && geo.drawRange.count <= full)
    const view = geo.index!.array.slice(0, geo.drawRange.count)
    if (i === 8) assert.deepEqual(view, last, 'a complete turn must restore all road spans')
    else if (!i) last = view
  }
}

// Exercise perspective-correct clearing against the CPU atlas. The lane
// markings repeat every 7.6 m, the wear patch must appear exactly once.
g.d = 160
relief.mesh.visible = false
roads.prepare(g, chunks)
const before = () => {
  roads.update(g)
  roads.select(cam)
  renderer.render(scene, cam)
  return renderer.buf.slice()
}
const a = before()
g.trail.stamp(g.x, g.z, g.d)
const b = before()
let marked = 0
const ray = new T.Raycaster(),
  pos = new T.Vector3()
const plane = new T.Plane(new T.Vector3(0, 1, 0), -roads.mesh.position.y)
for (let i = 0; i < a.length; i++)
  if (a[i] !== b[i]) {
    ray.setFromCamera(new T.Vector2(((i % w) / w) * 2 - 1, 1 - (2 * Math.floor(i / w)) / h), cam)
    assert(ray.ray.intersectPlane(plane, pos))
    assert(g.trail.sample(pos.x, pos.z) > 0, 'repeated texture duplicated the trail')
    marked++
  }
assert(marked > 42)
g.sea = true
roads.update(g)
roads.select(cam)
assert(!roads.mesh.visible)
console.log(pieces, 'road segments verified across all scale transitions,', marked, 'marked pixels')

// Rebuilt lane fragments follow the original axes, preserve the indices
// and never compete with independently verified kerb corrections.
const path = (line: number[]) => {
  const p: Pt[] = []
  for (let i = 0; i < line.length; i += 2) p.push([line[i], line[i + 1]])
  return p
}
let clipped = 0,
  removed = 0,
  arrows = 0
for (const [key, tile] of Object.entries(paintMask)) {
  const data: SurveyData = read('streets/' + key)
  const corrected = new Set((shifts[key as keyof typeof shifts] ?? []).map(([i]) => i))
  for (const i of tile.arrow) {
    assert(data.arrow[i])
    arrows++
  }
  for (const [i, paths] of Object.entries<number[][]>(tile.lane)) {
    assert(!corrected.has(+i))
    const [, ...axis] = data.lane[+i]
    const source = path(axis)
    let kept = 0
    for (const p of paths) {
      assert(p.length >= 4 && p.length % 2 === 0)
      const points = path(p)
      for (const [x, z] of points)
        assert(source.some((pt, j) => j && segDist(x, z, source[j - 1], pt) < 0.01))
      kept += lineLength(points)
    }
    assert(kept < lineLength(source))
    if (kept) clipped++
    else removed++
  }
}
assert.deepEqual([clipped, removed, arrows], [32, 144, 44])
// Outram, 52 s into the recorded roll. The loop and two arrows
// should disappear while the kerbs and yellow lines on the road remain.
g.x = -2085
g.z = 135
g.d = 50
g.sea = false
const survey = new Survey(g)
survey.add('-2_0', read('streets/-2_0'))
survey.update()
let outside = 0
survey.root.traverseVisible((m) => {
  if (!(m instanceof T.Mesh)) return
  const p = m.geometry.attributes.position
  for (let i = 0; i < p.count; i++) {
    if (Math.min(Math.abs(p.getY(i) - 0.031), Math.abs(p.getY(i) - 0.035)) > 0.0001) continue
    assert(Math.abs(p.getX(i) + 2085) > 18 || Math.abs(p.getZ(i) - 135) > 9)
    outside++
  }
})
assert(outside > 100)
console.log(clipped, 'trimmed paths,', removed, 'stray markings and', arrows, 'arrows omitted')

// Each estimated divider must fit an ordinary cell. Check the full
// segment clearance from every stop, including the adjacent tiles.
const stops = read('life').stops as [number, number, string, ...unknown[]][]
let count = 0,
  total = 0
for (const [key, lines] of Object.entries(gaps)) {
  const [i, j] = key.split('_').map(Number)
  const local = stops.filter(
    ([x, z]) => Math.abs(x - (i + 0.5) * 2048) < 1210 && Math.abs(z - (j + 0.5) * 2048) < 1210,
  )
  for (const line of lines) {
    const p = path(line)
    const length = lineLength(p)
    assert(length > 0 && length < 120.2)
    for (let t = 1; t < p.length; t++)
      for (const [x, z, code] of local)
        assert(segDist(x, z, p[t - 1], p[t]) > 52, 'divider near stop ' + code)
    total += length
    count++
  }
}
assert.equal(count, 540)
assert(total > 47870 && total < 47895)
console.log(count, 'divider fragments and', Math.round(total), 'm clear of surveyed stops')
