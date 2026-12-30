/** The gallery must render every unlocked object, keep the camera clear
 * and leave the original map, stickers and save untouched. */
import './tiles-test'
import * as T from 'three'
import { createCanvas, type Canvas } from '@napi-rs/canvas'
import { Harbour } from './src/harbour'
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
assert.equal(game.count, 0)
console.log('Gallery, rotation, framing and map state passed for', entries.length, 'models')
