# The splash follows the pile

Start at `/?walk=siloso`. Hold ↑ (or slide up on the left) for five seconds. Reverse for 4.5 s and look at the sand, or go straight for the sandcastle. Try steering right after 2.3 s to skim the bank. This also works during an ordinary outdoor roll.

## Integration and replay

Base `b31313fdf417ad17cd405dda7c35424e714dd0e5`, branch `swarm/wet-wheels`. Run from a clean branch checkout with Node 24. To measure stock, run the same bench **before** applying the patch. An optional output folder writes original PNGs.

```sh
npm ci
node --import tsx tools/swarm/wet-wheels/bench.ts .amp/in/orb-backup/before
git apply --check tools/swarm/wet-wheels/integrate.patch
git apply tools/swarm/wet-wheels/integrate.patch
npm run build
node --import tsx tools/swarm/wet-wheels/bench.ts .amp/in/orb-backup/head
node --import tsx tools/swarm/wet-wheels/test.ts .amp/in/orb-backup/check
npm test && npm run test-trips
for t in buoyancy floats shore water beaches harbour; do npm run test-$t || exit 1; done
for t in beachWalk interrupted restore shared ferry; do node --import tsx ui-test.ts "$t" || exit 1; done
npm run local
```

`main.ts` identifies the ferry film. `view.ts` skips that and Port Run; the standalone port, Grove and river have their own scenes. On first water contact the outdoor View creates one WetWheels mesh. It samples the posed shell and settled cargo after support placement and before batching. `foam.ts` allows a tint; the layer draws after the sheet and wake without writing depth. `beaches.ts` softens the distance wash in Lite. No changes to pickups, saves, collision, buoyancy, timers or IDs. [Sources and approximations](SOURCES.md).

One oriented box per visible sticker approximates surface entry. Original span, vertical tip motion, travel speed and projected face determine the splash. Wet hulls drain along their long axis. All ages use street time. Arrival clears the pools; dry for 2.8 s clears the weak pose history and hides the mesh. Caps: 6 rings, 64 beads, 16 prints, 24 new rings/beads per update (12 Lite). Small arcs can straddle the bank. Dry marks sample four corners, fade in 1.65 s and stop above neighbourhood scale. No bathymetry or fluid simulation.

## What changed in play

Stock had a body wake but no individual cargo entry or wet trail. The first pass stamped a dark row into the shallows. I checked the footprint including the satellite drop, varied spacing and offset, reduced opacity and smoothed the jagged shoulder wave. [Stock above, replay below](crossing.webp): bench frames 150 and 355. [Close crops](dips.webp): pail above, bike below, frames 48, 56 and 70. [Route frames](route.webp): entries, sideways cut and blocked Merlion approach, ferry pickup and giant island pass, return and float.

The route uses normal inputs after each start. The matching-speed fixture puts one loose item on the approach before movement; entry 7.071 vs 7.091 m/s. A separate pose fixture isolates cup, bike, face/edge tray and hull. The 12 m pile hits the plinth while still in the jet; reversing clears it with one continuous shower. A 1,600 m start collects three islands. At 20/30/60 Hz, peak single-frame height change was 0.150 diameters or less and forward velocity change at most 1.28 diameters/s. Over 30 s idle, shell height stayed at 0.182–0.228 diameters and forward speed below 0.02 m/s. Twenty exits in 92.7 s reused one layer, then zero active triangles. Chromium SwiftShader: keyboard, pause in motion, context loss/restore, reload and 390 × 844 emulated touch re-entry. No physical phone or hardware GPU timing.

## Cost on the same 15 s roll

Linux orb, Xeon 2.60 GHz, 2 vCPU, Node 24.24.0, Lite CPU canvas 640 × 360, 30 Hz. First and second map loads in one process, not browser navigation. Times in ms, p50 / p95. First second excluded from update and non-raster View. Both walks finished at 10.856 s.

| Pass | Load | Update (420) | View (405) | Raster (16) |
| --- | ---: | ---: | ---: | ---: |
| Stock cold | 2191 | 0.510 / 1.133 | 1.083 / 2.644 | 20.17 / 175.64 |
| Patched cold | 2036 | 0.503 / 0.965 | 1.185 / 2.477 | 18.07 / 214.51 |
| Stock warm | 1518 | 0.456 / 0.803 | 1.045 / 1.912 | 17.32 / 60.13 |
| Patched warm | 1363 | 0.433 / 0.749 | 1.069 / 1.945 | 16.90 / 180.00 |

Raster p95 is the maximum at this sample size: in all four runs it was frame 30 on dry sand before the new mesh existed (141 calls, 63,100 triangles). Do not infer a load improvement or steady FPS. Mean Lite mesh submissions went from 135.19 to 136.06; submitted triangles from 60,007 to 60,264. Both read 11,067,184 map bytes, with three visible material maps and zero added texture bytes. At seconds 1/5/15 the layer added 0/1/0 visible meshes and 0/1/1 retained objects. After leaving, one hidden mesh, one material and one geometry (50,920 typed-array bytes) stay reusable per View.
