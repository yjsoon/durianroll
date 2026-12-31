// Node-only route runner. Keep the entry and input loop in sync with src/main.ts.
import { createCanvas, type Canvas } from '@napi-rs/canvas'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { finishTiles } from '../../tiles-test'
import { Game, type Overview, type Sky } from '../../src/game'
import { clamp } from '../../src/geo'
import { clearViewpoint } from '../../src/location'
import { LiteRenderer } from '../../src/lite'
import { Walk, type WalkName } from '../../src/walks'
import type { IslandMap } from '../../src/map'
import type { View } from '../../src/view'

export type Controls = {
  side?: number
  forward?: number
  turn?: number
  pitch?: number
  zoom?: number
  boost?: boolean
  flick?: boolean
}
export type Entry = { x: number; z: number; yaw: number; d: number; pitch?: number; hall?: boolean }
export type World = { game: Game; map: IslandMap; view: View }
export type Frame = World & { frame: number; time: number; dt: number }
export type Route = {
  start: WalkName | Entry
  /** Match main.ts Watch mode for starts calibrated against the original ground plane. */
  fixedStart?: boolean
  hz: 20 | 30 | 60
  seconds: number
  controls: (frame: Frame) => Controls
  enter?: (world: World) => void | Promise<void>
  done?: (frame: Frame) => boolean
  capture?: (frame: Frame) => boolean
  png?: (frame: Frame, image: Buffer) => void
  size?: [number, number]
}

class DiskWorker {
  static bytes = 0
  onmessage!: (event: { data: { name: string; data: unknown } }) => void
  postMessage(name: string) {
    const file = readFileSync('public/map/' + name + '.bin')
    DiskWorker.bytes += file.length
    this.onmessage({ data: { name, data: JSON.parse(gunzipSync(file).toString()) } })
  }
}

// Present only the frames needed as evidence. The same View updates the
// scene, cargo, motion, camera and map on every frame.
class Recorder extends LiteRenderer {
  capture = false
  raster = 0
  calls = 0
  triangles = 0
  override mesh(...args: Parameters<LiteRenderer['mesh']>) {
    this.calls++
    this.triangles += faces(args[0])
    super.mesh(...args)
  }
  override render(scene: T.Scene, camera: T.PerspectiveCamera) {
    if (this.capture) {
      const before = performance.now()
      super.render(scene, camera)
      this.raster += performance.now() - before
    } else {
      camera.updateMatrixWorld()
      scene.updateMatrixWorld()
    }
  }
}

function faces(g: T.BufferGeometry) {
  const { start, count } = g.drawRange
  return Math.max(
    0,
    Math.floor(Math.min(count, (g.index?.count ?? g.attributes.position?.count ?? 0) - start) / 3),
  )
}

function counters(scene: T.Scene) {
  let objects = 0,
    meshes = 0,
    triangles = 0
  const geometries = new Set<T.BufferGeometry>()
  const textures = new Set<T.Texture>()
  scene.traverse(() => objects++)
  scene.traverseVisible((o) => {
    if (!(o instanceof T.Mesh)) return
    const instances = o instanceof T.InstancedMesh ? o.count : 1
    const g = o.geometry
    const n = faces(g) * instances
    if (n > 0) {
      geometries.add(g)
      if (o.material.map) textures.add(o.material.map)
      meshes++
      triangles += n
    }
  })
  return { objects, meshes, geometries: geometries.size, textures: textures.size, triangles }
}

function times(samples: number[]) {
  const s = samples.slice().sort((a, b) => a - b)
  const p = (f: number) => (s.length ? +s[Math.ceil(s.length * f) - 1].toFixed(3) : null)
  return { n: s.length, p50: p(0.5), p95: p(0.95) }
}

export async function play(route: Route) {
  const { hz, size: [innerWidth, innerHeight] = [640, 360] } = route
  const frames = Math.round(route.seconds * hz)
  if (!(frames > 0 && Number.isSafeInteger(frames))) throw new Error('Invalid route duration')
  if (![20, 30, 60].includes(hz)) throw new Error('Choose 20, 30 or 60 Hz')
  Object.assign(globalThis, {
    Worker: DiskWorker,
    innerWidth,
    innerHeight,
    devicePixelRatio: 1,
    window: { addEventListener() {} },
    document: {
      body: { prepend() {} },
      createElement: () => Object.assign(createCanvas(8, 8), { style: {} }),
    },
  })
  const { IslandMap, load } = await import('../../src/map')
  const { View } = await import('../../src/view')
  const before = performance.now()
  DiskWorker.bytes = 0
  const game = new Game()
  const walk = typeof route.start === 'string' ? new Walk(route.start) : undefined
  game.walk = walk
  game.outing = true
  game.quick = game.countdown = game.cinematic = false
  const renderer = new Recorder()
  const view = new View(game, renderer)
  const [overview, { sky }] = await Promise.all([load<Overview>('overview'), load<{ sky: Sky[] }>('sky')])
  const map = new IslandMap(view.scene, game, overview, sky)
  view.map = map
  await map.init()
  const entry =
    typeof route.start === 'string' ? { ...walk!.site.start, pitch: walk!.site.pitch } : route.start
  if (![entry.x, entry.z, entry.yaw, entry.d].every(Number.isFinite) || entry.d < 0.6 || entry.d > 1600)
    throw new Error('Invalid start')
  const key = Math.floor(entry.x / 2048) + '_' + Math.floor(entry.z / 2048)
  if (!overview.chunks.includes(key)) throw new Error('Start outside the map')
  game.d = view.d = entry.d
  game.yaw = entry.yaw
  await map.jump(entry.x, entry.z, true, route.fixedStart)
  game.onDeck = !!entry.hall
  clearViewpoint(game)
  map.dirty = true
  view.arrive()
  view.tilt = entry.pitch ?? 0
  const ctx: Frame = { game, view, map, frame: 0, time: 0, dt: 1 / hz }
  const position = () => ({
    x: game.x,
    z: game.z,
    d: game.d,
    yaw: game.yaw,
    elapsed: game.elapsed,
    count: game.count,
  })
  const pickups: (ReturnType<typeof position> & {
    id: string
    name: string
    kind: number
    span: number
    goal: boolean
  })[] = []
  game.pickup = (item) => {
    view.attach(item)
    pickups.push({
      ...position(),
      id: item.id,
      kind: item.k,
      name: item.name,
      span: item.s,
      goal: walk?.latest === item.id,
    })
  }
  await route.enter?.(ctx)
  await finishTiles()
  view.draw(0, 0)
  await finishTiles()
  const loadMs = +(performance.now() - before).toFixed(2)
  const trace: (ReturnType<typeof position> & { frame: number; scene: ReturnType<typeof counters> })[] = []
  const inputs: { frame: number; controls: Controls }[] = []
  const stalls: { from: number; to: number; x: number; z: number }[] = []
  const update: number[] = [],
    draw: number[] = []
  const captures: { frame: number; rasterMs: number; calls: number; triangles: number }[] = []
  const dt = ctx.dt,
    n = Math.ceil(dt * 90)
  let since = 0,
    x0 = game.x,
    z0 = game.z,
    previous = ''
  // Track displacement from a fixed anchor, ignoring idle frames. Sliding
  // past an obstruction still counts as progress, vibrating in place doesn't.
  function progress(end: number, next = end) {
    if (end - since >= hz) stalls.push({ from: since / hz, to: end / hz, x: x0, z: z0 })
    since = next
    x0 = game.x
    z0 = game.z
  }
  function sample() {
    trace.push({ frame: ctx.frame, ...position(), scene: counters(view.scene) })
  }
  sample()
  while (ctx.frame < frames) {
    const c = route.controls(ctx)
    const command = JSON.stringify(c)
    if (command !== previous) inputs.push({ frame: ctx.frame, controls: { ...c } })
    previous = command
    const { side = 0, forward = 0, turn = 0, pitch = 0, zoom = 0 } = c
    if (![side, forward, turn, pitch, zoom].every((a) => Number.isFinite(a) && a >= -1 && a <= 1))
      throw new Error('Invalid input axis: ' + command)
    const start = performance.now()
    game.yaw += turn * dt * 2
    if (pitch) view.tilt = clamp(view.tilt + dt * pitch * 1.54, game.indoors ? -0.11 : -0.46, 0.74)
    view.zoom = clamp(view.zoom + dt * zoom, 0.66, 2.15)
    game.flick.held = !!c.flick
    for (let j = 0; j < n; j++) {
      const { x, z } = game
      game.step(dt / n, side, forward, !!c.boost)
      view.roll(game.x - x, game.z - z)
    }
    const elapsed = performance.now() - start
    ctx.time = ++ctx.frame / hz
    if (!forward && !side) progress(ctx.frame - 1, ctx.frame)
    else if (Math.hypot(game.x - x0, game.z - z0) >= 0.2) progress(ctx.frame)
    renderer.capture = !!route.capture?.(ctx)
    renderer.raster = renderer.calls = renderer.triangles = 0
    const begin = performance.now()
    view.draw(dt, ctx.time)
    const drawn = performance.now() - begin
    await finishTiles()
    if (ctx.frame > hz) {
      update.push(elapsed)
      if (!renderer.capture) draw.push(drawn)
    }
    if (renderer.capture) {
      captures.push({
        frame: ctx.frame,
        rasterMs: renderer.raster,
        calls: renderer.calls,
        triangles: renderer.triangles,
      })
      route.png?.(ctx, (renderer.domElement as unknown as Canvas).toBuffer('image/png'))
    }
    const done = route.done?.(ctx)
    if (ctx.frame % hz === 0 || done || ctx.frame === frames) sample()
    if (done) break
  }
  progress(ctx.frame)
  return {
    hz,
    seconds: ctx.time,
    loadMs,
    mapBytes: DiskWorker.bytes,
    updateMs: times(update),
    viewMs: times(draw),
    rasterMs: times(captures.map((c) => c.rasterMs)),
    captures,
    completed: walk?.done ? walk.completed : undefined,
    points: game.points,
    trace,
    pickups,
    inputs,
    stalls,
  }
}
