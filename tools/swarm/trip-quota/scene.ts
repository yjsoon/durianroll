// Run with node --import tsx ui-test.ts river --trip-quota. Scene boot,
// events, controller and frame scheduling all use the existing UI fixture.
import assert from 'node:assert/strict'
import { isTrip, stampTrip, visited } from '../../../src/day-trips'
import { unsaved } from '../../../src/swarm/quota-rescue'

const controls: Record<string, [string, string?, string?]> = {
  river: ['#rr-pause', '#rr-new', '#rr-giant'],
  'container-port': ['#pt-pause', '#pt-new', '#pt-giant'],
  supertrees: ['#sg-pause', '#sg-new', '#sg-giant'],
  seletar: ['#seletar .pause', '#seletar .restart', '#seletar .size'],
  'southern-ferry': ['#sf-pause', '#sf-reset'],
  'mandai-wings': ['#mandai .pause', '#mandai .restart'],
  'kallang-wave': ['#kallang .pause'],
  skyville: ['#skyville .actions button:last-child'],
  jewel: ['#jewel .pause'],
}
export const scenes = [...Object.keys(controls), 'junction-rally']

function get(selector: string) {
  const el = document.querySelector<HTMLElement>(selector)
  assert(el, 'Missing control ' + selector)
  return el
}
export async function testTrip(mode: string, changed: () => string, step: (n: number) => Promise<void>) {
  const slug = new URL(location.href).searchParams.get('trip')!
  assert(isTrip(slug))
  const local = window.localStorage
  const key = 'sgTrip/' + slug
  const write = local.setItem.bind(local)
  const progress = () => ['sgMarketSave', 'sgSave'].map(k => local.getItem(k))
  const initial = progress()
  assert(initial.every(Boolean))
  Object.defineProperty(local, 'length', { value: 3 })
  local.setItem = (k, value) => {
    if (k === key) throw new DOMException('Full', 'QuotaExceededError')
    write(k, value)
  }
  // Simulate a completed trip, through the real write path. Only the stamp
  // is refused so the test catches accidental changes to either save.
  stampTrip(slug)
  assert(visited(slug) && !local.getItem(key))
  assert.deepEqual(unsaved(), [key])
  const check = () => {
    assert.equal(changed(), '', 'Navigation before permission')
    assert.deepEqual(progress(), initial)
    assert(visited(slug))
    assert(!local.getItem(key))
  }
  const ask = () => {
    check()
    assert.equal(document.querySelectorAll('#quotaLeave').length, 1)
    const stay = get('#quotaStay')
    assert(stay.closest('dialog')?.open)
    assert.equal(document.activeElement?.id, 'quotaStay')
    return stay
  }
  // Junction has live dashboard buttons outside its pause dialog.
  if (mode === 'junction-rally') {
    const retry = get('#rally .return button')
    const leave = get('#rally .return button:last-child')
    retry.click()
    const stay = ask()
    leave.click()
    ask().click()
    assert(!stay.isConnected && (get('#menu') as HTMLDialogElement).open)
    check()
    retry.click()
    ask()
    get('#quotaLeave').click()
    assert.equal(new URL(changed()).search, '?trip=junction-rally&save=street')
    console.log(mode, 'storage guard passed')
    return
  }
  const [pause, restart, size] = controls[mode]
  if (mode === 'container-port') {
    get('#pt-home').click()
    ask().click()
    assert(get('#pt-resume').closest('dialog')?.open)
    get('#pt-resume').click()
  }
  await step(1)
  get(pause).click()
  const dialog = [...document.querySelectorAll('dialog')].find(d => d.open)
  assert(dialog, 'Pause menu not open')
  const exit = [...dialog.querySelectorAll('button')].find(b => b.textContent?.includes('Back to my'))
  assert(exit)
  for (const action of [restart, size]) {
    if (!action) continue
    get(action).click()
    const stay = ask()
    // A second call, including one from a different shortcut, must not
    // authorise, overwrite or dismiss the first question.
    exit.click()
    assert(stay === ask())
    for (const code of ['KeyM', 'KeyC', 'Escape'])
      stay.dispatchEvent(Object.assign(new Event('keydown', { bubbles: true, cancelable: true }), { code }))
    assert(dialog.open && !stay.closest('dialog')?.open, 'Escape resumed or left the game')
    check()
  }
  exit.click()
  const stay = ask()
  if (mode === 'mandai-wings' || mode === 'supertrees') stay.click()
  else {
    const pad = navigator.getGamepads()[0]!
    const press = async (index: number) => {
      Object.assign(pad.buttons[index], { pressed: true, value: 1 })
      await step(2)
      Object.assign(pad.buttons[index], { pressed: false, value: 0 })
      await step(1)
    }
    await step(2)
    await press(13)
    assert.equal(document.activeElement?.id, 'quotaLeave')
    await press(1)
  }
  assert(dialog.open && !stay.closest('dialog')?.open, 'Stay should return to pause')
  check()
  // Finish via a real button, leaving the roll saves exactly as they were.
  const finish = size ?? restart
  if (finish) get(finish).click()
  else exit.click()
  ask()
  exit.click()
  get('#quotaLeave').click()
  if (size) {
    const target = new URL(changed())
    assert.equal(target.searchParams.get('trip'), slug)
    assert.equal(target.searchParams.get('return'), 'giant')
    assert.equal(target.searchParams.get('save'), 'street')
  } else if (restart) assert.equal(changed(), 'replay')
  else assert.equal(new URL(changed()).search, '?save=street')
  assert.deepEqual(progress(), initial)
  console.log(mode, 'storage guard passed')
}
