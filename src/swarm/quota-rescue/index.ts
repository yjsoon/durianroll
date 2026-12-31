// A browser refuses a localStorage write once the site's quota is used up.
// saves.ts keeps playing from memory, so the newest value exists only in
// this tab and the next page reads the older stored copy, or none. This
// module remembers those values, tells the player when saving stops and
// resumes, and asks before a page change that would drop them.
import { Backlog } from '../retry-tab'
type Area = 'localStorage' | 'sessionStorage'
const rolls = ['sgMarketSave', 'sgSave']
const pending = new Backlog(() => window.localStorage)
let tell: ((text: string) => void) | undefined

// The roll outranks everything else that might be waiting.
const warning = () =>
  !pending.size
    ? ''
    : rolls.some((k) => pending.has(k))
      ? 'Storage is full. This roll isn’t being saved.'
      : 'Storage is full. Some progress isn’t being saved.'

// Chromium and Safari name the error. Firefox has its own name and code.
export function overQuota(error: unknown) {
  const e = error as { name?: unknown; code?: unknown } | null
  return (
    !!e &&
    (e.name === 'QuotaExceededError' ||
      e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      e.code === 22 ||
      e.code === 1014)
  )
}

// A browser with storage switched off, or a private window with no quota,
// raises the same error on an empty store. That browser was never saving
// and keeps its existing play-in-memory behaviour without prompts.
function full(error: unknown) {
  if (!overQuota(error)) return false
  try {
    return window.localStorage.length !== 0
  } catch {
    return false
  }
}

// One-off writes such as a trial record or the collection are never
// repeated by the game, so offer them again whenever space may have opened.
// A key another tab has written or removed since is not replayed over it.
const retry = () => pending.retry()

/** This tab's unsaved value for a key, unless another tab's later one stands. */
export const newest = (area: Area, key: string, stored: string | null) =>
  area === 'localStorage' ? pending.newest(key, stored) : undefined

/** A write or removal reached the browser's store. */
export function kept(area: Area, key: string) {
  if (area !== 'localStorage' || !pending.size) return
  pending.delete(key)
  retry()
  if (!pending.size) tell?.('Storage has room again. Progress saved.')
}

/** The store rejected a write. Only a full store counts as lost progress. */
export function refused(area: Area, key: string, value: string, error: unknown) {
  if (area !== 'localStorage' || !full(error)) return
  const before = warning()
  pending.set(key, value)
  // Say it when saving stops and when the roll joins in, not on every autosave.
  if (warning() !== before) tell?.(warning())
}

/** Keys whose newest value exists only in this tab. */
export const unsaved = () => [...pending.keys()]

/** Route warnings to the HUD, including one raised before it existed. */
export function announce(notify: (text: string) => void) {
  tell = notify
  if (pending.size) notify(warning())
}

/**
 * Call after the departure's own saves and before anything else changes.
 * Returns false when everything is stored. Otherwise the menu asks, and the
 * caller must abandon the navigation until the player chooses to leave.
 */
export function hold(menu: HTMLDialogElement, stay: () => void, leave: () => void) {
  retry()
  if (!pending.size) return false
  const roll = rolls.find((k) => pending.has(k))
  let older = false
  try {
    older = !!roll && window.localStorage.getItem(roll) !== null
  } catch {
    /* An unreadable store has no older roll to return to. */
  }
  const loss = !roll
    ? 'your newest finds, records or settings may be missing when you come back'
    : older
      ? 'you’ll come back to an older save of this roll'
      : 'this roll will be gone when you come back'
  menu.classList.remove('map-open', 'trips-open')
  menu.innerHTML =
    '<article><h1 id="menuTitle">Storage is full</h1><p>This browser has no room left for Durian Roll' +
    (roll ? ', so this roll isn’t saved' : ', so some progress isn’t saved') +
    '. Leave now and ' +
    loss +
    '.</p><p>Stay to keep playing. Saving resumes when the browser has room.</p>' +
    '<button class="action primary" id="quotaStay">Stay</button>' +
    '<button class="action" id="quotaLeave">Leave anyway</button></article>'
  const stayButton = menu.querySelector<HTMLButtonElement>('#quotaStay')!
  stayButton.onclick = stay
  menu.querySelector<HTMLButtonElement>('#quotaLeave')!.onclick = leave
  if (!menu.open) menu.showModal()
  stayButton.focus({ preventScroll: true })
  return true
}
