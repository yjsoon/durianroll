# Sticky save

Branch `swarm/sticky-save`, base `a58632fa6e58153f1d39d2b016a7c37ffe1a2e40`, Node 26.

**The base already restores the reclaimed flag.** Commit `b38ffdc` ("Remember a reclaimed stool and its age and restore the exact waterline on reload") is an ancestor of the base. It writes `reclaimed` and `at` for every piece in `src/main.ts` and reads them back in the restore loop. The review finding's line numbers match the tree before that commit. Nothing covered the behaviour, so this branch adds the regression test and nothing else: no `integrate.patch`, no files under `src/` or `public/`, no change to the writer, the cooldown or any existing file.

```sh
npm ci
node --import tsx tools/swarm/sticky-save/test.ts
```

It prints `Stools h188, h35, h37 survive live and reloaded; 472 eviction probes agree on a full pile of 86`.

## What the test runs

Each tab is a separate Node process that boots the real `src/main.ts` under LinkeDOM ([session.ts](session.ts), the same stand-ins as `ui-test.ts`). The saving tab writes through the `pagehide` handler. The next tab starts from that storage alone, so a reload shares no module state, view or game object with the tab that saved.

| Tab | Starts from | Checks |
| --- | --- | --- |
| live | empty storage | Stools `h27`, `h188` (the rematch), `h35` aboard. After the 4 s cooldown the fourth, `h37`, evicts `h27`. The saved record has `reclaimed` only on `h188`, and `at` on every piece. |
| reload | live tab's save | Same pieces, order, flags and ages. `h37` arrives with no wait and the survivors are again `h188, h35, h37`. The next save still carries the flag and the original `at`. |
| legacy | that save without `at` and `reclaimed` | Every piece loads in place. The cooldown starts at the reload, so an immediate fourth stool is refused. After 4 s the next one evicts `h188`, because the save never recorded the rematch. |
| damaged | that save with `reclaimed` as `'true'`, `1`, `null` and `at` as `-3`, `1e9`, `'2'` | Loads like the legacy save. No piece is dropped and none becomes a rematch. |
| full, refill | empty storage, then the full tab's save | All 86 seats taken. The rematch stool outlives both live ones. The reloaded pile names the same piece to give up as the live pile for one arrival of each of the 59 kinds in the market stock, with and without priority, now and 4.5, 11.5 and 12.5 s later. |

The rematch is real: `SecondHelping.bump` meets `h188` at 0.6 m, the roll clock runs 0.4 s, and `Game.take` claims it at 2 m, so `View.attach` sets the flag itself. Three shortcuts stand in for driving: the diameter is assigned, `hitPower` is set before the bump, and stools are collected with `Game.take` instead of being rolled over.

## Does it catch the bug

On `72a340a`, the parent of `b38ffdc`, the test fails: the save has no `reclaimed`, and with that check skipped the reloaded tab keeps `h27, h188, h35` where the live tab keeps `h188, h35, h37`. On the base, deleting any one of these from `src/main.ts` fails the test:

| Removed | First failure |
| --- | --- |
| `o.userData.reclaimed = saved.reclaimed === true` | reloaded survivors are `h27, h35, h37` |
| the `saved.at` restore | fourth stool refused, survivors `h27, h188, h35` |
| `reclaimed` in the writer | saved record lacks the flag |
| `at` in the writer | saved record lacks the arrival time |

## Other reload checks

No other difference turned up between a live pile and its reload in what `trimCargo` and `representative` read: item kind, ID, name, route and `idx`, list order, `at`, `reclaimed`, saved diameter and size. Two things do not round-trip and neither affects which pieces stay:

- A restored piece's `item.x` and `item.z` become the player's position at the reload. No code reads them from a sticker.
- A second-helping target the player has met but not yet won back is forgotten on reload, so that stool arrives as an ordinary one. `readRoll` restores only persisted fields by design.

Not exercised: bikes and kopi as the rematch (same code, 11 s cooldown), riders, street and island saves, the pre-`sticky` fallback that re-attaches the last 30 pickups, and day-trip scenes that attach their own cargo.

## Budget

Nothing ships: 0 bytes of game code, assets, requests, save fields or per-frame work. The cost is the test itself: 6 processes in 2 waves, 9 to 11 s wall on a 4-vCPU Linux orb, about 650 MiB peak per process, scratch files in the OS temp directory removed on success. Budget for CI: under 30 s and 3 GiB with four tabs at once.

## Source note

Reviewed on 31 December 2026. No new data, artwork or dependencies. The test reads the bundled `index.html`, `public/map/*.bin` and `public/map/atlas/*.webp` exactly as the game does; their sources and licences are in [CREDITS.txt](../../../public/map/CREDITS.txt) (map © OpenStreetMap contributors, ODbL 1.0). The stools are procedural market props from `src/stock.ts`, not surveyed objects.
