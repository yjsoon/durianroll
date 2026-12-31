# Storage full, roll kept

Branch `swarm/quota-rescue`, base `a58632fa6e58153f1d39d2b016a7c37ffe1a2e40`. When the browser's storage for the site is full, every save was refused and nobody was told. The roll lived on in the tab's memory, so entering a time trial or a day trip loaded a new page and came back to an older roll, or to none. The game now says when saving stops, asks before a page change that would drop progress, and says when saving resumes.

## What the player sees

![Toast under the location name](toast.webp)

The first refused save shows **Storage is full. This roll isn’t being saved.** once, not on every autosave. When a later save gets through it shows **Storage has room again. Progress saved.**

![Prompt in the pause menu](prompt.webp)

Choosing a trial, a trip, a walk, a replay or the other roll while something is unsaved opens this prompt in the game's own menu, so keyboard, touch and gamepad work as in every other menu. **Stay** returns to the pause menu (or the result card) with the live roll untouched. Esc closes the menu and stays too, as do the gamepad's B and a click outside through the menu's existing close path. **Leave anyway** carries on as before. The middle sentence names the real loss: an older save of this roll, no roll at all, or only finds, records and settings. [Narrow layout](prompt-narrow.webp).

## Integration

From the branch root, tested on Node 26.15.1:

```sh
git apply --check tools/swarm/quota-rescue/integrate.patch
git apply tools/swarm/quota-rescue/integrate.patch
npm ci
npm run build
node --import tsx tools/swarm/quota-rescue/test.ts
```

The patch touches two files, 20 lines added and 9 removed.

* `src/saves.ts`: the storage adapter reports each write that reached the browser (`kept`) and each one it rejected (`refused`). Reads, memory fallback and keys are unchanged.
* `src/main.ts`: `restart` and `switchMode` run their saves, then call `hold` before touching `sgTrial` or the URL. If it asks, nothing else happens until the player answers. One line routes warnings to `hud.notify`.
* `src/swarm/quota-rescue/index.ts` holds everything else: which errors mean a full store, the newest refused value per key, the three messages and the prompt. No CSS, assets, storage keys, timers or event listeners. `public/swarm/quota-rescue/` is not needed.

A refused value is offered again after any later successful write or removal, and once more when the player tries to leave. That matters for one-off writes the game never repeats, such as a trial record or the collection. Resetting a roll erases its slot, which frees that space, so the collection usually fits on the retry and the reset goes through without a prompt.

## Decisions to review

* Only a full store counts. A browser with storage switched off raises `SecurityError`, or a quota error on an empty store in some private windows. That browser never saved anything and keeps its existing play-in-memory behaviour with no warning and no prompt.
* Closing or reloading the tab is not intercepted. The toast is the only warning there. A `beforeunload` prompt is tab handling, which another thread owns.
* The save is not shrunk and nothing is deleted to make room. The player decides.
* `getItem` still prefers the browser's copy over the tab's newer one after a refused overwrite. Nothing reads a roll back within the same page, and the two-tab work is likely to edit those lines, so they are left alone.
* Session storage is never used as a spare copy. It would make the roll depend on the tab.

## Test

`test.ts` first checks the adapter against a store with a character limit, then replays four cases in parallel through the real entry point, HUD and menus under the `ui-test.ts` harness: the market slot and the street slot, each with an existing save and with none. Each replay fills the store, rolls with the keyboard past the six-second autosave, and checks that:

1. the browser kept the older roll or none, and the warning appeared once;
2. a time trial and a day trip both asked instead of leaving, wrote no `sgTrial`, and named the right loss;
3. Stay, then Resume, and Esc both returned to the same position, size, count and clock, and the roll kept moving;
4. after space returned, the next autosave stored the roll and said so;
5. full again, Leave anyway opened the trial and the browser still held the last roll it accepted;
6. the other slot was never written.

Run one replay with `node --import tsx tools/swarm/quota-rescue/test.ts street new` (`market` or `street`, `old` or `new`).

On the base without the patch, all four replays fail with `the player is told that saving stopped. Heard: []`. With the warning checks removed they fail at `trial left without asking`, with the stored slot still old or empty. That is the reviewed bug.

With the patch applied these also pass: `npm run build`, `npm test`, `npm run test-collection`, `npm run test-ghost`, `node --import tsx tools/swarm/keepsakes/test.ts`, `node --import tsx tools/swarm/chope-chain/test.ts`, and `node --import tsx ui-test.ts <case>` for `trial`, `dayTrips`, `restore`, `reset`, `paceLaunch`, `interrupted`, `haul`, `controller`, `countdown`, `replay`, `invalid`, `freeRoll`, `jewel`, `kopi-lab`, `trick-lines` and `little-india`. The full `npm run test-ui` list was not run.

Browser check: headless Chromium against `npm run local`, software WebGL, keyboard only, 1280 × 720 and 390 × 844. `localStorage` was filled with junk keys until Chromium itself refused one more character (5,242,880 characters, `QuotaExceededError`, code 22). The warning, prompt, Stay, Esc, recovery toast and Leave anyway all behaved as in the replays; after leaving, the store held 97 pickups while the abandoned roll had 108. Not checked: Firefox, Safari, a physical phone, and any gamepad, real or emulated.

See [SOURCES.md](SOURCES.md) and [BUDGET.md](BUDGET.md).
