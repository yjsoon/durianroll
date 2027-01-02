# One roll, two tabs

Branch `swarm/parallel-save`, base `a58632fa6e58153f1d39d2b016a7c37ffe1a2e40`. Two open tabs no longer overwrite the same roll or each other's field guide. Save version 4, both slots (`sgMarketSave`, `sgSave`) and every existing save stay as they are: no new key, no new field, no service worker, no change to quota or expiry.

## The fault

Every tab wrote its whole state on its first frame after a restore and on every hide, departure and six-second autosave, and a reset removed the slot without looking at it. Restore a 40 s roll in tabs A and B, roll A to 90 s, then hide B or enter a trip there: idle B writes 40 s back and replaces `sgGuide` with its own copy. A reset in B deletes the 90 s roll unseen. The negative control in `test.ts` reproduces all three losses. The real entry point must prevent them.

## Rules

The text in a slot is its own revision. A tab remembers the exact text it last read or wrote, and compares before it writes or deletes.

1. **An idle tab never writes.** A tab saves only when its roll clock, find count or pace differs from what it last read or wrote. The street clock, bobbing water and ambient actors don't count.
2. **A reset never removes a roll the tab has not shown.** If the slot moved on, the delete is skipped. The page reloads anyway and shows the newer roll, and a second reset then goes through.
3. **A returning tab picks the newer roll up.** On focus, on becoming visible and on a page-cache restore, a tab whose slot moved on reloads. It checks again if the other tab's save lands just after. The player continues from 90 s in either tab and never plays on from a copy.
4. **Away from the player, a tab gives way.** If the slot moved on and the document has no focus, the write is skipped. With focus the write goes ahead: input reaches one tab at a time, so the only tab that can have written behind the tab in use is one whose clock runs unattended in another window. Refusing here would lock the player's tab out for as long as that window stays open.
5. **The guide is a union.** Entries are only ever added, so each save first reads the stored guide, takes its entries, and writes only if this tab knows more. A tab that loses a race puts its finds back on its next save.

A tab on the other slot, a day trip, a replay or a time trial is never reloaded and never touched.

## What it can't do

Local storage has no lock and no compare and swap, and a save on `pagehide` must finish synchronously, which rules out the asynchronous Web Locks API. A check and its write run in one task a few microseconds apart, but nothing makes them atomic across processes.

A handover can still drop the last stretch since the other tab's autosave, **at most six seconds of roll clock**, the same amount a crash loses today. It happens when a window loses focus but stays on screen: it does not save, so the tab the player moves to picks up its last autosave. The hide save of the tab the player leaves can also land after the check in the tab they arrive at. For three seconds the arriving tab checks again on each `storage` event, unless the roll has begun there. Everything stored when the player arrived is kept: `test.ts` holds this over 400 random sessions with both orders.

A tab still running the previous code (open across a deploy) keeps writing unguarded until it reloads. Guarded tabs notice its writes, because the comparison is on content.

`sgKeepsakes` pins have the same shape of fault and are not changed here.

## Integration

The game already includes this fix. The original `integrate.patch` records how the guard connects to four files.

* `src/main.ts`: `save()` calls `keepGuide(guide)` and `roll.save(progress(game), …)` in place of the two `saves.setItem` calls, a win and a reset call `roll.clear()`, the restore reports what it read with `roll.loaded(…)`, and `focus`, `pageshow` and `visibilitychange` call `catchUp()`.
* `src/hud.ts`: the cable result saves the guide through `keepGuide`.
* `package.json`: adds `npm run test-parallel-save`.
* `ui-test.ts`: the `offshore` case expected an idle pagehide to rewrite a restored save without its invalid stickers. It now checks that the idle tab leaves the slot alone, then that the save after a pace change drops them.

`src/swarm/parallel-save/guard.ts` holds the rules with no imports. `index.ts` binds them to `src/saves.ts`. It reads the shared store directly, because the game's adapter answers a missing key from its private memory and would hide a reset made in another tab.

Behaviour that changes for a single tab: an idle tab no longer rewrites its save on hide, so an old-format or partly invalid save stays as stored until the first step (it is still read and repaired in memory on every load); and an unchanged guide is no longer rewritten.

## Tests

Run `npm run test-parallel-save` for the full regression check. Use `npm run test-parallel-save -- --model` for a faster check that skips the app entry point.

* Model, one shared store (`model.ts`): stale hide, stale departure, stale reset, reset elsewhere then a stale hide, and an unattended clock beside the tab in use. Each runs first with the base commit's logic, where it must show the overwrite, then with the guard.
* Both slots, saves from before version 4, damaged text, fresh games, a one-off `?pace=`, a finished roll, a full store, blocked storage, the guide union, and the browser glue over the real `src/saves.ts`.
* 400 random sessions of 400 steps with two to four tabs. The base logic loses stored play or finds in all 400; the guard in none.
* Eight Node processes run the real `src/main.ts` under LinkeDOM with one directory of shared storage files. Each stale hide, departure and reset must preserve the latest market roll byte for byte, keep its guide finds and leave the earlier street roll intact. The suite also covers reloading on return, a shared-location outing, the separate street slot and a two-window handover. A missing guard in the application fails the full check even if the model still passes.

Results on this branch, Node 26.15, Linux orb:

| Entry point | Stale hide | Stale departure | Stale reset |
| --- | --- | --- | --- |
| Base | 40 s written back, 37 finds dropped | 40 s written back | roll deleted |
| Patched | 92.0 s roll and 38 finds unchanged | unchanged | unchanged |

With the patch applied, `npx tsc --noEmit`, `npm test`, `node --import tsx tools/swarm/keepsakes/ui.ts` and all 61 cases of `node --import tsx ui-test.ts` pass. No browser with two real tabs was driven: the processes share storage the way tabs do, but event order between real renderer processes is modelled, not observed.

## Budget

| | Base | Patched |
| --- | ---: | ---: |
| Storage keys and bytes | | no change |
| Shipped JavaScript, all chunks (`vite build`) | 3,649,113 B | 3,650,572 B (+1,459 B, +618 B gzip) |
| Memory per tab | | one copy of the stored save text |
| Network, workers, timers, frame work | | none |

One save in headless Chromium 159 (`bench.ts`, median of 200, timer resolution 0.1 ms, three runs):

| Save text | Base | Guarded | Guarded, idle tab |
| ---: | ---: | ---: | ---: |
| 20,000 chars | 0.2 to 0.5 ms | 0.1 to 0.2 ms | under 0.1 ms |
| 200,000 chars | 1.0 to 1.8 ms | 0.9 to 1.4 ms | under 0.1 ms |
| 1,000,000 chars | 4.9 to 5.8 ms | 4.3 to 5.3 ms | under 0.1 ms |

The guard adds two reads and two string comparisons to a write and saves the guide's serialisation and write when nothing was found, so a save costs no more than before. An idle tab's save drops from a full serialisation and two writes to two reads. The 92 s roll in the test is about 32,000 characters.

To repeat the browser figures: `npx esbuild tools/swarm/parallel-save/bench.ts --bundle --format=iife --outfile=/tmp/bench/bench.js`, add an `index.html` that loads it, serve the folder over http and read the table on the page. `node --import tsx tools/swarm/parallel-save/bench.ts` runs the same loop over a `Map`.
