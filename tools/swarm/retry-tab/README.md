# A late retry gives way to the other tab

Branch `swarm/retry-tab`, base `6573e745b65608715e59be828a6e17ba9488f1fe`. When the browser's store is full, a refused save waits and is written again once there is room. That retry replayed the old text without looking, so it replaced whatever another tab had saved in between. It now compares first: a guide joins the stored guide, and any other key leaves the later value or removal alone.

## Provenance

Review #75 "slot-review", item 5, against `src/swarm/quota-rescue/index.ts:45–60` and `src/saves.ts:21–25`: "simulated another tab writing guide B after A failed; unrelated sound save retried A over B and cleared pending. Reads also return stale disk while pending." The code here is original to this branch. It builds on `quota-rescue` (the waiting list) and `parallel-save` (the guide as a union, the stored text as its own revision). No third-party code, assets or data.

## Implementation

`src/swarm/retry-tab/index.ts` (80 lines, no imports) holds `Backlog`, a drop-in for the `Map` of waiting writes. For each refused write it also remembers what the store held at that moment.

* **Unchanged store:** the retry writes the waiting text, as before.
* **Guide changed or removed elsewhere:** the retry writes the stored finds plus this tab's. If the store already lists them all, it writes nothing.
* **Any other key changed or removed elsewhere:** the retry gives up its value. Had the first write gone through on time, the other tab's later write or reset would have replaced it anyway. This stops a reset roll from coming back and a lower record from replacing a higher one.
* **Reads:** `saves.getItem` answers with this tab's waiting value while the store is unchanged, and with the store's value once another tab has written.
* A retry that can't read the store, or whose joined guide still doesn't fit, keeps waiting, and leaving still asks.

`integrate.patch` (`git apply tools/swarm/retry-tab/integrate.patch`) touches two shared files, 11 lines added and 13 removed: `quota-rescue/index.ts` swaps its `Map` and retry loop for `Backlog` and exports `newest`; `saves.ts` calls it in `getItem`. No new storage key, field, listener or timer. Messages and the leave prompt are unchanged.

## Performance

Measured by `test.ts` in Node 26.15 on an in-memory store, median of 300. No browser was used, so real `localStorage` cost is not in these numbers.

| Retry of one guide | Time |
| --- | ---: |
| 400 finds (14,291 chars), store unchanged | 2 µs |
| 400 finds, another tab wrote | 0.35 to 0.55 ms |
| 2,000 finds (72,891 chars), another tab wrote | 2.5 to 3.2 ms |

The join runs only on a conflict. Otherwise the cost is one extra `getItem` per refused write and per retried key, and one kept copy of the stored text per waiting key (for a roll, the size of the stored roll). Shipped JavaScript (`vite build`, all chunks): 3,750,501 B before, 3,751,413 B with the patch (+912 B, +479 B gzip).

## Verification

`node --import tsx tools/swarm/retry-tab/test.ts` (about 11 s, existing packages only, no browser, network or server). Each tab is its own copy of the real `saves.ts`, `quota-rescue` and `parallel-save` modules over one store that enforces a character limit and can be switched off. Every scenario runs on the base code, where it must show the fault, and with the patch, applied in memory, so the result is the same whether or not the tree is patched.

| After tab A's retry | Base | Patched |
| --- | --- | --- |
| Guide (A waited with Kopi, B stored Teh and Durian) | Kopi, Seed | Durian, Kopi, Seed, Teh |
| Roll that B reset | A's 90 s roll is back | still reset |
| Cable-ride best (A waited with 10, B stored 12) | 10 | 12 |
| A reads its waiting 10 (store holds 9) | 9 | 10 |
| Random three-tab sessions that lost stored finds, of 150 | 45 | 0 |
| Stored finds lost over 9,000 steps | 217 | 0 |

Storage denial covered: a full store, room for a setting but not the joined guide, storage switched off after a refusal with another tab writing meanwhile, storage off from the start, a private window with no quota, and a store that refuses a write and then can't be read. The random sessions fill, empty and switch off the store and close and reopen tabs. Four deliberate mistakes in `index.ts` (replay regardless, drop the guide on conflict, forget a failed retry, join without the stored finds) each fail the test.

With the patch applied to the tree these also pass: `npx tsc --noEmit`, `vite build`, `npm test`, the `quota-rescue`, `parallel-save` and `keepsakes` tests, and `ui-test.ts` for `restore`, `reset` and `trial`. The full `ui-test.ts` list was not run.

## Limits

* Not verified in a browser or with two real tabs. The tabs are module copies in one process, so the order of events between renderer processes is not exercised.
* Local storage has no compare and swap. Another tab can still write in the few microseconds between a retry's read and its write.
* A change is detected by comparing text. A key another tab changed and then changed back looks untouched.
* A roll that gives way is dropped from the waiting list, so "Storage has room again. Progress saved." can appear in a tab whose roll was superseded. That tab saves again on its next autosave if the player is on it and reloads on return if not, as `parallel-save` already arranges.
* `sgKeepsakes` pins are treated like any other key: the later tab's pins stand and the waiting tab's are not merged in.
* Not changed: a key removed in another tab while nothing waits still reads back from this tab's memory copy; a find made while storage is switched off reaches the store on the next autosave, not on a retry; the other four findings of review #75.
