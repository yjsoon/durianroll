# Wok hei in the opening aisle

Branch `swarm/wok-hei`, base `b31313fdf417ad17cd405dda7c35424e714dd0e5`. Apply `git apply tools/swarm/wok-hei/integrate.patch` at the branch tip, then `npm ci` and `npm run local` with Node 24. Open `/` on a fresh Countdown or Free Play. Before moving, turn left with Q or drag to look. Roll straight for the boat; hold Shift in Countdown to miss the lime, then turn back halfway down the aisle and sweep it up. On touch, pull the left stick farther to boost and double-tap the right side to turn around.

![Cook topping the boat and seller pulling tea, detail crops](stalls.webp)

The old stall was behind the camera. The first replay also showed an edge-on tray hidden by a shopper and a floating basket. I raised and tilted the arc, lowered the basket, shifted the cook left of the spoon and moved the pour clear of the trolley. The small moving square just left of the commuter in blue becomes the four-cup boat on the husk.

![Serve and husk, frames 30 and 70](tray.webp)

## Replay from the market spawn

```sh
node --import tsx tools/swarm/wok-hei/test.ts
node --import tsx tools/swarm/wok-hei/replay.ts .amp/in/orb-backup/stills
FILM=1 node --import tsx tools/swarm/wok-hei/replay.ts .amp/in/orb-backup/film roll rush
node --import tsx tools/swarm/wok-hei/bench.ts
```

`replay.ts` drives the actual controls at 30 Hz, turns at aisle U=16 and again at U=3, and writes JSON plus PNGs (film: every third frame, play at 10 fps). No pose edits after entry. `cook` and `tea` are separate detail starts facing the counters at (4.05, −1.84) and (8.22, −1.84), 60 cm, zooming with forward input. Proof crops use cook 12, tea 30 and roll 30/70. Portrait is a 390 × 844 emulation. All times below are seconds from first input, not a human recognition study.

| Route | Chwee kueh | Lime | First clear four-cup husk sample checked |
|---|---:|---:|---:|
| Countdown | 2.09 | 3.23 in motion | 2.33 |
| Countdown + boost | 1.21 | 6.97 on return | see film |
| Free Play, portrait | 2.72 | 13.08 on return | 5.00 |

The red boat is in hand at rest. On the straight route the airborne silhouette is visible at 0.77 s and I can distinguish the cups at 1 s in the landscape crop. In portrait the start counter can sit offscreen and the dish is small until the pickup. The 18 cm dish lands at 1.14 s; all three pickup times match the original. Free Play + boost catches it at 1.57 s and intercepts the lime at 2.54 s. `test.ts` covers 20/30/60 Hz, both save keys, redraw and reload mid-flight, mid-roll and after collection, and repeated exits. The save fixtures use the real inventory codec; like a normal reload they restart from rest. Test the browser paths with `node --import tsx ui-test.ts controls` and modes `countdown`, `interrupted`, `restore`, `trial`.

## Integration order and lifetime

1. `props.ts` appends `limeSpec` by reference and caches `food.ts` geometry. **Integrator:** reserve one stable appended prop slot for Lime before release. No fixed numeric claim, changes to earlier IDs, list regeneration, save fields or assets. `collection.ts` shows this bonus only once found; `finds.ts` draws its own small icon without moving atlas cells.
2. `game.ts` creates `Service` with opening stock before the item index. It moves the original `h6` and one indoor `wok-hei/lime` using elapsed time before contact. The airborne flag blocks pickup; ordinary size rules still apply. Pickup clears motion. `main.ts` samples once after restoring taken IDs. No timer, listener, traffic spawn or new collider. The lime stops at U=7.15, V=1.62 at 5.75 s, well before the ramp.
3. `market-boards.ts` and `hall.ts` share the same bay order. `diners.ts` exposes its body, arm and bar builders. `stalls.ts` caches up to 24 poses per seller with tools, uses the existing steam batch and bakes distant figures into the far meshes. `map.ts` excludes the pair from static copies. Hall updates two meshes and one shadow batch, hides them on pickup/exit and reuses them on return. `view.ts` selects the same finished boat on the husk, including saved stickers. [Sources and transforms](SOURCES.md).

## Cost on the orb

Node 24.24, Linux x64, 2 vCPU Xeon 2.60 GHz, CPU Lite, 640 × 360 viewport, same 12-frame left turn then hold, 6 seconds each. For base, copy only `bench.ts` to the matching path on the unpatched tree. Cold/warm are first and second scene creation in one process, not network loads. Warm p50/p95 in ms; small samples, especially raster (includes first draw), are noisy. No GPU or physical phone numbers.

| Measure | Base | Patched |
|---|---:|---:|
| Cold / warm load ms | 2516 / 1694 | 2255 / 1490 |
| Update, 150 | 0.022 / 0.059 | 0.018 / 0.057 |
| View without raster, 135 | 1.128 / 4.790 | 0.909 / 3.476 |
| CPU raster, 19 | 54.35 / 226.04 | 47.87 / 116.10 |
| Opening Lite submissions / triangles | 470 / 179435 | 474 / 180178 |
| Turned submissions / triangles | 331 / 164440 | 336 / 160048 |

Map read: 10,253,544 bytes each, zero new texture bytes. A separate boosted run leaves at frame 268 in both. Hall references including hidden nodes, entry → exit: base 183 → 183 nodes, 110 → 114 geometries, 18 materials; patched 187 → 187 nodes, 114 → 118 geometries, 19 materials. Both retain 16 mapped textures and show five ramp nodes at exit. After warm-up and 20 more rolls the two sellers reuse 48 poses (3,989,016 bytes of attribute/index arrays), 31 stock actors and 50 hall children; counts are scoped to the hall, not a process heap or GPU profile.
