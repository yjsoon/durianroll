// node --import tsx cbd-test.ts [optional output directory for turntable stills]
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas, GlobalFonts } from '@napi-rs/canvas'
import * as T from 'three'
import {
  cbd,
  cbdBase,
  cbdTower,
  cbdModel,
  cbdSkip,
  cbdWings,
  cbdStory,
  cbdSticker,
  setCbdHeights,
} from './src/cbd'
import { Game } from './src/game'
import { downtownItems } from './src/visits'
import { malls } from './src/malls'
import { cbdMaterial, warmCbdAtlas } from './src/cbd-atlas'
import { Central } from './src/central'
import { edge, clockwise } from './src/cbd-mesh'
import { polygon } from './src/contact'
import { LiteRenderer } from './src/lite'
import { landmarks, isLandmarkFootprint } from './src/landmarks'
import { area, segDist, inPoly } from './src/geo'

const sky = JSON.parse(gunzipSync(readFileSync('public/map/sky.bin')).toString()).sky
setCbdHeights(sky)
const data = JSON.parse(readFileSync('public/map/cbd.json', 'utf8'))
assert.deepEqual(data.merged, [...cbdSkip])
assert.equal(data.sites.length, cbd.size)
const out = process.argv[2]
if (out) mkdirSync(out, { recursive: true })
for (const index of cbdSkip) {
  assert(!cbd.has(index))
  assert(sky[index] !== undefined)
}
GlobalFonts.registerFromPath('node_modules/@fontsource/nunito/files/nunito-latin-900-normal.woff', 'Nunito')
Object.assign(globalThis, {
  innerWidth: 500,
  innerHeight: 500,
  devicePixelRatio: 1,
  window: {},
  document: { createElement: () => Object.assign(createCanvas(1, 1), { style: {}, setAttribute() {} }) },
})
// Cold start at the hawker centre, then jump directly to the CBD.
for (let i = 0; i < 22; ++i) assert(warmCbdAtlas())
const atlas = cbdMaterial()
assert.equal(atlas.map!.image.width, 2048)
assert.equal(atlas.map!.image.height, 2048)
assert(!warmCbdAtlas())
assert.equal(cbdMaterial(), atlas)
const render = new LiteRenderer()
const image = (file: string) =>
  writeFileSync(out + '/' + file + '.png', (render.domElement as any).toBuffer('image/png'))
const counts = [0, 0]
const scene = new T.Scene()
const backdrop = new T.Scene()
scene.fog = new T.Fog(0xcaeee4, 8, 14)
backdrop.fog = new T.Fog(0xcde9f2, 1100, 2800)
const cam = new T.PerspectiveCamera(34, 320 / 420, 0.05, 16)
let mat: T.Material | undefined
render.setSize(320, 420)
assert.equal(cbd.size, 46)
for (const [i, t] of cbd) {
  const [x, z, , , h] = sky[i]
  const record = data.sites.find((s: { sky: number }) => s.sky === i)
  assert.match(record.way, /^w[0-9]+$/)
  assert.deepEqual(
    [record.x, record.z, record.height, record.podium, record.name],
    [x, z, h, t.podiumHeight, t.name],
    t.name,
  )
  assert.deepEqual(record.tower, cbdTower(i)!.flat())
  assert.deepEqual(record.base ?? record.tower, cbdBase(i)!.flat())
  const wings = cbdWings(i)
  assert.deepEqual(
    record.wings,
    wings?.map((w) => ({ height: w.height, points: w.points.flat() })),
  )
  if (wings)
    for (const w of wings) {
      assert(t.podiumHeight > 0 && w.height > t.podiumHeight && w.height <= h, t.name)
      assert(Math.abs(area(w.points)) > 70, t.name)
    }
  assert.match(t.accent, /^#[a-f0-9]{6}$/)
  assert(t.short.length <= 16 && Number.isFinite(t.angle), t.name)
  assert.deepEqual([x, z, h], [t.x, t.z, t.height], t.name)
  assert(!isLandmarkFootprint(x, z), t.name)
  assert(cbdStory(i).length > 35, t.name)
  assert(t.height > t.podiumHeight)
  const ring = cbdTower(i)!
  const base = cbdBase(i)!
  for (const vertices of [ring, base]) assert(Math.abs(area(vertices)) > 150, t.name)
  for (const l of landmarks) {
    assert(!inPoly(l.x, l.z, base), l.name + ' / ' + t.name)
    const nearest = Math.min(...base.map((a, j) => segDist(l.x, l.z, a, base[(j + 1) % base.length])))
    assert(nearest > l.radius, l.name + ' near ' + t.name)
  }
  const sticker = cbdSticker(i)
  assert.equal(sticker.geometry, cbdModel(i, true).geometry)
  const tris = [0, 0]
  for (const far of [false, true]) {
    const model = cbdModel(i, far)
    assert.equal(model.children.length, 0)
    assert.equal(model.geometry, cbdModel(i, far).geometry)
    assert(!Array.isArray(model.material))
    if (!mat) mat = model.material as T.Material
    assert.equal(model.material, mat)
    const box = new T.Box3().setFromObject(model, true)
    assert(Math.abs(box.min.y) < 0.001, t.name)
    assert(Math.abs(box.max.y - h) < 0.1, t.name + ' top ' + box.max.y + ' vs ' + h)
    assert(Math.abs(box.max.y * sticker.scale.y - 1) < 0.002, t.name)
    for (const attr of ['position', 'color', 'uv', 'normal']) {
      const a = model.geometry.attributes[attr]
      assert.equal(a.count, model.geometry.attributes.position.count)
      assert(a.array.every(Number.isFinite), t.name)
      if (attr === 'uv')
        assert(
          a.array.every((n) => n > 0 && n < 1),
          t.name,
        )
    }
    // Unit-length normals catch degenerate corners that would shade black
    // or leave holes in the CPU renderer. Ground contacts must follow the
    // map to within the lobby overhang or a planter's width.
    const points = model.geometry.attributes.position
    const normals = model.geometry.attributes.normal
    for (let j = 0; j < points.count; j++) {
      assert(Math.hypot(normals.getX(j), normals.getY(j), normals.getZ(j)) > 0.99, t.name)
      if (points.getY(j) > 0) continue
      const u = x + points.getX(j),
        v = z + points.getZ(j)
      if (!inPoly(u, v, base))
        assert(
          base.some((a, k) => segDist(u, v, a, base[(k + 1) % base.length]) < 3.5),
          t.name,
        )
    }
    tris[+far] = model.geometry.index!.count / 3
    counts[+far] += tris[+far]
    if (out) {
      scene.clear()
      render.backdrop = 0xffe4f1ca
      const holder = new T.Group()
      holder.scale.setScalar(1 / box.getSize(new T.Vector3()).length())
      holder.rotation.y = t.angle
      model.position.sub(box.getCenter(new T.Vector3()))
      holder.add(model)
      scene.add(holder)
      const p = far ? 0.62 : 0.27
      cam.position.set(0, 1.86 * Math.sin(p), 1.86 * Math.cos(p))
      cam.lookAt(0, 0, 0)
      render.render(scene, cam)
      image((far ? 'distant-' : 'model-') + i)
    }
  }
  assert(tris[1] < tris[0], t.name)
  if (out) {
    console.log(i, t.short, ...tris)
    const tower = cbdModel(i)
    tower.position.set(x, 0, z)
    backdrop.add(tower)
  }
}
assert(counts[0] < cbd.size * 890 && counts[1] < cbd.size * 265)
if (out) {
  const atlas = (mat as T.MeshLambertMaterial).map!.image
  writeFileSync(out + '/atlas.png', (atlas as any).toBuffer('image/png'))
  render.backdrop = undefined
  render.setSize(2000, 560)
  const eye = new T.PerspectiveCamera(27, 2000 / 560, 0.5, 3800)
  eye.position.set(458, 83, 206)
  eye.lookAt(-420, 107, 286)
  render.render(backdrop, eye)
  image('skyline')
}
console.log(cbd.size, 'custom buildings, one material, near and far triangle totals', counts)

// Isolate the site under test without skipping steering, wall response,
// actual pickup detection, the collection rail or the visible scene.
const game = new Game()
const central = new Central(new T.Scene())
const floor = () => 0
const overview = JSON.parse(gunzipSync(readFileSync('public/map/overview.bin')).toString())
game.configure(overview, sky, [])
Object.assign(game, {
  onDeck: false,
  items: [],
  mrt: undefined,
  large: [],
  footbridges: [],
  x: -396,
  z: 285,
  d: 3,
})
central.update(game, floor)
const nearMallNames = [...malls.values()]
  .filter((m) => Math.hypot(m.x - game.x, m.z - game.z) <= 1250)
  .map((m) => m.name)
const expectedNames = [...[...cbd.values()].map((t) => t.name), ...nearMallNames].sort()
assert.deepEqual(
  central.root.children
    .filter((m) => m.visible)
    .map((m) => m.name)
    .sort(),
  expectedNames,
)
let walls = 0
for (const [index, t] of cbd) {
  assert(!game.omitted.has(index), t.name)
  game.blocks.clear()
  game.blocks.set(Math.floor(t.x / 256) * 1e5 + Math.floor(t.z / 256), [index])
  const faces = [{ points: cbdBase(index)!, height: t.podiumHeight || t.height, bottom: 0 }]
  if (t.podiumHeight) {
    faces.push({ points: cbdTower(index)!, height: t.height, bottom: t.podiumHeight })
    for (const w of cbdWings(index) ?? []) faces.push({ ...w, bottom: t.podiumHeight })
  }
  for (const { points, height, bottom } of faces) {
    const r = clockwise(points)
    const edges = r.map((a, k) => edge(a, r[(k + 1) % r.length])).sort((a, b) => b.span - a.span)
    let tested = false
    for (const e of edges) {
      if (e.span < 5) continue
      const [x, z] = e.along(0.5, 2.7)
      if (polygon(x, z, r, height).distance < 2.4) continue
      if (bottom && polygon(x, z, cbdBase(index)!, bottom).distance > -0.01) continue
      // For example, reach the tall wall of 16 Collyer Quay across the
      // top of its shorter wing, which covers the rest of the podium.
      let roof = bottom
      for (const wing of cbdWings(index) ?? []) {
        if (wing.height < height && inPoly(x, z, wing.points)) roof = Math.max(roof, wing.height)
      }
      Object.assign(game, { x, z, d: 2.5, yaw: e.dir + Math.PI, vx: 0, vz: 0, roof, bank: 0 })
      for (let k = 0; k < 70; k++) game.step(1 / 60, 0, 1, true)
      const stop = polygon(game.x, game.z, r, height)
      if (Math.abs(stop.distance - game.d * 0.49) < 0.23) {
        tested = true
        walls++
        break
      }
    }
    assert(tested, t.name + ' wall ' + height)
  }
  const item = game.building(index)
  assert.equal(downtownItems(game).find((b) => b.idx === index)?.s, item.s)
  Object.assign(game, { x: t.x, z: t.z, d: item.s * 4 - 0.01, vx: 0, vz: 0, roof: 0, bank: 0 })
  game.step(1 / 60, 0, 1)
  assert(!game.taken.has(item.id), 'Early collection of ' + t.name)
  assert.equal(item.s, Math.max(t.height, ...sky[index].slice(5, 7)), t.name)
  game.d = item.s * 4
  game.step(1 / 60, 0, 1)
  assert(game.taken.has(item.id), 'Could not collect ' + t.name)
  assert.equal(game.finds[0].name, t.name)
  assert.equal(game.showcase, 0)
  central.update(game, floor)
  assert(!central.root.children.some((m) => m.visible && m.name === t.name), t.name + ' still visible')
}
assert.equal(game.landmarks, cbd.size)
console.log(walls, 'wall approaches,', game.landmarks, 'sites collected with no pause')
