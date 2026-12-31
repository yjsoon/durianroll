// Compare the production arrival tile with the old home-first loading sequence.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { direct, home, tile, type Landing, type Spot } from '../../../src/swarm/landing'

type Start = Spot & { yaw: number; d: number }
type Load = [name: string, wire: number, json: number]
const root = new URL('../../../', import.meta.url)
async function arrive(place: Start, away?: Landing, stalls = false) {
  const { createCanvas } = await import('@napi-rs/canvas')
  const { finishTiles } = await import('../../../tiles-test')
  const { Game } = await import('../../../src/game')
  const { LiteRenderer } = await import('../../../src/lite')
  const { clearViewpoint } = await import('../../../src/location')
  const loads: Load[] = []
  // Answer on a later turn, as a real worker does, so that simultaneous
  // consumers of one file share its request.
  class Disk {
    onmessage!: (event: { data: unknown }) => void
    postMessage(name: string) {
      const file = readFileSync(new URL('public/map/' + name + '.bin', root))
      const text = gunzipSync(file)
      loads.push([name, file.length, text.length])
      setImmediate(() => this.onmessage({ data: { name, data: JSON.parse(text.toString()) } }))
    }
  }
  Object.assign(globalThis, {
    Worker: Disk,
    innerWidth: 320,
    innerHeight: 180,
    devicePixelRatio: 1,
    window: { addEventListener() {} },
    document: {
      body: { prepend() {} },
      createElement: () => Object.assign(createCanvas(8, 8), { style: {} }),
    },
  })
  const { IslandMap, load, startStreets } = await import('../../../src/map')
  const { View } = await import('../../../src/view')
  const game = new Game()
  game.outing = true
  game.quick = game.countdown = false
  const view = new View(game, new LiteRenderer())
  const [overview, { sky }] = await Promise.all([load<any>('overview'), load<any>('sky')])
  const began = performance.now()
  const first = startStreets(overview, game.d, away)
  const early = new Set(loads.map(([name]) => name))
  for (const key of away ? [away.key] : home) {
    assert.ok(early.has(key) && early.has('streets/' + key), 'request the arrival tile before scene construction')
  }
  // Resolve the worker jobs early. The no-duplicates check must still
  // pass when the loader has already dropped its in-flight entries.
  await new Promise((done) => setImmediate(done))
  const map = new IslandMap(view.scene, game, overview, sky)
  view.map = map
  await map.init(undefined, away, first)
  const duringInit = loads.length
  game.d = view.d = place.d
  game.yaw = place.yaw
  await map.jump(place.x, place.z, true)
  clearViewpoint(game)
  map.dirty = true
  view.arrive()
  const ms = Math.round(performance.now() - began)
  // Trees, roofs and relief are never awaited. Let them land in both runs
  // before comparing, as they would behind any slower first download.
  for (let turn = 0; turn < 3; turn++) {
    for (let i = 0; i < 30; i++) await new Promise((done) => setImmediate(done))
    await finishTiles()
    view.draw(0, 0)
  }
  let meshes = 0,
    objects = 0
  view.scene.traverse(() => objects++)
  view.scene.traverseVisible((o) => void (meshes += +('isMesh' in o)))
  const pose = () => [game.x, game.z, game.d, game.yaw, game.count].map((v) => +v.toFixed(6))
  const landed = { pose: pose(), deck: game.onDeck, items: game.items.map((it) => it.id).sort(), meshes }
  // Roll ahead for ten seconds with the ordinary step and draw loop. At
  // Tekka the stalls are open, so the durian collects along the runner.
  if (stalls) game.tekka = new (await import('../../../src/swarm/little-india/market')).Market(() => {})
  map.dirty = true
  const picked: string[] = []
  game.pickup = (item) => {
    view.attach(item)
    picked.push(item.id)
  }
  const trace: number[][] = []
  for (let frame = 1; frame <= 300; frame++) {
    for (let j = 0; j < 3; j++) {
      const { x, z } = game
      game.step(1 / 90, 0, 1, false)
      view.roll(game.x - x, game.z - z)
    }
    view.draw(1 / 30, frame / 30)
    await finishTiles()
    if (frame % 30 === 0) trace.push(pose())
  }
  await new Promise((done) => setTimeout(done, 50))
  return { loads, duringInit, ms, objects, landed, trace, picked }
}

const places: Record<string, () => Promise<Start>> = {
  tekka: async () => (await import('../../../src/swarm/little-india/market')).start,
  tricks: async () => (await import('../../../src/swarm/trick-lines')).start,
  // A shared location link among the Katong shophouses.
  katong: async () => ({ x: 5200, z: -2350, yaw: 1, d: 0.9 }),
}

if (process.argv[2]) {
  const place = await places[process.argv[2]]()
  const chunks = JSON.parse(
    gunzipSync(readFileSync(new URL('public/map/overview.bin', root))).toString(),
  ).chunks
  const away = process.argv[3] === 'direct' ? direct(place, chunks) : undefined
  assert.equal(!!away, process.argv[3] === 'direct', 'this start is away from home')
  // Large snapshots can exceed the stdout buffer. Wait for the parent to
  // receive the entire JSON payload before ending this isolated run.
  const snapshot = await arrive(place, away, process.argv[2] === 'tekka')
  process.send!(snapshot, (error: Error | null) => {
    if (error) throw error
    process.disconnect()
  })
} else {
  // Which starts go direct.
  const chunks = ['-2_0', '-2_-1', '-1_-2', '-1_-1', '2_-2']
  const tekka = await places.tekka()
  assert.equal(tile(tekka), '-1_-2')
  assert.deepEqual(direct(tekka, chunks), { x: tekka.x, z: tekka.z, key: '-1_-2' })
  assert.equal(
    direct(undefined, chunks),
    undefined,
    'market, saved roll, road, postcode, bus and sign starts',
  )
  const { start: market } = await import('../../../src/market')
  assert.ok(home.includes(tile(market)))
  for (const z of [-0.2, 0.2, -2047, 2047])
    assert.equal(direct({ x: market.x, z }, chunks), undefined, 'both home tiles keep the original load')
  const { entry } = await import('../../../src/swarm/soundwalk/walk')
  const { start: orchard } = await import('../../../src/swarm/orchard-underground/route')
  const { portStart } = await import('../../../src/port-run')
  assert.equal(direct(entry, chunks), undefined, 'Soundwalk begins in the market')
  assert.equal(direct(orchard, chunks), undefined, 'Orchard begins on a home tile')
  assert.equal(
    direct(portStart, [...chunks, tile(portStart)]),
    undefined,
    'the 196 m port start is unchanged',
  )
  assert.equal(direct({ ...tekka, d: 56 }, chunks), undefined, 'no survey or beach file is added for giants')
  assert.ok(direct({ ...tekka, d: 55.9 }, chunks))
  assert.equal(
    direct({ x: 9000, z: 9000 }, chunks),
    undefined,
    'a start off the map falls back to the market',
  )
  assert.equal(direct({ x: NaN, z: 0 }, chunks), undefined)
  assert.equal(direct({ x: -1, z: -2049 }, chunks)?.key, '-1_-2', 'negative coordinates round down')

  // Each start gets a fresh process: the loader and map keep module state.
  const run = (place: string, mode: string) =>
    new Promise<Awaited<ReturnType<typeof arrive>>>((done, fail) => {
      const child = spawn(process.execPath, ['--import', 'tsx', import.meta.filename, place, mode], {
        cwd: root,
        stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
      })
      let snapshot: Awaited<ReturnType<typeof arrive>> | undefined
      child.on('message', (data) => {
        snapshot = data as typeof snapshot
      })
      child.once('error', fail)
      child.once('close', (code) => {
        if (code || !snapshot) fail(new Error(place + ' ' + mode + ': missing arrival, exit ' + code))
        else done(snapshot)
      })
    })
  const sum = (rows: Load[], column: 1 | 2) => rows.reduce((n, row) => n + row[column], 0)
  const mb = (n: number) => (n / 1e6).toFixed(2) + ' MB'
  const homeFile = (name: string) => home.some((key) => name === key || name.endsWith('/' + key))
  for (const place of Object.keys(places)) {
    const [before, after] = await Promise.all([run(place, 'home'), run(place, 'direct')])
    const names = (rows: Load[]) => rows.map((row) => row[0])
    assert.equal(new Set(names(before.loads)).size, before.loads.length, 'no file is read twice')
    assert.equal(new Set(names(after.loads)).size, after.loads.length, 'no file is read twice')
    const saved = before.loads.filter((row) => !names(after.loads).includes(row[0]))
    assert.deepEqual(
      names(after.loads).filter((name) => !names(before.loads).includes(name)),
      [],
      'the direct start adds no file',
    )
    assert.equal(names(after.loads).some(homeFile), false, 'no market tile is read')
    assert.equal(saved.filter((row) => homeFile(row[0])).length, 8, 'both market tiles and their layers go')
    // The market's habitat and crumb pages also cover its neighbours.
    const pages = saved.filter((row) => !homeFile(row[0])).map((row) => row[0])
    assert.ok(pages.length === 0 || pages.join() === 'habitats/0_0,crumbs/0_0', pages.join())
    // The arrival and the roll after it don't depend on the market tiles.
    assert.deepEqual(after.landed, before.landed, place + ' lands in the same street')
    assert.deepEqual(after.trace, before.trace, place + ' rolls the same ten seconds')
    assert.deepEqual(after.picked, before.picked, place + ' picks up the same things')
    assert.ok(before.landed.items.length > 20 && before.trace[9][0] !== before.trace[0][0])
    if (place === 'tekka') {
      // Tile -1_-1 beside Tekka streams in behind the first frame and shares
      // the market's two region pages, so they move off the wait and stay.
      const waited = names(after.loads.slice(0, after.duringInit))
      const later = names(after.loads.slice(after.duringInit))
      for (const page of ['habitats/0_0', 'crumbs/0_0'])
        assert.ok(!waited.includes(page) && later.includes(page), page + ' no longer delays the start')
      assert.deepEqual([saved.length, sum(saved, 1), sum(saved, 2)], [8, 1527214, 4847626])
      assert.ok(before.picked.length >= 10, 'the stalls were collected')
    }
    console.log(
      `${place}: requests ${before.loads.length} -> ${after.loads.length}, compressed ` +
        `${mb(sum(before.loads, 1))} -> ${mb(sum(after.loads, 1))}, JSON ${mb(sum(before.loads, 2))} -> ` +
        `${mb(sum(after.loads, 2))}, saved ${saved.length} files ${mb(sum(saved, 1))}; requested by the end of init ` +
        `${before.duringInit} -> ${after.duringInit}; load ${before.ms} -> ${after.ms} ms; ` +
        `scene objects ${before.objects} -> ${after.objects}; ${before.picked.length} pickups`,
    )
  }
  console.log('Landing: direct starts skip the market tiles and arrive, roll and collect identically')
}
