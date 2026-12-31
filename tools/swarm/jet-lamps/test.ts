// node --import tsx tools/swarm/jet-lamps/test.ts
// Runs on the bare branch. Real timetable, hulls and Aerodrome; mocked night.
import assert from 'node:assert/strict'
import * as T from 'three'
import { Aerodrome } from '../../../src/aerodrome'
import { aircraft, AirTraffic, type Aircraft } from '../../../src/aviation'
import type { Game } from '../../../src/game'
import { airGeo } from '../../../src/jets'
import { LiteRenderer } from '../../../src/lite'
import { JetLamps, windows } from '../../../src/swarm/jet-lamps'
import { trackJet } from '../../../src/swarm/apron-life/crew'

Object.assign(globalThis, {
  // Lite rasterises into its own array, so the canvas only has to accept it.
  document: {
    createElement: () => ({
      style: {},
      getContext: () => ({
        createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
        putImageData() {},
      }),
    }),
  },
  innerWidth: 900,
  innerHeight: 540,
})
const scene = new T.Scene()
const fog = (scene.fog = new T.Fog(0x515988, 480, 1730))
const airport = new Aerodrome(scene)
const bodies = (airport as unknown as { visible: Map<string, { body: T.Mesh }> }).visible
const lamps = new JetLamps(airport.root, bodies)
const cam = new T.PerspectiveCamera(50, 900 / 540, 0.6, 11100)
const air = new AirTraffic()
const g = {
  air, night: false, steady: true, streetTime: 0, visual: 40, x: 0, z: 0,
  taken: new Set<string>(), indoors: false, won: false, spotting: true, sea: false,
  trail: { paint() {} }, eligible: () => false,
}
const game = g as unknown as Game

/** One frame, as View runs it. */
function frame(time = g.streetTime) {
  g.streetTime = time
  air.update(time, g.taken)
  airport.update(game, () => 0)
  if (air.apron.watching) trackJet(cam, air.apron.watching)
  cam.updateMatrixWorld()
  lamps.update(game, cam, fog)
}
function watch(t: Aircraft | undefined) {
  assert(t)
  air.apron.watching = t
  g.x = t.x + 200
  g.z = t.z
  return t
}
type Lamp = { at: T.Vector3; color: number[]; alpha: number }
/** Disc centres and window corners in world space, read back from the buffers. */
function read() {
  const discs: Lamp[] = [], panes: Lamp[] = []
  if (!lamps.mesh?.visible) return { discs, panes }
  const { geometry: geo, position: eye } = lamps.mesh
  const { position: p, color: c } = geo.attributes
  const index = geo.index!, end = geo.drawRange.count
  const lamp = (i: number): Lamp => ({
    at: new T.Vector3().fromBufferAttribute(p, i).add(eye),
    color: [c.getX(i), c.getY(i), c.getZ(i)], alpha: c.getW(i),
  })
  for (let i = 0; i < end; ) {
    const a = index.getX(i)
    // A pane is two triangles sharing a corner; a disc opens with a fan.
    if (index.getX(i + 3) === a && index.getX(i + 5) === a + 3 && index.getX(i + 4) === a + 2) {
      for (let k = 0; k < 4; k++) panes.push(lamp(a + k))
      i += 6
    } else {
      discs.push(lamp(a))
      i += 120
    }
  }
  return { discs, panes }
}
const kind = ({ color: [r, gr, b] }: Lamp) =>
  r > 0.95 && gr > 0.95 && b > 0.95 ? 'white' : r > gr ? 'red' : 'green'
const near = (a: Lamp, t: Aircraft) => Math.hypot(a.at.x - t.x, a.at.z - t.z) < t.s * 0.62
const local = (a: Lamp, t: Aircraft) => bodies.get(t.id)!.body.worldToLocal(a.at.clone())
const settle = (t: Aircraft) => bodies.get(t.id)!.body.updateMatrixWorld()
const flying = (way: string, low: number, high: number) =>
  air.moving.find((t) => t.active && t.id.startsWith(`air/${way}/`) && t.speed > 60 && t.lift > low && t.lift < high)

// Day: nothing is built and the scene does not change.
air.update(5, g.taken)
let jet = watch(flying('depart', 5, 400))
const before = airport.root.children.length
frame(5)
const day = airport.root.children.length
assert(day > before, 'the hulls themselves did appear')
assert.equal(lamps.mesh, undefined, 'day builds nothing')
const snapshot = JSON.stringify(air.moving)
g.night = true
lamps.update(game, cam, fog)
assert.equal(airport.root.children.length, day + 1, 'one mesh, so one draw')
assert.equal(JSON.stringify(air.moving), snapshot, 'traffic is only read')

// Lamps belong to the hull: right colours, right wing, within its span.
for (const [way, times] of [['depart', [5, 20]], ['arrive', [5, 20, 60]]] as const)
  for (const time of times) {
    air.update(time, g.taken)
    jet = watch(flying(way, 5, 400) ?? flying(way, -1, 1000))
    frame(time)
    settle(jet)
    const { span, length, height } = aircraft[jet.idx]
    const own = read().discs.filter((a) => near(a, jet))
    const port = own.filter((a) => kind(a) === 'red'), starboard = own.filter((a) => kind(a) === 'green')
    assert.equal(port.length, 1)
    assert.equal(starboard.length, 1)
    // Local +X is the nose and +Y is up, so +Z is starboard.
    assert(Math.abs(local(port[0], jet).z + span / 2) < 1.3 && Math.abs(local(starboard[0], jet).z - span / 2) < 1.3)
    assert(own.some((a) => kind(a) === 'white'), 'landing lamps in flight')
    for (const a of [...own, ...read().panes.filter((p) => near(p, jet))]) {
      const p = local(a, jet)
      assert(Math.abs(p.x) < length / 2 + 1.3 && Math.abs(p.z) < span / 2 + 1.3 && p.y > -1 && p.y < height + 1)
    }
  }

// Panes face the eye only, just clear of the skin.
for (let idx = 0; idx < 3; idx++) {
  const { length, radius, h } = aircraft[idx]
  const H = idx === 2 ? radius * 1.15 : radius
  assert(windows[idx].length > 12 && windows[idx].length < 60)
  for (const { x, y, z } of windows[idx]) {
    const skin = radius * Math.sqrt(1 - ((y - 0.05 - h) / H) ** 2)
    assert(z > skin + 0.025 && z < skin + 0.08 && Math.abs(x) < length * 0.34)
  }
}
air.update(5, g.taken)
jet = watch(flying('depart', 5, 400))
frame(5)
settle(jet)
const eye = bodies.get(jet.id)!.body.worldToLocal(cam.position.clone())
const panes = read().panes.filter((a) => near(a, jet))
assert.equal(panes.length, 4 * windows[jet.idx].length)
for (const a of panes) assert.equal(Math.sign(local(a, jet).z), Math.sign(eye.z))

// White lamps point forwards. At the stand and in pushback they are off.
const whites = (t: Aircraft) => read().discs.filter((a) => near(a, t) && kind(a) === 'white').length
air.update(5, g.taken)
jet = watch(flying('depart', 5, 400))
frame(5)
const ahead = new T.Vector3(Math.cos(jet.yaw), 0, -Math.sin(jet.yaw))
air.apron.watching = undefined
for (const [side, count] of [[1, 3], [-1, 0]]) {
  cam.position.set(jet.x, jet.lift + 5, jet.z).addScaledVector(ahead, 150 * side)
  frame(5)
  assert.equal(whites(jet), count)
}
for (const time of [1, 47]) {
  air.update(time, g.taken)
  jet = watch(air.apron.gate)
  frame(time)
  assert.equal(read().discs.filter((a) => near(a, jet) && kind(a) !== 'white').length, 2)
  assert.equal(whites(jet), 0)
}

// Rolling to the runway shows the nose lamp alone.
let time = 47,
  taxiing: Aircraft | undefined
while (!taxiing && time < 800) {
  air.update(++time, g.taken)
  taxiing = air.apron.flights.find((t) => t.active && !t.lift && t.speed > 14 && t.speed < 17)
}
jet = watch(taxiing)
frame(time)
assert.equal(whites(jet), 1)

// Parked jets, trains and tugs stay dark.
const moving = air.moving.filter((t) => t.idx < 3)
for (const a of read().discs) assert(moving.some((t) => t.active && near(a, t)))

// Steady mode holds the light still; otherwise it breathes gently, never off.
const alphas = (t: number) => {
  g.streetTime = t
  lamps.update(game, cam, fog)
  return Math.max(...read().discs.filter((a) => near(a, jet) && kind(a) === 'green').map((a) => a.alpha))
}
const clock = Array.from({ length: 120 }, (_, i) => 1 + i / 30)
const still = clock.map(alphas)
assert.equal(new Set(still).size, 1)
g.steady = false
const live = clock.map(alphas)
assert(Math.max(...live) - Math.min(...live) > 0.1 && Math.min(...live) > 0.65)
for (let i = 1; i < live.length; i++) assert(Math.abs(live[i] - live[i - 1]) < 0.03, 'no flashes')
g.steady = true

// Collection: dark at once, even before the timetable notices.
frame(5)
jet = watch(flying('depart', 5, 400))
frame(5)
assert(read().discs.some((a) => near(a, jet)))
g.taken.add(jet.id)
lamps.update(game, cam, fog)
assert(!read().discs.some((a) => near(a, jet)))
g.taken.delete(jet.id)
for (const [key, value] of [['indoors', true], ['won', true], ['visual', 5000], ['night', false]] as const) {
  const old = g[key]
  Object.assign(g, { [key]: value })
  frame(5)
  assert.equal(lamps.mesh!.visible, false, key)
  Object.assign(g, { [key]: old })
}
frame(5)
assert(lamps.mesh!.visible)

// A climbing jet fades before Aerodrome drops it, and ground haze hides a taxiing one.
air.apron.watching = undefined
const strength = (t: Aircraft, range: number) => {
  g.x = t.x - range
  g.z = t.z
  cam.position.set(g.x, 60, g.z)
  frame()
  return Math.max(0, ...read().discs.filter((a) => near(a, t)).map((a) => a.alpha))
}
const high = air.moving.find((t) => t.active && t.k === -9 && t.lift > 300)!
const fade = [6000, 7400, 7900, 8190].map((r) => strength(high, r))
assert(fade[0] > 0.9 && fade[1] < fade[0] && fade[2] < fade[1] && fade[3] < 0.02, String(fade))
const low = air.apron.gate
assert(strength(low, 400) > 0.9 && strength(low, 1200) < 0.7 && strength(low, 1725) < 0.02)

// Budget over the whole timetable, with the camera moving between jets.
let triangles = 0, bytes = 0, cost = 0, frames = 0
const arrays = Object.values(lamps.mesh!.geometry.attributes).concat(lamps.mesh!.geometry.index!).map((a) => a.array)
for (let time = 0; time < 760; time += 1.7) {
  air.update(time, g.taken)
  const jets = air.moving.filter((t) => t.active && t.idx < 3)
  watch(jets[frames % jets.length])
  g.streetTime = time
  airport.update(game, () => 0)
  trackJet(cam, air.apron.watching!)
  const start = performance.now()
  lamps.update(game, cam, fog)
  cost += performance.now() - start
  frames++
  const { geometry: geo } = lamps.mesh!
  assert(lamps.mesh!.visible)
  for (const a of [geo.attributes.position, geo.attributes.color, geo.index!]) {
    const [{ start: from, count }] = a.updateRanges
    assert(a.updateRanges.length === 1 && !from && count <= a.array.length, 'uploads stay in the buffer')
  }
  const used = geo.userData.positionLength
  for (let i = 0; i < used; i++) assert(Number.isFinite(geo.attributes.position.array[i]))
  triangles = Math.max(triangles, geo.drawRange.count / 3)
  bytes = Math.max(bytes, (used / 3) * 16 + geo.drawRange.count * 2)
}
const now = Object.values(lamps.mesh!.geometry.attributes).concat(lamps.mesh!.geometry.index!).map((a) => a.array)
assert(now.every((a, i) => a === arrays[i]), 'buffers are reused')
const held = arrays.reduce((n, a) => n + a.byteLength, 0)
assert(triangles <= 1800 && bytes < 32_000 && held < 110_000, `${triangles} ${bytes} ${held}`)

// Lite: the lamps really land on the canvas, and a wing in front hides them.
const lite = new LiteRenderer()
lite.setPixelRatio(1)
lite.setSize(900, 540)
const paint = () => {
  lite.render(scene, cam)
  return lite.buf.slice()
}
const changed = (a: Uint32Array, b: Uint32Array) => a.reduce((n, v, i) => n + +(v !== b[i]), 0)
air.update(5, g.taken)
jet = watch(flying('depart', 5, 400))
frame(5)
const lit = paint()
g.night = false
frame(5)
const dark = paint()
const pixels = changed(lit, dark)
assert(pixels > 150 && pixels < 900 * 540 * 0.02, String(pixels))
g.night = true
frame(5)
const wall = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshBasicMaterial({ color: 0x333333 }))
wall.position.lerpVectors(cam.position, new T.Vector3(jet.x, jet.lift, jet.z), 0.2)
wall.lookAt(cam.position)
scene.add(wall)
const hidden = paint()
lamps.mesh!.visible = false
assert.equal(changed(hidden, paint()), 0, 'depth tested')

for (let i = 0; i < 3; i++) assert(airGeo(i).attributes.position.count, 'hull cache intact')
console.log('Jet lamps passed.', {
  draws: 1, peakTriangles: triangles, peakUploadBytes: bytes, bufferBytes: held,
  meanUpdateMs: +(cost / frames).toFixed(3), litPixels: pixels,
})
