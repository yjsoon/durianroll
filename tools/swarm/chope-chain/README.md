# Chope, makan, return

Base `b31313fdf417ad17cd405dda7c35424e714dd0e5`. The old tissue pickup said “Seat taken!” but didn't change a seat. This roll uses the empty aisle chair at `td2` and the existing pushable tray cart `h193`. No new collectible IDs, map data or dependencies.

## Play from the 60 cm market start

With Node 24, run these from the branch root in a clean checkout:

```sh
git apply --check tools/swarm/chope-chain/integrate.patch
git apply tools/swarm/chope-chain/integrate.patch
npm ci
npm run build
node --import tsx tools/swarm/chope-chain/test.ts
node --import tsx tools/swarm/chope-chain/bench.ts .amp/in/orb-backup/frames
npm run local
```

Open `/?pace=free` with a fresh roll. Hold W or slide up on the left side. Look right for **1 FREE**. Take tissues, then veer left for kaya toast and sugarcane juice (vegetarian), right for curry puff and kopi peng, or straight for puff and bandung. The first dish after tissues sets the order. An early drink doesn't count; a wrong drink stays attached and reveals a direction arrow. Head left towards **TRAYS**. Missed it? Reverse past the cart. All three earn 150 points once. Hide route hints in Pause to hide the prompts. Continue down the ramp to skip the game.

## Integration order

1. `game.ts` owns one dormant `Meal` per run. `saves.ts` restores only a strict optional `trayReturned` flag alongside the existing v4 points. `main.ts` opens the order after restoring inventory and shunts on ordinary rolls only. It indexes loose indoor stock and replays ordered pickup IDs for incomplete meals. Old saves need no conversion. No new storage key.
2. `Game.take` observes IDs after eligibility and insertion. After hall constraints, `Meal.pass` checks distance to the live cart and pays once. No extra contacts, growth, cargo removal, streak reset, cup changes or timers.
3. `hall.ts` lazily attaches `Markers` to the full hall. The ticket, place setting and cart share existing model geometry and two repainted canvases. They hide with their hosts and live as long as the hall. `hud.ts` updates one status row beside the pickup ticker near the entrance. No event listeners or animation loops to remove.

## Replays and costs

`test.ts` drives real axes at 20/30/60 Hz in Free Play and Countdown, including both save slots, extra drink, overshoot, reverse, ten more crossings, large cargo exit/re-entry and the buzzer (only the clock is advanced for that boundary). In 20 integrated return loops the hall stayed at 192 nodes, 20 materials, 18 mapped textures and 32 diner entries. Run `npm test`, then `npm run test-trips`, `test-combo`, `test-counter`, `test-collection`, `test-market` and `test-kopi-lab` with `npm run`.

Chromium Lite keyboard and emulated touch: pause with Esc at five pickups, reload, collect bandung and cut left. The first portrait version stacked the ticker over the fruit and the welcome toast behind the strip. At 320 × 568 the compact ticker now sits below the order and the toast clears it by 8 px. The lowered table sign and aisle-side cart arrow keep faces and stall lettering clearer; passing people and the camera edge can still obscure them. Software WebGL (SwiftShader) loss and restore also exercised the pause/save path. No physical phone or hardware GPU measurements.

For a baseline copy just `bench.ts` to the same path at the base. Same 24 s steering, default camera, Lite CPU at 640 × 360, 30 Hz, Node 24.24.0 on a Linux orb (Xeon 2.60 GHz). Load measures scene setup through first view, first then second run in one process. Times in ms, p50 / p95 after one second except raster, which includes the first capture. These are individual runs, not a browser frame rate.

| Measure | Base | Integrated |
|---|---:|---:|
| Cold / warm load | 1962 / 1274 | 1889 / 1302 |
| Warm update (690) | 0.378 / 1.111 | 0.389 / 1.016 |
| Warm view without raster (684) | 0.848 / 3.901 | 0.960 / 4.610 |
| Warm raster (7) | 56.84 / 103.03 | 60.13 / 183.77 |
| Frame 92 calls / triangles | 468 / 182,106 | 474 / 183,573 |
| Outside, frame 690 | 455 / 417,689 | 455 / 417,689 |

Both read 10,253,544 map bytes, took 91 items, ended at 4.740047 m with no stalls, and scored 6,820 vs 6,970. Total scene nodes at start/exit: 720/1,338 vs 729/1,347. Exit visibility matched at 452 meshes, 418 geometries, 70 textures. The hall retains nine extra nodes and two 256 × 80 RGBA surfaces (163,840 bytes before mipmaps); zero new downloaded textures. Raster p95 here is the slowest single sample.

## Sources and credits

Accessed 2026-12-31. [JoinHawker, hawker guide](https://www.jointhawker.com/en/guide/hawker) describes chope with tissues. [Singapore NEA, Clean Tables Campaign](https://www.nea.gov.sg/service-and-information/public-health-cleanliness/clean-tables-campaign-responsibilities-requirements) informs clearing the tray and crockery. [SBS Food, kaya toast](https://www.sbs.com.au/food/recipe/kaya-toast-with-half-cooked-eggs-and-hainanese-coffee/qlnnnm55x) informs the egg/dairy vegetarian choice, not vegan. These are factual references only, rights retained by their publishers. No copied text, art, recipes or geographic data. Pairings, seating, cart location and automatic clearing are game inventions. Original signs use existing hall-local metres and `hallLocal` for cart and camera. No data transform or generator needed. Existing map credit unchanged: [© OpenStreetMap contributors (ODbL)](https://www.openstreetmap.org/copyright).
