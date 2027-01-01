/** node --import tsx civic-test.ts [thumbnail-directory] */
import { strict as assert } from 'node:assert'
import fs from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { civic, type CivicLandmark } from './src/civic'
import { landmarks } from './src/landmarks'
import { LiteRenderer } from './src/lite'
import { area, inPoly, segDist } from './src/geo'
import { cbd, cbdBase } from './src/cbd'
import { MRT } from './src/mrt-data'
import { Game } from './src/game'
import { surfaces } from './src/contact'
import { cityItems, civicByName } from './src/districts'

const output = process.argv[2]
const sky = JSON.parse(gunzipSync(fs.readFileSync('public/map/sky.bin')).toString()).sky
const trains = new MRT(sky)
const ids = new Set<number>(),
  names = new Set(landmarks.map((s) => s.name))
const { cos, sin, hypot, abs } = Math

function preview(item: CivicLandmark, model: T.Group, i: number, far = false) {
  fs.mkdirSync(output, { recursive: true })
  const canvas = Object.assign(createCanvas(1, 1), { style: {} })
  Object.assign(globalThis, { document: { createElement: () => canvas } })
  const renderer = new LiteRenderer()
  renderer.backdrop = 0xffe4f1ca
  renderer.setSize(768, 576)
  const scene = new T.Scene()
  scene.fog = new T.Fog(0xf8fff5, 20, 40)
  const camera = new T.PerspectiveCamera(23, 4 / 3, 0.05, 20)
  const center = new T.Box3().setFromObject(model, true).getCenter(new T.Vector3())
  model.position.sub(center)
  const holder = new T.Group()
  holder.add(model)
  scene.add(holder)
  const v = new T.Vector3(),
    verts = (model.children[0] as T.Mesh).geometry.attributes.position
  const image = createCanvas(768 * 2, 576)
  const ctx = image.getContext('2d')
  for (const [j, angle, pitch] of [
    [0, -0.33, 0.23],
    [1, 0.88, 0.72],
  ]) {
    holder.rotation.set(pitch, item.angle + angle, 0, 'XYZ')
    holder.scale.setScalar(1)
    holder.updateMatrixWorld(true)
    let size = 0
    for (let n = 0; n < verts.count; n++) {
      v.fromBufferAttribute(verts, n).applyMatrix4(model.children[0].matrixWorld)
      size = Math.max(size, v.z + 5.55 * Math.max(abs(v.x) * 0.75, abs(v.y)))
    }
    holder.scale.setScalar(6 / size)
    camera.position.set(0, 0, 6)
    renderer.render(scene, camera)
    ctx.drawImage(canvas, j * 768, 0)
  }
  fs.writeFileSync(
    output + '/' + String(i).padStart(2, '0') + (far ? '-far' : '') + '.png',
    image.toBuffer('image/png'),
  )
}

function distance(u: number, v: number, points: CivicLandmark['points']) {
  if (inPoly(u, v, points)) return 0
  return Math.min(...points.map((p, i) => segDist(u, v, p, points[(i + 1) % points.length])))
}

function modelTest(item: CivicLandmark, index: number, far = false) {
  const { name, points, x, z, height } = item
  const group = far ? item.makeFar() : item.make()
  assert.equal(group.name, name)
  assert.equal(group.children.length, 1, name + ' draw count')
  const mesh = group.children[0] as T.Mesh
  const { position, normal, color } = mesh.geometry.attributes
  assert.equal(position.count, normal.count)
  assert.equal(position.count, color.count)
  for (const attr of [position, color, normal])
    assert(attr.array.every(Number.isFinite), name + ' invalid geometry')
  const bounds = new T.Box3().setFromObject(group, true)
  const count = position.count / 3
  assert(abs(bounds.min.y) < 0.025, name + ' base')
  assert(count > 120 && count < (far ? 4000 : 8100), name + ' triangle budget')
  assert(abs(bounds.max.y - height) < height * 0.04, name + ' height')
  for (let n = 0; n < position.count; n++) {
    // Awnings, steps and other features within reach of a small durian
    // should stay close to the ground collision ring.
    if (position.getY(n) < 2.5) {
      const d = distance(x + position.getX(n), z + position.getZ(n), points)
      assert(d <= 0.36, name + ' pedestrian mesh overhang ' + d)
    }
    const length = hypot(normal.getX(n), normal.getY(n), normal.getZ(n))
    assert(length > 0.99, name + ' degenerate triangle')
  }
  if (output) preview(item, group, index, far)
  return count
}

let total = 0,
  distant = 0
for (const [index, item] of civic.entries()) {
  const { x, z, name, points, angle, height, radius, size, replace } = item
  assert(!names.has(name), name)
  names.add(name)
  assert(area(points) > 0.5, name + ' winding')
  assert(
    points.every(([u, v]) => hypot(x - u, z - v) <= radius + 0.01),
    name + ' collision bound',
  )
  for (const other of [...landmarks, ...civic]) {
    if (other !== item) assert(!inPoly(other.x, other.z, points), name + ' overlaps ' + other.name)
  }
  for (const tower of cbd.values()) {
    const base = cbdBase(tower.index)!
    assert(
      base.every(([x, z]) => !inPoly(x, z, points)),
      name + ' overlaps ' + tower.name,
    )
    assert(
      points.every(([x, z]) => !inPoly(x, z, base)),
      name + ' overlaps ' + tower.name,
    )
  }
  for (const rail of trains.near(x, z, radius + 160)) {
    assert(distance(rail.x, rail.z, points) > rail.r, name + ' near ' + rail.name)
  }
  for (const id of replace) {
    assert(!ids.has(id) && !cbd.has(id) && !trains.replaced.has(id), name + ' duplicate replacement ' + id)
    ids.add(id)
    const [a, b] = sky[id]
    assert(hypot(a - x, b - z) <= radius, name + ' incorrect map replacement ' + id)
  }
  const s = sin(angle),
    c = cos(angle)
  const span = (a: number, b: number) => {
    const values = points.map(([u, v]) => (u - x) * a + (v - z) * b)
    return Math.max(...values) - Math.min(...values)
  }
  const measured = Math.max(height, span(c, s), span(-s, c))
  assert(abs(size - measured) < size * 0.04, name + ' pickup size')
  const full = modelTest(item, index),
    far = item.make === item.makeFar ? full : modelTest(item, index, true)
  if (full > 4000) assert(far < full * 0.39, name + ' distant detail')
  total += full
  distant += far
  console.log(name, 'triangles', full, far)
}
console.log(
  civic.length,
  'landmarks,',
  ids.size,
  'map replacements,',
  total,
  'near and',
  distant,
  'far triangles.',
)

// Probe a supporting edge of each ground polygon in the real game, starting
// with a durian too small to climb it. Then test immediately below and at
// the 4:1 threshold. Collection must neither duplicate the find nor pause play.
const game = new Game()
for (const item of cityItems().filter((t) => civicByName.has(t.name))) {
  const [x, z] = item.points!.reduce((a, b) => (a[0] > b[0] ? a : b))
  game.x = x + 0.36
  game.z = z
  game.d = 1.92
  game.vx = -7
  game.vz = 0
  game.contact(item)
  assert(game.x - x > 0.9 && game.vx > 0, item.name + ' failed to deflect')
  game.x = x
  game.z = z
  game.d = 4 * item.s - 0.01
  game.contact(item)
  assert(!game.taken.has(item.id), item.name + ' early pickup')
  game.d = 4 * item.s
  game.contact(item)
  game.contact(item)
  assert(game.taken.has(item.id), item.name + ' missing pickup')
  assert(!game.won && !game.showcase, item.name + ' paused play')
}
assert.equal(game.landmarks, civicByName.size)
assert.equal(game.count, civicByName.size)
assert.equal(game.finds.length, civicByName.size)
console.log('Deflection, scale gates, collection and continued play verified.')

// Lau Pa Sat's eight flat sides leave room to roll along Boon Tat Street.
// Compare the collision edge with the rendered plinth, including its corners.
const market = cityItems().find((item) => item.name === 'Lau Pa Sat')!
const hall = landmarks.find((l) => l.name === market.name)!.make()
for (let i = 0; i < 16; i++) {
  const a = 0.16 + (i * Math.PI) / 8
  const origin = new T.Vector3(50 * cos(a), 0.15, 50 * sin(a))
  const ray = new T.Raycaster(origin, new T.Vector3(-cos(a), 0, -sin(a)))
  const { x, z } = ray.intersectObject(hall)[0].point
  const [edge] = surfaces(market, market.x + x, market.z + z, 1)
  assert(abs(edge.distance) < 0.01, `Lau Pa Sat wall off by ${edge.distance} m`)

  // The walkable plinth is narrower than the 73 m span used for pickups.
  const roll = new Game()
  roll.x = market.x + x
  roll.z = market.z + z
  roll.d = 291.999
  roll.contact(market)
  assert(!roll.taken.has(market.id), 'Lau Pa Sat picked up below 292 m')
  roll.d = 292
  roll.contact(market)
  assert(roll.taken.has(market.id), 'Lau Pa Sat missing at 292 m')
  roll.contact(market)
  assert.equal(roll.count, 1)
}
