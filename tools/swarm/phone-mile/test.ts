// Node 24. Run one route per process so texture caches and RSS start cold.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas, type Canvas } from '@napi-rs/canvas'
import * as T from 'three'
import { finishTiles } from '../../../tiles-test'
import { Game, type Sky } from '../../../src/game'
import { Driver } from '../../../src/drive'
import { LiteRenderer } from '../../../src/lite'
import { Relief, tileReader } from '../../../src/relief'

const [out = '.amp/in/orb-backup/mile', route = 'full', rate = '20', reference] = process.argv.slice(2)
const baseline = reference === '--baseline',
  hz = Number(rate)
assert(['full', 'soak', 'rush'].includes(route) && [20, 30, 60].includes(hz))
mkdirSync(out, { recursive: true })
const hash = (data: unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex')
let mapBytes = 0,
  atlasBytes = 0
class Disk {
  onmessage!: (event: { data: unknown }) => void
  postMessage(name: string) {
    const file = readFileSync(`public/map/${name}.bin`)
    mapBytes += file.length
    this.onmessage({ data: { name, data: JSON.parse(gunzipSync(file).toString()) } })
  }
}
Object.assign(globalThis, {
  innerWidth: 640,
  innerHeight: 360,
  devicePixelRatio: 1,
  Worker: Disk,
  window: { addEventListener() {} },
  document: { body: { prepend() {} }, createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { View } = await import('../../../src/view')
const { IslandMap, load } = await import('../../../src/map')
const read = tileReader.read
tileReader.read = (id) => {
  atlasBytes += statSync(`public/map/atlas/${id}.webp`).size
  return read(id)
}

// Exercise late responses separately. The timed run uses real atlas files.
async function delayedTiles() {
  const terrain = new Relief([])
  const image = createCanvas(8, 8) as unknown as HTMLCanvasElement
  let deliver!: (img: HTMLCanvasElement) => void
  const slow = new Promise<HTMLCanvasElement>((resolve) => {
    deliver = resolve
  })
  tileReader.read = async (id) => (id === 'island' ? image : slow)
  const settle = () => new Promise<void>((done) => setImmediate(done))
  terrain.setScale(100, false, 0, 0)
  assert(terrain.patches.some((p) => p.pending))
  terrain.setScale(1600, true, 0, 0)
  deliver(image)
  await settle()
  assert(
    terrain.overview && terrain.patches.every((p) => p.mesh.material.map === terrain.overview),
    'late tile attached',
  )
  const overview = terrain.overview
  overview.addEventListener('dispose', () => assert.fail('shared overview released'))
  for (let lap = 0; lap < 20; lap++) {
    terrain.setScale(100, false, 0, 0)
    await settle()
    const live = terrain.patches.filter((p) => p.detail)
    assert(live.length > 0)
    let releases = 0
    for (const p of live) p.detail!.addEventListener('dispose', () => releases++)
    terrain.setScale(1600, true, 0, 0)
    terrain.setScale(1600, true, 0, 0)
    assert.equal(releases, live.length)
    assert(terrain.patches.every((p) => !p.detail && !p.pending && p.mesh.material.map === overview))
  }
  tileReader.read = read
}

class Recorder extends LiteRenderer {
  calls = 0
  triangles = 0
  override mesh(...args: Parameters<LiteRenderer['mesh']>) {
    const g = args[0]
    this.calls++
    this.triangles += Math.min(g.drawRange.count, g.index?.count ?? g.attributes.position.count) / 3
    super.mesh(...args)
  }
  override render(scene: T.Scene, camera: T.PerspectiveCamera) {
    camera.updateMatrixWorld()
    scene.updateMatrixWorld()
  }
  expose(scene: T.Scene, camera: T.PerspectiveCamera) {
    this.calls = this.triangles = 0
    super.render(scene, camera)
  }
}

const start = performance.now()
const g = new Game(),
  r = new Recorder(),
  view = new View(g, r)
const driver = new Driver(g, true, route !== 'soak')
g.countdown = route === 'rush'
const map = (view.map = new IslandMap(
  view.scene,
  g,
  await load('overview'),
  (await load<{ sky: Sky[] }>('sky')).sky,
))
await map.init()
await finishTiles()
const loadMs = performance.now() - start
const picks: string[] = [],
  bumps: unknown[] = [],
  checkpoints: unknown[] = []
const shots = [],
  memory = [],
  samples: number[] = []
let frame = 0,
  sea = 0
g.pickup = (item) => {
  picks.push(item.id)
  view.attach(item)
}
g.bump = (item, power) => bumps.push([frame, item.id, power])
const detail = () => map.relief!.patches.filter((p) => p.detail).length
function resident() {
  global.gc?.()
  const textures = new Set<T.Texture>(),
    geometries = new Set<T.BufferGeometry>()
  let nodes = 0,
    rgba = 0
  view.scene.traverse((o) => {
    nodes++
    if (!(o instanceof T.Mesh)) return
    geometries.add(o.geometry)
    if (o.material.map) textures.add(o.material.map)
  })
  for (const { image } of textures) if (image) rgba += image.width * image.height * 4
  const { rss, heapUsed, arrayBuffers } = process.memoryUsage()
  return {
    frame,
    nodes,
    geometries: geometries.size,
    textures: textures.size,
    rgba,
    detail: detail(),
    stickers: view.stickers.length,
    rss,
    heapUsed,
    arrayBuffers,
  }
}
const times = new Set([3, 6, 12.5, 16, 19, 24, 44, 75, 120, 124, 180, 205])
const limit = route === 'soak' ? 1200 : route === 'rush' ? 245 : 240
while (!g.result && frame < limit * hz) {
  const before = performance.now()
  for (let j = 0; j < 60 / hz && !g.result; j++) {
    const { x, z } = g
    // Keep the same Free Play alive after MBS. Orbit offshore rather than
    // targeting each successive island. No state edits or resets.
    if (route !== 'full' && g.sea) {
      g.yaw += 0.9 / 60
      g.step(1 / 60, 0, Math.floor(g.elapsed / 30) % 2 ? -0.5 : 0.5)
    } else driver.tick(1 / 60)
    view.roll(g.x - x, g.z - z)
  }
  frame++
  const t = frame / hz
  view.draw(1 / hz, t)
  samples.push(performance.now() - before)
  await finishTiles()
  await new Promise<void>((done) => setImmediate(done))
  if (g.sea && !sea) sea = frame
  if (frame % hz === 0 || g.result) {
    checkpoints.push([
      frame,
      g.x,
      g.z,
      g.yaw,
      g.d,
      g.elapsed,
      g.streetTime,
      g.count,
      g.points,
      g.collectedIslands,
      ...view.camera.matrixWorld.elements,
    ])
  }
  if (times.has(t) || t % 60 === 0 || g.result || sea === frame) {
    const begin = performance.now()
    r.expose(view.scene, view.camera)
    const ms = performance.now() - begin
    const pixels = createHash('sha256').update(r.image.data).digest('hex')
    shots.push({ frame, ms, calls: r.calls, triangles: r.triangles, w: r.w, h: r.h, pixels })
    writeFileSync(`${out}/${frame}.png`, (r.domElement as unknown as Canvas).toBuffer('image/png'))
    memory.push(resident())
    if (frame === 3 * hz) {
      const previous = r.image
      view.resize()
      writeFileSync(`${out}/resize.png`, (r.domElement as unknown as Canvas).toBuffer('image/png'))
      if (!baseline) assert(r.image === previous, 'unchanged viewport erased the displayed frame')
    }
  }
}
assert(sea && g.taken.has('LMarina Bay Sands') && g.taken.has('kopistool') && bumps.length)
assert.equal(new Set(picks).size, picks.length)
if (route === 'full') assert(g.won && g.collectedIslands === 22 && driver.done)
if (route === 'rush') assert(g.timedOut && g.elapsed === 240)
if (route === 'soak') assert(!g.result && frame === 1200 * hz && !g.countdown)
const state = {
  frame,
  sea,
  result: g.result,
  count: g.count,
  points: g.points,
  islands: g.collectedIslands,
  ordered: hash(picks),
  bumps: hash(bumps),
  checkpoints: hash(checkpoints),
}
function stats(values: number[], frames?: number[]) {
  const sorted = values.map((ms, i) => [frames?.[i] ?? i + 1, +ms.toFixed(3)]).sort((a, b) => a[1] - b[1])
  const n = sorted.length
  return {
    n,
    ms: [0.5, 0.95, 0.99].map((p) => sorted[Math.ceil(n * p) - 1][1]),
    worst: sorted.slice(-5).reverse(),
  }
}
const summary = {
  route,
  hz,
  loadMs,
  mapBytes,
  atlasBytes,
  state,
  cpu: stats(samples),
  raster: stats(
    shots.map((s) => s.ms),
    shots.map((s) => s.frame),
  ),
}
console.log(
  summary,
  memory.filter((m) => m.frame === sea || m.frame === frame),
)
writeFileSync(`${out}/run.json`, JSON.stringify({ ...summary, memory, shots, samples }))
if (!baseline) {
  if (reference) {
    const base = JSON.parse(readFileSync(`${reference}/run.json`, 'utf8'))
    assert.deepEqual(state, base.state)
    const rendered = ({ ms, ...shot }: (typeof shots)[number]) => shot
    assert.deepEqual(shots.map(rendered), base.shots.map(rendered))
    assert.deepEqual([mapBytes, atlasBytes], [base.mapBytes, base.atlasBytes])
  }
  assert(memory.some((m) => m.detail > 0))
  assert(
    memory.filter((m) => m.frame >= sea).every((m) => !m.detail),
    'hidden detail retained at sea',
  )
  const depth = r.depth
  r.setSize(360, 640)
  assert(r.depth === depth && r.image.width === 360 && r.image.height === 640)
  await delayedTiles()
}
