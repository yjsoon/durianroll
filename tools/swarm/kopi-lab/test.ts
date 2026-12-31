import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { hallLocal, heading, start, aisle } from '../../../src/market'
import { play, type Frame, type Controls } from '../../play-route/route'

const dir = process.argv.slice(2).find(arg => arg !== '--baseline')
if (dir) mkdirSync(dir, { recursive: true })
const entry = { ...start, yaw: heading, hall: true, d: 0.6 }
const forward = () => ({ forward: 1 })
const samples = [1, 31, 42, 55, 65, 80, 90, 105, 120, 135, 150, 178]

async function run(label: string, hz: 20 | 30 | 60, controls: (f: Frame) => Controls, seconds = 9) {
  const events: string[] = []
  const cues: string[] = []
  const result = await play({
    start: entry, hz, seconds, controls,
    async enter({ view }) {
      if (label !== 'base') {
        const { KopiLab } = await import('../../../src/swarm/kopi-lab/lab')
        view.kopi = new KopiLab(view, (order, part) => events.push(order + ':' + part))
        view.kopi.ticket = ticket => {
          const name = ticket ? `${ticket.title} ${ticket.hint}` : 'away'
          if (name !== cues.at(-1)) cues.push(name)
        }
      }
    },
    capture: ({ frame }) => hz === 30 && samples.includes(frame),
    png: ({ frame }, data) => {
      if (dir) writeFileSync(join(dir, `${label}-${frame}.png`), data)
    },
  })
  if (dir) writeFileSync(join(dir, `${label}-${hz}.json`), JSON.stringify({ ...result, events }))
  const { updateMs, viewMs, loadMs, rasterMs, points } = result
  console.log(label, hz, { events, cues: cues.slice(0, 16), points, loadMs, updateMs, viewMs, rasterMs })
  return { result, events, cues }
}

const baseline = await run('base', 30, forward)
if (process.argv.includes('--baseline')) process.exit(0)
const straight = await run('straight', 30, forward)
assert.equal(straight.result.points, baseline.result.points)
assert.deepEqual(straight.result.pickups, baseline.result.pickups)
assert(straight.events.includes('Bandung:Milk'))
assert(straight.events.includes('Bandung:Ice'))
assert(!straight.events.includes('Sugarcane:Lime'))
assert(straight.cues[0] === 'Kopi peng Get cup')
const line = ({ game }: Frame) => {
  const { u, v } = hallLocal(game.x, game.z)
  const aim = u < 3.68 ? -0.25 : u < 4.94 ? -1.15 : u < 6.7 ? -0.13 : 0.25
  return { forward: 1, side: Math.max(-1, Math.min(1, 2.8 * (aim - v))) }
}
for (const hz of [20, 30, 60] as const) {
  const clean = await run('clean', hz, line)
  assert.equal(clean.events.length, 6)
  assert.equal(new Set(clean.events).size, 6)
  assert(clean.cues.includes('All served! Shiok!'))
  assert.equal(clean.events[0], 'Kopi peng:Milk')
}

// Deliberately miss the green lime. Cross the ingredient streaming edge
// repeatedly before driving back to it with the now much larger fruit.
let laps = 0, reverse = false, away = 0
const groups = new Set<string>()
let insideNodes = 0, outsideNodes = 0
const back = await run('return', 20, ({ game, view }) => {
  const { u } = hallLocal(game.x, game.z)
  const root = view.scene.getObjectByName('Kopi • saucers')
  if (root) groups.add(root.uuid)
  if (u > 14.55 && !reverse) {
    assert(!root)
    if (!away) view.scene.traverse(() => outsideNodes++)
    reverse = true
    away++
  }
  if (u < 13.45 && reverse && laps < 20) {
    assert(root)
    if (!laps) view.scene.traverse(() => insideNodes++)
    reverse = false
    laps++
  }
  if (laps === 20 && reverse && u < 4) return {}
  return { forward: reverse ? -1 : 1, boost: away > 0 }
}, 35)
console.log({ laps, away, groups: groups.size, outsideNodes, insideNodes, diameter: back.result.trace.at(-1)!.d })
assert.equal(laps, 20)
assert.equal(away, 21)
assert.equal(groups.size, 1)
assert.equal(back.events.length, 6)
assert.equal(back.events.at(-1), 'Sugarcane:Lime')
assert(back.cues.includes('All served! Shiok!'))
assert(back.result.trace.at(-1)!.d > 2)

// The market is 109 m across. On either side of its 436 m gate, no
// orders or additional scene nodes should wake up on the street below.
for (const d of [340, 436]) {
  const giant = await play({
    start: { ...aisle(-860, 0), d, yaw: heading }, hz: 20, seconds: 7,
    async enter({ view }) {
      const { KopiLab } = await import('../../../src/swarm/kopi-lab/lab')
      view.kopi = new KopiLab(view, () => assert.fail('giant collected an ingredient'))
    },
    controls: ({ view }) => {
      assert(!view.scene.getObjectByName('Kopi • saucers'))
      return { forward: 1, boost: true }
    },
    done: ({ game }) => hallLocal(game.x, game.z).u > 0,
  })
  const end = giant.trace.at(-1)!
  console.log('Giant', d, end.d, end.scene)
  assert(hallLocal(end.x, end.z).u > 0)
  assert.equal(giant.pickups.some(p => p.id === 'market'), d === 436)
}
