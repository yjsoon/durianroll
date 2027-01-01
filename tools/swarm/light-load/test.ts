// node --import tsx tools/swarm/light-load/test.ts [--integrated] [--measure]
//
// Reads map data from disk. No browser, network or server. The first five
// parts run on any checkout. --integrated needs integrate.patch applied and
// checks the real map and aerial city. --measure prints the README numbers
// for whichever checkout it runs in.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { Game } from '../../../src/game'
import { AerialCity, type Forest } from '../../../src/aerial'
import { cbd } from '../../../src/cbd'
import { malls } from '../../../src/malls'
import {
  LightLoad,
  Survey,
  fetchForest,
  gather,
  lean,
  limit,
  prefetchAt,
  reserve,
  room,
  showAt,
  slices,
  stride,
} from '../../../src/swarm/light-load'

const integrated = process.argv.includes('--integrated')
const measuring = process.argv.includes('--measure')
const gz = (key: string) => readFileSync('public/map/' + key + '.bin')
const read = (key: string) => JSON.parse(gunzipSync(gz(key)).toString())
const overview = read('overview')
const forest: Forest = read('canopy')
const bytes = (...meshes: T.InstancedMesh[]) =>
  meshes.reduce((sum, m) => sum + m.instanceMatrix.array.byteLength + (m.instanceColor?.array.byteLength ?? 0), 0)
const turns = () => new Promise<void>((done) => setImmediate(done))

// 1. Pools. Growth keeps every instance written so far, releases the old
// GPU buffers and stops at the original pool size.
{
  const mesh = lean(new T.InstancedMesh(new T.BufferGeometry(), new T.MeshBasicMaterial(), 0), 5000)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  assert.equal(bytes(mesh), 0)
  assert.equal(limit(mesh), 5000)
  let released = 0
  mesh.addEventListener('dispose', () => released++)
  const sizes = new Set<number>(),
    colour = new T.Color()
  for (let i = 0; i < 5000; i++) {
    assert(room(mesh))
    sizes.add(mesh.instanceMatrix.count)
    mesh.instanceMatrix.array[i * 16 + 12] = i + 0.5
    if (i % 3 === 0) mesh.setColorAt(i, colour.setRGB(i / 5000, 0.25, 0.5))
    mesh.count++
  }
  assert.deepEqual([...sizes], [1024, 2048, 4096, 5000])
  assert.equal(released, 4)
  assert.equal(mesh.instanceMatrix.usage, T.DynamicDrawUsage)
  const last = [mesh.instanceMatrix, mesh.instanceColor]
  assert(!room(mesh), 'the original pool size is still the ceiling')
  reserve(mesh)
  assert.deepEqual([mesh.instanceMatrix, mesh.instanceColor], last, 'a full pool is left alone')
  assert.equal(mesh.count, 5000)
  for (let i = 0; i < 5000; i++) {
    // The cells nobody wrote are Three's identity, w = 1 included.
    const m = Array.from(mesh.instanceMatrix.array.subarray(i * 16, i * 16 + 16))
    assert.deepEqual(m, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, i + 0.5, 0, 0, 1])
    // Three starts unpainted instances white. Later slots must match.
    assert.equal(mesh.instanceColor!.array[i * 3], i % 3 ? 1 : Math.fround(i / 5000))
  }
  // One step to the ceiling for the passes that index a pool directly.
  const whole = lean(new T.InstancedMesh(mesh.geometry, mesh.material, 0), 24000)
  reserve(whole, whole)
  assert.equal(whole.instanceMatrix.count, 24000)
  assert.deepEqual(whole.instanceMatrix.array, new T.InstancedMesh(mesh.geometry, mesh.material, 24000).instanceMatrix.array)
  assert.equal(whole.instanceColor, null)
  // Batches made elsewhere keep their fixed size, as does the stand-in
  // that the canopy handover gives the peel for a block batch.
  const fixed = new T.InstancedMesh(mesh.geometry, mesh.material, 8)
  fixed.count = 8
  assert.equal(limit(fixed), 8)
  assert(!room(fixed))
  assert.equal(fixed.instanceMatrix.count, 8)
  assert.equal(limit({ count: 0, instanceMatrix: { count: 0 } } as unknown as T.InstancedMesh), 0)
}

// 2. Slices. The same forest comes back in the same order, in messages
// small enough to unpack inside a frame.
{
  const parts = slices(forest)
  const back: Forest = { canopy: [], street: [], coast: {} }
  for (const part of parts) {
    assert((part.canopy?.length ?? 0) + (part.street?.length ?? 0) <= 4096)
    gather(back, structuredClone(part))
  }
  assert.deepEqual(back, forest)
  assert.equal(parts.length, 1 + Math.ceil(forest.canopy.length / 4096) + Math.ceil(forest.street.length / 4096))
  const whole: Forest = { canopy: [], street: [], coast: {} }
  gather(whole, forest)
  assert.deepEqual(whole, forest)
}

const world = () => {
  const g = new Game()
  g.configure(overview, read('sky').sky, [])
  return g
}
// 3. The survey in pieces gives the list the constructor used to build in
// one go. The reference is that loop as it stood before this change.
const game = world()
function original(g: Game) {
  const skyline: number[] = []
  const winners = new Map<number, number>()
  const size = (i: number) => {
    const a = g.sky[i]
    return a[4] + Math.sqrt(Math.min(a[5] * a[6], 39000)) * 0.38
  }
  for (let i = 0; i < g.sky.length; i++) {
    const [x, z, w, b, h, , , , style = 0] = g.sky[i]
    if (g.omitted.has(i) || cbd.has(i) || malls.has(i)) continue
    if (style >= 4 && style <= 6) {
      skyline.push(i)
      continue
    }
    if (h < 9 && w < 36 && b < 36) continue
    const cell = Math.floor(x / 160) * 10000 + Math.floor(z / 160)
    const other = winners.get(cell)
    if (other === undefined || size(i) > size(other)) winners.set(cell, i)
  }
  skyline.push(...winners.values())
  return skyline
}
const skyline = original(game)
{
  assert(skyline.length > 20000 && skyline.length <= 24000)
  for (const step of [1009, stride, 50000, Infinity]) {
    const survey = new Survey(game)
    let steps = 0
    while (!survey.done) {
      survey.step(step)
      steps++
    }
    assert.equal(steps, Math.max(1, Math.ceil(game.sky.length / step)))
    assert.deepEqual(survey.list(), skyline)
  }
  const half = new Survey(game)
  half.step(40000)
  assert.deepEqual(half.list(), skyline, 'a roll that jumps into view finishes the rest at once')
  assert.deepEqual(new AerialCity(new T.Scene(), game, forest).skyline, skyline)
}

// 4. The gate. A fake clock and a source that answers when told to.
function gate(g = { visual: 0.6, sky: game.sky, omitted: game.omitted }) {
  const world = {
    g,
    time: 0,
    calls: 0,
    built: [] as number[][],
    answer: undefined as undefined | ((data?: Forest) => void),
    load: undefined as unknown as LightLoad,
  }
  world.load = new LightLoad(
    g as unknown as Game,
    (data, list) => {
      assert.equal(data, forest)
      world.built.push(list)
    },
    () => {
      world.calls++
      return new Promise<Forest>((resolve, reject) => {
        world.answer = (data) => (data ? resolve(data) : reject(new Error('offline')))
      })
    },
    () => world.time,
  )
  return world
}
{
  // Small rolls cost nothing, however long they last.
  const w = gate()
  for (let d = 0.6; d < prefetchAt; d *= 1.001) w.load.tick((w.g.visual = d))
  w.load.tick((w.g.visual = prefetchAt - 1e-9))
  assert.equal(w.calls, 0)
  assert.equal(w.load.state, 'idle')
  assert.equal(w.load['survey'], undefined)
  await w.load.settle()
  assert.equal(w.calls, 0)
  // One download at the prefetch threshold. The survey takes its 22 updates meanwhile.
  w.load.tick((w.g.visual = prefetchAt))
  assert.equal(w.calls, 1)
  for (let i = 1; i < 21; i++) w.load.tick()
  assert(!w.load['survey']!.done)
  w.load.tick()
  assert(w.load['survey']!.done)
  for (let i = 0; i < 500; i++) w.load.tick((w.g.visual = 30))
  assert.equal(w.calls, 1)
  assert.equal(w.built.length, 0)
  // Below view the answer builds the city without waiting for an update.
  w.answer!(forest)
  await turns()
  assert.deepEqual(w.built, [skyline])
  assert.equal(w.load.state, 'ready')
  for (const d of [8, 30, 300, 9000]) w.load.tick((w.g.visual = d))
  await w.load.settle()
  assert.equal(w.calls, 1)
  assert.equal(w.built.length, 1)
}
{
  // An early answer waits for the survey, a few thousand roofs at a time.
  const w = gate()
  w.load.tick((w.g.visual = 20))
  w.answer!(forest)
  await turns()
  assert.equal(w.built.length, 0)
  let updates = 1
  while (!w.built.length) {
    w.load.tick()
    updates++
  }
  assert.equal(updates, Math.ceil(game.sky.length / stride))
}
{
  // A restored or relocated roll that is already in view waits for the
  // whole city and gets it on the same turn the canopy arrives.
  const w = gate({ visual: 640, sky: game.sky, omitted: game.omitted })
  let settled = false
  const waiting = w.load.settle().then(() => (settled = true))
  assert.equal(w.calls, 1)
  await turns()
  assert(!settled)
  w.answer!(forest)
  await waiting
  assert.deepEqual(w.built, [skyline])
  // Exactly at the threshold the city is still hidden. Nobody waits.
  const edge = gate({ visual: showAt, sky: game.sky, omitted: game.omitted })
  await edge.load.settle()
  assert.equal(edge.calls, 1)
  assert.equal(edge.built.length, 0)
}
{
  // A failed download is asked for again, less and less often, and a
  // waiting restore gives up after its patience instead of hanging.
  const w = gate({ visual: 200, sky: game.sky, omitted: game.omitted })
  const start = performance.now()
  const waiting = w.load.settle(200, 30)
  const delays: number[] = []
  for (let n = 0; n < 7; n++) {
    w.answer!()
    await turns()
    assert.equal(w.load.state, 'idle')
    const failed = w.time
    while (w.calls === n + 1) {
      w.time += 100
      w.load.tick()
    }
    delays.push(w.time - failed)
  }
  assert.deepEqual(delays, [1500, 3000, 6000, 12000, 24000, 30000, 30000])
  await waiting
  assert.equal((w.load as any).waiting.size, 0, 'expired canopy waiter must be released')
  assert(performance.now() - start >= 25 && !w.built.length)
  w.answer!(forest)
  await turns()
  assert.deepEqual(w.built, [skyline])
}
// The fastest possible roll: boosted, with an unlimited bank, outdoors.
// Real growth code, 60 updates a second, and a download that takes the
// worker's full 15 s limit before it answers.
let headroom = 0
{
  const g = world()
  Object.assign(g, { d: 1, quick: true })
  assert(g.fast)
  const w = gate(g as never)
  let asked = Infinity
  for (let frame = 0; g.d <= showAt; frame++) {
    g.bank = 1e9
    g.grow(1 / 60, false)
    w.time = (frame * 1000) / 60
    w.load.tick()
    if (w.calls && asked === Infinity) {
      asked = w.time
      assert(g.d >= prefetchAt && g.d < prefetchAt * 1.003)
    }
    if (w.time - asked >= 15000 && w.answer) {
      w.answer(forest)
      w.answer = undefined
      await turns()
    }
    if (w.built.length && !headroom) headroom = w.time
  }
  assert.equal(w.built.length, 1, 'the city exists before it can be seen')
  headroom = (w.time - headroom) / 1000
  assert(headroom > 2, 'and with seconds to spare')
}

// 5. The download. One worker, ended as soon as it has answered, whether
// it sends slices or a whole forest the way the map loader's worker does.
{
  let ended = 0
  const worker = (reply: (name: string) => unknown[]) =>
    class {
      onmessage!: (e: { data: unknown }) => void
      onerror?: () => void
      constructor(url: URL) {
        assert(String(url).endsWith('/src/swarm/light-load/slices.worker.ts'))
      }
      postMessage(name: string) {
        for (const data of reply(name)) this.onmessage({ data })
      }
      terminate() {
        ended++
      }
    }
  const use = (Worker: unknown) => Object.assign(globalThis, { Worker })
  const parts = slices(forest)
  use(worker((name) => parts.map((data, i) => ({ name, data, more: i < parts.length - 1 }))))
  assert.deepEqual(await fetchForest(), forest)
  use(worker((name) => [{ name, data: read(name) }]))
  assert.deepEqual(await fetchForest(), forest)
  use(worker((name) => [{ name, data: parts[0], more: true }, { name, error: '503' }]))
  await assert.rejects(fetchForest(), /503/)
  assert.equal(ended, 3)
}

// The same drawing from any sequence of views. Digest what the three aerial
// batches hold after each one, so a lean city can be compared with one that
// owns every pool from the start, and both with the unpatched build.
const pools = (city: AerialCity) => [city.trees, city.blocks, city.shade]
function tour(early = false) {
  const g = world(),
    city = new AerialCity(new T.Scene(), g, forest)
  const hash = createHash('sha256')
  const held: number[] = []
  const floor = (x: number, z: number) => Math.sin(x * 0.001) * 3 + Math.cos(z * 0.001)
  let time = 10
  const see = (state: Partial<Game>) => {
    Object.assign(g, state, { streetTime: (time += 3) })
    city.update(floor)
    held.push(bytes(...pools(city)))
    for (const m of pools(city)) {
      hash.update(new Uint32Array([m.count, +m.visible]))
      for (const a of [m.instanceMatrix, m.instanceColor]) if (a) hash.update(a.array.subarray(0, m.count * a.itemSize))
    }
  }
  const empty = bytes(...pools(city))
  if (early) reserve(...pools(city))
  // Grow on land through both canopy sets and the priming band.
  for (const d of [showAt, 30, 60, 96, 180, 300, 384, 400, 447, 700, 1101, 1150, 1400, 1599])
    see({ sea: false, x: -1626 + d, z: -739, d })
  // Arrive in the strait, take roofs, crowns and an island, then zoom out.
  see({ sea: true, d: 1600 })
  g.taken.add('b' + city.skyline[7])
  g.taken.add('b' + city.skyline.at(-1))
  see({})
  g.trail.write([-2600, -3500, 3600])
  g.collectedIslands++
  g.taken.add('i2')
  see({ d: 2400 })
  see({ x: -29800, z: -21900, d: 15500 })
  see({ x: 27500, z: 15000, d: 28000 })
  // A restored save clears the inventory and can land at any size.
  g.taken.clear()
  g.collectedIslands = 0
  see({ sea: false, x: 9000, z: -4000, d: 52 })
  see({ sea: true, x: -500, z: 200, d: 1900 })
  see({ sea: false, x: -8000, z: -6500, d: 420 })
  return { digest: hash.digest('hex').slice(0, 16), held, empty }
}

if (integrated) {
  // 6. Lean pools draw exactly what full pools draw, at every step.
  const a = tour(),
    b = tour(true)
  assert.equal(a.empty, 0)
  assert.equal(a.digest, b.digest)
  // The digest printed by a run on the unpatched checkout, if given.
  const before = process.argv.find((arg) => arg.startsWith('--tour='))?.slice(7)
  if (before) assert.equal(a.digest, before, 'the unpatched city drew the same')
  assert.equal(b.held[0], 5056000)
  // Nothing on land below the priming band holds a roof or shadow pool.
  assert.equal(a.held[0], 0)
  assert.equal(a.held[2], 1024 * 76)
  assert(a.held.slice(0, 10).every((n) => n <= 16384 * 76))
  assert.equal(a.held.at(-1), 5056000 + (31000 + 24000) * 12)
  console.log('aerial tour', a.digest, 'held', a.held.join(' '))

  // 7. The real map. An ordinary start asks for no canopy and builds no
  // city. The roll then grows through the gate without a missing frame.
  const asked: string[] = []
  class Disk {
    onmessage!: (e: { data: unknown }) => void
    postMessage(name: string) {
      asked.push(name)
      this.onmessage({ data: { name, data: read(name) } })
    }
  }
  Object.assign(globalThis, { Worker: Disk, document: { createElement: () => createCanvas(8, 8) } })
  const { IslandMap } = await import('../../../src/map')
  const g = new Game(),
    scene = new T.Scene()
  const map = new IslandMap(scene, g, overview, read('sky').sky)
  await map.init()
  for (let i = 0; i < 90; i++) map.update((g.streetTime += 1 / 60))
  await turns()
  assert(!asked.includes('canopy') && !map.aerial)
  assert.equal(map.canopy!.state, 'idle')
  const startup = asked.length
  g.d = prefetchAt
  let updates = 0
  while (!map.aerial) {
    map.update((g.streetTime += 1 / 60))
    await turns()
    assert(++updates < 40)
  }
  assert.equal(updates, Math.ceil(g.sky.length / stride))
  assert.deepEqual(asked.slice(startup).filter((n) => /canopy$/.test(n)), ['canopy'])
  assert.equal(bytes(...pools(map.aerial)), 0)
  assert(!map.aerial.root.visible)
  g.d = 60
  map.update((g.streetTime += 1))
  assert(map.aerial.root.visible && map.aerial.trees.count > 100)
  assert.equal(bytes(map.aerial.blocks, map.aerial.shade), 0)
  // A second map restored straight to a large roll waits in jump().
  const g2 = new Game()
  const map2 = new IslandMap(new T.Scene(), g2, overview, read('sky').sky)
  await map2.init()
  assert(!map2.aerial)
  g2.d = 300
  await map2.jump(-1626, -739, true)
  assert(map2.aerial?.root.visible && map2.aerial.trees.count > 1000)
}

if (measuring) {
  // Before the patch the constructor allocates and scans. After it, the
  // same call only makes three empty batches.
  const samples: number[] = []
  let city!: AerialCity
  for (let i = 0; i < 9; i++) {
    const begin = performance.now()
    // The map hands the patched constructor a finished survey.
    city = new (AerialCity as any)(new T.Scene(), game, forest, ...(integrated ? [skyline] : []))
    samples.push(performance.now() - begin)
  }
  const ms = (list: number[]) => +list.sort((a, b) => a - b)[list.length >> 1].toFixed(2)
  const scan: number[] = [],
    slice: number[] = []
  for (let i = 0; i < 9; i++) {
    const survey = new Survey(game)
    let begin = performance.now()
    survey.step(stride)
    slice.push(performance.now() - begin)
    begin = performance.now()
    survey.list()
    scan.push(performance.now() - begin)
  }
  const whole: number[] = [],
    part: number[] = []
  const first = slices(forest)[1]
  for (let i = 0; i < 9; i++) {
    let begin = performance.now()
    structuredClone(forest)
    whole.push(performance.now() - begin)
    begin = performance.now()
    structuredClone(first)
    part.push(performance.now() - begin)
  }
  console.table({
    'canopy.bin bytes': gz('canopy').length,
    'new AerialCity, median ms': ms(samples),
    'pool bytes after construction': bytes(...pools(city)),
    'survey, one stride, median ms': ms(slice),
    'survey, remainder, median ms': ms(scan),
    'unpack whole canopy message, median ms': ms(whole),
    'unpack one slice, median ms': ms(part),
    'slices': slices(forest).length,
    'fastest roll, seconds between city and view': +headroom.toFixed(1),
  })
  if (!integrated) {
    const t = tour()
    console.log('aerial tour', t.digest, 'held', t.held.join(' '))
  }
}
console.log('light-load', integrated ? 'integrated' : 'standalone', 'ok')
