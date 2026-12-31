import { strict as assert } from 'node:assert'
import { statSync } from 'node:fs'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { tileReader } from './src/relief'
import { finishTiles } from './tiles-test'
import {
  MarketBoards,
  rectangle,
  firstWing,
  lastWing,
  boardCount,
  boardSize,
  wingCell,
} from './src/market-boards'
import { menus } from './src/menus'
import { menu } from './src/swarm/hawker-signs'
import wings from './src/market-wings.json'

Object.assign(globalThis, { document: { createElement: () => createCanvas(1, 1) } })
const make = tileReader.read
let calls = 0
tileReader.read = (id) => {
  calls++
  assert.equal(id, 'hawker')
  return make(id)
}
const stalls = new MarketBoards()
assert.equal(calls, 0, 'no menu for an inland or island visit')
assert.equal(firstWing, 10)
assert.equal(lastWing, 22)
assert.equal(boardCount, 38)
assert.equal(wings.food.length + firstWing, 83)
const texture = stalls.inner.material.map!
assert(stalls.outer.material === stalls.inner.material)
assert.equal((texture.image as HTMLCanvasElement).width, 512)
stalls.prepare()
stalls.prepare()
await finishTiles()
const sheet = texture.image as HTMLCanvasElement
assert(calls === 1)
assert.equal(sheet.width, boardSize)
assert.equal(sheet.height, boardSize)
assert(statSync('public/map/atlas/hawker.webp').size < 500 * 1024)
assert.deepEqual(
  menu.map((_, i) => wingCell(i)),
  Array.from({ length: 12 }, (_, i) => i + 10),
)
assert.deepEqual(
  menus.map((r) => r[4]),
  [42, 2, 22, 27, 23, 43, 26, 25, 24, 44],
)
assert.deepEqual(
  menus.slice(0, 2).map(([name, chinese, , , , unit]) => [name, chinese, unit]),
  [['Jian Bo Shui Kueh', '楗柏水粿', '#02-05'], ['238 Coffee Stall', '238咖啡', '#02-81']],
)
const ctx = sheet.getContext('2d')!,
  indices = new Set<number>()
for (const mesh of [stalls.inner, stalls.outer]) {
  const { position: p, uv } = mesh.geometry.attributes
  const inside = mesh === stalls.inner
  for (let i = 0; i < p.count / 4; i++) {
    const cell = inside ? i : wingCell(i)
    const { x, y, w, h, gap } = rectangle(cell)
    const side = inside ? 1 : wings.food[i][2]
    indices.add(cell)
    const j = i * 4
    assert(Math.abs((p.getX(j + 1) - p.getX(j)) * side - (inside ? 3.85 : 3.472)) < 1e-5)
    assert(p.getY(j) > p.getY(j + 2))
    assert.equal(uv.getX(j) * boardSize, x + gap)
    assert.equal(uv.getX(j + 1) * boardSize, x + w - gap)
    assert.equal((1 - uv.getY(j)) * boardSize, y + gap)
    assert.equal((1 - uv.getY(j + 2)) * boardSize, y + h - gap)
    const data = ctx.getImageData(x + gap, y + gap, w - 2 * gap, h - 2 * gap).data
    assert(new Set(new Uint32Array(data.buffer)).size > 130)
  }
}
assert.equal(indices.size, boardCount)
const groups = menus.map(() => new T.Group()),
  geo = stalls.inner.geometry
for (let mask = 0; mask < 1 << groups.length; mask++) {
  groups.forEach((g, i) => (g.visible = !!(mask & (1 << i))))
  stalls.cover(groups)
  const before = geo.index!.version
  stalls.cover(groups)
  assert.equal(geo.index!.version, before)
  assert.equal(stalls.inner.visible, mask !== 0)
  assert.equal(geo.drawRange.count, groups.filter((g) => g.visible).length * 6)
  for (let i = 0; i < geo.drawRange.count; i++) assert(groups[Math.floor(geo.index!.array[i] / 4)].visible)
}
console.log('83 menu boards, 38 panels, one shared atlas, 1,024 camera cutaways and no orphan signs')
