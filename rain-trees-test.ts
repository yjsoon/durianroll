/** node --import tsx rain-trees-test.ts */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { Game } from './src/game'
import { Groves } from './src/groves'
import { trees, heritageRainTree, treeName } from './src/heritage'
import { oldRainTree } from './src/fig'
import { model, smallModel } from './src/props'
import { parkCanopy } from './src/park-canopy'
import { rainTree } from './src/swarm/rain-trees'
import { surfaces } from './src/contact'
import { LiteRenderer } from './src/lite'
import { makeProp } from './src/items'
import { floorAt } from './src/actors'

const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
const close = (a: number, b: number) => assert(Math.abs(a - b) < 0.001, a + ' vs ' + b)

function shape(g: T.BufferGeometry, radius: number, max: number) {
  assert(g.index && g.index.count > 0 && g.index.count / 3 <= max)
  const p = g.attributes.position
  let r = 0
  for (let i = 0; i < p.count; i++) r = Math.max(r, Math.hypot(p.getX(i), p.getZ(i)))
  g.computeBoundingBox()
  close(g.boundingBox!.min.y, 0)
  close(g.boundingBox!.max.y, 1)
  close(r, radius)
  for (const key of ['position', 'normal', 'color']) assert(g.attributes[key].array.every(Number.isFinite))
}
shape(model(18), 0.49, 2400)
shape(smallModel(18), 0.49, 48)
shape(oldRainTree(), 0.5, 2600)
shape(oldRainTree(true), 0.5, 280)
shape(parkCanopy(10), 1, 800)
shape(parkCanopy(20), 1, 200)
shape(parkCanopy(30), 1, 40)
assert.equal(oldRainTree(), oldRainTree())

// The grove still includes all seven bird's-nest ferns. No new material
// batch for a fern or the little green plaque facing the heritage approach.
function countColour(g: T.BufferGeometry, hex: number) {
  const shade = new T.Color(hex)
  const c = g.attributes.color
  let count = 0
  for (let i = 0; i < c.count; i++)
    if (Math.abs(c.getX(i) - shade.r) + Math.abs(c.getY(i) - shade.g) + Math.abs(c.getZ(i) - shade.b) < 1e-5)
      count++
  return count
}
const fern = countColour(rainTree(844, 'near'), 0xbada39)
assert(fern > 0)
for (const g of [model(18), oldRainTree(), parkCanopy(10)]) assert.equal(countColour(g, 0xbada39), fern)
assert(countColour(oldRainTree(), 0x1d7044) > 0)
assert.equal(countColour(model(18), 0x1d7044), 0)
assert.equal(countColour(parkCanopy(20), 0xbada39), 0)
const registered = trees.filter(heritageRainTree)
assert.equal(registered.length, 14)
assert.deepEqual(new Set(registered.map(treeName)), new Set(['Rain Tree', 'Samanea saman']))

Object.assign(globalThis, {
  innerWidth: 640,
  innerHeight: 360,
  devicePixelRatio: 1,
  window: { addEventListener() {} },
  document: { body: { prepend() {} }, createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { View } = await import('./src/view')
const { IslandMap } = await import('./src/map')
const g = new Game()
const view = new View(g, new LiteRenderer())
const map = (view.map = new IslandMap(view.scene, g, read('overview'), read('sky').sky))
g.onDeck = false
g.pickup = (t) => view.attach(t)
const park = new Groves(read('park-canopy')).around(-891, -8534, 2).find((t) => t.crown?.[1] === 10)!
const road = new Groves(read('greenery')).around(-1697, -319, 2).find((t) => t.crown?.[1] === 0)!
assert(road && park)
const civic = registered.find((t) => t.id === 'tree/ht-2015-255')!
const other = trees.find((t) => !heritageRainTree(t))!
const street = makeProp('test/street', 18, -2643, 74)
const cases = [
  [street, model(18), model(18)],
  [other, model(62), model(62)],
  [civic, oldRainTree(), oldRainTree()],
  [road, parkCanopy(10), parkCanopy(20)],
  [park, parkCanopy(10), parkCanopy(20)],
] as const
for (const [t, near, collected] of cases) {
  Object.assign(g, { x: t.x, z: t.z + 4, d: 0.85, items: [t] })
  map.updateProps()
  const slot = map.obstacles.find((o) => o.item === t)!
  assert(slot && slot.m.geometry === near)
  const transform = new T.Matrix4()
  slot.m.getMatrixAt(slot.slot, transform)
  const pos = new T.Vector3().setFromMatrixPosition(transform)
  const scale = new T.Vector3().setFromMatrixScale(transform)
  close(pos.x, t.x)
  close(pos.z, t.z)
  const floor = t.crown ? 0 : floorAt(t)
  assert(Math.abs(pos.y + scale.y - floor - t.s) < 0.01)
  if (t.crown) {
    close(scale.x, t.crown[0])
    close(scale.z, t.crown[0])
    g.z = t.z + 66
    map.updateProps()
    const middle = view.scene.children.find(
      (m) => m instanceof T.InstancedMesh && m.visible && m.geometry === parkCanopy(20),
    )
    assert(middle)
    g.z = t.z + 4
  }
  assert(surfaces(t, t.x, t.z, g.d)[0].distance < 0)
  g.z = t.z
  g.d = t.s * 4 - 0.01
  g.contact(t)
  assert(!g.taken.has(t.id))
  g.x = t.x
  g.z = t.z
  view.d = g.d = t.s * 4
  g.contact(t)
  assert(g.taken.has(t.id))
  map.updateProps()
  assert(!slot.m.visible)
  const mesh = view.stickers.at(-1)!.children[0] as T.Mesh
  assert.equal(mesh.geometry, collected)
  if (t.crown) close(mesh.scale.x, t.crown[0] / t.s)
}
console.log(
  'Rain trees passed. Fourteen registered specimens, street and park LODs, seven ferns, plaques and 4× pickups.',
)
