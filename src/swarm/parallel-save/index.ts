import { saves } from '../../saves'
import { RollGuard, guideKeeper, type Shelf } from './guard'
export { progress } from './guard'

// The game's storage adapter answers a missing key from its own memory, so a
// reset in another tab would stay invisible. Read the shared store directly
// and use the adapter only where the browser blocks storage altogether.
const shelf: Shelf = {
  read(key) {
    try {
      return window.localStorage.getItem(key)
    } catch {
      return saves.getItem(key)
    }
  },
  write: (key, text) => saves.setItem(key, text),
  remove: (key) => saves.removeItem(key),
  attended: () => document.hasFocus?.() ?? true,
}
export const guardRoll = (slot: string) => new RollGuard(slot, shelf)
export const keepGuide = guideKeeper(shelf)
