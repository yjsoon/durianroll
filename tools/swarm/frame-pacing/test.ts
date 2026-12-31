// Run in a fresh Node process. The same 60 Hz controls as ?watch=full;
// present selected Lite frames separately from physics and scene preparation.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync, gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import { finishTiles } from '../../../tiles-test'
import { Game } from '../../../src/game'
import { Driver } from '../../../src/drive'
import { LiteRenderer } from '../../../src/lite'
import { cruiseControl, joinRoad, takeExit } from '../../../src/road-level'
import { Walk } from '../../../src/walks'
import { tileReader } from '../../../src/relief'
import { civicByName } from '../../../src/districts'
import * as T from 'three'

const [out = 'in/pacing', route = 'full', rate = '20'] = process.argv.slice(2)
const hz = +rate
assert([20, 30, 60].includes(hz) && ['full', 'orchard', 'road'].includes(route))
mkdirSync(out, { recursive: true })
const ms = () => performance.now()
const rounded = (t: number) => +t.toFixed(3)
const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
let frame = 0, jobs = 0
const reads: unknown[] = []
const read = tileReader.read
tileReader.read = async (key) => {
  const start = ms(), at = frame, depth = ++jobs
  try {
    return await read(key)
  } finally {
    jobs--
    reads.push([at, key + '.webp', depth, rounded(ms() - start)])
  }
}
class Disk {
  onmessage!: (e: { data: unknown }) => void
  postMessage(name: string) {
    const start = ms()
    const bytes = readFileSync('public/map/' + name + '.bin')
    const data = JSON.parse(gunzipSync(bytes).toString())
    reads.push([frame, name, bytes.length, rounded(ms() - start)])
    this.onmessage({ data: { name, data } })
  }
}
Object.assign(globalThis, {
  innerWidth: 640, innerHeight: 360, devicePixelRatio: 1, Worker: Disk,
  window: { addEventListener() {} },
  document: { body: { prepend() {} }, createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const { View } = await import('../../../src/view')
const { IslandMap, load } = await import('../../../src/map')
class Camera extends LiteRenderer {
  calls = 0
  triangles = 0
  override mesh(...args: Parameters<LiteRenderer['mesh']>) {
    const g = args[0]
    this.triangles += Math.min(g.drawRange.count, g.index?.count ?? g.attributes.position.count) / 3
    this.calls++
    super.mesh(...args)
  }
  override render(scene: T.Scene, camera: T.PerspectiveCamera) {
    camera.updateMatrixWorld()
    scene.updateMatrixWorld()
  }
  expose(scene: T.Scene, camera: T.PerspectiveCamera) {
    this.calls = this.triangles = 0
    const start = ms()
    super.render(scene, camera)
    const time = ms() - start
    const image = (this.domElement as any).toBuffer('image/png')
    writeFileSync(`${out}/${frame}.png`, image)
    return [frame, rounded(time), this.calls, this.triangles, createHash('sha256').update(image).digest('hex')]
  }
}
const begin = ms(), game = new Game(), camera = new Camera(), view = new View(game, camera)
const driver = new Driver(game, true)
const map = view.map = new IslandMap(view.scene, game, await load('overview'), (await load<any>('sky')).sky)
await map.init()
if (route !== 'full') {
  game.outing = true
  game.quick = false
  if (route === 'orchard') {
    const walk = game.walk = new Walk('orchard')
    const { x, z, d, yaw } = walk.site.start
    game.yaw = yaw
    game.d = view.d = d
    await map.jump(x, z, true)
  } else {
    const pin = map.roads.find('ECP')!
    const highway = game.express!.all[pin.route!]
    const p = highway.point(pin.metres)
    game.d = view.d = 2
    game.yaw = p.yaw
    await map.jump(p.x, p.z, true)
    assert(joinRoad(game, highway.id, pin.metres))
    cruiseControl(game)
    takeExit(game)
    assert(game.turnOff)
  }
  view.arrive()
}
await finishTiles()
const loadMs = rounded(ms() - begin)
const ids: string[] = [], bumps: unknown[] = [], checkpoints: unknown[] = [], shots: unknown[] = []
game.pickup = item => { ids.push(item.id); view.attach(item) }
game.bump = (item, power) => bumps.push([frame, item.id, power])

// Exclusive timings. Subtract children so a slow survey doesn't get
// counted twice as a slow map update and a slow view update.
let cost: Record<string, number> = {}, parent = ''
function measure(obj: any, method: string, name = method) {
  if (!obj) return
  const fn = obj[method]
  assert.equal(typeof fn, 'function', name)
  obj[method] = function (...args: unknown[]) {
    const outer = parent, start = ms()
    parent = name
    const answer = fn.apply(this, args)
    const delta = ms() - start
    cost[name] = (cost[name] || 0) + delta
    if (outer) cost[outer] = (cost[outer] || 0) - delta
    parent = outer
    return answer
  }
}
measure(view, 'draw', 'view')
measure(view, 'archipelago')
measure(view, 'attach')
measure(game, 'step')
measure(game, 'moveActors')
measure(game, 'streets')
measure(game, 'refresh')
measure(map, 'update', 'map')
for (const key of ['prepare', 'skyline', 'updateProps', 'cover', 'landmark']) measure(map, key)
for (const key of ['survey', 'railway', 'actors', 'central', 'airport', 'harbour', 'highway', 'districtRoads'])
  measure((map as any)[key], 'update', key)
measure(map.districtRoads, 'prepare', 'roadPrep')
// Count cold work, not machine-specific milliseconds. Compare the first
// frame that actually needs each layer to its immediate predecessor.
let civic = 0, colours = 0
for (const site of civicByName.values()) {
  const make = site.makeFar
  site.makeFar = () => { civic++; return make() }
  measure(site, 'makeFar', 'civic')
}
// The aerial city arrives once the roll nears the size that shows it.
let blocks!: T.InstancedMesh
function watchAerial() {
  if (blocks || !map.aerial) return
  blocks = map.aerial.blocks
  const paint = blocks.setColorAt.bind(blocks)
  blocks.setColorAt = (id, color) => { colours++; return paint(id, color) }
  measure(map.aerial, 'update', 'aerial')
}
const budget: Record<string, number> = {}
const scene: number[][] = []
const sea = createHash('sha256')
const cells = () => [...map.survey.loaded.values()].reduce((sum,tile) => sum + tile.root.children.length, 0)
const samples: any[] = []
const times = route === 'full' ? [3, 6, 12.5, 16, 19, 24, 44, 75, 120, 124, 180, 205] : [1, 5, 11]
const frames = times.map(t => Math.round(t * hz))
while (!driver.done && frame < hz * (route === 'full' ? 240 : 12)) {
  frame++
  watchAerial()
  cost = {}
  civic = colours = 0
  const beforeCells = cells(), inside = !map.survey.root.visible, atSea = game.sea
  const before = ms()
  for (let j = 0; j < 60 / hz; j++) {
    const { x, z } = game
    if (route === 'full') driver.tick(1 / 60)
    else if (route === 'orchard') game.step(1 / 60, 0, 1, true)
    else game.step(1 / 60, 0, 0)
    view.roll(game.x - x, game.z - z)
  }
  const physics = ms() - before
  view.draw(1 / hz, frame / hz)
  const cpu = ms() - before
  if (route === 'full' && inside && map.survey.root.visible) {
    budget.rampFrame = frame
    budget.cells = cells() - beforeCells
    budget.civic = civic
  }
  if (!atSea && game.sea) {
    budget.seaFrame = frame
    budget.roofs = colours
    assert(blocks.count > 10000 && blocks.count === map.aerial!.shade.count)
    for (const mesh of [blocks, map.aerial!.shade, map.aerial!.trees]) {
      for (const attr of [mesh.instanceMatrix, mesh.instanceColor])
        if (attr) sea.update(attr.array.subarray(0, mesh.count * attr.itemSize))
    }
  }
  const queue = [map.pending.size, map.plannedStreets.size, jobs]
  await finishTiles()
  await new Promise<void>(resolve => setImmediate(resolve))
  const zone = route !== 'full' ? route : game.sea ? 'sea' : game.indoors ? 'market' : game.d < 48 ? 'street' : game.d < 250 ? 'CBD' : 'Sands'
  const parts = Object.entries(cost).sort((a,b) => b[1] - a[1]).filter(([,v]) => v >= 0.1)
  samples.push([frame, zone, rounded(cpu), rounded(physics), ...queue, game.count, Object.fromEntries(parts.map(([k,v]) => [k,rounded(v)]))])
  if (frames.includes(frame)) {
    let nodes = 0, visible = 0
    const maps = new Set<T.Texture>()
    view.scene.traverse(obj => {
      nodes++
      if (obj instanceof T.Mesh && obj.material.map) maps.add(obj.material.map)
    })
    let rgbaBytes = 0
    for (const { image } of maps) if (image) rgbaBytes += image.width * image.height * 4
    view.scene.traverseVisible(() => visible++)
    scene.push([frame, nodes, visible, map.survey.loaded.size, process.memoryUsage().heapUsed, rgbaBytes])
    shots.push(camera.expose(view.scene, view.camera))
  }
  if (frame % hz === 0 || driver.done) {
    const { x, z, yaw, d, count, points, elapsed, streetTime, collectedIslands } = game
    checkpoints.push([frame, x, z, yaw, d, count, points, elapsed, streetTime, collectedIslands, ...view.camera.matrixWorld.elements])
  }
}
if (route === 'full') {
  assert(game.won && game.collectedIslands === 22 && game.taken.has('LMarina Bay Sands'))
  assert(game.taken.has('kopistool') && bumps.length)
}
assert.equal(new Set(ids).size, ids.length)
const state = { ids: digest(ids.sort()), bumps: digest(bumps), checkpoints: digest(checkpoints), sea: sea.digest('hex') }
console.log({ route, hz, frame, loadMs, state, count: game.count, points: game.points, bumps: bumps.length })
for (const zone of new Set(samples.map(s => s[1]))) {
  const group = samples.filter(s => s[1] === zone).sort((a,b) => a[2]-b[2])
  console.log(zone, group.length, [0.5,0.95,0.99,1].map(q => group[Math.ceil(q*group.length)-1][2]))
}
console.table(samples.sort((a,b) => b[2]-a[2]).slice(0,12).map(([f,z,c,p,,,,n,parts]) => ({ f, t:f/hz,z,c,p,n, top:Object.entries(parts).slice(0,3).join(' ') })))
writeFileSync(`${out}/trace.json.gz`, gzipSync(JSON.stringify({ route, hz, loadMs, state, reads, shots, scene, budget, checkpoints, bumps, samples: samples.sort((a,b) => a[0]-b[0]) })))
if (route === 'full') {
  console.log('Cold work at first exposure', budget)
  if (!process.argv.includes('--baseline')) {
    assert(budget.cells <= 2, 'street cells built on first exposure')
    assert(budget.civic <= 1, 'civic landmarks built on first exposure')
    assert(budget.roofs <= 512, 'unprepared sea rooftops')
  }
}
