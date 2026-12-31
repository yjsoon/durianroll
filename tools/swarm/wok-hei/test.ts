import assert from 'node:assert/strict'
import { Game } from '../../../src/game'
import { hallLocal } from '../../../src/market'
import { inventory, readRoll, saves } from '../../../src/saves'
import { play } from '../../play-route/route'
import { start, heading } from '../../../src/market'
import type { Mesh, BufferGeometry } from 'three'

const id = 'wok-hei/lime'
const find = (g: Game, key: string) => {
  const matches = g.items.filter(t => t.id === key)
  assert.equal(matches.length, 1, key)
  return matches[0]
}

function reload(g: Game, slot: string) {
  const { x, z, d, count, elapsed, streetTime, yaw, onDeck, quick, countdown, finds } = g
  saves.setItem(slot, JSON.stringify({ version: 4, x, z, d, count, elapsed, streetTime, yaw,
    onDeck, quick, countdown, finds, ...inventory(g) }))
  const next = new Game()
  const state = readRoll(slot, next)!
  Object.assign(next, { x: state.x, z: state.z, yaw: state.yaw, d: state.d, onDeck: state.onDeck,
    elapsed: state.elapsed, streetTime: state.streetTime, quick: state.quick, countdown: state.countdown })
  for (const key of state.taken) next.taken.add(key)
  next.service.advance(next.elapsed, next.taken)
  return next
}

for (const hz of [20, 30, 60]) {
  for (const quick of [true, false]) for (const boost of [false, true]) {
    const g = new Game()
    g.countdown = g.quick = quick
    const dish = find(g, 'h6'), lime = find(g, id)
    assert(dish.lift! > 0.94 && !g.eligible(dish), 'first dish starts in the cook’s hands')
    assert(lime.indoor && !g.eligible(lime))
    const hits: number[] = [], plates: number[] = []
    g.pickup = t => {
      if (t.id === id) hits.push(g.elapsed)
      if (t.id === dish.id) plates.push(g.elapsed)
    }
    const steps = Math.ceil(90 / hz)
    for (let i = 0; i < 7 * hz * steps; i++) {
      g.step(1 / (hz * steps), 0, 1, boost)
      const { u, v } = hallLocal(lime.x, lime.z)
      assert(u > 5 && u < 9 && v > -3.4 && v < 2, 'lime stays inside the aisle')
    }
    assert.equal(plates.length, 1)
    assert(plates[0] > 1 && plates[0] < 3)
    assert.equal(hits.length, quick !== boost ? 1 : 0)
    if (hits.length) assert(hits[0] > 1.7 && hits[0] < 5.75, 'intercept while rolling')
    else {
      const { u, v } = hallLocal(lime.x, lime.z)
      assert(Math.abs(u - 7.15) + Math.abs(v - 1.62) < 1e-6 && g.eligible(lime))
    }
    assert(!lime.toss && !dish.toss)
    console.log(hz, quick ? 'Countdown' : 'Free', boost ? 'boost' : 'roll', plates[0], hits[0] ?? 'miss')
  }
}

// Use the same hall across new rolls. A pause redraws the frozen world;
// a restore rebuilds from the ordinary save, without a separate actor record.
await play({
  start: { ...start, yaw: heading, d: 0.6, hall: true },
  hz: 30, seconds: 1, controls: () => ({}),
  enter({ map }) {
    const hall = map.hall
    const poses = new Set<BufferGeometry>()
    const actors = new Game().actors.length
    const children = hall.root.children.length
    let warm = 0
    for (let cycle = 0; cycle < 21; cycle++) {
      let g = new Game()
      g.quick = g.countdown = true
      const slot = cycle % 2 ? 'sgSave' : 'sgMarketSave'
      const other = cycle % 2 ? 'sgMarketSave' : 'sgSave'
      const before = saves.getItem(other)
      assert.equal(g.elapsed, 0)
      assert.equal(g.actors.length, actors)
      for (let f = 0; f < 120; f++) {
        for (let i = 0; i < 3; i++) g.step(1 / 90, 0, 1, false)
        hall.update(g)
        for (const bay of hall.bays.slice(0, 2)) poses.add((bay.getObjectByName('cook') as Mesh).geometry)
        const { dish, lime } = g.service
        const visible: string[] = []
        hall.root.traverseVisible(o => { if (o.name === id || o.name === 'h6') visible.push(o.name) })
        for (const t of [dish, lime]) assert.equal(visible.filter(s => s === t.id).length, g.taken.has(t.id) ? 0 : 1)
        if (f !== 25 && f !== 70 && f !== 118) continue
        const t = f === 25 ? dish : lime
        const pose = [t.x, t.z, t.lift]
        hall.update(g)
        assert.deepEqual([t.x, t.z, t.lift], pose)
        g = reload(g, slot)
        const restored = find(g, t.id)
        if (f < 118) assert.deepEqual([restored.x, restored.z, restored.lift], pose)
        else assert(g.taken.has(id) && !g.eligible(restored) && !restored.toss && g.taken.has('h6'))
      }
      assert.equal(saves.getItem(other), before)
      assert.equal(hall.root.children.length, children)
      assert(!hall.servings.visible)
      // Boundary fixture for the outside and oversized cutaway, not a route input.
      g.d = 10
      hall.update(g)
      assert(!hall.root.visible)
      if (!cycle) warm = poses.size
      assert.equal(poses.size, warm)
    }
    let bytes = 0
    for (const geo of poses) {
      for (const attr of Object.values(geo.attributes)) bytes += attr.array.byteLength
      bytes += geo.index?.array.byteLength ?? 0
    }
    console.log('Warm + 20 re-entries:', { actors, children, poses: poses.size, bytes })
  },
})
