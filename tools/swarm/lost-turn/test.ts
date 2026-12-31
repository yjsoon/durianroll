import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseHTML } from 'linkedom'
import { Game } from '../../../src/game'
import { notice } from '../../../src/guide'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const backup = join(root, '.amp/in/orb-backup')
const cue = 'Wall ahead · Steer to the side'
const street = (Simulation: typeof Game, wall = true, startZ = 0) => {
  const g = new Simulation()
  g.configure({ land: [], green: [], water: [], islands: [], chunks: [] }, wall ? [[0, -10, 80, 16, 20]] : [], [])
  g.items = []
  Object.assign(g, { x: 0, z: startZ, d: 2, yaw: 0, onDeck: false })
  return g
}
const state = (g: Game) => [g.x, g.z, g.vx, g.vz, g.roof, g.elapsed, g.streetTime, g.d, g.count]
const baseline = process.argv.includes('--baseline')
mkdirSync(backup, { recursive: true })
const copy = mkdtempSync(join(backup, 'lost-turn-test-'))
try {
  if (!baseline) {
    cpSync(join(root, 'src'), join(copy, 'src'), { recursive: true })
    execFileSync('git', ['apply', fileURLToPath(new URL('integrate.patch', import.meta.url))], {
      cwd: copy,
      env: { ...process.env, GIT_CEILING_DIRECTORIES: backup },
    })
  }
  const moduleUrl = (name: string) => pathToFileURL(join(copy, 'src', name + '.ts')).href
  const Fixed = baseline ? Game : (await import(moduleUrl('game'))).Game as typeof Game
  const read: (g: Game, allowSteer?: boolean) => ReturnType<typeof notice> = baseline
    ? notice
    : (await import(moduleUrl('guide'))).notice

  for (const hz of [30, 60, 120]) {
    const original = street(Game)
    const g = street(Fixed)
    let reached = 0, shown = 0
    for (let tick = 1; tick <= hz * 4; tick++) {
      original.step(1 / hz, 0, 1)
      g.step(1 / hz, 0, 1)
      assert.deepEqual(state(g), state(original), 'the guide must not change movement or time')
      if (!reached && Math.abs(g.z + 1.02) < 1e-8) reached = tick / hz
      if (read(g)?.text === cue) shown ||= tick / hz
      assert.notEqual(notice(original)?.text, cue)
    }
    assert.ok(reached > 0, 'fixture reached the real building collider')
    console.log(`${hz} Hz: wall contact ${reached.toFixed(3)} s; base cue absent; test cue ${shown ? `${shown.toFixed(3)} s` : 'absent'}`)
    // First contact can include a brief bounce before the uninterrupted hold.
    assert.ok(shown - reached >= 0.82 && shown - reached <= 0.95, 'show only after a sustained wall push')
    assert.deepEqual(read(g, false), notice(original), 'reserving the status slot leaves old notices unchanged')
    g.scramble.ledge = g.building(0)
    g.scramble.since = g.elapsed - 0.25
    assert.equal(read(g)?.text, 'Keep pushing to climb', 'the existing climb prompt wins')
    g.scramble.clear()
    g.step(1 / hz, 0, 0)
    assert.notEqual(read(g)?.text, cue, 'release clears immediately')
    g.step(1 / hz, 0, 1)
    assert.notEqual(read(g)?.text, cue, 'a new push must earn its own hint')
    for (let tick = 0; tick < hz; tick++) g.step(1 / hz, 0, 1)
    assert.equal(read(g)?.text, cue, 'a second sustained push can show the hint')
    g.step(1 / hz, 0, -1)
    assert.notEqual(read(g)?.text, cue, 'steering off the wall clears immediately')
  }

  for (const [name, g, side, forward] of [
    ['parked flush at a wall', street(Fixed, true, -1.02), 0, 0],
    ['analog drift', street(Fixed, true, -1.02), 0, 0.1],
    ['open street', street(Fixed, false), 0, 1],
    ['rolling along a wall while pressing into it', street(Fixed, true, -1.02), 0.45, 1],
  ] as const) {
    for (let tick = 0; tick < 180; tick++) {
      g.step(1 / 60, side, forward)
      assert.notEqual(read(g)?.text, cue, name)
    }
    if (side) assert.ok(g.x > 2 && Math.abs(g.z + 1.02) < 1e-8, 'the glancing fixture slid along the wall')
  }
  console.log('No hint while parked, drifting, rolling freely, sliding, or immediately after release.')

  // Run the actual HUD against its real markup, without layout or a browser.
  const { window, document } = parseHTML('<div id="root"></div>')
  Object.assign(globalThis, { window, document, location: { search: '?radar=off' } })
  registerHooks({
    resolve(spec, context, next) {
      if (spec.endsWith('.css')) return { url: 'data:text/javascript,export {}', shortCircuit: true }
      return next(spec, context)
    },
  })
  const { Hud, setup, el } = await import(moduleUrl('hud'))
  setup()
  const g = street(Fixed)
  const noOp = () => {}
  const hud = new Hud(g, undefined, noOp, noOp, {}, false, noOp, noOp, undefined)
  const chip = el('impact')
  hud.update(0)
  assert.equal(chip.hidden, true)
  for (let tick = 0; tick < 240; tick++) g.step(1 / 60, 0, 1)
  hud.update(4)
  assert.equal(chip.hidden, false)
  assert.equal(chip.getAttribute('role'), 'status')
  assert.equal(chip.textContent, cue)
  hud.course = { x: 90, z: 40, name: 'Pinned stop' }
  hud.update(4.1)
  assert.equal(chip.hidden, true)
  assert.equal(el('target').hidden, false)
  assert.match(el('target').textContent, /Pinned stop/)
  hud.course = undefined
  hud.notify('Recovery message')
  hud.update(4.2)
  assert.equal(chip.hidden, true)
  assert.equal(el('toasts').hidden, false)
  assert.equal(el('toasts').textContent, 'Recovery message')
  console.log('Existing HUD status shows the hint, then yields to a pin or toast.')
} finally {
  rmSync(copy, { recursive: true, force: true })
}
