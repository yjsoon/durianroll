import { finishTiles } from './tiles-test'
import { createCanvas } from '@napi-rs/canvas'
import { Game } from './src/game'
import {
  Vector3, InstancedMesh, DoubleSide, Fog, Mesh, MeshToonMaterial, PerspectiveCamera, PlaneGeometry, Scene,
} from 'three'
import { slideSection } from './src/playground'
import { vehicleBlocksView } from './src/actors'
import { vehicleDimensions } from './src/fleet'
import { makeProp } from './src/items'
import { surfaces } from './src/contact'
import { LiteRenderer } from './src/lite'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { aisle, heading } from './src/market'
import { firstDetail } from './src/quality'
const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
class DiskWorker {
  onmessage: any
  postMessage(name: string) {
    this.onmessage({ data: { name, data: read(name) } })
  }
}
Object.assign(globalThis, {
  innerWidth: 1200,
  innerHeight: 750,
  devicePixelRatio: 1,
  window: { addEventListener() {} },
  Worker: DiskWorker,
  document: {
    body: { prepend() {} },
    createElement: () => Object.assign(createCanvas(8, 8), { style: {} }),
  },
})

// Like the promenade at Robertson Quay, the far paving is entirely in
// front of the camera and the adjoining strip crosses behind it.
{
  const scene = new Scene(),
    camera = new PerspectiveCamera(90, 1, 0.1, 20),
    renderer = new LiteRenderer()
  scene.fog = new Fog(0xffffff, 10, 20)
  const paving = new Mesh(
    new PlaneGeometry(3, 6, 1, 2),
    new MeshToonMaterial({ side: DoubleSide, color: 0xe7b787 }),
  )
  paving.position.set(0, -1, -2)
  scene.add(paving)
  renderer.setSize(64, 64)
  for (const side of [-1, 1]) {
    paving.rotation.x = side * Math.PI / 2
    renderer.render(scene, camera)
    const far = 42 * 64 + 32
    // The two near triangles have one and two vertices behind the eye.
    for (const near of [56 * 64 + 8, 56 * 64 + 56]) {
      assert(renderer.depth[near] > renderer.depth[far] && renderer.depth[far] > 0)
      assert.equal(renderer.buf[near], renderer.buf[far], 'clipping must not change the pavement lighting')
    }
  }
}
const { IslandMap } = await import('./src/map.ts')
const { View } = await import('./src/view.ts')
const game = new Game(),
  r = new LiteRenderer(),
  view = new View(game, r)
const map = new IslandMap(view.scene, game, read('overview'), read('sky').sky)
view.map = map
await map.init()
const frames = process.argv[2]
if (frames) mkdirSync(frames, { recursive: true })
let time = 0
function frame(name: string) {
  const start = performance.now()
  view.d = game.visual
  view.draw(0.016, (time += 2))
  assert(new Set(r.buf).size > 80)
  console.log(name, Math.round(performance.now() - start) + 'ms')
  if (frames) writeFileSync(frames + '/' + name + '.png', (r.domElement as any).toBuffer('image/png'))
}
frame('market')
game.step(1.25, 0, 0)
frame('diners')
Object.assign(globalThis, { innerWidth: 390, innerHeight: 840 })
view.resize()
frame('mobile')
Object.assign(globalThis, { innerWidth: 1200, innerHeight: 750 })
view.resize()
game.pickup = (t) => view.attach(t)
for (let j = 0; j < 210; j++) {
  let { x, z } = game
  game.step(1 / 60, 0, 1)
  view.roll(game.x - x, game.z - z)
}
frame('pickup')
game.d = 65
game.yaw = Math.PI * 0.49
await map.jump(-130, 140)
await finishTiles()
map.update(time)
frame('bay')
game.d = 440
game.yaw = heading
await map.jump(-1540, 970)
await finishTiles()
map.update(time)
frame('towers')
game.d = 1600
game.sea = true
await map.jump(-1766, 1700)
await finishTiles()
map.update(time)
frame('offshore')

// A slow draw must stay visible until its successor replaces it. The
// software renderer allocates an empty frame when its pixel ratio changes.
const atStart = r.getPixelRatio()
const originalWidth = r.w
assert.equal(view.fpsFrames, 0)
function present(dt: number) {
  view.draw(0.016, (time += 0.016), dt)
  assert(r.buf[0] !== 0 && r.buf.at(-1)! !== 0, 'resolution change cleared the presented frame')
}
present(12)
present(0)
assert.equal(view.fpsFrames, 0)
for (let j = 0; j < 8; j++) present(0.35)
assert.equal(view.fpsFrames, 0)
assert.equal(r.w, originalWidth)
present(0.016)
assert(r.getPixelRatio() < atStart)
assert(r.w < originalWidth)
assert.equal(r.w, Math.round(innerWidth * r.getPixelRatio()))
assert.equal(r.h, Math.round(innerHeight * r.getPixelRatio()))
console.log('Slow frames reduced the drawing width from', originalWidth, 'to', r.w, 'without a blank frame')

// Approach a lift at body height and look back past its side wall.
// Both the durian and the opposite bays should remain visible.
game.sea = false
game.d = 0.85
game.roof = 0
await map.housingReady
const f = game.housing!.byPostal.get('521619')!
await map.jump(f[8], f[9], true)
await finishTiles()
const deck = game.deck(f[0])!
const [u, v] = deck.point(-0.57, 4.2)
await map.jump(u, v, true)
game.yaw = Math.PI / 2 - f[10]
view.arrive()
await finishTiles()
map.update(time)
assert(game.underBlock)
frame('behind-lift')
const front = map.details.get(f[0])!
const mesh = front.children[0] as import('three').Mesh
const panel = mesh.geometry.index!
const clearedIndex = panel.array.slice()
const stable = panel.version
frame('behind-lift-hold')
assert.equal(panel.version, stable, 'should not upload again on a still frame')
game.yaw = -f[10]
view.arrive()
frame('along-aisle')
assert(panel.version > stable, 'index not restored on turning')
const visibleIndex = panel.array.slice()
let changed = 0
for (let i = 0; i < visibleIndex.length; i++) if (clearedIndex[i] !== visibleIndex[i]) changed++
assert(changed > 60 && changed < visibleIndex.length * 0.3, 'unexpected mask size ' + changed)
game.yaw = Math.PI / 2 - f[10]
view.arrive()
frame('behind-lift-return')
assert.deepEqual(panel.array, clearedIndex)
game.yaw = -f[10]
view.arrive()
frame('along-aisle-return')
assert.deepEqual(panel.array, visibleIndex)
console.log('Lift cutaway hid and restored', changed, 'of', panel.count, 'indices')

// A car that should disappear when it blocks the view at street level
// becomes a visible support as the durian climbs onto the car roof.
// Keep the lens and the collision height in sync for both kinds of bus.
const eye = new Vector3()
let samples = 0
for (const k of [15, 16, 21, 54, 55, 56, 57, 19, 19]) {
  const vehicle = makeProp('camera' + k, k, -705.59, 718.73)
  if (k === 19) vehicle.route = samples === 7 * 24 ? '33' : '106'
  const [width, h] = vehicleDimensions(k, vehicle.route)
  const { x, z } = vehicle
  assert.equal(surfaces(vehicle, x, z, 6)[0].top, h)
  for (let i = 0; i < 24; i++) {
    const a = (i / 12) * Math.PI
    const d = 2
    const s = Math.sin(a),
      c = Math.cos(a)
    vehicle.yaw = a
    const y = h + 1.9
    // Looking through the side, along the bonnet, then from its roof.
    const px = x + s * (width / 2 + 1.2),
      pz = z + c * (width / 2 + 1.2)
    eye.set(px - 5 * s, 1.6, pz - 5 * c)
    assert(vehicleBlocksView(vehicle, px, pz, d, 0, eye))
    assert(!vehicleBlocksView(vehicle, px, pz, d, h, eye.setY(y)))
    eye.set(x + 6 * c, 1.18, z - 6 * s)
    assert(vehicleBlocksView(vehicle, x, z, d, 0, eye))
    assert(!vehicleBlocksView(vehicle, x, z, d, h, eye.setY(y)))
    eye.set(px + s * 5, 1.4, pz + c * 5)
    assert(!vehicleBlocksView(vehicle, px, pz, d, 0, eye))
    samples++
  }
}
console.log(samples, 'vehicle headings checked on the ground and on the roof')

// Visit a real slide behind the market. The canopy should give way over
// the platform, but the camera must still see the bed and exit ramp.
game.sea = false
game.d = view.d = 0.6
game.yaw = Math.PI / 2 + 1.537
await map.jump(-2829.5175888294, 49.6219872244, true)
await finishTiles()
view.arrive()
const section = (hood: boolean) =>
  view.scene.children.find(
    (m): m is InstancedMesh => m instanceof InstancedMesh && m.geometry === slideSection(hood),
  )
const visible = (hood: boolean) => {
  const m = section(hood)
  if (!m?.visible) return false
  const a = m.instanceMatrix.array
  for (let i = 0; i < m.count * 16; i += 16)
    if (Math.abs(a[i + 12] + 2829.4) < 0.1 && Math.abs(a[i + 14] - 53.1) < 0.1 && a[i + 5] > 0) return true
  return false
}
frame('ride')
assert(visible(true) && visible(false))
const initialR = r.render
r.render = () => {}
for (let i = 1; i <= 330; i++) {
  const { x, z } = game
  game.step(1 / 60, 0, 1)
  view.roll(game.x - x, game.z - z)
  view.draw(1 / 60, time + i / 60)
  if ([156, 187, 201].includes(i)) {
    r.render = initialR
    frame('ride-' + i)
    r.render = () => {}
    assert(visible(false), 'the slide must never wink out under the rider')
    if (i === 156) assert(!visible(true), 'cut away the canopy')
    if (i === 187) assert(view.camera.position.y > view.shell.position.y + 1.5, 'look down on the chute')
  }
}
r.render = initialR
assert(!game.slide.supported && game.slide.thrill > 0)
game.yaw += Math.PI
frame('ride-again')
assert(visible(true) && visible(false))
console.log('Hood, slide support, run-out and return passed')

// Drop the shadows on a slow device while the market aisle hides the street.
// Otherwise the whole street compiles with them, then again without.
{
  let lit = true
  r.render = () => void (lit = view.sunlight.castShadow)
  const present = (dt: number, n: number) => {
    for (let i = 0; i < n; i++) view.draw(0.016, (time += 0.016), dt)
  }
  const visit = (u: number) => {
    // Finish the last window, then a whole one at full speed.
    while (view.fpsFrames) present(0.016, 1)
    do present(0.016, 1)
    while (view.fpsFrames)
    Object.assign(game, aisle(u, 0), { onDeck: true, roof: 0, d: 2, carriage: undefined })
    present(0, 1)
  }
  visit(5)
  assert(map.inAisle && lit)
  const ratio = r.getPixelRatio()
  for (let i = 0; i < 2; i++) {
    present(0.016, 1)
    present(0.28, 3)
    present(0.016, 80)
  }
  assert(lit && r.getPixelRatio() === ratio, 'a few loading stalls change nothing')
  // In view of the street, two full slow windows are still needed.
  visit(25)
  present(0.5, 12)
  assert(!map.inAisle && lit)
  visit(5)
  present(0.5, 5)
  assert(lit)
  present(0.5, 4)
  assert(map.inAisle && !lit, 'simpler before the street appears')
  present(0.016, 400)
  assert(!lit, 'quick frames must not bring the shadows back during a visit')
  assert.equal(firstDetail('2', {}), 2, 'the next visit opens where this one settled')
  assert.equal(firstDetail('7', { hardwareConcurrency: 4, deviceMemory: 4 }), 1)
  assert.equal(firstDetail(null, { hardwareConcurrency: 4 }), 0, 'Safari hides its memory, which is no sign of a slow device')
  r.render = initialR
}
