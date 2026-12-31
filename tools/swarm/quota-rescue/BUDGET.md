# Budget

Measured on a Linux orb, Node 26.15.1, Vite production build, 31 December 2026. Single runs.

| Cost | Base | Patched | Change |
| --- | ---: | ---: | ---: |
| All JavaScript, raw bytes | 3,649,113 | 3,651,093 | +1,980 |
| All JavaScript, gzip -9 bytes | 1,392,160 | 1,393,050 | +890 |
| Entry chunk, raw / gzip bytes | 432,985 / 177,663 | 433,192 / 177,727 | +207 / +64 |
| Requests, chunks, CSS, assets | | | 0 |
| Storage keys and stored bytes | | | 0 |
| Timers, listeners, per-frame work | | | 0 |

The module lands in the existing `guide` chunk beside `saves.ts`. No new chunk is fetched.

## Runtime

* Normal play: each storage write or removal makes one extra call that returns after a size check on an empty map, under 3 ns per call over 5 million calls. The game writes a few keys every six seconds.
* While the store is full: one map entry per refused key. Each entry references the string the adapter already keeps in memory, so the roll is not copied. After every later successful write, each waiting value is offered to the browser once. The waiting set is bounded by the game's own keys.
* The prompt builds one `article` with two paragraphs and two buttons inside the existing `#menu` dialog, only when the player tries to leave with something unsaved.

## Source and review size

* `src/swarm/quota-rescue/index.ts`: 117 lines, 4.4 kB.
* `integrate.patch`: `src/saves.ts` +6 −1, `src/main.ts` +14 −8.
* `test.ts`: 351 lines. The whole run takes about 8 s here, four replays in parallel after the adapter checks. One replay alone takes about 4 s.
* Three screenshots for the README, 136 kB of WebP in total. They sit beside the tools and are not shipped.

## Not spent

No dependency, no change to tab handling, expiry, save format, save size or any stored key.
