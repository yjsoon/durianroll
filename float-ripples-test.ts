/** node --import tsx float-ripples-test.ts */
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { Game } from './src/game'
import { LiteRenderer } from './src/lite'
import { FloatRipples } from './src/float-ripples'

Object.assign(globalThis, {
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const toys = [0.129, 0.349, 0.708].map((s, j) =>
  Object.freeze({
    k: [135, 150, 151][j],
    s,
    x: 0,
    z: 1.3,
    yaw: j * 0.69,
    id: 'float' + j,
    afloat: j * 1.4,
  }),
)
type Toy = (typeof toys)[number]

// Compare with the same sea and wind without the player. The first
// pulse pushes the float outwards, followed by a smaller rebound.
function pass(it: Toy, hz: number, side: number) {
  const g = new Game()
  const wet = new FloatRipples(new T.Scene()),
    dry = new FloatRipples(new T.Scene())
  Object.assign(g, { d: 0.64, vx: 3, vz: 0, waterSpeed: 0.92, z: it.z - side })
  let peak = 0,
    rebound = 0,
    after = 0
  for (let j = 0; j <= 3 * hz; j++) {
    const t = (g.streetTime = j / hz)
    g.x = (t - 1) * 3
    wet.begin()
    dry.begin()
    g.waterContact = t < 1.29
    const q = wet.place(it, g)
    g.waterContact = false
    const idle = dry.place(it, g)
    const diff = q.z - idle.z
    peak = Math.max(peak, diff)
    rebound = Math.min(rebound, diff)
    if (t > 1.35) after = Math.max(after, Math.abs(diff))
    if (t > 2.3) assert.deepEqual(q, idle)
    for (const value of Object.values(q)) assert(Number.isFinite(value))
    assert(Math.hypot(q.x, q.z) < 0.22 && Math.abs(q.y) < 0.07)
    wet.end()
    dry.end()
  }
  return { peak, rebound, after }
}
for (const toy of toys) {
  const a = pass(toy, 60, 0.57)
  assert(a.peak > 0.025 && a.rebound < -0.002 && a.after > 0.004)
  assert(a.peak > Math.abs(a.rebound))
  const far = pass(toy, 60, 1.32)
  assert(a.peak > far.peak && far.peak > 0)
  assert.equal(pass(toy, 60, 3.2).peak, 0)
  for (const hz of [20, 30, 120]) assert(Math.abs(a.peak - pass(toy, hz, 0.57).peak) < 0.004)
}

// The same stationary toy yields under the swimming fruit, not a dry one.
for (const [i, lift] of [[1, -0.068], [2, -0.057]]) {
  const it = Object.freeze({ ...toys[i], lift })
  const r = new FloatRipples(new T.Scene())
  const g = new Game()
  Object.assign(g, { x: it.x, z: it.z, d: 0.64 })
  const idle = { ...r.place(it, g) }
  g.waterContact = true
  const dip = { ...r.place(it, g) }
  assert(dip.y < idle.y - 0.04 && dip.y > -it.s)
  assert.deepEqual(r.place(it, g), dip)
  g.waterContact = false
  assert.deepEqual(r.place(it, g), idle)
}

const scene = new T.Scene()
scene.fog = new T.Fog(0xbdeeff, 32, 76)
scene.background = new T.Color(0x39bed2)
const r = new FloatRipples(scene),
  g = new Game(),
  geo = r.mesh.geometry
const point = geo.attributes.position,
  color = geo.attributes.color,
  index = geo.index!
assert(!r.mesh.visible)
assert.equal(r.mesh.material.depthWrite, false)
assert.equal(r.mesh.material.transparent, true)
assert.equal(r.mesh.material.forceSinglePass, true)
assert.equal(color.itemSize, 4)
assert.equal(scene.children.length, 1)
Object.assign(g, { x: 0, z: 2, d: 0.7, streetTime: 0.81, elapsed: 2 })
const frame = () => {
  r.begin()
  const offsets = toys.map((toy, j) => ({ ...r.place({ ...toy, x: (j - 1) * 0.84 }, g) }))
  r.end()
  return offsets
}
const poses = frame()
const positions = point.array.slice()
assert(r.mesh.visible)
assert.equal(geo.drawRange.count % 6, 0)
assert.equal(geo.userData.positionLength, geo.drawRange.count * 2)
for (const i of index.array.subarray(0, geo.drawRange.count)) {
  assert(i * 3 + 2 < geo.userData.positionLength)
  assert(point.getY(i) > 0 && point.getY(i) < 0.03)
  assert(color.getW(i) > 0 && color.getW(i) < 1)
}
assert.deepEqual(frame(), poses)
assert.deepEqual(point.array, positions, 'paused refresh moved a ripple')
const cam = new T.PerspectiveCamera(62, 1.78, 0.01, 100)
cam.position.set(0, 1.45, 2.5)
cam.lookAt(0, 0, 1.3)
const lite = new LiteRenderer()
lite.setSize(448, 252)
lite.render(scene, cam)
const foam = lite.buf.slice()
r.begin()
r.end()
assert(!r.mesh.visible)
assert.equal(geo.drawRange.count, 0)
lite.render(scene, cam)
const covered = foam.reduce((n, c, i) => n + Number(c !== lite.buf[i]), 0)
assert(covered > 60 && covered < foam.length * 0.08, 'visible, local foam in Lite')

const target = toys[2]
const idle = { ...r.place(target, g) }
Object.assign(g, { lastImpact: target, lastHit: g.elapsed - 0.12, hitPower: 1, hitX: 1, hitZ: 0 })
const hit = { ...r.place(target, g) }
assert(hit.x < idle.x - 0.07, 'the nudge follows the collision normal')
g.elapsed += 1
assert.deepEqual(r.place(target, g), idle)
g.x = 120
r.begin()
r.place(target, g)
r.end()
assert(!r.mesh.visible, 'no foam across the island')

// A dense strand is still a single fixed allocation and draw.
g.x = 0
r.begin()
for (let j = 0; j < 21; j++) r.place({ ...toys[j % 3], afloat: 0.7 }, g)
r.end()
assert.equal(geo.drawRange.count, 21 * 2 * 15 * 6, 'a full beach fits with both rings on all toys')
r.begin()
for (let j = 0; j < 160; j++) r.place(toys[j % 3], g)
r.end()
assert(geo.drawRange.count <= index.count)
assert.equal(scene.children.length, 1)
assert.equal(point, geo.attributes.position)
assert.equal(color, geo.attributes.color)
assert.equal(index, geo.index)
console.log(
  'Beach toy rebound, 20–120 Hz, paused refresh, pickup removal and foam cap passed.',
  covered,
  'Lite pixels',
)
