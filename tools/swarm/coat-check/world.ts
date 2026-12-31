// The real map from disk, as travel-test.ts loads it, and the Kim Tian
// pocket of tools/swarm/street-stalls/pocket.ts stepped at 90 Hz. The numbers
// are copied: importing that file also wraps Game.resolve for its survey.
import { finishTiles } from '../../../tiles-test'
import * as T from 'three'
import { createCanvas } from '@napi-rs/canvas'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Game } from '../../../src/game'

const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
class Worker {
  onmessage!: (event: { data: { name: string; data: unknown } }) => void
  postMessage(name: string) {
    setImmediate(() => this.onmessage({ data: { name, data: read(name) } }))
  }
}
Object.assign(globalThis, { Worker, document: { createElement: () => createCanvas(8, 8) } })
const { IslandMap } = await import('../../../src/map')
const overview = read('overview')
export const sky: number[][] = read('sky').sky

export const hz = 90
export async function enter(x: number, z: number, yaw: number, d: number, bank = 0) {
  const game = new Game()
  const map = new IslandMap(new T.Scene(), game, overview, sky as never)
  await map.init()
  game.outing = true
  game.quick = game.countdown = game.cinematic = false
  game.d = d
  game.yaw = yaw
  await map.jump(x, z, true)
  game.bank = bank
  let steps = 0
  // One physics step, and the map every third.
  async function step(side: number, forward: number, boost = false) {
    game.step(1 / hz, side, forward, boost)
    if (++steps % 3) return
    map.update(steps / hz)
    await finishTiles()
  }
  const forward = () => step(0, 1)
  // Hold forward until the walls give. About seven seconds at Kim Tian.
  async function pin() {
    while (!game.squeeze.wading && steps < hz * 20) await forward()
    return game.squeeze.wading
  }
  return { game, map, step, forward, pin }
}
export const kimTian = () => enter(-2908, 272.81, -2.3632, 53.99, 14.02)
