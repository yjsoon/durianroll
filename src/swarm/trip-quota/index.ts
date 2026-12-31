// When the browser refuses to write a trip stamp, only this tab has it.
// Ask once before replacing the page, even if two shortcuts fire together.
import type { Controller } from '../../controller'
import { hold, unsaved } from '../quota-rescue'

/** Where to ask, what Stay does, and what to do once the question is up. */
export type Desk = { menu: HTMLDialogElement; stay: () => void; asked?: () => void }
type Pausable = { dialog: HTMLDialogElement; paused: boolean; show(which: string): void }
type Question = {
  menu: HTMLDialogElement
  stay: HTMLButtonElement
  leaving: boolean
  clear: () => void
}
let pending: Question | undefined

function current() {
  // A scene can close or replace its menu before the queued close event.
  if (pending && (!pending.menu.open || !pending.stay.isConnected || !pending.menu.contains(pending.stay)))
    pending.clear()
  return pending
}

// A scene page replaces the HUD, so it has no menu of its own to ask in.
// Borrow the menu's id for its styling, on top of the scene's pause dialog.
function spare() {
  const menu = document.createElement('dialog')
  menu.id = 'menu'
  menu.setAttribute('aria-labelledby', 'menuTitle')
  menu.onclose = () => {
    if (!menu.open) menu.remove()
  }
  document.body.append(menu)
  return menu
}

/** A trip inside the main game asks in the HUD's menu, with the roll paused. */
export const hudDesk = (hud: Pausable): Desk => ({
  menu: hud.dialog,
  stay: () => hud.show('pause'),
  asked: () => (hud.paused = true),
})

/** The same retry and one-shot decision for the main HUD and trip menus. */
export function holdDeparture(menu: HTMLDialogElement, stay: () => void, leave: () => void) {
  if (current()) return true
  function decline() {
    if (current() !== question || question.leaving) return
    question.clear()
    stay()
  }
  function accept() {
    if (current() !== question || question.leaving) return
    question.leaving = true
    leave()
  }
  if (!hold(menu, decline, accept)) return false
  const keys = unsaved()
  const stamps = keys.filter((k) => k.startsWith('sgTrip/')).length
  if (stamps) {
    const text = menu.querySelector('p')!
    const what = stamps === 1 ? 'the stamp' : 'these stamps'
    if (keys.includes('sgSave') || keys.includes('sgMarketSave')) {
      text.textContent += ' You’ll also have to earn ' + what + ' again.'
    } else {
      const more = keys.length > stamps
      text.textContent =
        'This browser has no room left for Durian Roll, so ' +
        (stamps === 1 ? 'this trip’s stamp' : 'your latest trip stamps') +
        (more ? ' and some other progress aren’t' : stamps === 1 ? ' isn’t' : ' aren’t') +
        ' saved. Leave or restart now and you’ll have to earn ' + what + ' again' +
        (more ? ', and your newest finds or settings may be missing.' : '.')
    }
  }
  // Keep keyboard shortcuts and native dialog dismissal out of the game
  // underneath. Tab, Enter and Space still operate the focused controls.
  function cancel(e: Event) {
    e.preventDefault()
    e.stopImmediatePropagation()
    decline()
  }
  function key(e: KeyboardEvent) {
    e.stopPropagation()
    if (e.code === 'Escape' || e.key === 'Escape') cancel(e)
    else if (e.repeat && (e.code === 'Enter' || e.code === 'Space')) e.preventDefault()
  }
  const question: Question = {
    menu,
    leaving: false,
    stay: menu.querySelector<HTMLButtonElement>('#quotaStay')!,
    clear() {
      pending = undefined
      menu.removeEventListener('keydown', key)
      menu.removeEventListener('cancel', cancel, true)
    },
  }
  pending = question
  menu.addEventListener('keydown', key)
  menu.addEventListener('cancel', cancel, true)
  return true
}

/** Poll before any underlying controller actions, including Start/resume. */
export function routeQuota(pad: Controller, dt: number) {
  const q = current()
  if (!q) return false
  if (!q.leaving) {
    if (pad.edge(1) || pad.edge(9)) q.stay.click()
    else if (pad.connected) pad.menu(q.menu, dt)
    if (!pending) pad.leaveMenu()
  }
  return true
}

/** Return true when a pending decision owns navigation. Only main's explicit
 * Leave anyway callback passes confirmed, never an open dialog or a DOM event. */
export function depart(go: () => void, desk?: Desk, confirmed = false) {
  if (confirmed === true) return (go(), false)
  if (current()) return true
  if (!unsaved().length) return (go(), false)
  const found = desk?.menu ?? (document.getElementById('menu') as HTMLDialogElement | null)
  const menu = found ?? spare()
  const stay = () => {
    menu.close()
    // The close event comes a task later. Remove now so another ask starts clean.
    if (!found) menu.remove()
  }
  if (!holdDeparture(menu, desk?.stay ?? stay, go)) {
    // Asking retries first, and this time the browser had room.
    if (!found) menu.remove()
    return (go(), false)
  }
  desk?.asked?.()
  return true
}
