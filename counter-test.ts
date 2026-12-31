/** Hit a crate, stop touching the controls and watch both bounces.
 * Check the actual packed instance rows after frustum culling. */
import './tiles-test'
import * as T from 'three'
import { createCanvas } from '@napi-rs/canvas'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { Game, makeProp, type Item } from './src/game'
import { aisle } from './src/market'
import { floorAt } from './src/actors'

const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
Object.assign(globalThis, {
  Worker: class {
    onmessage: any
    postMessage(name: string) {
      this.onmessage({ data: { name, data: read(name) } })
    }
  },
  document: { createElement: () => createCanvas(8, 8) },
})
const { IslandMap } = await import('./src/map')
const g = new Game()
const map = new IslandMap(new T.Scene(), g, read('overview'), read('sky').sky)
await map.init()
const cam = new T.PerspectiveCamera(54, 1.77, 0.02, 100)
const matrix = new T.Matrix4()
function visible(item: Item) {
  for (const m of map.props.values())
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, matrix)
      const a = matrix.elements
      if (
        Math.abs(a[12] - item.x) < 0.00023 &&
        Math.abs(a[14] - item.z) < 0.0001 &&
        Math.abs(a[13] - floorAt(item) - (item.lift || 0)) < 0.0001
      )
        return true
    }
  return false
}
let renders = 0,
  repacks = 0
const pack = map.updateProps.bind(map)
map.updateProps = () => {
  repacks++
  pack()
}
const run = () => {
  g.elapsed += 1 / 60
  if (g.delivery.moving) g.delivery.advance(g)
  map.update(g.elapsed)
  map.rows.select(cam, false)
  renders++
}
const box = g.stock.find((t) => t.k === 30 && t.indoor)!
Object.assign(g, aisle(13.44, 0), { d: 1.21 })
cam.position.set(g.x, 7.9, g.z + 3.4)
cam.lookAt(box.x, 4.7, box.z)
run()
g.vx = 1.78
// The cook already has a dish and a lime in motion. Only count fruit
// added by this impact and still check every one through both arcs.
const previous = new Set(g.stock)
g.delivery.strike(g, box, 0.27, -1, 0)
assert(g.delivery.moving)
const loose = g.stock.filter((t) => !previous.has(t))
assert.equal(loose.length, 4)
assert(loose.every((t) => t.toss?.airborne))
assert.equal(g.delivery.moving, loose.length)
let lower = 0,
  upper = 0
for (let i = 0; i < 74; i++) {
  run()
  for (const f of loose) {
    assert(visible(f), f.name + ' not drawn at ' + g.elapsed)
    const u = f.toss ? (g.elapsed - f.toss.start) / f.toss.duration : 1
    if (u < 0.716 && f.lift! > 0.461) upper++
    if (u > 0.716 && f.lift! > 0.121) lower++
  }
}
assert(upper > 35 && lower > 8)
assert.equal(g.delivery.moving, 0)
assert(repacks <= 4, 'repacked idle props ' + repacks + ' times')
console.log(renders, 'frames', repacks, 'repacks', upper, lower, 'first and second arc checks')
