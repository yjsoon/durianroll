import assert from 'node:assert/strict'
import { writeFileSync, mkdirSync } from 'node:fs'
import { hallLocal, heading, start } from '../../../src/market'
import { play, type Controls } from '../../play-route/route'
import type { Ticket } from '../../../src/swarm/kopi-lab/lab'

const proof = process.argv[2]
if (proof) mkdirSync(proof, { recursive: true })
const clamp = (x: number) => Math.max(-1, Math.min(1, x))
const opening = { ...start, d: 0.6, yaw: heading, hall: true }
async function round(hz: 20 | 30 | 60, skipSugar = false) {
  let cue: Ticket | undefined
  const events: string[] = [], serves: string[] = []
  const trail: Controls[] = []
  const seen = new Set<string>()
  let stamps = 0, completed = 0, snap = false
  const result = await play({
    start: opening, seconds: 43, hz,
    async enter({ game, view }) {
      game.counter = game.outing = true
      game.steady = skipSugar
      const { KopiLab } = await import('../../../src/swarm/kopi-lab/lab')
      const lab = new KopiLab(view, (name, item, done) => {
        events.push(item)
        if (done) serves.push(name)
        if (done && lab.total === 3) stamps++
        if (done && lab.total === 6) completed = game.elapsed
        assert.equal(lab.total, serves.length)
      })
      view.kopi = lab
      lab.ticket = t => { cue = t }
    },
    controls({ game, view }) {
      const { u, v } = hallLocal(game.x, game.z)
      let c: Controls = {}
      if (serves.length < 3) {
        const lane = u < 3.68 ? -0.25 : u < 4.94 ? -1.15 : u < 6.7 ? -0.13 : 0.25
        c = { forward: 1, side: clamp(2.8 * (lane - v)) }
      } else if (cue?.bonus && cue.fill !== 1) {
        // Follow the actual ticket arrow. To bank a sugar-free coffee,
        // go straight down the aisle instead of detouring for the spoon.
        c = { forward: Math.cos(cue.angle), side: Math.sin(cue.angle) }
        if (skipSugar && cue.hint === 'Half sugar') c = { forward: -1, side: clamp(-v) }
      }
      if (cue?.bonus) {
        assert(view.scene.getObjectByName('Kopi • hot orders'))
        assert(cue.served >= 0 && cue.served <= 3)
        if (cue.fill !== 1) assert(view.stickers.some(o => o.getObjectByName('Kopi • pour')))
      }
      const key = [cue?.title, cue?.hint, cue?.served].join(' ')
      snap = !seen.has(key)
      seen.add(key)
      trail.push(c)
      return c
    },
    capture: ({ time }) => !!proof && hz === 30 && snap && time > 5,
    png: ({ frame }, image) => writeFileSync(proof + '/' + frame + '.png', image),
    done: ({ game, view }) => {
      if (serves.length !== 6 || cue) return false
      assert(!view.scene.getObjectByName('Kopi • saucers'))
      assert(game.elapsed - completed > 3.9, 'idle at the bell cannot repeat an award')
      return true
    },
  })
  assert.equal(stamps, 1)
  assert.deepEqual(serves, ['Kopi peng', 'Bandung', 'Sugarcane', 'Kopi O kosong', 'Kopi',
    skipSugar ? 'Kopi C kosong' : 'Kopi C siew dai'])
  assert.deepEqual(events.slice(6), ['Brew', 'Bell', 'Brew', 'Condensed', 'Bell', 'Brew',
    'Evaporated', ...(skipSugar ? [] : ['Half']), 'Bell'])
  assert(seen.has('All served! Shiok! 3'))
  assert(seen.has(serves.at(-1) + ' Kopi master! 3'))
  assert(!cue)
  assert.equal(result.stalls.length, 0)
  console.log(hz, serves.at(-1), completed.toFixed(2) + 's', result.points, 'points')
  if (hz === 30) {
    const ordinary = await play({
      start: opening, seconds: trail.length / hz, hz,
      enter({ game }) { game.outing = true },
      controls: ({ frame }) => trail[frame],
    })
    assert.deepEqual(result.pickups, ordinary.pickups)
    assert.equal(result.points, ordinary.points)
    for (let i = 0; i < result.trace.length; ++i) {
      const { d, elapsed } = result.trace[i]
      assert.equal(d, ordinary.trace[i].d)
      assert.equal(elapsed, ordinary.trace[i].elapsed)
    }
  }
}
for (const hz of [20, 30, 60] as const) await round(hz)
await round(20, true)
