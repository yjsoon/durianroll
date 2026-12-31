import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Game } from '../../../src/game'
import { macRitchieStart } from '../../../src/forest'
import { heading, world } from '../../../src/market'
import { play, type Route } from '../../play-route/route'

const lunch = 'wild-encounters/windfall'
const cat = 'walk/170287/-163949/a0', dog = 'walk/170285/-164040/a0'
const market = { ...world(26.65, 5.8), yaw: heading, d: 1.37, pitch: 0.04 }
const block = { x: 8513.1, z: -8192.5, d: 3, yaw: 0.255 }
const dir = process.argv[2]
function proof(name: string, frames: number[]): Partial<Route> {
  if (!dir) return {}
  mkdirSync(dir, { recursive: true })
  return {
    size: [960, 540], capture: ({ frame }) => frames.includes(frame),
    png: ({ frame }, image) => writeFileSync(`${dir}/${name}-${frame}.png`, image),
  }
}

// Isolated contact boundary: same footprint, first too small, then
// eligible but separated vertically by the pavement, then touching.
const g = new Game()
const bird = g.stock.find(t => t.id === 'sp386')!
g.onDeck = false
g.x = bird.x
g.z = bird.z
g.d = 4 * bird.s - 0.001
g.contact(bird)
assert.equal(g.count, 0)
g.d = 4 * bird.s
bird.motion!.flight = 0
for (const lift of [1.95, 1.30]) {
  bird.lift = lift
  g.contact(bird)
  assert.equal(g.count, 0)
}
bird.lift = 1.24
g.contact(bird)
g.contact(bird)
assert.equal(g.count, 1)

for (const hz of [20, 30, 60] as const) {
  let climbed = false, dropped = false
  const run = await play({
    start: 'macritchie', hz, seconds: 13,
    ...(hz === 20 ? proof('fork', [1, 50, 62, 79, 103]) : {}),
    controls: ({ time, game }) => {
      if (time < 4) {
        const scout = game.actors.find(t => t.id === 'troop/4')!
        const fruit = game.items.filter(t => t.id === lunch)
        assert.equal(fruit.length, 1, 'one windfall at the fork')
        const [p] = fruit
        if (scout.lift! > 2 && p.lift! > 2 && Math.hypot(scout.x - p.x, scout.z - p.z) < 0.55) climbed = true
        if (climbed && !p.lift && Math.hypot(game.x - p.x, game.z - p.z) > 10) dropped = true
        return {}
      }
      return { forward: 1 }
    },
    done: ({ game }) => game.walk!.done,
  })
  assert(climbed && dropped && run.completed)
  assert.equal(run.pickups.filter(t => t.id === lunch).length, 1)
  let aloft = false
  const flock = await play({
    start: market, hz, seconds: 7,
    ...(hz === 20 ? proof('market', [1, 33, 37, 98, 136]) : {}),
    controls: ({ time, game }) => {
      const pair = game.stock.filter(t => t.id === 'sp384' || t.id === 'sp386')
      if (pair.length === 2 && pair.every(t => t.lift! > 1.7)) aloft = true
      if (time === 5) assert(pair.every(t => !t.lift))
      if (time < 0.6) return {}
      if (time < 1.45) return { forward: 1 }
      if (time < 2) return { forward: -1 }
      return time < 5 ? {} : { forward: 1 }
    },
  })
  assert(aloft)
  const caught = flock.pickups.filter(t => t.id === 'sp384' || t.id === 'sp386')
  assert.deepEqual(caught.map(t => t.id), ['sp384', 'sp386'])
  assert(caught.every(t => t.elapsed > 5))
  const pets = await play({ start: block, hz, seconds: 2, controls: () => ({ forward: 1, boost: true }) })
  assert.deepEqual(pets.pickups.filter(t => [cat, dog].includes(t.id)).map(t => t.id), [cat, dog])
  console.log(hz, 'Hz: fruit + troop', run.completed, 'market second pass', caught.map(t => t.elapsed), 'cat + dog')
}

let left = false, returned = false
const detour = await play({
  start: macRitchieStart, hz: 20, seconds: 20,
  ...proof('return', [200, 364, 380]),
  controls: ({ time, game }) => {
    if (!game.wild.scout) left = true
    else if (left) returned = true
    return { forward: time < 10 ? 1 : -1, boost: true }
  },
})
assert(left && returned)
assert.equal(detour.pickups.filter(p => p.id === lunch && p.elapsed > 10).length, 1)
console.log('Out and back', detour.trace.filter(p => p.frame % 200 === 0).map(p => p.scene))

for (const [name, start] of Object.entries({
  branch: { x: -2170.51445, z: -6721.96624, yaw: 1.24, d: 0.91, pitch: -0.28 },
  pavement: { ...world(26.6, 7.65), yaw: heading, d: 0.72, pitch: 0.27 },
  block: { x: 8511.9, z: -8193.6, d: 0.65, yaw: 0.15, pitch: 0.18 },
})) {
  let retreat = false, back = false, cycles = 0, landed = false
  const idle = await play({
    start, hz: 20, seconds: name === 'branch' ? 280 : 60,
    ...proof(name, [1, 21, 50, 63, 82, 92, 125, 210, 1200]),
    controls: ({ game, frame }) => {
      if (name === 'branch') {
        const p = game.wild.fruit!
        const down = !p.lift && Math.hypot(p.x - macRitchieStart.x, p.z - macRitchieStart.z) > 10
        if (down && !landed) cycles++
        landed = down
        if (frame % 280 === 0) assert.equal(game.items.filter(t => t.id === lunch).length, 1)
      } else if (name === 'block') {
        const { dog, walker, cat } = game.wild
        assert(dog && walker && cat)
        // The walker steps aside for a small player on the return pass.
        const gap = Math.hypot(dog.x - walker.x, dog.z - walker.z)
        if (Math.hypot(game.x - walker.x, game.z - walker.z) > 1.2) assert(Math.abs(gap - 0.66) < 0.001)
        else assert(gap > 0.5 && gap < 1)
        for (const person of game.actors) {
          if (person.k !== -4) continue
          assert(Math.hypot(person.x - cat.x, person.z - cat.z) > 0.45, `${person.id} walks through the cat`)
        }
        if (frame < 150 && cat.z < -8197.1) retreat = true
        if (retreat && cat.z > -8196) back = true
      } else {
        const myna = game.stock.find(t => t.id === 'sp384')!
        if (frame === 17) assert(myna.lift! > 2)
        if (frame > 100) assert.equal(myna.lift, 0)
      }
      return {}
    },
  })
  assert(!idle.pickups.some(p => [cat, dog, lunch, 'sp384', 'sp386'].includes(p.id)))
  if (name === 'block') assert(retreat && back)
  if (name === 'branch') {
    assert.equal(cycles, 20)
    assert.equal(idle.trace[140].scene.textures, idle.trace[280].scene.textures)
    assert(idle.trace[280].scene.objects < idle.trace[140].scene.objects + 20)
  }
  console.log(name, 'idle', idle.seconds, 's', idle.trace.filter(p => p.frame % (idle.seconds * 10) === 0).map(p => p.scene))
}
