// Repro and regression test for day-trip exits that skipped the storage-full
// question.
//
//   node --import tsx tools/swarm/trip-quota/test.ts
//
// The same departure is played twice: through leaveTrip as src/ has it, and,
// while integrate.patch is not applied yet, through a patched copy of
// day-trips.ts in a temporary folder. The unpatched run must lose the stamp
// without a word. That is the reviewed bug. Storage is a map with a character
// budget, the DOM is LinkeDOM, and nothing is written inside the repository.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseHTML } from 'linkedom'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const patch = join(root, 'tools/swarm/trip-quota/integrate.patch')
const git = (cwd: string, ...args: string[]) =>
  execFileSync('git', ['apply', ...args, patch], {
    cwd,
    stdio: 'pipe',
    env: { ...process.env, GIT_CEILING_DIRECTORIES: dirname(cwd) },
  })

/** A Storage that refuses a write once `limit` characters are in use. */
function store() {
  const data = new Map<string, string>()
  const used = () => [...data].reduce((n, [k, v]) => n + k.length + v.length, 0)
  return {
    limit: Infinity,
    refuse: undefined as Error | undefined,
    fill() {
      this.limit = used()
    },
    get length() {
      return data.size
    },
    getItem: (k: string) => data.get(k) ?? null,
    setItem(k: string, v: string) {
      if (this.refuse) throw this.refuse
      if (used() - (data.has(k) ? k.length + data.get(k)!.length : 0) + k.length + v.length > this.limit)
        throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
      data.set(k, v)
    },
    removeItem: (k: string) => void data.delete(k),
  }
}

const { document, window: dom } = parseHTML('<html><body></body></html>')
// LinkeDOM has no modal dialogs. Opening, closing and focus are all the
// prompt needs from one.
Object.assign(Object.getPrototypeOf(Object.getPrototypeOf(document.createElement('dialog'))), {
  showModal(this: any) {
    this.open = true
  },
  close(this: any) {
    if (!this.open) return
    this.open = false
    // A browser fires close from a later task, not inside close().
    setImmediate(() => this.dispatchEvent(new dom.Event('close')))
  },
  focus() {},
})
const went: string[] = []
const here = 'https://durian.test/?trip=mandai-wings&save=street&watch=full'
Object.assign(globalThis, { document, location: { href: here, replace: (url: string) => went.push(url) } })
const prompts = () => Array.from(document.querySelectorAll('dialog')).filter((d: any) => d.open) as any[]
// Names, not nodes: a failed comparison of DOM trees prints all of them.
const up = () => prompts().map((d) => (d.title === 'hud' ? 'hud' : 'spare'))
const press = (node: any, id: string) => node.querySelector('#' + id).click()

async function play(tree: string, guarded: boolean): Promise<() => void> {
  const load = (file: string) => import(pathToFileURL(join(tree, 'src', file)).href)
  const local = store(),
    tab = store()
  Object.assign(globalThis, { window: { localStorage: local, sessionStorage: tab } })
  const { saves, session } = await load('saves.ts')
  const { leaveTrip, stampTrip, visited } = await load('day-trips.ts')
  const { hold, unsaved } = await load('swarm/quota-rescue/index.ts')
  const { depart, hudDesk } = await load('swarm/trip-quota/index.ts')
  went.length = 0
  document.body.replaceChildren()
  assert.deepEqual(unsaved(), [], 'the run starts with nothing waiting')

  // A street roll is saved, a trial was running, and something else on the
  // site has used up the store. Then the player completes Mandai.
  local.setItem('sgSave', 'street roll')
  session.setItem('sgTrial', '2')
  local.fill()
  stampTrip('mandai-wings')
  assert(visited('mandai-wings'), 'the tab shows the stamp')
  assert.equal(local.getItem('sgTrip/mandai-wings'), null, 'the browser refused it')
  assert.deepEqual(unsaved(), ['sgTrip/mandai-wings'])

  leaveTrip()
  if (!guarded) {
    assert.deepEqual(went, ['https://durian.test/?save=street'], 'the reviewed bug no longer reproduces')
    assert.deepEqual([prompts().length, local.getItem('sgTrip/mandai-wings')], [0, null])
    return leaveTrip
  }

  // Back to my roll asks on top of the scene's own pause dialog.
  const [prompt] = prompts()
  assert.deepEqual([went, prompts().length], [[], 1], 'the trip left without asking')
  assert(prompt.parentNode === document.body)
  assert.deepEqual([prompt.id, prompt.getAttribute('aria-labelledby')], ['menu', 'menuTitle'])
  assert.equal(prompt.querySelector('#menuTitle').textContent, 'Storage is full')
  assert.equal(
    prompt.querySelector('p').textContent,
    'This browser has no room left for Durian Roll, so this trip’s stamp isn’t saved. ' +
      'Leave or restart now and you’ll have to earn the stamp again.',
  )
  assert.deepEqual(
    Array.from(prompt.querySelectorAll('button'), (b: any) => b.textContent),
    ['Stay', 'Leave anyway'],
  )
  // A scene's Esc, M or C shortcut must not act underneath the question.
  let leaked = 0
  const scene = () => leaked++
  document.addEventListener('keydown', scene)
  prompt.querySelector('#quotaStay').dispatchEvent(new dom.Event('keydown', { bubbles: true }))
  document.body.dispatchEvent(new dom.Event('keydown', { bubbles: true }))
  document.removeEventListener('keydown', scene)
  assert.equal(leaked, 1, 'only the key pressed outside the prompt reaches the scene')

  // Stay changes nothing: same page, same trial, and the stamp still waits.
  press(prompt, 'quotaStay')
  assert.deepEqual([went, prompts().length, document.querySelectorAll('dialog').length], [[], 0, 0])
  assert.deepEqual([session.getItem('sgTrial'), unsaved()], ['2', ['sgTrip/mandai-wings']])

  // Mandai's Restart reloads the page, which reads the stamp from the browser.
  // Esc closes the prompt the way the browser does, without a button.
  let reloads = 0
  assert(depart(() => reloads++))
  prompts()[0].close()
  await new Promise((done) => setImmediate(done))
  assert.deepEqual([reloads, document.querySelectorAll('dialog').length], [0, 0])

  // Junction Rally asks in the HUD's menu. The roll pauses behind the
  // question and Stay lands on the pause menu, as the main game's prompt does.
  const menu = document.createElement('dialog') as any
  menu.id = 'menu'
  menu.title = 'hud'
  document.body.append(menu)
  const shown: string[] = []
  const hud = { dialog: menu, paused: false, show: (which: string) => shown.push(which) }
  stampTrip('junction-rally')
  saves.setItem('sgGuide', '{"Kopi":true}')
  leaveTrip('junction-rally', hudDesk(hud))
  assert.deepEqual([went, up(), hud.paused, shown], [[], ['hud'], true, []])
  assert.equal(
    menu.querySelector('p').textContent,
    'This browser has no room left for Durian Roll, so this trip’s stamp and some other progress aren’t ' +
      'saved. Leave or restart now and you’ll have to earn the stamp again, and your newest finds or ' +
      'settings may be missing.',
  )
  press(menu, 'quotaStay')
  assert.deepEqual([went, shown], [[], ['pause']])

  // The pause menu's own exits ask in main.ts and then call leaveTrip while
  // Leave anyway runs. That answer stands: no second question.
  assert(hold(menu, assert.fail, () => leaveTrip('seletar')))
  const asked = menu.innerHTML
  press(menu, 'quotaLeave')
  assert.deepEqual(went.splice(0), ['https://durian.test/?trip=seletar&save=street'])
  assert.deepEqual([menu.innerHTML, session.getItem('sgTrial')], [asked, null])
  menu.close()

  // A closed HUD menu, as on Jewel's concourse, is borrowed, not doubled.
  // Leave anyway goes once, to the roll the player came from.
  session.setItem('sgTrial', '2')
  leaveTrip()
  assert.deepEqual([went, up(), document.querySelectorAll('dialog').length], [[], ['hud'], 1])
  press(menu, 'quotaLeave')
  assert.deepEqual(went.splice(0), ['https://durian.test/?save=street'])
  assert.deepEqual([session.getItem('sgTrial'), local.getItem('sgTrip/mandai-wings')], [null, null])
  menu.remove()

  // Room returns. Asking retries first, so the stamps are stored and the
  // retry leaves at once without building a prompt.
  local.limit = Infinity
  leaveTrip('junction-rally')
  assert.deepEqual(went.splice(0), ['https://durian.test/?trip=junction-rally&save=street'])
  assert.deepEqual(
    [local.getItem('sgTrip/mandai-wings'), local.getItem('sgTrip/junction-rally'), unsaved()],
    ['1', '1', []],
  )
  assert.equal(document.querySelectorAll('dialog').length, 0)

  // A waiting setting with no stamp keeps the main game's wording.
  local.fill()
  saves.setItem('sgSteady', 'on')
  assert(depart(assert.fail))
  assert.match(prompts()[0].querySelector('p').textContent, /finds, records or settings may be missing/)
  press(prompts()[0], 'quotaStay')
  local.limit = Infinity
  saves.setItem('sgSteady', 'off')

  // A browser that never stores anything was never saving. It is not asked.
  local.refuse = new DOMException('Denied', 'SecurityError')
  stampTrip('seletar')
  leaveTrip()
  assert.deepEqual([went.splice(0), unsaved(), up()], [['https://durian.test/?save=street'], [], []])
  local.refuse = undefined
  return leaveTrip
}

// How long an ordinary exit takes with nothing waiting, link building included.
function cost(leaveTrip: () => void) {
  const runs = 50_000
  const laps = []
  for (let lap = 0; lap < 5; lap++) {
    const start = performance.now()
    for (let i = 0; i < runs; i++) leaveTrip()
    laps.push(((performance.now() - start) / runs) * 1000)
    went.length = 0
  }
  return Math.min(...laps).toFixed(2) + ' µs'
}

// Each run is its own process, as each trip is its own page: saves.ts keeps
// a copy of every value in memory, and a second run would read the first's.
const [tree, mode] = process.argv.slice(2)
const tab = (tree: string, mode: string) =>
  execFileSync(process.execPath, ['--import', 'tsx', fileURLToPath(import.meta.url), tree, mode], {
    stdio: ['ignore', 'inherit', 'inherit'],
  })
if (tree) {
  const exit = await play(tree, mode !== 'before')
  console.log(
    (mode === 'before'
      ? 'Before: Back to my roll left at once and the Mandai stamp was gone.'
      : 'After:  every departure asked first.') +
      ' Plain exit ' +
      cost(exit),
  )
} else if (readFileSync(join(root, 'src/day-trips.ts'), 'utf8').includes('swarm/trip-quota')) {
  git(root, '--check', '--reverse')
  tab(root, 'integrated')
} else {
  // All three hunks must fit the tree as it stands.
  git(root, '--check')
  const copy = mkdtempSync(join(tmpdir(), 'trip-quota-'))
  try {
    mkdirSync(join(copy, 'src'))
    writeFileSync(join(copy, 'package.json'), '{"type":"module"}')
    cpSync(join(root, 'src/day-trips.ts'), join(copy, 'src/day-trips.ts'))
    symlinkSync(join(root, 'src/saves.ts'), join(copy, 'src/saves.ts'))
    symlinkSync(join(root, 'src/swarm'), join(copy, 'src/swarm'))
    symlinkSync(join(root, 'node_modules'), join(copy, 'node_modules'))
    git(copy, '--include=src/day-trips.ts')
    tab(root, 'before')
    tab(copy, 'after')
  } finally {
    rmSync(copy, { recursive: true, force: true })
  }
}
if (!tree) console.log('Trip exits: stamp kept on Stay, one question, return ticket, retry on room, storage switched off')
