import assert from 'node:assert/strict'
import wings from './src/market-wings.json'
import { finishTiles } from './tiles-test'
import { createCanvas } from '@napi-rs/canvas'
import { Game } from './src/game'
import { LiteRenderer } from './src/lite'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { aisle, heading } from './src/market'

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
