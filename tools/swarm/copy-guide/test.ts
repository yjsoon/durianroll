import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { parseHTML } from 'linkedom'
import { Group, PerspectiveCamera } from 'three'
import type { View } from '../../../src/view'
import { lap, profiles } from '../novice-laps/laps'
import { Game } from '../../../src/game'
import { aisle, deck, hallLocal } from '../../../src/market'
import { Directions } from '../../../src/directions'
import { objective } from '../../../src/guide'

// Exercise the game's actual integrated HUD. Ignore stylesheet imports only
// while loading the module tree in Node; this is a DOM test, not layout QA.
const styles = registerHooks({
  resolve(spec, context, next) {
    return spec.endsWith('.css') ? { url: 'data:text/javascript,export {}', shortCircuit: true } : next(spec, context)
  },
})
const { Hud, setup, el } = await import('../../../src/hud').finally(() => styles.deregister())

function hudFor(g: Game) {
  const { window, document } = parseHTML('<div id="root"></div>')
  Object.assign(globalThis, { window, document, location: { search: '?radar=off' }, innerWidth: 1024, innerHeight: 576 })
  setup()
  const noOp = () => {}
  const camera = new PerspectiveCamera(64, 16 / 9, 0.03, 1000)
  const shell = new Group()
  shell.scale.setScalar(g.d)
  shell.position.set(g.x, deck + g.d / 2, g.z)
  const pose = aisle(-1, 0)
  camera.position.set(pose.x, deck + 0.74, pose.z)
  camera.lookAt(shell.position)
  camera.updateMatrixWorld()
  return new Hud(g, undefined!, noOp, noOp, {}, false, noOp, noOp, { camera, shell } as View)
}

// A normal Countdown opens the meal before the first HUD update. The
// tissue marker owns the direction until the aisle opens up, and the
// ordinary exit cue must resume without hiding the pickup limit.
{
  const g = new Game()
  g.countdown = g.quick = true
  g.meal.open(g)
  const hud = hudFor(g)
  hud.update(0.1)
  const target = g.meal.target(g)
  assert(target && target.k === 1 && g.eligible(target))
  assert.equal(hud.directions.goal?.id, target.id)
  assert(!el('chope').hidden && el('tips').hidden && el('target').hidden)
  assert.match(el('chope').textContent!, /Chope with tissues/)
  assert(!el('guideLimit').hidden && !el('guideNext').hidden)
  assert.equal(el('size').textContent, '60 cm')
  assert.equal(el('guideLimit').textContent, 'Pick up to 15 cm')
  assert.equal(el('guideNext').textContent, 'Next 1 m')
  assert.equal(Math.round(parseFloat(el('progress').style.width)), 31)
  hud.showRoute = false
  hud.update(0.2)
  assert(el('chope').hidden && el('target').hidden)
  assert.equal(hud.directions.goal, undefined)
  hud.showRoute = true
  Object.assign(g, { ...aisle(21, 0), d: 2, elapsed: 4 })
  hud.update(0.3)
  assert(el('chope').hidden && !el('target').hidden)
  assert.deepEqual(hud.directions.goal, { name: 'Market exit', ...aisle(49.48, 0) })
  assert.match(el('target').textContent!, /Market exit/)
  assert.equal(el('guideLimit').textContent, 'Pick up to 50 cm')
  assert.equal(el('guideNext').textContent, 'Next 4 m')
  g.outing = true
  hud.update(0.4)
  assert(el('guideLimit').hidden && el('guideNext').hidden)
  g.outing = false
  hud.update(0.5)
  assert(!el('guideLimit').hidden && !el('guideNext').hidden)
  hud.watching = true
  hud.update(0.6)
  assert(el('guideLimit').hidden && el('guideNext').hidden)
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
      assert.deepEqual(goal, { name: 'Market exit', ...aisle(49.48, 0) })
      last = goal
    }
  }
  assert.equal(round(frame / hz), original.end.time, `${id} exit time`)
  assert.equal(round(hallLocal(g.x, g.z).v), original.end.v, `${id} exit position`)
  assert.equal(round(g.d), original.end.d, `${id} exit size`)
  assert.deepEqual(picked, original.pickups.map((p) => p.id), `${id} pickup history`)
  const cues = windows.filter((w) => /fits at|Catch the|landed|Double back|\+250/.test(w.text))
  console.log(id, [...names], jumps, cues.map((w) => `${round(w.start)}–${round(w.end)}: ${w.text}`))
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

{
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
