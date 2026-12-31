import assert from 'node:assert/strict'
import wings from './src/market-wings.json'
import { finishTiles } from './tiles-test'
import { createCanvas } from '@napi-rs/canvas'
import { Game, marketSites } from './src/game'
import { LiteRenderer } from './src/lite'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { aisle, heading, local, world } from './src/market'

import * as T from 'three'
const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
class Worker {
  onmessage: any
  postMessage(name: string) {
    this.onmessage({ data: { name, data: read(name) } })
  }
}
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

await finishTiles()
assert.equal(wings.food.length + map.hall.bays.length, 83)
assert.equal(wings.produce.length, 259)
for (const [x, z] of wings.produce) if (x > 34) assert(Math.abs(z) > 3.65)
for (const [x, z] of wings.food) if (x > -10 && x < 37) assert(z < -7 || z > 9)
const ray = new T.Raycaster(),
  dir = new T.Vector3()
const hits: T.Intersection[] = []
const failures: string[] = []
let count = 0,
  angle = 0
// Sample rendered geometry after each procedural cut, including stall
// shutters and meals. The line ends just inside the spikes.
renderer.render = () => {
  const a = view.camera.position,
    b = view.shell.position
  ray.set(a, dir.copy(b).sub(a).normalize())
  ray.far = b.distanceTo(a) - g.d * 0.38
  count++
  for (const root of [map.hall.root, map.plinth]) {
    root.updateMatrixWorld()
    root.traverseVisible((o) => {
      if (!(o instanceof T.Mesh)) return
      hits.length = 0
      ray.intersectObject(o, false, hits)
      if (hits.length)
        failures.push(
          JSON.stringify({
            x: g.x,
            z: g.z,
            d: g.d,
            angle,
            zoom: view.zoom,
            tilt: view.tilt,
            part: o.name || o.parent?.name || 'wing',
            at: hits[0].point,
          }),
        )
    })
  }
}
for (const [width, height] of [
  [720, 405],
  [390, 844],
]) {
  Object.assign(globalThis, { innerWidth: width, innerHeight: height })
  view.resize()
  for (const [u, v, d] of [
    [-6, 0, 1],
    [0, 0, 0.6],
    [4, -2.68, 0.79],
    [5.7, 0, 1.36],
    [6.14, 1.68, 1.61],
    [7, 4.69, 1.4],
    [10, 4, 3.4],
    [20, 0, 2],
    [17, 0, 3.2],
    [30, 0, 4.38],
    [35, 0, 2],
    [39, 0, 3],
    [41, 0, 4.38],
    [44, 0, 1.03],
    [45, 0, 1.7],
    [47, 0, 1.7],
    [46, 1, 3.6],
    [49, 0, 4.38],
  ]) {
    Object.assign(g, aisle(u, v), { d, onDeck: true })
    view.d = d
    view.rise = 0
    view.pop = 0
    map.dirty = true
    map.update(1)
    view.crest = view.floorHeight()
    for (const [zoom, tilt] of [
      [1, 0],
      [2.1, 0],
      [0.66, -0.11],
      [1.7, -0.11],
      [1.3, 0.28],
      [2, 0.68],
    ])
      for (let k = 0; k < 16; k++) {
        g.yaw = heading + (Math.PI * k) / 8
        view.zoom = zoom
        view.tilt = tilt
        angle = k
        view.draw(0, 1)
      }
  }
}
console.log(count, 'food centre and ramp views,', failures.length, 'obstructions')
assert.equal(failures.length, 0, failures.slice(0, 4).join('\n'))

// Representative loaded heights from the cat walk and the normal exit.
// Check the actual triangles, before the camera's sightline shader cuts
// away any occluders. A tooth can brush a wall but the husk must clear it.
const frontage = map.specials.get('market')!
const flags = map.street.bunting!
const rest = flags.mesh.geometry.attributes.position.array.slice()
const triangle = new T.Triangle(),
  centre = new T.Vector3(),
  closest = new T.Vector3()
function clearance(root: T.Object3D, f: number, r: number, y: number) {
  root.updateWorldMatrix(true, true)
  let best = Infinity
  const { x, z } = world(f, r)
  centre.set(x, y, z)
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const {
      index,
      attributes: { position },
    } = o.geometry
    for (let i = 0; i < (index?.count ?? position.count); i += 3) {
      triangle.setFromAttributeAndIndices(
        position,
        index?.getX(i) ?? i,
        index?.getX(i + 1) ?? i + 1,
        index?.getX(i + 2) ?? i + 2,
      )
      triangle.a.applyMatrix4(o.matrixWorld)
      triangle.b.applyMatrix4(o.matrixWorld)
      triangle.c.applyMatrix4(o.matrixWorld)
      triangle.closestPointToPoint(centre, closest)
      best = Math.min(best, closest.distanceToSquared(centre))
    }
  })
  return Math.sqrt(best)
}
for (const [f, r, y, d] of [
  [-1.4, -4.9, 1.59, 2.71],
  [11.11, -4.9, 3.05, 3.29],
  [28.95, -4.9, 2.45, 4.02],
  [58.48, -4.73, 3.5, 5.1],
  [72.51, -4.37, 5.13, 6.29],
  [72.27, -4.13, 6.17, 6.31],
]) {
  assert(clearance(frontage, f, r, y) > 0.43 * d, 'market at ' + f)
  flags.lift(f, r, y, d)
  assert(flags.mesh.visible && clearance(flags.mesh, f, r, y) > 0.68 * d, 'pennants at ' + f)
}
// Neither the solid billboard nor its lettering should cross the centre
// ray as the camera follows a three-metre fruit past the fruit counter.
for (const [eyeF, eyeY, fruitF, fruitY] of [
  [1.28, 9.33, 11.11, 3.05],
  [7.09, 9.21, 17.57, 2.71],
]) {
  const eye = world(eyeF, -4.9),
    fruit = world(fruitF, -4.9)
  const at = new T.Vector3(eye.x, eyeY, eye.z)
  const along = new T.Vector3(fruit.x, fruitY, fruit.z).sub(at)
  ray.far = along.length()
  ray.set(at, along.normalize())
  assert(!ray.intersectObject(frontage, true).length, 'market sign obscures the cats')
}
assert.notDeepEqual(rest, flags.mesh.geometry.attributes.position.array)
flags.lift(100, -4, 4, 7)
assert.deepEqual(rest, flags.mesh.geometry.attributes.position.array, 'cord settles to its original height')

// Approach the freestanding fruit counter from the pavement. It sits
// outside the main building footprint, across the former open notch.
const market = marketSites()[0],
  cart = new Game()
cart.onDeck = false
for (const f of [1, 3.5, 6.5]) {
  Object.assign(cart, world(f, -7.05), { d: 1.2 })
  cart.contact(market)
  const front = local(cart.x, cart.z).r
  assert(front > -6.65 && front < -6.22, 'fruit counter at ' + f)
}
const pots = cart.stock.filter((t) => t.id.startsWith('marketpot/'))
assert.equal(new Set(pots.map((t) => t.id)).size, 6)
for (const pot of pots) {
  Object.assign(cart, { x: pot.x, z: pot.z, d: pot.s * 4 - 0.01 })
  cart.contact(pot)
  assert(!cart.taken.has(pot.id))
  cart.d = pot.s * 4
  cart.contact(pot)
  cart.contact(pot)
  assert(cart.taken.has(pot.id))
}
assert.equal(cart.count, 6)
console.log('Seng Poh stalls, sign, pennants and collectible pots clear')
