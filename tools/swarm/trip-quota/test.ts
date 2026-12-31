// node --import tsx tools/swarm/trip-quota/test.ts
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { parseHTML } from 'linkedom'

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
let focused: HTMLElement | undefined
Object.defineProperty(document, 'activeElement', { get: () => focused })
const shortcut = (target: HTMLElement, code: string) =>
  target.dispatchEvent(Object.assign(new dom.Event('keydown', { bubbles: true, cancelable: true }), { code }))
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
  focus(this: HTMLElement) { focused = this },
})
let reloads = 0
const went: string[] = []
const here = 'https://durian.test/?trip=mandai-wings&save=street&watch=full'
Object.assign(globalThis, { document, location: { href: here, reload: () => reloads++, replace: (url: string) => went.push(url) } })
const prompts = () => Array.from(document.querySelectorAll('dialog')).filter((d: any) => d.open) as any[]
// Names, not nodes: a failed comparison of DOM trees prints all of them.
const up = () => prompts().map((d) => (d.title === 'hud' ? 'hud' : 'spare'))
const press = (node: any, id: string) => node.querySelector('#' + id).click()

async function play() {
  const local = store(),
    tab = store()
  Object.assign(globalThis, { window: { localStorage: local, sessionStorage: tab } })
  const { saves, session } = await import('../../../src/saves')
  const { leaveTrip, stampTrip, visited, restartTrip, changeSize } = await import('../../../src/day-trips')
  const { unsaved } = await import('../../../src/swarm/quota-rescue')
  const { depart, hudDesk, holdDeparture, routeQuota } = await import('../../../src/swarm/trip-quota')
  const { Controller } = await import('../../../src/controller')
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

  // While still deciding, another exit, size toggle or restart must not
  // authorise the first request or steal its callback.
  const stale = prompt.querySelector('#quotaLeave')
  leaveTrip('seletar')
  restartTrip()
  changeSize(false)
  assert.deepEqual([went, reloads, up(), session.getItem('sgTrial')], [[], 0, ['spare'], '2'])
  assert.equal(prompt, prompts()[0])
  // Stay changes nothing: same page, same trial, and the stamp still waits.
  press(prompt, 'quotaStay')
  stale.click()
  assert.deepEqual([went, prompts().length, document.querySelectorAll('dialog').length], [[], 0, 0])
  assert.deepEqual([session.getItem('sgTrial'), unsaved()], ['2', ['sgTrip/mandai-wings']])

  // Mandai's Restart reloads the page, which reads the stamp from the browser.
  // Esc closes the prompt the way the browser does, without a button.
  assert(depart(() => reloads++))
  prompts()[0].close()
  await new Promise((done) => setImmediate(done))
  assert.deepEqual([reloads, document.querySelectorAll('dialog').length], [0, 0])

  // A queued close event must never tear down a newer question.
  restartTrip()
  prompts()[0].close()
  leaveTrip()
  await new Promise((done) => setImmediate(done))
  assert.deepEqual(up(), ['spare'])
  press(prompts()[0], 'quotaStay')
  assert.deepEqual([went, reloads, up()], [[], 0, []])

  // An Escape dismisses the question only. A stale callback from the
  // previous prompt must not be able to leave a new one.
  restartTrip()
  stale.click()
  shortcut(prompts()[0].querySelector('#quotaStay'), 'Escape')
  assert.deepEqual([went, reloads, up()], [[], 0, []])
  restartTrip()
  const repeat = prompts()[0]
  press(repeat, 'quotaLeave')
  press(repeat, 'quotaLeave')
  press(repeat, 'quotaStay')
  leaveTrip()
  assert.deepEqual([went, reloads, session.getItem('sgTrial')], [[], 1, '2'])
  repeat.close()
  await new Promise((done) => setImmediate(done))

  // Size changes preserve custom query parameters and the return slot.
  // Stay never mutates the current URL, including after repeated toggles.
  for (const giant of [false, true]) {
    const from = here + (giant ? '&return=giant' : '') + '#track'
    location.href = from
    changeSize(giant)
    press(prompts()[0], 'quotaStay')
    assert.equal(location.href, from)
    changeSize(giant)
    const size = prompts()[0]
    changeSize(!giant)
    restartTrip()
    press(size, 'quotaLeave')
    assert.deepEqual(went.splice(0), [here + (giant ? '' : '&return=giant') + '#track'])
    assert.equal(reloads, 1)
    size.close()
    await new Promise((done) => setImmediate(done))
  }
  location.href = here

  // Connect a real controller and consume B, Start, D-pad and A in the
  // prompt. A held button cannot leak through on the next frame.
  const pad = new Controller()
  const gp = {
    index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
  }
  const sample = (index = -1) => {
    gp.buttons.forEach((b, i) => { b.pressed = index === i; b.value = +b.pressed })
    pad.read([gp as unknown as Gamepad])
    return routeQuota(pad, 1 / 30)
  }
  assert(!sample())
  for (const key of [1, 9, 0]) {
    leaveTrip()
    assert(sample())
    assert(sample(key))
    assert(!sample(key))
    assert(!pad.active)
    assert(!sample())
    assert.deepEqual([went, up()], [[], []])
  }
  leaveTrip()
  assert(sample(13))
  assert.equal(focused?.id, 'quotaLeave')
  // An accidental A on the navigation release frame is discarded.
  assert(sample(0))
  assert.equal(went.length, 0)
  assert(sample())
  assert(sample(0))
  assert(sample(0))
  assert.deepEqual(went.splice(0), ['https://durian.test/?save=street'])
  prompts()[0].close()
  await new Promise((done) => setImmediate(done))
  session.setItem('sgTrial', '2')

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
    'This browser has no room left for Durian Roll, so your latest trip stamps and some other progress aren’t ' +
      'saved. Leave or restart now and you’ll have to earn these stamps again, and your newest finds or ' +
      'settings may be missing.',
  )
  press(menu, 'quotaStay')
  assert.deepEqual([went, shown], [[], ['pause']])

  // The pause menu's own exits ask in main.ts and then call leaveTrip while
  // Leave anyway runs. That answer stands: no second question.
  assert(holdDeparture(menu, assert.fail, () => leaveTrip('seletar', undefined, true)))
  leaveTrip()
  assert(holdDeparture(menu, assert.fail, assert.fail))
  assert.deepEqual([went, session.getItem('sgTrial')], [[], '2'])
  const asked = menu.innerHTML
  press(menu, 'quotaLeave')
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

  // Keep the more specific warning about an older roll when both a roll
  // and a stamp were refused.
  local.fill()
  saves.setItem('sgSave', 'longer newer street roll')
  stampTrip('river-run')
  leaveTrip()
  const warning = prompts()[0].querySelector('p').textContent
  assert.match(warning, /older save/)
  assert.match(warning, /earn the stamp again/)
  press(prompts()[0], 'quotaStay')
  local.limit = Infinity
  leaveTrip()
  assert.deepEqual([went.splice(0), unsaved(), local.getItem('sgTrip/river-run')], [
    ['https://durian.test/?save=street'], [], '1',
  ])

  // A browser that never stores anything was never saving. It is not asked.
  local.refuse = new DOMException('Denied', 'SecurityError')
  stampTrip('seletar')
  leaveTrip()
  assert.deepEqual([went.splice(0), unsaved(), up()], [['https://durian.test/?save=street'], [], []])
  local.refuse = undefined
}


await play()
console.log('Day Trip storage warnings, keyboard and gamepad, duplicate exits, size toggles, retry and saves passed')

if (process.argv.includes('--scenes')) {
  const { scenes } = await import('./scene')
  for (const mode of scenes)
    execFileSync(process.execPath, ['--import', 'tsx', 'ui-test.ts', mode, '--trip-quota'], { stdio: 'inherit' })
}
