import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { join, relative } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { Controller as MenuController } from '../../../src/controller'

const repo = fileURLToPath(new URL('../../../', import.meta.url))
const Controller = process.argv.includes('--baseline')
  ? (await import('../../../src/controller')).Controller
  : await loadPatched()

async function loadPatched(): Promise<typeof MenuController> {
  const scratch = join(repo, '.amp/in/orb-backup')
  mkdirSync(scratch, { recursive: true })
  const dir = mkdtempSync(join(scratch, 'held-pad-'))
  try {
    mkdirSync(join(dir, 'src'))
    for (const name of ['controller.ts', 'geo.ts'])
      copyFileSync(join(repo, 'src', name), join(dir, 'src', name))
    execFileSync('git', ['apply', `--directory=${relative(repo, dir)}`, join(import.meta.dirname, 'integrate.patch')], {
      cwd: repo,
    })
    return (await import(pathToFileURL(join(dir, 'src/controller.ts')).href)).Controller
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const A = 0, down = 13

function fixture() {
  const controller = new Controller()
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }))
  const axes = [0, 0, 0, 0]
  const pad = { index: 0, connected: true, mapping: 'standard', buttons, axes } as Gamepad
  const doc = { activeElement: undefined as unknown }
  const clicks: string[] = []
  function action(label: string, primary = false, onClick?: () => void) {
    return {
      tagName: 'BUTTON',
      classList: { contains: () => primary, add() {}, remove() {} },
      matches: (selector: string) => selector !== ':disabled',
      closest: () => null,
      focus() { doc.activeElement = this },
      click() { clicks.push(label); onClick?.() },
    }
  }
  let choices: ReturnType<typeof action>[] = []
  const root = {
    ownerDocument: doc,
    contains: (el: (typeof choices)[number]) => choices.includes(el),
    querySelectorAll: () => choices,
  } as unknown as HTMLDialogElement
  const show = (...actions: typeof choices) => {
    choices = actions
    doc.activeElement = root
  }
  function read(held: number[] = [], stickY = 0) {
    buttons.forEach((button, i) => { button.pressed = held.includes(i) })
    axes[1] = stickY
    controller.read([pad])
  }
  function frame(held: number[] = [], dt = 1 / 60, stickY = 0) {
    read(held, stickY)
    controller.menu(root, dt)
  }
  read() // Standard pad connects and reports neutral.
  return { controller, read, frame, action, show, clicks, doc }
}

test('held D-pad cannot activate Restart roll; release and a fresh A can', () => {
  const { frame, action, show, clicks, doc } = fixture()
  const keep = action('Keep rolling', true), restart = action('Restart roll')
  show(keep, restart)
  keep.focus()
  frame([down])
  assert.equal(doc.activeElement, restart)
  frame([down, A])
  frame([A]) // Direction release must not replay the suppressed edge.
  assert.deepEqual(clicks, [], 'held Down + A must not click Restart roll')
  frame()
  frame([A])
  frame([A], 0.5)
  assert.deepEqual(clicks, ['Restart roll'])
})

test('neither a same-sample direction release nor a new stick direction can confirm', () => {
  const { frame, action, show, clicks, doc } = fixture()
  const keep = action('Keep rolling', true), restart = action('Restart roll')
  show(keep, restart)
  keep.focus()
  frame([down])
  frame([A]) // A rose in the same sample as Down fell.
  assert.deepEqual(clicks, [])
  frame()
  frame([A], 1 / 60, 0.75) // A + a new stick direction still navigates.
  assert.equal(doc.activeElement, keep)
  frame([A], 1 / 60, 0.1) // Inside the stick dead zone; A is still held.
  assert.deepEqual(clicks, [])
  frame([], 1 / 60, 0.1)
  frame([A], 1 / 60, 0.1)
  assert.deepEqual(clicks, ['Keep rolling'])
})

test('paused day-trip picker still repeats, focuses, launches, and resumes', () => {
  const { frame, action, show, clicks, doc } = fixture()
  const resume = action('Resume', true)
  const first = action('Jewel', true), next = action('River Run')
  const trip = action('SkyVille', false, () => show(resume))
  const picker = action('Day trips', false, () => show(first, next, trip))
  show(picker)
  frame()
  frame([A])
  frame([A])
  assert.deepEqual(clicks, ['Day trips'])
  assert.equal(doc.activeElement, first)
  frame([down])
  assert.equal(doc.activeElement, next)
  frame([down], 0.37)
  assert.equal(doc.activeElement, next)
  frame([down], 0.02)
  assert.equal(doc.activeElement, trip)
  frame()
  frame([A])
  frame([A])
  assert.equal(doc.activeElement, resume)
  assert.deepEqual(clicks, ['Day trips', 'SkyVille'])
  frame()
  frame([A])
  assert.deepEqual(clicks, ['Day trips', 'SkyVille', 'Resume'])
})

test('first launch still gets the raw A edge after controller neutral', () => {
  const { controller, read } = fixture()
  read([A, down])
  assert(controller.edge(A) && controller.active && controller.boost)
  read([A])
  assert(!controller.edge(A))
  controller.release()
  read([A])
  assert(!controller.edge(A) && !controller.active && !controller.boost)
  read()
  read([A])
  assert(controller.edge(A))
})
