# Rail resume

A reload, or streaming a tile back in, no longer moves an MRT train or the Seng Poh lunch crossing. Save version 4 gains one optional key, `resume`, written only while it matters. No cargo, expiry, inventory or storage slot changes.

## What was lost

1. A caught carriage starts a three-second brake pulse and a 0.24 s pickup spacing on its train (`src/swarm/mrt-snake/rail.ts:104–108`). Both lived only on the `Train` object (`src/mrt-data.ts:246–247`), and the timetable subtracts the pulse (`:292`). The save wrote `streetTime` and the taken IDs (`src/main.ts:338–339`) but not the pulse, so a rebuilt train ran the unbraked timetable.
2. The six crossing walkers each kept `cycle`, `held` and `reverse` on their own actor (`src/swarm/lunch-rush/index.ts:68–85`). Evicting tile `-2_-1` or reloading rebuilt them from the signal clock alone, which assumes the file never waited.

## Fix

`src/swarm/rail-resume/index.ts` owns both pieces of state for the roll.

- `saveResume(game)` lists each train whose pulse or spacing is still running as `[id, braked, release]`, with the street times unchanged so the pose is bit-identical. `restoreResume` puts them back on the rebuilt `MRT`.
- `crossing(roll)` holds the file's `cycle`, `reverse` and `held` once per roll instead of six times per tile. The walkers read it every step, so re-streamed and reloaded walkers rejoin the same trip. It is saved as `[cycle, reverse, held]`, where `held` is `null` until the file decides at 1.55 s into the signal cycle.

```json
"resume": { "rail": [["EW12:12", 0, 0.24]], "lunch": [0, false, true] }
```

A roll that has not touched a train for three seconds or visited the crossing for two cycles writes no key. Saves without the key load exactly as before. `restoreResume` ignores anything the restored clock could not have produced: unknown trains, a pulse that starts in the future or has finished, spacing more than 0.24 s ahead, and a crossing cycle other than the current or previous one.

## Integrate on a58632fa6e58153f1d39d2b016a7c37ffe1a2e40

In a clean checkout of `swarm/rail-resume` (tested on Node 26.15.1):

```sh
git apply --check tools/swarm/rail-resume/integrate.patch
git apply tools/swarm/rail-resume/integrate.patch
npm ci && npm run build
node --import tsx tools/swarm/rail-resume/test.ts
npm run test-lunch-rush && npm run test-mrt-snake && npm run test-rail
npm test && npm run test-mechanics
```

The patch touches four existing files, 11 added and 4 removed lines:

1. `src/swarm/lunch-rush/index.ts` reads the trip from `crossing(player)` and drops the three per-actor fields. The decision code is unchanged.
2. `src/saves.ts` passes `resume` through `readRoll` unvalidated. Validation needs the rebuilt game.
3. `src/main.ts` writes `resume: saveResume(game)` beside `streetTime` and calls `restoreResume(game, resume)` after the clock, inventory and shunted props are back.
4. `package.json` adds `test-rail-resume`.

The test stops with "apply tools/swarm/rail-resume/integrate.patch before this test" on an unpatched tree.

## Evidence

`test.ts` forks identical rolls. One keeps running, one goes through the JSON save, `readRoll` and a new `Game`, and a control loads the same save without the key, which is what the base wrote. Output on the patched tree, Node 26.15.1:

| Case | Uninterrupted | Reload with key | Reload without key (base) |
| --- | --- | --- | --- |
| MRT, reload at 0.1 s: next pickup | car 4 at 1.283 s | car 4 at 1.283 s | car 4 at 0.117 s, inside the 0.24 s spacing |
| MRT, reload at 1.5 s: next pickup | car 4 at 1.517 s | car 4 at 1.517 s | none within 8 s; car 4 starts 14.52 m ahead |
| MRT: six car poses, 480 frames at 60 Hz | reference | equal on every frame | not compared after the shift |
| Crossing rebuilt at 9 s: slots 0–5 | waiting at the near kerb | 0 m from live | 15.59 / 15.59 / 15.11 / 15.11 / 14.63 / 14.63 m |
| Crossing rebuilt at 9 s: next two headings | out, back | out, back | back, out |
| Crossing rebuilt at 40 s | heads back at 60.5 s | 0 m, heads back | 16.94 m each, heads out |
| Fruit reaches the kerb at 1.6 s, after a reload | file keeps walking | file keeps walking | file is called back |

The MRT fixture is the review's: `mC:EW12:12:5` taken at street time 0 with a 96 m fruit on the tail car. The roll then waits without input, as a restored roll does, until the fork; all three hold forward from there. The crossing fixture stands a 3 m fruit on the paint at (−2495.2, −40.4) until 5 s, then waits 25 m east. Positions, yaw, speed and stride phase of all six walkers are compared on every 30 Hz frame to 84 s, for a rebuild at 1.6, 9 and 40 s, once by evicting and re-adding the tile in the same game and once by a full reload.

Twelve existing suites pass with the patch: `tools/swarm/{lunch-rush,mrt-snake,chope-chain,workday-wardrobe,peel-island}/test.ts`, `mrt-test.ts`, `test.ts`, `mechanics-test.ts`, `walk-test.ts`, `rider-test.ts`, `shunt-test.ts` and `delivery-test.ts`. `npm run build` passes.

## Limits

- A restored roll still starts at rest, and the first contact after a reload uses the car's current pose instead of a one-frame sweep. Both are the base behaviour.
- The crossing state is keyed by the roll object. A caller that passes a new player literal on every `moveLunch` call gets a new trip each time; `Game.moveActors` is the only caller for these walkers.
- Two older notes are now out of date and were left alone, because they sit outside this team's folders: `tools/swarm/mrt-snake/README.md` says a reload drops the brake and spacing, and `tools/swarm/lunch-rush/README.md` says a blocked departure lives only on the actors with no save field.
- Not tested in a browser. The save and restore lines in `test.ts` copy the ones the patch adds to `src/main.ts`.

See [sources](SOURCES.md) and [budget](BUDGET.md).
