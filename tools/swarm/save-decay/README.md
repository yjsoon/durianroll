# Save decay

Branch `swarm/save-decay`, base `9ebfe4cbace370018b53bbab89088683469afe3c`, Node 26.

**A Countdown that ran out now stays over when the page reloads under a `?pace=countdown` link.** On the base, that reload opened the roll in Free Play with no result screen, and the next save wrote Free Play over the expired Countdown. The fix is one condition in `src/main.ts`, delivered as [integrate.patch](integrate.patch). Nothing under `src/` or `public/` changes on this branch.

## The bug

`src/main.ts:567–571` on the base re-applies a launch pace to a restored roll:

```ts
if (params.has('pace')) {
  game.countdown = preference === 'countdown' && game.elapsed < rollLimit
  game.quick = game.countdown || preference === 'quick'
}
if (game.countdown && !game.remaining) game.result = 'Time’s up!'
```

The `elapsed < rollLimit` test exists so a link cannot start a Countdown on a roll that is already past four minutes, the same rule as the pace button (`src/hud.ts:292`). It also matches a Countdown that has just ended, where `elapsed` is exactly `rollLimit`. That roll loses its `countdown` flag one line before the check that would raise “Time’s up!”. The player gets neither **Continue in Free Play** nor **Try another 4 minutes** (the safe-retry prompt at `src/hud.ts:1778–1789`), and the first frame's autosave (`src/main.ts:1026`) or the next `pagehide` stores `countdown: false`. After that the roll is Free Play on every URL.

The same save reloaded without `pace` in the URL was always correct, because the block is skipped.

## The fix

```diff
-      game.countdown = preference === 'countdown' && game.elapsed < rollLimit
+      game.countdown = preference === 'countdown' && (game.countdown || game.elapsed < rollLimit)
```

`game.countdown` at that point is the flag just restored from the save. A link still cannot start a Countdown past the limit, but it no longer cancels one the roll already had.

| Restored roll under `?pace=countdown` | Base | Patched |
| --- | --- | --- |
| Countdown, under 240 s | Countdown | same |
| Countdown, at 240 s | Free Play, no result, save rewritten | “Time’s up!” result |
| Free Play or Quick Roll, under 240 s | the link starts a Countdown | same |
| Free Play or Quick Roll, 240 s or more | Free Play | same |
| Older client's roll with no pace fields | treated as Free Play, rows above | same |

No HUD, storage, quota, save-format or menu change. No new panel.

## Integrate and test

```sh
npm ci
node --import tsx tools/swarm/save-decay/test.ts
git apply --check tools/swarm/save-decay/integrate.patch
git apply tools/swarm/save-decay/integrate.patch
npm run build
```

The test applies the patch to `src/main.ts` in memory when the checkout does not have it yet, and runs the checkout as it is once it does. It uses the repository's existing dev dependencies (`tsx`, `linkedom`, `@napi-rs/canvas`, `typescript`) and needs no browser or server. It prints:

```
Save decay: 22 tabs on the in-memory patched entry point · market and street slots end at 240 s, reload as ended, cancel twice, confirm, keep chosen Free Play and older rolls · unpatched control decays to Free Play
```

## What the test runs

Each tab is a separate Node process that boots the real `src/main.ts` under LinkeDOM ([session.ts](session.ts)). A tab saves through the real `pagehide` handler, and the next tab starts from that storage alone. Every tab below runs once for the market slot (`/?pace=countdown`) and once for the street slot (`/?save=street&pace=countdown`), with the other slot's roll stored beside it.

| Tab | Starts from | Checks |
| --- | --- | --- |
| live | empty storage | New Countdown at 4:00. Rolls 1.5 s, the clock is set to 239.99 s, and the save has `countdown: true` at 239.99. |
| near | live save | Reloads as a Countdown with 10 ms left and no result. The first input ends it at exactly 240 s with “Time’s up!”, and the save has `countdown: true` at 240. |
| expired | near save | Reloads as “Time’s up!” at 0:00 with both choices. **Try another 4 minutes** then **Back to results**, and again then Escape, return to the result. No navigation, pace preference untouched, slot still an expired Countdown. |
| confirm | expired tab's storage | Still “Time’s up!”. **Start new countdown** clears this slot only, stores the Countdown preference and reloads without `pace`. |
| fresh | confirm tab's storage and URL | A new Countdown at 4:00 that saves as one. |
| plain | near save, no `pace` in the URL | The result screen. Must equal the expired tab's first view field for field. |
| choose, free | near save | **Continue in Free Play** saves `countdown: false` at 240 s. Its reload under the link is Free Play at exactly 240 s and rolls past it with no result. |
| old | pre-pace save (`x z d yaw count taken elapsed` only) at 240 s, preference `countdown` | Free Play, no result, rolls on. |
| old-near | the same at 239.99 s | The link starts its Countdown, as on the base. |
| unpatched | near save, patch removed in memory | Free Play with no result, and leaving writes `countdown: false`. |

The other slot's roll is compared byte for byte after every tab that could touch it.

## Does it catch the bug

| Entry point | Result |
| --- | --- |
| Base, `--baseline` | Fails at the expired tab: no **Try another 4 minutes** to click, Free Play, no menu open. |
| Patched in memory | Passes, 22 tabs. |
| Patch applied to the tree | Passes, 22 tabs. `tsc --noEmit` and the safe-retry, quota-rescue and sticky-save tests pass on that tree too. |
| Wrong fix `elapsed <= rollLimit` | Fails: an older roll at 240 s gets “Time’s up!”. |
| Wrong fix without the limit | Fails the same check. |

## Not changed

- `?pace=free` and `?pace=quick` still turn any restored roll into that pace, including an ended Countdown, with no result screen. The link asks for that pace by name, so this branch leaves it alone. Say so if an ended Countdown should always show its result first.
- Under `?pace=countdown`, a Free Play roll below 240 s still becomes a Countdown and a Quick Roll past 240 s still becomes Free Play. Both are the base's launch-link rules.
- At the live timeout the pace clock behind the result reads 0:01. A reload shows 0:00.

## Limits of the proof

Not run in a real browser. The clock is assigned to 239.99 s in place of four minutes of rolling; the last 10 ms and the timeout are the game's own. Menu buttons are activated as a keyboard or controller does. The pointer double-click guard is covered by `tools/swarm/safe-retry/test.ts`. Storage is an in-memory map with no quota, and rasterising is skipped as in `ui-test.ts`. Trials, outings, tours and the quota prompt are not exercised: none of them restores a saved roll.

## Budget

Shipped: one boolean term on the restore path, run once per page load that restores a roll with `pace` in the URL. No bytes of assets, no requests, save fields, storage keys, timers or per-frame work.

Test: 22 processes, four at a time, 31 to 36 s wall on a 4-vCPU Linux orb, about 750 MiB peak per process. Scratch files go to the OS temp directory and are removed on success. Budget for CI: under 90 s and 3.5 GiB.

## Provenance

Written on 31 December 2026 against the pinned base. No new data, artwork, code from elsewhere or dependencies. [session.ts](session.ts) follows the stand-ins in `tools/swarm/sticky-save/session.ts` and `ui-test.ts`. The test reads the bundled `index.html`, `public/map/*.bin` and `public/map/atlas/*.webp` as the game does; their sources and licences are in [CREDITS.txt](../../../public/map/CREDITS.txt).
