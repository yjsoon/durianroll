// node --import tsx tools/swarm/canopy-light/test.ts
// Runs integrate.patch on a scratch copy of the game. No browser or server.
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import type { Game } from '../../../src/game'
import { copy } from './patched'

Object.assign(globalThis, {
  innerWidth: 844,
  innerHeight: 475,
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const load = copy()
const { CanopyLight, fade, groveId } = await load<typeof import('../../../src/swarm/canopy-light')>('src/swarm/canopy-light/index.ts')
const { BayLights } = await load<typeof import('../../../src/night/bay-lights')>('src/night/bay-lights.ts')
const { landmarks, supertrees } = await load<typeof import('../../../src/landmarks')>('src/landmarks.ts')
const { Sightline } = await load<typeof import('../../../src/sightline')>('src/sightline.ts')
const { LiteRenderer } = await load<typeof import('../../../src/lite')>('src/lite.ts')

const site = landmarks.find((l) => l.name === 'Supertree Grove')!
const model = site.make()
model.position.set(site.x, 4.8, site.z)
model.updateMatrixWorld(true)
const camera = new T.PerspectiveCamera(62, 844 / 475, 0.2, 11100)
const look = (away: number, rise = 40, angle = 0) => {
  camera.position.set(site.x + away * Math.cos(angle), rise, site.z + away * Math.sin(angle))
  camera.lookAt(site.x, 30, site.z)
  camera.updateMatrixWorld()
}
const state = (more: object = {}) =>
  ({ night: true, taken: new Set<string>(), streetTime: 0, steady: false, ...more }) as unknown as Game & { night?: boolean }
const lights = new CanopyLight()
const show = (more: object = {}, m: T.Object3D | undefined = model, l = lights) => {
  l.update(state(more), camera, m)
  return l.root.visible
}

// Nothing is built by day, with no flag at all, out of range or out of view.
look(180)
assert(!show({ night: false }) && !show({ night: undefined }))
look(fade[1] + 30)
assert(!show())
look(180)
camera.lookAt(site.x + 900, 30, site.z)
camera.updateMatrixWorld()
assert(!show())
look(180)
for (const no of [{ sea: true }, { indoors: true }, { cableRide: {} }, { won: true }, { taken: new Set([groveId]) }]) assert(!show(no))
assert(!show({}, new T.Group()), 'the model has not loaded yet')
lights.update(state(), camera, undefined)
assert(!lights.root.visible)
assert.equal(lights.root.children.length, 0, 'no buffers before the first lit frame')

assert(show())
const [trails, sparks] = lights.root.children as [T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>, T.InstancedMesh<T.BufferGeometry, T.MeshBasicMaterial>]
assert.deepEqual(lights.root.position.toArray(), model.position.toArray(), 'follows the ground height')
for (const m of [trails, sparks]) {
  const mat = m.material
  assert(mat.isMeshBasicMaterial && mat.transparent && !mat.depthWrite && mat.fog && !mat.map)
  assert(mat.forceSinglePass, 'a two-sided transparent mesh would draw twice')
}
// Collected or hidden while lit, then back.
assert(!show({ taken: new Set([groveId]) }) && show())
model.visible = false
assert(!show())
model.visible = true
assert(show() && !show({ night: false }) && show())

// Closest distance from a point to a set of triangles, in grove metres.
type Shape = { box: T.Box3; tri: T.Triangle }[]
function shape(g: T.BufferGeometry): Shape {
  const p = g.attributes.position,
    n = g.index?.count ?? p.count
  const at = (i: number) => new T.Vector3().fromBufferAttribute(p, g.index ? g.index.getX(i) : i)
  return Array.from({ length: n / 3 }, (_, i) => {
    const tri = new T.Triangle(at(i * 3), at(i * 3 + 1), at(i * 3 + 2))
    return { tri, box: new T.Box3().setFromPoints([tri.a, tri.b, tri.c]) }
  })
}
const hit = new T.Vector3()
function gap(p: T.Vector3, s: Shape) {
  let best = 50
  for (const { box, tri } of s)
    if (box.distanceToPoint(p) < best) best = Math.min(best, tri.closestPointToPoint(p, hit).distanceTo(p))
  return best
}
const bay = new BayLights()
bay.update(camera, 0, (name) => name !== site.name, true)
const lamps = shape((bay.root.getObjectByName(site.name)!.children[0] as T.Mesh).geometry)
const steel = shape((model.children[0] as T.Mesh).geometry)
assert(lamps.length > 500 && steel.length > 1000)

// Pinpricks stay inside the crown of a mapped tree and off every existing lamp.
const m = new T.Matrix4(),
  p = new T.Vector3()
const home = () => Array.from({ length: sparks.count }, (_, i) => (sparks.getMatrixAt(i, m), new T.Vector3().setFromMatrixPosition(m)))
let clear = Infinity
const count = supertrees.map(() => 0)
for (const t of [0, 17.3, 61, 340.7, 5011]) {
  show({ streetTime: t })
  for (const q of home()) {
    const i = supertrees.findIndex(([x, z, , w]) => Math.hypot(q.x - x, q.z - z) < w / 2)
    assert(i >= 0, 'a pinprick left its crown')
    const [x, z, h, w] = supertrees[i]
    const r = Math.hypot(q.x - x, q.z - z) / (w / 2)
    assert(r > 0.52 && r < 0.97 && q.y > h * 0.83 && q.y < h, `${r} ${q.y / h}`)
    count[i]++
    clear = Math.min(clear, gap(q, lamps))
  }
}
assert(count.every((n) => n >= 100), 'every mapped tree is lit')
assert(clear > 0.7, `a pinprick drifts ${clear.toFixed(2)} m from an existing lamp`)

// Trails hug the drawn ribs without touching the existing strips.
let trailGap = Infinity,
  float = 0
const tp = trails.geometry.attributes.position
for (let i = 0; i < tp.count; i += 2) {
  p.fromBufferAttribute(tp, i).add(hit.fromBufferAttribute(tp, i + 1).clone()).multiplyScalar(0.5)
  trailGap = Math.min(trailGap, gap(p, lamps))
  float = Math.max(float, gap(p, steel))
}
assert(trailGap > 0.4 && float < 0.45, `lamp gap ${trailGap.toFixed(2)}, off the rib ${float.toFixed(2)}`)

// No flashing: brightness, size and position all change slowly at 30 Hz.
const rgba = trails.geometry.attributes.color
let fastest = 0,
  growth = 0,
  drift = 0,
  brightest = 0,
  turns = 0
let last: { alpha: number[]; size: number[]; at: T.Vector3[] } | undefined
const rising = new Int8Array(rgba.count),
  swaps = new Uint16Array(rgba.count)
for (let f = 0; f <= 1800; f++) {
  show({ streetTime: 100 + f / 30 })
  const alpha = Array.from({ length: rgba.count }, (_, i) => rgba.getW(i))
  const size = Array.from({ length: sparks.count }, (_, i) => Math.hypot(...sparks.instanceMatrix.array.slice(i * 16, i * 16 + 3)))
  const at = home()
  if (last) {
    alpha.forEach((a, i) => {
      const d = a - last!.alpha[i]
      fastest = Math.max(fastest, Math.abs(d) * 30)
      brightest = Math.max(brightest, a)
      const s = Math.sign(Math.round(d * 255))
      if (s && rising[i] && s !== rising[i]) swaps[i]++
      if (s) rising[i] = s
    })
    size.forEach((s, i) => (growth = Math.max(growth, Math.abs(s / last!.size[i] - 1) * 30)))
    at.forEach((q, i) => (drift = Math.max(drift, q.distanceTo(last!.at[i]) * 30)))
  }
  last = { alpha, size, at }
}
turns = Math.max(...swaps)
assert(brightest > 0.65 && brightest < 0.8)
// Bytes step by 1/255, which reads as 0.12 a second at 30 Hz.
assert(fastest < 0.6, `alpha moves ${fastest.toFixed(2)} a second`)
assert(turns <= 9, `${turns} brightness reversals in a minute`)
assert(growth < 0.1 && drift < 0.45, `${growth} ${drift}`)

// Steady camera holds everything still, and still faces the lens.
const pose = (steady: boolean, streetTime: number) => {
  show({ steady, streetTime })
  return [...sparks.instanceMatrix.array, ...rgba.array].join()
}
assert.notEqual(pose(false, 5), pose(false, 7))
assert.equal(pose(true, 5), pose(true, 7))
assert.equal(pose(true, 9), (pose(false, 8), pose(true, 11)), 'steady returns to the same picture')
look(200, 60, 2)
show({ steady: true })
sparks.getMatrixAt(9, m)
const facing = new T.Vector3().setFromMatrixColumn(m, 2).normalize()
assert(facing.dot(new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 2)) > 0.9999)

// Fades out with distance before it stops drawing.
let opacity = 1
for (let d = 480; d < fade[1]; d += 5) {
  look(d, 30)
  assert(show())
  assert(sparks.material.opacity <= opacity && opacity - sparks.material.opacity < 0.05)
  assert.equal(sparks.material.opacity, trails.material.opacity)
  opacity = sparks.material.opacity
}
assert(opacity < 0.01)

// Lite drops very small instances. None may come and go as it breathes.
class Probe extends LiteRenderer {
  sparks = 0
  override mesh(...a: Parameters<LiteRenderer['mesh']>) {
    if (a[0] === sparks.geometry) this.sparks++
    super.mesh(...a)
  }
}
const scene = new T.Scene()
scene.userData.night = true
scene.fog = new T.Fog(0x515988, 400, 1500)
scene.add(model, lights.root)
const pixels: Record<string, number> = {}
for (const height of [360, 475]) {
  const lite = new Probe()
  lite.setPixelRatio(1)
  lite.setSize(844, height)
  for (const d of [150, 300, 500, 640]) {
    look(d)
    for (const t of [0, 1.7, 4.4, 9]) {
      show({ streetTime: t })
      lite.sparks = 0
      lite.render(scene, camera)
      assert.equal(lite.sparks, sparks.count, `${sparks.count - lite.sparks} pinpricks blink out at ${d} m`)
    }
    const lit = lite.buf.slice()
    lights.root.visible = false
    lite.render(scene, camera)
    let brighter = 0
    lit.forEach((v, i) => {
      const o = lite.buf[i]
      if (v !== o && (v & 255) + ((v >> 8) & 255) + ((v >> 16) & 255) > (o & 255) + ((o >> 8) & 255) + ((o >> 16) & 255)) brighter++
    })
    if (height === 475) pixels[d + ' m'] = brighter
    assert(d > fade[0] || brighter > 60, `${brighter} brighter pixels at ${d} m`)
  }
}

// The player's sightline cuts both meshes, and fading reaches its copies.
const cut = new Sightline()
const seen: T.Mesh[] = []
const cutLights = new CanopyLight((mesh) => (cut.use(mesh), seen.push(mesh)))
look(610, 30)
show({}, model, cutLights)
show({ streetTime: 1 }, model, cutLights)
assert.equal(seen.length, 2)
for (const mesh of seen) {
  const mat = mesh.material as T.MeshBasicMaterial
  assert(mat.userData.durianEye && mat.forceSinglePass && mat.opacity > 0.4 && mat.opacity < 0.6)
}
cutLights.dispose()
assert(!cutLights.root.visible && !cutLights.root.children.length)

// Budget.
const triangles = [trails.geometry.index!.count / 3, (sparks.geometry.index!.count / 3) * sparks.count]
const attrs = [trails, sparks].flatMap((o) => [...Object.values(o.geometry.attributes), o.geometry.index!])
const bytes = [...attrs, sparks.instanceMatrix, sparks.instanceColor!].reduce((n, a) => n + a.array.byteLength, 0)
const upload = sparks.instanceMatrix.array.byteLength + rgba.array.byteLength
assert(triangles[0] + triangles[1] <= 5200 && bytes < 110_000 && upload < 32_000, `${triangles} ${bytes} ${upload}`)
const time = (more: object) => {
  const s = [state(more), state({ ...more, streetTime: 1 })]
  const start = performance.now()
  for (let i = 0; i < 2000; i++) lights.update(s[i % 2], camera, model)
  return +((performance.now() - start) / 2000).toFixed(4)
}
look(180)
time({})
const cpu = { nightMs: time({}), steadyMs: time({ steady: true }), dayMs: time({ night: false }) }

// The patched game itself: day, night, day again, night, then collected.
const { play } = await load<typeof import('../../play-route/route')>('tools/play-route/route.ts')
const log: string[] = []
await play({
  start: { x: 790, z: 372, d: 5, yaw: 1.2, pitch: -0.4 },
  hz: 20,
  seconds: 1,
  size: [640, 360],
  enter: ({ game }) => void (game.night = false),
  controls: ({ game, frame }) => {
    game.night = (frame > 3 && frame <= 7) || frame > 11
    if (frame > 15) game.taken.add(groveId)
    return {}
  },
  capture: ({ view }) => {
    // Called just before each draw, so this reads the frame before.
    const root = view.scene.getObjectByName('Supertree light garden')
    let draws = 0
    root?.traverseVisible((o) => void (o instanceof T.Mesh && draws++))
    log.push(root ? String(draws) : '-')
    return false
  },
})
assert.equal(log.join(' '), '- - - - - 2 2 2 2 0 0 0 0 2 2 2 2 0 0 0')

console.log('Canopy light passed', {
  pinpricks: sparks.count,
  draws: 2,
  triangles,
  bytes,
  uploadPerFrame: upload,
  lampGap: { pinprick: +clear.toFixed(2), trail: +trailGap.toFixed(2) },
  offRib: +float.toFixed(2),
  perSecond: { trailAlpha: +fastest.toFixed(2), size: +growth.toFixed(3), driftMetres: +drift.toFixed(2) },
  reversalsPerMinute: turns,
  litePixels: pixels,
  cpu,
})
