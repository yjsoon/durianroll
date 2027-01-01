/** The gallery must render every unlocked object, keep the camera clear
 * and leave the original map, stickers and save untouched. */
import './tiles-test'
import * as T from 'three'
import { createCanvas, loadImage, type Canvas } from '@napi-rs/canvas'
import { Harbour } from './src/harbour'
import { sets } from './src/sets'
import { makeProp } from './src/items'
import { specs } from './src/props'
import { isFind } from './src/districts'
import cells from './src/finds.json'
import { badge } from './src/finds'
import { Game } from './src/game'
import { gunzipSync } from 'node:zlib'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
Object.assign(globalThis, {
  Worker: class {
    postMessage() {}
  },
  window: {},
  innerWidth: 932,
  innerHeight: 822,
  document: { createElement: () => Object.assign(createCanvas(1, 1), { style: {}, setAttribute() {} }) },
})
const { IslandMap } = await import('./src/map')
const { collection, Turntable } = await import('./src/collection')
const game = new Game()
const map = new IslandMap(new T.Scene(), game, read('overview'), read('sky').sky)
game.port = new Harbour(read('harbour'))
for (const obj of map.specials.values()) obj.visible = false
const original = [...map.specials.values()].map((obj) => obj.position.toArray())
const { first, all, open, tickets } = collection(game, map, {
  'service/33/KENT RIDGE': true,
  'service/106/SHENTON WAY': true,
  'Kopi peng': true,
})
assert.equal(open.length, 4)
assert.equal(tickets.length, 2)
const viewer = new Turntable()
const path = process.argv[2]
if (path) mkdirSync(path, { recursive: true })
const entries = [first, ...all.map((a) => a.exhibit), ...tickets]
assert.equal(new Set(entries.map((e) => e.key)).size, entries.length)
// A bus ticket uses its deck type on the rail. Everything else has
// an individual icon, even port objects from the optional data file.
const staticModels = [first, ...all.map((a) => a.exhibit)]
const sheet = await loadImage('public/finds.webp')
const rows = Math.ceil(staticModels.length / 20)
assert.equal(sheet.width, 20 * 96)
assert.equal(sheet.height, rows * 96)
assert.equal(staticModels.length, Object.keys(cells).length, 'Run npm run badges after gallery changes')
const icons = createCanvas(sheet.width, sheet.height).getContext('2d')
icons.drawImage(sheet, 0, 0)
for (const [idx, item] of staticModels.entries()) {
  assert.equal(badge(item.name), idx, item.name + ' icon missing or moved. Run npm run badges')
  const pixels = icons.getImageData((idx % 20) * 96, Math.floor(idx / 20) * 96, 96, 96)
  let painted = 0
  for (let p = 3; p < pixels.data.length; p += 4) if (pixels.data[p] > 127) painted++
  assert(painted > 12, item.name + ' has a blank icon')
}
const goals = sets.flatMap((set) => set.items)
assert.equal(new Set(goals).size, goals.length, 'Collection sets must have unique members')
for (const name of goals) {
  assert(badge(name), name + ' missing from gallery')
  const k = specs.findIndex((s) => s[0] === name)
  if (k >= 0) assert(isFind(makeProp(name, k, 0, 0)), name + ' cannot trigger the award')
}
const clipped: string[] = []
for (const [idx, model] of entries.entries()) {
  viewer.select(model)
  const image = viewer.canvas as unknown as Canvas
  const w = image.width,
    h = image.height
  const frame = () => {
    const rgba = image.getContext('2d').getImageData(0, 0, w, h).data
    const buf = new Uint32Array(rgba.buffer)
    let hits = 0,
      edge = 0
    for (let i = 0; i < buf.length; i++)
      if (buf[i] !== 0xffe4f1ca) {
        hits++
        if (i < w || i >= (h - 1) * w || i % w === 0 || i % w === w - 1) edge++
      }
    return { hits, edge }
  }
  const { hits, edge } = frame()
  assert(hits > 550, model.name + ' blank')
  if (edge > 0) clipped.push(model.name)
  if (path) {
    console.log(idx, model.name, hits, edge)
    writeFileSync(path + '/' + idx.toFixed(2) + '.png', image.toBuffer('image/png'))
  }
  viewer.turn(0.58, 0.2)
  viewer.frame(50)
  assert(frame().hits > 300, model.name + ' cannot rotate')
}
assert.deepEqual(clipped, [])
assert(
  [...map.specials.values()].every(
    (obj, i) => !obj.visible && obj.position.toArray().every((v, k) => v === original[i][k]),
  ),
)
// The museum rotates a private copy of each passenger. Animated arms
// must not change the frame or geometry of a paused world object.
const { haul } = await import('./src/haul')
const { joinRide, animateRiders } = await import('./src/riders')
const { mat } = await import('./src/art')
const { durian, Expression } = await import('./src/durian')
const { model } = await import('./src/props')
const shell = durian(),
  expression = new Expression(shell)
const item = makeProp('Orchard test', 98, 0, 0)
const obj = new T.Group()
obj.add(new T.Mesh(model(item.k), mat))
obj.userData = { item, d: 7, original: 0.3, seat: new T.Vector3(0, 0, 0.5) }
joinRide(obj, item.id, item.k)
animateRiders([obj], 1.2)
const baseGeometry = (obj.children[0] as T.Mesh).geometry
const startFrame = obj.userData.rider.frame
for (const card of haul({
  shell,
  expression,
  stickers: [obj],
  game,
} as unknown as import('./src/view').View)) {
  const exhibit = card.object()
  let clone!: T.Object3D
  exhibit.traverse((o) => {
    if (o.userData.rider) clone = o
  })
  assert(clone)
  assert.notEqual(clone.userData.rider, obj.userData.rider)
  viewer.select({ ...card, object: () => exhibit })
  viewer.frame(0)
  viewer.frame(100)
  const frameA = clone.userData.rider.frame
  viewer.frame(340)
  const frameB = clone.userData.rider.frame
  assert.notEqual(frameA, frameB)
  viewer.turn(0.1, 0.1)
  viewer.frame(500)
  assert.equal(frameB, clone.userData.rider.frame)
  assert.equal(obj.userData.rider.frame, startFrame)
  assert.equal((obj.children[0] as T.Mesh).geometry, baseGeometry)
}
assert.equal(game.count, 0)

// A winning postcard keeps the island ring and Singapore crown from the last frame.
const { Finale, souvenir, celebration } = await import('./src/finale')
const stickers = game.islands.map((item) => {
  const island = new T.Group()
  island.add(souvenir({ map }, item))
  island.userData = { item, seat: new T.Vector3(0, 0, -0.627), original: 0.318, d: game.visual }
  return island
})
const view = {
  game,
  shell,
  expression,
  stickers,
  scene: new T.Scene(),
  camera: new T.PerspectiveCamera(),
} as unknown as import('./src/view').View
game.won = true
game.step(celebration + 0.01, 0, 0, false)
new Finale(view).pose(game.winTime)
const portrait = haul(view)[0]
const fruit = portrait.object()
assert(fruit.quaternion.equals(shell.quaternion))
for (const island of stickers) {
  const copy = fruit.children.find((o) => o.userData.item?.id === island.userData.item.id)!
  assert.notEqual(copy, island)
  assert(copy.position.equals(island.position) && copy.quaternion.equals(island.quaternion))
  assert(copy.scale.equals(island.scale))
}
viewer.select(portrait)
const picture = () => (viewer.canvas as unknown as Canvas).toBuffer('image/png')
const posed = picture()
viewer.frame(0)
viewer.frame(1500)
assert(posed.equals(picture()), 'the ring turns away before the player makes a postcard')
viewer.turn(0.42, 0)
viewer.frame(1600)
assert(!posed.equals(picture()), 'the player must still be able to turn the pile')
console.log('Gallery, rotation, framing and map state passed for', entries.length, 'models')
