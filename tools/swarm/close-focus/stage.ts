// The real game, map and View in Node, on the WebGL code path. The stub
// renderer is neither a LiteRenderer nor a WebGLRenderer, so View takes
// every `cut` branch and swaps in sightline materials. Meter then reads
// the scene. Nothing here writes a position, diameter or pickup.
import { createCanvas } from '@napi-rs/canvas'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { finishTiles } from '../../../tiles-test'
import { Game } from '../../../src/game'
import { LiteRenderer } from '../../../src/lite'
import { Driver } from '../../../src/drive'
import { clamp } from '../../../src/geo'
import { hallLocal } from '../../../src/market'
import type { IslandMap } from '../../../src/map'
import type { View } from '../../../src/view'
import { Meter, type Shot } from './meter'

const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
class DiskWorker {
  onmessage!: (event: { data: { name: string; data: unknown } }) => void
  postMessage(name: string) {
    this.onmessage({ data: { name, data: read(name) } })
  }
}
class Stub {
  domElement = { style: {}, id: '', addEventListener() {}, remove() {} }
  shadowMap = { enabled: false, type: 0 }
  setPixelRatio() {}
  getPixelRatio() {
    return 1
  }
  setSize() {}
  render(scene: T.Scene, camera: T.PerspectiveCamera) {
    scene.updateMatrixWorld()
    camera.updateMatrixWorld()
  }
}

/** The CPU renderer's code path through View, without painting pixels. */
class Quiet extends LiteRenderer {
  override render(scene: T.Scene, camera: T.PerspectiveCamera) {
    scene.updateMatrixWorld()
    camera.updateMatrixWorld()
  }
}

export type Controls = { side?: number; forward?: number; turn?: number; pitch?: number; boost?: boolean }
export type Play = {
  name: string
  /** Omit to let the game's own demo driver play. */
  controls?: (time: number, game: Game) => Controls
}
export type World = { game: Game; view: View; map: IslandMap }
export type Sample = Shot & { time: number; x: number; z: number; u: number; v: number; d: number; count: number; indoors: boolean }

/** Things underfoot. They are nearer than the fruit without being in the way. */
export const ground = new Set(['floor', 'ramp', 'approach', 'ground'])
/** The fruit, its cargo and the sparkles it throws off. */
export const self = new Set(['fruit', 'effect'])
export const colours: Record<string, [number, number, number]> = {
  fruit: [255, 196, 40],
  walker: [235, 60, 90],
  diner: [240, 120, 60],
  table: [150, 90, 200],
  stool: [190, 150, 230],
  prop: [120, 190, 120],
  stall: [60, 140, 150],
  column: [250, 250, 215],
  canopy: [200, 210, 200],
  sign: [200, 60, 45],
  floor: [225, 212, 190],
  ramp: [150, 170, 180],
}

export async function open(
  width: number,
  height: number,
  wire?: (world: World) => void,
  lite = false,
): Promise<World> {
  Object.assign(globalThis, {
    Worker: DiskWorker,
    innerWidth: width,
    innerHeight: height,
    devicePixelRatio: 1,
    window: { addEventListener() {} },
    document: {
      body: { prepend() {} },
      createElement: () => Object.assign(createCanvas(8, 8), { style: {} }),
    },
  })
  const { IslandMap } = await import('../../../src/map')
  const { View } = await import('../../../src/view')
  const game = new Game()
  // A first visit with no saved preference starts a quick countdown roll.
  game.quick = game.countdown = true
  const view = new View(game, lite ? new Quiet() : (new Stub() as never))
  const map = new IslandMap(view.scene, game, read('overview'), read('sky').sky)
  view.map = map
  await map.init()
  game.pickup = (item) => view.attach(item)
  const world = { game, view, map }
  wire?.(world)
  await finishTiles()
  view.draw(0, 0)
  await finishTiles()
  return world
}

/** Name the owner of a mesh for the meter. */
export function tagger({ view, map }: World) {
  const named = new Map<T.Object3D, string>()
  const hall = map.hall
  named.set(view.shell, 'fruit')
  for (const o of [view.sparks.mesh, view.coffee.mesh, view.skip.mesh, view.gleam.mesh, view.ride.burst, view.drinks.root, view.match.root])
    named.set(o, 'effect')
  named.set(hall.roof, 'canopy')
  named.set(hall.roof.getObjectByName('hawker-sign')!, 'sign')
  named.set(hall.interior, 'floor')
  named.set(hall.interior.getObjectByName('colonnade')!, 'column')
  named.set(hall.interior.getObjectByName('back')!, 'back wall')
  named.set(hall.wall, 'ramp')
  named.set(hall.wings, 'wings')
  named.set(hall.approach, 'approach')
  named.set(hall.boards.inner, 'boards')
  named.set(hall.boards.outer, 'boards')
  named.set(hall.servings, 'servings')
  for (const bay of hall.bays) named.set(bay, 'stall')
  for (const { group } of hall.meals) named.set(group, 'diner')
  named.set(map.terrain, 'ground')
  const cache = new WeakMap<T.Object3D, string>()
  return (mesh: T.Mesh) => {
    let tag = cache.get(mesh)
    if (tag !== undefined) return tag
    tag = 'other'
    for (const [key, m] of map.actors.groups)
      if (m === mesh) tag = /^(p|farP|lunch|order)\d/.test(key) ? 'walker' : 'actor'
    for (const [key, m] of (map as unknown as { props: Map<number, T.Mesh> }).props)
      if (m === mesh) tag = key % 3000 === 12 ? 'table' : key % 3000 === 36 ? 'stool' : 'prop'
    if (mesh === map.actors.shades) tag = ''
    for (let p: T.Object3D | null = mesh; p && tag === 'other'; p = p.parent) tag = named.get(p) ?? 'other'
    cache.set(mesh, tag)
    return tag
  }
}

/** Play `seconds` on real controls at 60 Hz physics, 30 Hz view, metering each view frame. */
export async function run(
  world: World,
  play: Play,
  seconds: number,
  meter: Meter,
  each?: (sample: Sample, meter: Meter) => void,
) {
  const { game, view } = world
  const driver = play.controls ? undefined : new Driver(game, true)
  const tag = tagger(world)
  const samples: Sample[] = []
  const step = 2
  for (let n = 0; n <= seconds * 60; n += step) {
    const t = n / 60
    view.draw(n ? step / 60 : 0, t)
    await finishTiles()
    view.scene.updateMatrixWorld()
    meter.render(view.scene, view.camera, tag)
    const shot = meter.read(view.camera, view.shell.position, view.d, ground, self)
    const { u, v } = hallLocal(game.x, game.z)
    const sample = { time: t, x: game.x, z: game.z, u, v, d: game.d, count: game.count, indoors: game.indoors, ...shot }
    samples.push(sample)
    each?.(sample, meter)
    for (let i = 0; i < step; i++) {
      const { x, z } = game
      if (driver) driver.tick(1 / 60)
      else {
        const c = play.controls!(t + i / 60, game)
        game.yaw += (c.turn ?? 0) * (2 / 60)
        if (c.pitch) view.tilt = clamp(view.tilt + (c.pitch * 1.54) / 60, game.indoors ? -0.11 : -0.46, 0.74)
        game.step(1 / 60, c.side ?? 0, c.forward ?? 0, !!c.boost)
      }
      view.roll(game.x - x, game.z - z)
    }
  }
  return samples
}

/** Ways a first-time player spends the opening seconds. */
export const plays: Play[] = [
  { name: 'demo' },
  { name: 'straight', controls: (t) => ({ forward: t < 0.5 ? 0 : 1 }) },
  { name: 'weave', controls: (t) => ({ forward: t < 0.5 ? 0 : 1, side: 0.7 * Math.sin(t * 1.9) }) },
  { name: 'tables', controls: (t) => ({ forward: t < 0.5 ? 0 : 0.8, side: t > 1 && t < 4.5 ? 0.75 : t > 8 && t < 10 ? -0.6 : 0 }) },
  { name: 'stalls', controls: (t) => ({ forward: t < 0.5 ? 0 : 0.8, side: t > 1 && t < 4 ? -0.75 : 0 }) },
  { name: 'look', controls: (t) => ({ forward: t < 0.5 ? 0 : 0.7, turn: 0.8 * Math.sin(t * 1.3) }) },
  { name: 'orbit', controls: (t) => ({ forward: t > 2 && t < 6 ? 1 : 0, turn: t < 2 ? 0 : 0.55 }) },
  { name: 'reverse', controls: (t) => ({ forward: t < 0.5 ? 0 : t < 5 ? -1 : 1, side: t > 5 && t < 9 ? 0.4 : 0 }) },
]
