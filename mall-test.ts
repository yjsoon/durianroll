/** Selected shops must remain one physical object between the street,
 * skyline, atlas, collection and pickup. Run with npm run test-malls. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { Game, ring, type Chunk } from './src/game'
import { area, inPoly, dist, type Pt } from './src/geo'
import { polygon, surfaces } from './src/contact'
import { ionBase, ionLevels, ionPosts, ionCanopy, ionVisit } from './src/orchard'
import { Passages } from './src/passages'
import { malls, mallSkip, findMall } from './src/malls'
import { mallFacade, mallModel } from './src/mall-art'
import { clearViewpoint } from './src/location'
import { isSite, cityItems, shortName } from './src/districts'
import { Central } from './src/central'
import { badge } from './src/finds'
import { Housing } from './src/housing'
const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
Object.assign(globalThis, { document: { createElement: () => createCanvas(1, 1) } })
const overview = read('overview'),
  sky = read('sky').sky
const g = new Game()
g.configure(overview, sky, cityItems())
g.openings = new Passages(read('passages'), sky)
g.housing = new Housing(read('housing'))
const names = new Set<string>()
let near = 0,
  far = 0,
  levels = 0,
  displaced = 0,
  blocks = 0
const scene = new T.Scene(),
  central = new Central(scene)
const north = (x: number, z: number) => Math.floor(x / 2048) + '_' + Math.floor(z / 2048)
const selected = new Set([...malls.values()].map((m) => north(m.x, m.z)))
for (const m of malls.values()) {
  const [u, v] = m.landing
  for (const dx of [-250, 0, 250]) for (const dz of [-250, 0, 250]) selected.add(north(u + dx, v + dz))
}
for (const key of selected) {
  if (!overview.chunks.includes(key)) continue
  const chunk: Chunk = read(key)
  g.passages.add(chunk.r, key)
  for (const [, , , p, i] of chunk.b) {
    if (g.omitted.has(i)) continue
    const points = ring(p)
    g.footprints.set(i, points)
    const m = malls.get(i)
    if (m) {
      assert.deepEqual(m.points, points, m.name)
      blocks++
    }
  }
}
assert.equal(malls.size, 29)
assert.equal(blocks, malls.size)
assert.equal(mallSkip.size, 5)
for (const i of mallSkip) assert(g.omitted.has(i) && !malls.has(i))
for (const m of malls.values()) {
  const { index: i, name, x, z, landing } = m
  const original = g.building(i)
  assert(!names.has(name) && badge(name) > 0, name)
  names.add(name)
  assert.equal(findMall(name)?.index, i, name)
  assert.equal(original.name, name)
  assert.equal(original.points, m.points)
  assert.equal(shortName(original), m.short)
  assert.equal(sky[i][4], m.height)
  assert(g.buildingSize(i) >= m.height)
  assert(isSite(original) && !g.omitted.has(i))
  assert(m.story.length >= 60 && m.sign.length >= 3)
  assert(m.points.length >= 3 && area(m.points) < 0 && !inPoly(...landing, m.points), name)
  for (const t of m.sections) {
    levels++
    assert(t.height > t.low && t.low >= m.podium && t.height <= m.height && area(t.points) < -1, t.key)
    for (const [a, b] of t.points) assert(polygon(a, b, m.points, 0).distance < 0.1, t.key)
    if (t.low > m.podium)
      assert(
        m.sections.some(
          (under) =>
            under.height >= t.low &&
            under.height < t.height &&
            t.points.some(([u, v]) => polygon(u, v, under.points, 0).distance < 0.12),
        ),
        t.key,
      )
  }
  Object.assign(g, {
    x: landing[0],
    z: landing[1],
    d: 2,
    yaw: m.yaw,
    onDeck: false,
    underLink: undefined,
    bank: 0,
  })
  clearViewpoint(g)
  const shift = dist([g.x, g.z], landing)
  displaced = Math.max(displaced, shift)
  assert(shift < 0.001, name + ' viewpoint moved ' + shift)
  const angle = Math.atan2(x - g.x, g.z - z)
  assert(Math.cos(angle - m.yaw) > 0.95, name)
  const close = mallFacade(m, g.openings.get(i))
  const geometry = (close.children.at(-1) as T.Mesh).geometry as T.BufferGeometry
  const count = (mesh: T.BufferGeometry) => {
    for (const key of ['position', 'normal', 'color'])
      assert(mesh.attributes[key].array.every(Number.isFinite), name + ' ' + key)
    mesh.computeBoundingBox()
    assert(Math.abs(mesh.boundingBox!.min.y) < 0.32, name + ' base')
    assert(
      mesh.boundingBox!.max.y >= m.height - 0.02 && mesh.boundingBox!.max.y <= m.height + 5,
      name + ' top',
    )
    return mesh.index!.count / 3
  }
  const detailed = count(geometry)
  near += detailed
  assert(geometry.attributes.uv, name + ' missing plate')
  const a = mallModel(i, true),
    b = mallModel(i, true)
  assert(a !== b && a.geometry === b.geometry && geometry !== a.geometry)
  const simple = count(a.geometry)
  assert(simple < detailed && simple < 4200 && detailed < 65000, name + ' budget ' + simple + '/' + detailed)
  far += simple
  const instance = mallModel(i)
  assert.equal(instance.name, name)
  count(instance.geometry)
  central.update(g, () => 0)
  const distant = central.root.children.find((o) => o.name === name)
  assert(distant?.visible && distant.position.x === x && distant.position.z === z, name)
  central.update(g, () => 0, new Map([[i, close]]))
  assert(!distant.visible, name + ' duplicate facade')
  central.update(g, () => 0)
  assert(distant.visible)
  Object.assign(g, { x, z, d: original.s * 4 - 0.01 })
  g.contact(original)
  assert(!g.taken.has(original.id), name + ' early')
  Object.assign(g, { x, z, d: original.s * 4 })
  g.contact(original)
  g.contact(original)
  assert(g.taken.has(original.id) && g.hasFind(original) && g.book.get(name) === 1, name + ' collection')
  central.update(g, () => 0)
  assert(!distant.visible, name + ' floating')
  geometry.dispose()
}
assert.equal(levels, 64)
assert(far < 19500, far.toString())
assert.equal(g.landmarks, malls.size)
assert.equal(g.sets.count, 0)
const ion = g.special.find((t) => t.id === 'LION Orchard')!
assert.equal(ion.points, ionBase.points)
assert.equal(findMall('ION'), ionVisit)
for (const p of ionLevels) {
  assert(area(p.points) < 0)
  for (const [x, z] of p.points) assert(Math.hypot(x - ion.x, z - ion.z) <= ion.r)
}
for (const [x, z] of ionPosts) {
  assert(inPoly(x, z, ionCanopy.local))
  const hit = surfaces(ion, ion.x + x, ion.z + z, 2)
  assert(hit.some((h) => h.distance < -0.8 && h.top === ionCanopy.low))
}
const plaza = (reach: number) => surfaces(ion, ion.x - 21, ion.z - 56, reach)
assert(plaza(2).every((h) => h.distance > 1))
assert(plaza(17.49).every((h) => h.top !== 22 || h.distance > 0))
assert(plaza(17.51).some((h) => h.distance < 0 && h.bottom === 17.5))
for (let k = 0; k <= 100; k++) {
  const x = -2680 + k * 0.84,
    z = -2191.11 + (x + 2645.27) * 0.56
  assert(
    surfaces(ion, x, z, 2).every((h) => h.distance > 1),
    'Orchard Rd at ' + x,
  )
}
Object.assign(g, { x: ionVisit.landing[0], z: ionVisit.landing[1], d: 2, yaw: ionVisit.yaw, onDeck: false })
clearViewpoint(g)
assert(dist([g.x, g.z], ionVisit.landing) < 0.001)
g.d = 1000
g.take(ion)
assert.equal(g.sets.count, 1)
assert.equal(g.sets.awardAt(0)?.title, 'Window shopping')
assert.equal(findMall('Bugis plus')?.index, 74091)
assert.equal(findMall('   takashimaya ')?.index, 60677)
assert.equal(findMall('Orchard'), undefined)
console.log(
  malls.size +
    ' shopping sites, ' +
    levels +
    ' sections, ' +
    mallSkip.size +
    ' integrated towers, maximum jump correction ' +
    displaced.toFixed(2) +
    ' m',
)
console.log(
  near +
    ' detailed triangles, ' +
    far +
    ' skyline triangles. Heights, shared buffers, culling, thresholds and set passed.',
)
