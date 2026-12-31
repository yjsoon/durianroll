// The real game, map and view in Node, reading the repository's map files.
// One world per process. Frames are prepared but never rasterised.
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { finishTiles } from '../../../tiles-test'
import { Game, type Sky } from '../../../src/game'
import { LiteRenderer } from '../../../src/lite'

export async function boot() {
  class Disk {
    onmessage!: (e: { data: unknown }) => void
    postMessage(name: string) {
      const data = JSON.parse(gunzipSync(readFileSync('public/map/' + name + '.bin')).toString())
      this.onmessage({ data: { name, data } })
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
  class Blind extends LiteRenderer {
    override render(scene: T.Scene, camera: T.PerspectiveCamera) {
      camera.updateMatrixWorld()
      scene.updateMatrixWorld()
    }
  }
  const game = new Game(),
    view = new View(game, new Blind())
  const map = (view.map = new IslandMap(
    view.scene,
    game,
    await load('overview'),
    (await load<{ sky: Sky[] }>('sky')).sky,
  ))
  await map.init()
  await finishTiles()
  return { game, view, map, finishTiles }
}

/** What the game offers within `range` metres: its loose list, and buildings small enough to take. */
export function offer(game: Game, range = 150) {
  let list = 0,
    loose = 0,
    bays = 0,
    blocks = 0
  for (const t of game.items) {
    if (game.taken.has(t.id) || Math.hypot(t.x - game.x, t.z - game.z) > range) continue
    list++
    if (game.eligible(t)) loose++
    if (t.id.startsWith('city-gaps/')) bays++
  }
  game.nearby(game.x, game.z, range, (i) => {
    if (game.taken.buildings[i]) return
    const b = game.building(i)
    if (Math.hypot(b.x - game.x, b.z - game.z) <= range && game.eligible(b)) blocks++
  })
  return { list, loose, bays, blocks }
}
