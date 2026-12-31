# Source notes

Checked 31 December 2026. References only. No text, code, art or data was copied, and no dataset or asset was added.

## Browser behaviour

* [HTML Standard, Web storage](https://html.spec.whatwg.org/multipage/webstorage.html): `setItem` throws `QuotaExceededError` "if the new value couldn't be set", and names two causes, a user who disabled storage for the site and an exceeded quota. The old value stays in place. The `localStorage` and `sessionStorage` getters throw `SecurityError` when policy forbids storage. This is why the name of the error alone cannot tell a full store from a switched-off one.
* [MDN, Using the Web Storage API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API/Using_the_Web_Storage_API): its availability test accepts `QuotaExceededError` as "storage works but is full" only when the store already holds something, because some private windows expose an empty store with no quota. `full()` in `src/swarm/quota-rescue/index.ts` applies the same rule.
* Firefox's older name `NS_ERROR_DOM_QUOTA_REACHED` with code 1014, and the legacy code 22, are what earlier editions of that MDN test checked. That is recalled, not re-read today, and only Chromium was run here. `overQuota()` accepts them so an older Firefox is not silently skipped.
* Measured in this orb's headless Chromium: the store refused the next character at 5,242,880 characters of keys and values, with `name` `QuotaExceededError` and `code` 22.

## Code read

* `src/saves.ts` lines 17 to 42 at the base: the adapter that swallowed every write error.
* `src/main.ts` `save`, `restart` and `switchMode` at the base (lines 303 to 479), and the autosave, `pagehide`, `visibilitychange` and context-loss callers of `save`.
* `src/hud.ts` `show`, `close` and `notify`, and `src/controller.ts` `menu`, to confirm a prompt inside `#menu` gets Esc, backdrop, focus and gamepad handling without new code.
* `src/day-trips.ts` `leaveTrip`, `src/ghost.ts` and `src/swarm/keepsakes/history.ts`, for the other keys written once and never repeated.
* `ui-test.ts` and `tools/swarm/keepsakes/ui.ts`, for the harness the replays reuse.

## Wording

The three messages and the prompt are original. They state what the code knows: whether the roll or only other keys are waiting, and whether the browser still holds an older roll.
