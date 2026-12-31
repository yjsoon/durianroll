// Finds the deck lamps whose light would touch light that is already there.
// node --import tsx tools/swarm/jalan-lamps/survey.ts rewrites skipped.json.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import * as T from 'three'
import type { Post } from '../../../src/swarm/jalan-lamps'
import { patchedSource, read, root, stubCanvas } from './patched'

export type Deck = { root: T.Group; road: Post['road']; start: number; end: number; tube: boolean; built: boolean }
export async function survey(load: ReturnType<typeof patchedSource>['load']) {
  stubCanvas()
  const { Expressways } = (await load('expressways.ts')) as typeof import('../../../src/expressways')
  const { ExpressView } = (await load('express-art.ts')) as typeof import('../../../src/express-art')
  const { Game } = (await load('game.ts')) as typeof import('../../../src/game')
  const { MRT } = (await load('mrt-data.ts')) as typeof import('../../../src/mrt-data')
  const { BayLights } = (await load('night/bay-lights.ts')) as typeof import('../../../src/night/bay-lights')
  const { landmarks } = (await load('landmarks.ts')) as typeof import('../../../src/landmarks')
  const { floorAt } = (await load('actors.ts')) as typeof import('../../../src/actors')
  const lamps = (await load('swarm/jalan-lamps/index.ts')) as typeof import('../../../src/swarm/jalan-lamps')

  const express = new Expressways(read('expressways'))
  const g = new Game()
  g.express = express
  g.mrt = new MRT(read('sky').sky)
  g.onDeck = false
  g.d = 2
  const view = new ExpressView(express, new T.Scene(), g)
  const build = (road: Post['road'], start: number): Deck => {
    const deck = { road, start, end: Math.min(road.length, start + 120), root: new T.Group(), tube: false, built: false }
    ;(view as unknown as { assemble(p: Deck): void }).assemble(deck)
    return deck
  }

  // Everything the bay already lights, as points in world metres.
  const bay: T.Vector3[] = []
  {
    const specials = new Map<string, T.Object3D>()
    const lights = new BayLights((name) => specials.get(name))
    const camera = new T.PerspectiveCamera(65, 16 / 9, 0.1, 4200)
    for (const child of lights.root.children) {
      const l = landmarks.find((site) => site.name === child.name)!
      const model = l.make()
      model.position.set(l.x, 0, l.z)
      specials.set(l.name, model)
      camera.position.set(l.x - 60, 25, l.z)
      camera.lookAt(l.x, 20, l.z)
      camera.updateMatrixWorld()
      lights.update(camera, 0, (name) => name !== l.name, true)
      lights.root.updateMatrixWorld()
      child.traverseVisible((o) => {
        if (!(o instanceof T.Mesh)) return
        const p = o.geometry.attributes.position as T.BufferAttribute
        for (let i = 0; i < p.count; i++) bay.push(new T.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld))
      })
    }
  }

  const tiles = new Map<string, unknown>()
  const tile = (i: number, j: number) => {
    const name = i + '_' + j
    if (!tiles.has(name)) {
      let data
      try {
        data = read(name)
      } catch {}
      tiles.set(name, data)
    }
    return tiles.get(name)
  }
  const decks: Deck[] = [],
    posts: Post[] = [],
    skipped: Record<string, number[]> = {}
  let street = 0,
    nearBay = 0,
    bayGap = Infinity
  for (const road of express.elevated) {
    for (let start = 0; start < road.length - 0.01; start += 120) {
      const mid = road.point(road.length / 2)
      if (Math.hypot(mid.x, mid.z) > 6500) continue
      const deck = build(road, start)
      decks.push(deck)
      for (const post of (deck.root.userData.lamps ?? []) as Post[]) {
        posts.push(post)
        const f = lamps.fitting(post),
          pool = lamps.poolPoints(post)
        // The surveyed street lamps that the game really shows here, after its
        // own clearance rules, lit as LampGlow lights them.
        g.x = f.x
        g.z = f.z
        const chunks = new Set<unknown>()
        for (const dx of [-120, 120])
          for (const dz of [-120, 120]) chunks.add(tile(Math.floor((f.x + dx) / 2048), Math.floor((f.z + dz) / 2048)))
        g.refresh([...chunks].filter(Boolean) as never)
        const clash = g.items.some((it) => {
          if (it.k !== 20 || Math.hypot(it.x - f.x, it.z - f.z) > 30) return false
          const floor = floorAt(it),
            r = Math.min(2, Math.max(0.5, it.s / 8))
          const arm = 0.236 * it.s
          const pools = pool.some((p) => Math.abs(p.y - floor) < 1.5 && Math.hypot(p.x - it.x, p.z - it.z) < 5.85)
          return (
            pools ||
            [-1, 1].some((side) => {
              const x = it.x + Math.cos(it.yaw) * arm * side,
                y = floor + it.s * 0.99,
                z = it.z - Math.sin(it.yaw) * arm * side
              return (
                Math.hypot(x - f.x, y - f.y, z - f.z) < 1.5 * r + 2 ||
                pool.some((p) => Math.hypot(p.x - x, p.y - y, p.z - z) < 1.5 * r)
              )
            })
          )
        })
        // Bay heights vary with the ground, so keep clear of them in plan.
        const gap = Math.min(...bay.map((b) => Math.min(...pool.map((p) => Math.hypot(b.x - p.x, b.z - p.z)))))
        if (clash) street++
        else if (gap < 2) nearBay++
        else {
          bayGap = Math.min(bayGap, gap)
          continue
        }
        ;(skipped[road.id] ??= []).push(post.at)
      }
    }
  }
  return { express, g, lamps, build, decks, posts, skipped, street, nearBay, bayGap }
}

if (process.argv[1] === import.meta.filename) {
  const s = await survey(patchedSource().load)
  writeFileSync(join(root, 'src/swarm/jalan-lamps/skipped.json'), JSON.stringify(s.skipped) + '\n')
  console.log(s.posts.length, 'deck lamps,', s.street, 'touch street lamps,', s.nearBay, 'touch bay lights,', s.bayGap.toFixed(1), 'm to the nearest bay light')
}
