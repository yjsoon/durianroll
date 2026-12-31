// A day trip writes its stamp once, when the player completes it. A full
// browser store refuses that write, so the stamp lives only in this tab.
// Leaving, retrying or restarting the trip then dropped it without the
// question the pause menu asks before every other page change.
import { hold, unsaved } from '../quota-rescue'

/** Where to ask, what Stay does, and what to do once the question is up. */
export type Desk = { menu: HTMLDialogElement; stay: () => void; asked?: () => void }
type Pausable = { dialog: HTMLDialogElement; paused: boolean; show(which: string): void }

// main.ts asks before it calls leaveTrip, and that prompt is still up while
// its Leave anyway runs. The player has already answered.
const answered = () =>
  !!(document.getElementById('quotaLeave')?.closest('dialog') as HTMLDialogElement | null)?.open

// A scene page replaces the HUD, so it has no menu of its own to ask in.
// Borrow the menu's id for its styling, on top of the scene's pause dialog.
function spare() {
  const menu = document.createElement('dialog')
  menu.id = 'menu'
  menu.setAttribute('aria-labelledby', 'menuTitle')
  // Scenes toggle their pause menu from key listeners on the window.
  menu.onkeydown = (e) => e.stopPropagation()
  menu.onclose = () => menu.remove()
  document.body.append(menu)
  return menu
}

/** A trip inside the main game asks in the HUD's menu, with the roll paused. */
export const hudDesk = (hud: Pausable): Desk => ({
  menu: hud.dialog,
  stay: () => hud.show('pause'),
  asked: () => (hud.paused = true),
})

/**
 * Run `go`, a page change, unless the store is full and progress is waiting.
 * Then ask first and return true: `go` runs only if the player leaves anyway.
 */
export function depart(go: () => void, desk?: Desk) {
  if (!unsaved().length || answered()) return (go(), false)
  const found = desk?.menu ?? (document.getElementById('menu') as HTMLDialogElement | null)
  const menu = found ?? spare()
  const stay = () => {
    menu.close()
    // Its close event comes a task later. Go now, so the next ask starts clean.
    if (!found) menu.remove()
  }
  if (!hold(menu, desk?.stay ?? stay, go)) {
    // Asking retries first, and this time the browser had room.
    if (!found) menu.remove()
    return (go(), false)
  }
  const keys = unsaved()
  const stamps = keys.filter((k) => k.startsWith('sgTrip/')).length
  if (stamps && !keys.includes('sgSave') && !keys.includes('sgMarketSave')) {
    const more = keys.length > stamps
    menu.querySelector('p')!.textContent =
      'This browser has no room left for Durian Roll, so this trip’s stamp' +
      (more ? ' and some other progress aren’t' : ' isn’t') +
      ' saved. Leave or restart now and you’ll have to earn the stamp again' +
      (more ? ', and your newest finds or settings may be missing.' : '.')
  }
  desk?.asked?.()
  return true
}
