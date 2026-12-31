import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseHTML } from 'linkedom'
import { lap, profiles } from '../novice-laps/laps'
import type { Game as Roll } from '../../../src/game'

const baseline = process.argv.includes('--baseline')
const root = resolve(import.meta.dirname, '../../..')
const backup = resolve(root, '.amp/in/orb-backup')
mkdirSync(backup, { recursive: true })
const isolated = baseline ? root : mkdtempSync(`${backup}/copy-guide-`)
if (!baseline) {
  cpSync(`${root}/src`, `${isolated}/src`, { recursive: true })
  execFileSync('git', ['apply', resolve(import.meta.dirname, 'integrate.patch')], {
    cwd: isolated,
    env: { ...process.env, GIT_CEILING_DIRECTORIES: backup },
  })
}
registerHooks({
  resolve(spec, context, next) {
    return spec.endsWith('.css') ? { url: 'data:text/javascript,export {}', shortCircuit: true } : next(spec, context)
  },
})
const load = (name: string) => import(pathToFileURL(`${isolated}/src/${name}.ts`).href)
const { Game } = await load('game') as typeof import('../../../src/game')
const { Hud, setup, el } = await load('hud') as typeof import('../../../src/hud')
const { aisle, hallLocal } = await load('market') as typeof import('../../../src/market')
const { Directions } = await load('directions') as typeof import('../../../src/directions')
const { objective } = await load('guide') as typeof import('../../../src/guide')

function hudFor(g: Roll) {
  const { window, document } = parseHTML('<div id="root"></div>')
  Object.assign(globalThis, { window, document, location: { search: '?radar=off' } })
  setup()
  const noOp = () => {}
  return new Hud(g, undefined!, noOp, noOp, {}, false, noOp, noOp, undefined!)
}

const round = (x: number) => +x.toFixed(3)
for (const id of ['straight', 'second-helping', 'seats-overshoot']) {
  const hz = 60
  const original = lap(profiles.find((p) => p.id === id)!, hz)
  const keysAt = new Map(original.inputs.map(({ frame, keys }) => [frame, keys]))
  const g = new Game()
  g.countdown = g.quick = true
  const hud = hudFor(g)
  const picked: string[] = []
  const announce = g.pickup
  g.pickup = (item) => {
    picked.push(item.id)
    announce(item)
  }
  const directions = new Directions()
  const windows: { start: number; end: number; text: string }[] = []
  const jumps: { at: number; from: number; to: number }[] = []
  const names = new Set<string>()
  let last: { x: number; z: number } | undefined
  let keys = '', frame = 0
  for (; frame < hz * 30 && g.indoors; frame++) {
    keys = keysAt.get(frame) ?? keys
    const side = Number(keys.includes('D')) - Number(keys.includes('A'))
    const forward = Number(keys.includes('W')) - Number(keys.includes('S'))
    for (let i = 0; i < 2; i++) g.step(1 / (hz * 2), side, forward, keys.includes('+'))
    const now = (frame + 1) / hz
    hud.update(now)
    const chip = el('impact')
    const text = chip.hidden ? '' : chip.textContent!
    const active = windows.at(-1)
    if (active?.text !== text) {
      if (active) active.end = now
      windows.push({ start: now, end: now, text })
    } else active.end = now + 1 / hz
    const goal = directions.read(g)
    if (goal && g.indoors) {
      names.add(goal.name)
      if (last && (last.x !== goal.x || last.z !== goal.z))
        jumps.push({ at: round(now), from: round(Math.hypot(last.x - g.x, last.z - g.z)), to: round(Math.hypot(goal.x - g.x, goal.z - g.z)) })
      if (!baseline) assert.deepEqual(goal, { name: 'Market exit', ...aisle(49.48, 0) })
      last = goal
    }
  }
  assert.equal(round(frame / hz), original.end.time, `${id} exit time`)
  assert.equal(round(hallLocal(g.x, g.z).v), original.end.v, `${id} exit position`)
  assert.equal(round(g.d), original.end.d, `${id} exit size`)
  assert.deepEqual(picked, original.pickups.map((p) => p.id), `${id} pickup history`)
  const cues = windows.filter((w) => /fits at|Catch the|landed|Double back|\+250/.test(w.text))
  console.log(id, [...names], jumps, cues.map((w) => `${round(w.start)}–${round(w.end)}: ${w.text}`))
  if (baseline) continue
  assert.deepEqual([...names], ['Market exit'])
  assert.deepEqual(jumps, [])
  const [size, ...extra] = cues.filter((w) => /fits at/.test(w.text))
  assert.deepEqual(extra, [], `${id}: one threshold window`)
  assert.equal(size?.text, `Too big now · fits at ${id === 'seats-overshoot' ? '4.3' : '1.84'} m`)
  assert(size.end - size.start >= 2.49 && size.end - size.start <= 2.6, `${id}: threshold dwell`)
  if (id === 'seats-overshoot') {
    const [catchCue, floor] = cues
    assert.match(catchCue.text, /Catch the kopi peng!/)
    assert.match(floor.text, /landed/)
    assert.equal(catchCue.end, floor.start)
    assert.equal(floor.end, size.start)
  }
  if (id === 'second-helping') {
    assert.match(cues[1].text, /Kopitiam stool · Double back!/)
    assert.match(cues[2].text, /Kopitiam stool  \+250/)
  }
}

if (!baseline) {
  const g = new Game()
  const exit = { name: 'Market exit', ...aisle(49.48, 0) }
  Object.assign(g, { ...aisle(31, 1.2), d: 2.45, elapsed: 5.1 })
  assert.deepEqual(objective(g, 0), exit, 'large Relaxed roll aims at the same exit')
  assert.equal(objective(g, 5), undefined, 'retain post-growth quiet period')
  const pickup = { ...g.items.find((it) => it.indoor && it.s < 0.15)!, ...aisle(31.8, 1.2) }
  Object.assign(g, { items: [pickup], d: 0.6 })
  assert.equal(objective(g, 0), pickup, 'retain eligible item pointers')
  g.items = []
  assert.deepEqual(objective(g, 0), exit, 'empty aisle uses the same exit')

  const hud = hudFor(g)
  const chip = el('impact')
  const stool = g.stock.find((it) => it.id === 'kopistool')!
  function bump(id: string) {
    g.lastImpact = { ...stool, id }
    g.lastHit = g.elapsed
    g.hitPower = 0.8
    g.bump(g.lastImpact, g.hitPower)
    hud.displayImpact(true)
  }
  for (const id of ['a', 'b', 'c']) {
    bump(id)
    assert.equal(chip.className, 'size')
    g.elapsed += 2.6
    hud.displayImpact(true)
    assert(chip.hidden)
    bump(id)
    assert.equal(chip.className, 'hit', 'same prop cannot spend another teaching cue')
  }
  bump('d')
  assert.equal(chip.className, 'hit', 'fourth distinct prop keeps ordinary feedback')
  const fresh = hudFor(g)
  g.bump(g.lastImpact!, 0.8)
  fresh.displayImpact(true)
  assert.equal(el('impact').className, 'size')
  g.d = 1.84
  fresh.displayImpact(true)
  assert.doesNotMatch(el('impact').textContent!, /fits at/, 'growth retires old threshold immediately')
}
