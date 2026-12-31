/** Headless graphics and data checks. Run with node --import tsx skyline-test.ts */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { Game, ring, type Sky, type Chunk } from './src/game'
import { Roof, RoofData, type RoofRecord } from './src/roof-data'
import { area } from './src/geo'
import { Housing } from './src/housing'
import { RowHouses } from './src/rows'
import { Relief } from './src/relief'
import { HorizonData } from './src/horizon-data'
import { HorizonCells } from './src/horizon-cells'
import { cbd } from './src/cbd'
import { malls } from './src/malls'
import { dimensions, paintedStyle, paintBox, standingBox } from './src/skyline'
import { Sightline } from './src/sightline'
import { BlockPainter } from './src/roof-model'
import { Roofline } from './src/roofline'
const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
Object.assign(globalThis, { document: { createElement: () => createCanvas(8, 8) } })

const sky: Sky[] = read('sky').sky
const rows: RoofRecord[] = read('roofline')
const survey = new RoofData(sky.length, rows)
let last = -1
for (const [index, flags, colour] of rows) {
  assert(index > last && index < sky.length)
  assert((flags & Roof.Shape) <= Roof.LeanTo && flags >= 0 && flags < 8192)
  if (colour !== undefined) assert(Number.isInteger(colour) && colour >= 0 && colour <= 0xffffff)
  last = index
}
for (const bit of [Roof.Estate, Roof.Hospital, Roof.Campus, Roof.Green, Roof.Solar, Roof.Pool, Roof.Pitch])
  assert(survey.flags.some((f) => !!(f & bit)))
console.log(rows.length, 'unique IDs in optional roof layer')

const shape = new BlockPainter()
const housing = new Housing(read('housing'))
const g = new Game()
g.configure(read('overview'), sky, [])
g.housing = housing
const centre = new T.Vector3(),
  piece = new T.Vector3()
const camera = new T.PerspectiveCamera(59, 16 / 9, 0.1, 11100)
const sightline = new Sightline()
const detail = new Roofline()
sightline.use(detail.mesh)
const skip = new Map<number, T.Group>()
const floor = () => 0

// Confirm watertight upward caps on both pitched and flat quadrilaterals.
// The heights are the same as the skyline geometry below the pitches.
const r = ring([-7, 12, 7, 12, 7, -12, -7, -12])
for (const roof of [Roof.Flat, Roof.Hip, Roof.Gable, Roof.Pyramid, Roof.LeanTo]) {
  for (const orientation of [0, Roof.Across]) {
    for (const poly of [r, r.slice().reverse()]) {
      const { p, index } = shape.paint(
        1,
        [0, 0, 14, 24, 4, 24, 14, 90, 1],
        poly,
        undefined,
        0,
        roof | orientation,
      )!
      let surface = 0
      for (let i = 0; i < index.length; i += 3) {
        const a = index[i] * 3,
          b = index[i + 1] * 3,
          c = index[i + 2] * 3
        if (p[a + 1] < 4 || p[b + 1] < 4 || p[c + 1] < 4) continue
        const top = (p[b + 2] - p[a + 2]) * (p[c] - p[a]) - (p[b] - p[a]) * (p[c + 2] - p[a + 2])
        assert(top >= -1e-6)
        surface += 0.5 * top
      }
      assert(Math.abs(surface - Math.abs(area(poly))) < 0.002)
    }
  }
}
const box = standingBox()
// The GPU's first 18 indices give the complete visible envelope in all
// quadrants. Test each normal and UV against the full software mesh.
const pBox = box.attributes.position,
  nBox = box.attributes.normal,
  uBox = box.attributes.uv
const faces = (sx: number, sz: number, compact: boolean) => {
  const rows = []
  for (const j of box.index!.array.slice(0, compact ? 18 : 30)) {
    const nx = nBox.getX(j),
      nz = nBox.getZ(j)
    if (!compact && (nx * sx < 0 || nz * sz < 0)) continue
    const f = compact ? (nx ? sx : nz ? sz : 1) : 1
    rows.push(
      [
        f * pBox.getX(j),
        pBox.getY(j),
        f * pBox.getZ(j),
        f * nx,
        nBox.getY(j),
        f * nz,
        uBox.getX(j),
        uBox.getY(j),
      ].join(','),
    )
  }
  return rows.sort()
}
for (const x of [-1, 1]) for (const z of [-1, 1]) assert.deepEqual(faces(x, z, true), faces(x, z, false))
const sample = new Float32Array(box.attributes.uv.count * 2)
for (let k = 0; k < 16; k++) {
  for (const flags of [0, Roof.Green, Roof.Solar, Roof.Clay, Roof.Metal]) {
    paintBox(box, paintedStyle(k, k * 137, flags), 21, 16, 16, sample)
    assert(sample.every((v) => Number.isFinite(v) && v >= 0 && v <= 1))
  }
}

let shots = 0,
  total = 0
for (const [x, z, d] of [
  [-2600, -100, 53],
  [5151, -13229, 83],
  [5225, -2730, 87],
  [-1190, 464, 143],
  [-594, -9444, 72],
]) {
  g.footprints.clear()
  g.d = d
  g.x = x
  g.z = z
  const key = Math.floor(x / 2048) + '_' + Math.floor(z / 2048)
  for (const [, , , outline, id] of (read(key) as Chunk).b)
    if (!g.omitted.has(id)) g.footprints.set(id, ring(outline))
  const ids = [...g.footprints.keys()].filter((id) => !cbd.has(id) && !malls.has(id))
  ids.sort((a, b) => Math.hypot(sky[a][0] - x, sky[a][1] - z) - Math.hypot(sky[b][0] - x, sky[b][1] - z))
  const exempt = ids[0]
  skip.clear()
  skip.set(exempt, new T.Group())
  detail.prepare(g, skip, survey, floor, false)
  const replacements = new Set<number>()
  let rounds = 0
  while (detail.waiting) {
    detail.paint((i) => {
      assert(!replacements.has(i) && !malls.has(i) && !cbd.has(i) && !skip.has(i))
      assert(detail.owns(i))
      replacements.add(i)
    })
    assert(++rounds < 120)
  }
  assert(replacements.size > 20 && !detail.owns(exempt))
  total += replacements.size
  for (let i = 0; i < 10; i++) {
    camera.position.set(x + 2 * d * Math.sin(i), d * 2.6, z + 2 * d * Math.cos(i))
    camera.aspect = i % 2 ? 16 / 9 : 9 / 16
    camera.updateProjectionMatrix()
    centre.set(x, d * 0.5, z)
    camera.lookAt(centre)
    sightline.update(camera, centre, d)
    detail.select(camera, i % 3 === 0, i % 4 !== 0)
    const mesh = detail.mesh,
      geo = mesh.geometry
    assert(mesh.material.userData.durianEye.w === d)
    assert(mesh.visible && geo.drawRange.count > 0 && geo.drawRange.count <= geo.index!.count)
    assert(geo.drawRange.count % 3 === 0)
    const index = geo.index!.array,
      pos = geo.attributes.position
    for (let n = 0; n < geo.drawRange.count; n++) {
      const j = index[n]
      assert(j >= 0 && j < pos.count)
      piece.fromBufferAttribute(pos, j)
      assert(Number.isFinite(piece.x + piece.y + piece.z))
      assert(Math.abs(piece.x - x) < 2048 && Math.abs(piece.z - z) < 2048)
    }
    shots++
  }
  // A promoted building is absent immediately and after a skyline rebuild.
  const block = Array.from(replacements)[0]
  const before = detail.mesh.geometry.drawRange.count
  g.taken.add('b' + block)
  detail.remove(block)
  detail.select(camera, true, true)
  assert(!detail.owns(block) && detail.mesh.geometry.drawRange.count < before)
  detail.prepare(g, skip, survey, floor, false)
  while (detail.waiting) detail.paint((i) => assert(i !== block))
  assert(!detail.owns(block))
}
g.d = 400
detail.prepare(g, skip, survey, floor, false)
detail.select(camera, false, true)
assert(!detail.mesh.visible && !detail.shade.visible && detail.size === 0)
console.log(total, 'building replacements,', shots, 'views and five removal/rebuild cycles')

// Compare the camera-packed prefix to the unmodified transforms while
// selected cells move to and from the tail. A hidden instance cannot reappear.
const N = 2800
const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), N)
const panel = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4)
mesh.geometry.setAttribute('panel', panel)
const slots = new Int32Array(N),
  cells = new HorizonCells(slots)
const color = new T.Color()
cells.begin()
for (let i = 0; i < N; i++) {
  const group = i >> 4
  const x = ((group % 14) - 7) * 256 + (i % 4) * 44,
    z = (Math.floor(group / 14) - 6) * 256 + ((i >> 2) % 4) * 41
  cells.record(i, x, z, 60, 13, 20)
  mesh.setMatrixAt(i, new T.Matrix4().makeTranslation(x, 30, z))
  mesh.setColorAt(i, color.setRGB(i / N, 0, 0))
  panel.setXYZW(i, i, 3, 4, 5)
}
const matrix = new T.Matrix4()
const frustum = new T.Frustum()
let hidden = 0
for (let j = 0; j < 64; j++) {
  camera.position.set(311 * Math.cos(j / 9), 166, 311 * Math.sin(j / 9))
  camera.lookAt(720 * Math.sin(j * 0.27), 0, 720 * Math.cos(j * 0.27))
  camera.updateProjectionMatrix()
  cells.select(mesh, camera, 2420)
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  if (!j) mesh.setMatrixAt(slots[37], new T.Matrix4().makeScale(0, 0, 0))
  assert(mesh.count < N && mesh.count > 0)
  for (let i = 0; i < N; i++) {
    const q = slots[i]
    assert.equal(panel.getX(q), i)
    assert.equal(mesh.instanceColor!.getX(q), Math.fround(i / N))
    mesh.getMatrixAt(q, matrix)
    if (i === 37) assert.equal(matrix.elements[0], 0)
    else if (q >= mesh.count) {
      piece.setFromMatrixPosition(matrix)
      assert(!frustum.containsPoint(piece))
      hidden++
    }
  }
  for (const a of [mesh.instanceMatrix, panel, mesh.instanceColor!]) a.clearUpdateRanges()
}
console.log(
  hidden,
  'off-camera blocks culled across 64 turns with stable instance IDs, panel UVs and colours',
)

// The compact cache is rebuilt as optional layers arrive. Verify every
// map field and bit allocation, including storey overrides and row colours.
const cache = new HorizonData(g)
cache.sync()
cache.warm()
assert(cache.finish[0] && !cache.finish.at(-2))
const relief = new Relief(read('relief').h)
g.rows = new RowHouses(read('rows'), g)
cache.sync(relief, survey)
assert(!cache.finish[0])
for (let i = 0; i < sky.length; i += 288) cache.warm()
const { plan, y, finish } = cache
for (let i = 0; i < sky.length; i++) {
  const k = i * 6,
    j = i * 2
  const [x, z, w, d, h, width, depth, yaw] = sky[i]
  assert(plan[k] === x && plan[k + 1] === z && plan[k + 2] === width && plan[k + 3] === depth)
  assert(plan[k + 4] === Math.max(w, d) && plan[k + 5] === yaw && yaw >= 0 && yaw < 180)
  assert(y[j] === h && y[j + 1] === relief.height(x, z))
  const tint = g.rows.tint[i]
  const [style, rows, cols, side] = dimensions(sky[i], tint ? 15 : undefined)
  const floors = style >= 4 && style <= 7 ? g.housing.byIndex.get(i)?.[4] : undefined
  assert.equal(finish[j] & 1023, paintedStyle(style, i, survey.flags[i]))
  assert.equal(finish[j] >> 10, tint ? 13 + tint : (style === 7 ? 7 : 0) + (i % 7))
  assert.equal(finish[j + 1] & 31, floors ? Math.min(21, floors) : rows)
  assert.equal((finish[j + 1] >> 5) & 31, cols)
  assert.equal(finish[j + 1] >> 10, side)
}
console.log(sky.length, 'cached dimensions, heights, bearings, facade and roof coordinates verified')
