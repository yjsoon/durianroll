import { clearViewpoint } from './src/location'
import { joinRoad } from './src/road-level'
import { finishTiles } from './tiles-test'
import { createCanvas } from '@napi-rs/canvas'
import { Game } from './src/game'
import { LiteRenderer } from './src/lite'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { aisle, heading, hallLocal, world, theta } from './src/market'
import { place } from './src/guide'
import * as T from 'three'
const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
class Worker {
  onmessage: any
  postMessage(name: string) {
    this.onmessage({ data: { name, data: read(name) } })
  }
}
const output = process.argv[2] || '/tmp/angles'
mkdirSync(output, { recursive: true })
Object.assign(globalThis, {
  innerWidth: 720,
  innerHeight: 405,
  devicePixelRatio: 1,
  window: { addEventListener() {} },
  Worker,
  document: {
    body: { prepend() {} },
    createElement: () => Object.assign(createCanvas(8, 8), { style: {} }),
  },
})
const { IslandMap } = await import('./src/map.ts'),
  { View } = await import('./src/view.ts')
class Camera extends LiteRenderer {
  setPixelRatio(r: number) {
    this.ratio = 1
  }
}
const g = new Game(),
  renderer = new Camera(),
  view = new View(g, renderer)
const map = new IslandMap(view.scene, g, read('overview'), read('sky').sky)
view.map = map
await map.init()
const frame = (n: number) => {
  view.draw(0.016, g.streetTime)
  const file = output + '/' + n.toFixed(2) + '.png'
  writeFileSync(file, (renderer.domElement as any).toBuffer('image/png'))
  const bodies = g.actors.filter((a) => a.k === 19 && Math.hypot(a.x - g.x, a.z - g.z) < 40)
  console.log(
    n,
    Math.round(g.x),
    Math.round(g.z),
    place(g),
    bodies.map((i) => i.route + ' ' + i.dest),
  )
}
function size(x: number, y: number) {
  Object.assign(globalThis, { innerWidth: x, innerHeight: y })
  view.resize()
}
function at(point: { x: number; z: number }, d: number, yaw: number, inside: boolean, time = 0) {
  Object.assign(g, point, { d, streetTime: time, yaw, onDeck: inside })
  view.d = d
  view.rise = 0
  view.pop = 0
  map.dirty = true
  map.update(time)
  view.crest = view.floorHeight()
}
for (const [i, [u, v, yaw, zoom = 1, diam = 0.6, tilt = 0]] of [
  [0, 0, 0],
  [0, 0, Math.PI / 2],
  [0, 0, -Math.PI / 2],
  [0, 0, Math.PI],
  [0, -2.5, -Math.PI / 2],
  [3, 1, 1.34],
  [3, 5, Math.PI / 2],
  [10, -1, Math.PI / 2],
  [13, -1.5, 0, 2.1, 1.52, 0.21],
  [22, 1, -1.2, 1.3, 2.1],
  [27, -1, 1.45, 1.1, 2.72],
  [32, 0, 0, 1, 3.18],
  [42, 0, Math.PI, 1, 2.6],
  [45, 0, 1.2, 1, 2],
  [45, 0, 0, 1, 0.7],
  [-5.6, 0, 0],
  [0.68, -1.8, 0],
  [20, 0, 0.43, 1.15, 1],
].entries()) {
  at(aisle(u, v), diam, heading + yaw, true, i * 0.4)
  view.zoom = zoom
  view.tilt = tilt
  frame(i)
}
view.zoom = 1
view.tilt = 0
size(388, 836)
for (const [i, [u, d, yaw]] of [
  [0, 0.6, 0],
  [3, 1, 0.22],
  [15, 2.1, 0],
  [27, 3.1, 0],
  [42, 3.15, 0],
  [0, 0.6, -Math.PI / 2],
].entries()) {
  at(aisle(u, 0), d, heading + yaw, true, i * 0.81)
  frame(20 + i)
}
size(840, 472)
for (const [i, [f, r, dir, d = 0.75]] of [
  [40, 0, 0],
  [50, -4.7, -Math.PI / 2],
  [60, -1.8, 0.01],
  [72, 8.9, Math.PI],
  [20, -3.7, Math.PI],
  [5, 1, Math.PI],
  [-10, -5, Math.PI],
  [34, -4, 0.03],
  [73, 0.2, Math.PI],
  [99, -1, 0],
  [30, 8.2, Math.PI / 2],
  [3, -4, Math.PI / 2, 3.7],
  [10, -3, -Math.PI / 2, 1.5],
  [68, -3, -Math.PI / 2, 1],
  [50, -4, -1.55, 0.71],
].entries()) {
  at(world(f, r), d, Math.PI * 0.5 - theta + dir, false, i * 1.53)
  frame(30 + i)
}
for (const [i, [x, z, yaw, t, d]] of [
  [-2607, -101, -Math.PI / 2, 46, 1.2],
  [-2618, -97, -Math.PI / 2, 46, 0.72],
  [-2639, -99, Math.PI / 2, 46, 1.2],
  [-2574, -109, Math.PI / 2, 48, 1.2],
  [-2547, -108, -Math.PI / 2, 48, 0.81],
  [466, 192, -2.45, 3, 1.18],
  [461, 183, -2.6, 3, 0.88],
  [507, 17, 0.35, 3, 0.8],
  [-2630, -98, 3.14, 46, 0.68],
  [-2629, -103, 3.14, 46, 2.5],
  [0, 400, 1.1, 68, 52],
  [-138, 180, 1.7, 0, 42],
  [870, 421, -0.88, 0, 44],
  [143, 243, 1.3, 0, 10],
].entries()) {
  await map.request(Math.floor(x / 2048) + '_' + Math.floor(z / 2048))
  at({ x, z }, d, yaw, false, t)
  await finishTiles()
  frame(50 + i)
}

const { directory, stopView } = await import('./src/bus-stops')
const { default: assert } = await import('node:assert/strict')
// A player can look up from the street and reset to the arrival view
// without moving the ball or changing the spin of its pickups.
at({ x: -705.59, z: 718.73 }, 2, Math.PI / 6, false, 6)
view.arrive()
view.tilt = -0.46
frame(64)
const look = view.camera.getWorldDirection(new T.Vector3())
assert(look.y > 0.1 && view.camera.position.y > view.crest + 1)
view.zoom = 1.5
g.yaw += 1
view.centreCamera()
assert.equal(view.tilt, 0)
assert.equal(view.zoom, 1)
assert(Math.abs(g.yaw - Math.PI / 6) < 0.001)
g.d = view.d = 0.6
view.crest = 0
view.rise = 0
for (const [idx, d] of directory(g.traffic!, g)
  .filter((d) => d.pin)
  .entries()) {
  const { x, z, yaw, wait } = stopView(g.traffic!, g, d)
  g.streetTime += wait
  await map.jump(x, z, true)
  g.yaw = yaw
  view.arrive()
  frame(70 + idx * 3)
  for (let i = 0; i < 144; i++) g.step(1 / 60, 0, 0)
  frame(71 + idx * 3)
  assert(
    g.actors.some(
      (a) =>
        a.route === d.service.route && a.dest === d.service.dest && Math.hypot(a.x - d.x, a.z - d.z) < 12,
    ),
  )
  for (let i = 0; i < 310; i++) g.step(1 / 60, 0, 0)
  frame(72 + idx * 3)
}

// Use the real road links after the collision tiles are loaded. A point can
// be close to its bridge but land inside a wall and collapse the camera arm.
await Promise.all([map.housingReady, map.signsReady, finishTiles()])
g.outing = true
g.quick = g.countdown = g.cinematic = false
const bridges = map.roads.footbridges
assert(bridges.length >= 13)
for (const [width, height] of [
  [960, 540],
  [390, 844],
]) {
  size(width, height)
  for (const pin of bridges) {
    const label = `${pin.name} at ${width}×${height}`
    const [x, z] = pin.landing!
    g.d = view.d = 2
    g.yaw = pin.yaw!
    g.streetTime = 0
    g.moving = g.onDeck = false
    await map.jump(x, z, true)
    if (pin.route === undefined || !joinRoad(g, pin.route, pin.metres)) clearViewpoint(g)
    const shift = Math.hypot(x - g.x, z - g.z)
    map.dirty = true
    view.arrive()
    view.tilt = pin.pitch ?? 0
    await finishTiles()
    for (let i = 0; i < 4; i++) {
      map.update(0)
      await finishTiles()
    }
    g.step(1 / 60, 0, 0)
    view.draw(1 / 60, 0)
    const eye = view.camera.position
    const back = (eye.z - g.z) * Math.cos(g.yaw) - (eye.x - g.x) * Math.sin(g.yaw)
    assert(shift < 0.2, `${label} displaced by ${shift.toFixed(2)} m on arrival`)
    assert(back >= 2.6 * g.d, `${label} camera pushed in to ${back.toFixed(2)} m`)
    if (pin.name === 'Helix Bridge' || pin.name === 'Cavenagh Bridge') {
      assert(!g.waterContact, label + ' landed in the water')
      const centre = new T.Vector3(pin.x, 5, pin.z).project(view.camera)
      assert(
        Math.max(Math.abs(centre.x), Math.abs(centre.y), Math.abs(centre.z)) < 1,
        label + ' out of frame',
      )
    }
  }
  console.log(bridges.length, 'bridge cameras clear at', width, '×', height)
}
