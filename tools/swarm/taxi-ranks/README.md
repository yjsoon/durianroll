# Taxi, uncle!

Apply `git apply tools/swarm/taxi-ranks/integrate.patch` at the branch tip before building. Node 24, `npm ci`, `npm run local`. Open `/?watch=shenton` and take over by the café, or `/?at=1.3010607,103.8398375&heading=299.27&d=1.3` for Orchard. Both ranks also run in ordinary play. Watch for green TAXI turning red HIRED. Roll across the queue or catch a replacement before it enters. Minimum diameters: blue hybrid 18 m, yellow MPV 19.2 m, white accessible cab 20 m. The six cabs per site are finite collectibles; they don't respawn after collection.

![Shenton above, Orchard below. At 1, 3, 6, 9 and 13 seconds.](cycles.webp)

## Reproduce

```sh
node --import tsx tools/swarm/taxi-ranks/sites.ts
node --import tsx tools/swarm/taxi-ranks/test.ts .amp/in/orb-backup/pickups
node --import tsx tools/swarm/taxi-ranks/film.ts .amp/in/orb-backup/replay 10
node --import tsx tools/swarm/taxi-ranks/bench.ts .amp/in/orb-backup/camera
for mode in shenton controls interrupted restore; do node --import tsx ui-test.ts "$mode" || exit 1; done
```

`film.ts` captures 16 s per view at 30 Hz, sampling 10 fps. Only this recorder hides the shell and substitutes a fixed Shenton lens or an eye at 1.58 m following forward input at Orchard. The game camera is unchanged. `test.ts` uses the ordinary camera and real forward controls from five independent starts in its table (metres along and across from the Shenton head, diameter, heading offset in radians, Hz). The 19.85 m start crosses 20 m on incidental pickups. The small 390 × 844 emulation hits the MPV, stalls at 2.37 s and reverses free after 3.5 s. The harness checks actual stickers through both save keys. UI tests exercise tour pause/takeover, keyboard, touch, simulated graphics loss and recovery and saved play.

The base tour had passing taxis but no moving queue. The first long replay showed a turning McCallum car fading in through the departing white cab at 54.5 s. Yielding alone failed on another turn. Moving the rank 6 m upstream and fading out after the merge but before the junction cleared the conflict and moved the pole off the café lettering. The 65 s collision audit recorded 11 hires per site at each of 20/30/60 Hz, no overlapping visible vehicle boxes, visible jumps, duplicate cab IDs or paint changes. Separate fixtures block and clear the entrance and unload during dispatch. After warming, each view retained the same 18 taxi instance meshes through 20 exits and returns, with zero active away, no clock drift and six returning actors. This checks identities and visibility, not heap or GPU reclamation.

## Cost

Linux orb, two Intel Xeon vCPUs at 2.60 GHz, Node 24.24, CPU Lite at 640 × 360. Copy only `bench.ts` to the same path at base `b31313fdf417ad17cd405dda7c35424e714dd0e5` to repeat. Same fixed player, no steering, 16 s at 30 Hz. One process per revision; first and second in-process loads, then warm timings in ms (p50 / p95).

| Metric | Base | Patched |
| --- | ---: | ---: |
| Cold / warm load | 2667 / 1631 | 2939 / 1965 |
| Physics (450) | 0.759 / 1.337 | 0.812 / 1.312 |
| View without raster (442) | 0.876 / 1.941 | 0.933 / 1.636 |
| CPU raster (9) | 40.413 / 95.853 | 40.673 / 115.571 |
| Final Lite calls / triangles | 1218 / 157163 | 1224 / 159779 |
| Map bytes / visible RGBA bytes | 10823899 / 58482688 | 10823899 / 58482688 |

Ten visible textures, counting base levels only. No new map downloads or textures. The nine-frame p95 is the maximum. Load times include map preparation and vary between runs. No physical phone or hardware GPU measurement.

## Integration order

1. `items.ts` adds optional `cabTrim`. `traffic.ts` calls `addRanks` after neighbourhood selection, before scanning ordinary streams. `ranks.ts` binds the six actors and one pole to each cached road path via WeakMap. No global IDs: existing kinds 15 and 64, keys `taxi-ranks/{road}/{0…5|sign}`.
2. `lanes.ts` sends only these cars to the queue after normal yield calculation. Each street-time step advances the queue once, skipping taken IDs. No separate timer or subscription. Leaving pauses the queue. Evicting its path or loading a fresh save resets the queue phase, preserving collected IDs. Departures rejoin a short local lane, not a continuous island-wide route.
3. `actors.ts` and `contact.ts` respect cab roof heights. `vehicles.ts` caches `cabs.ts` geometry on demand for taxi trims 10–15 (free) and 16–21 (hired), near and far. `districts.ts` snapshots trim and height without motion data. `view.ts` uses the same cab for cargo and restore. All three still count as Taxi in the existing collection. No bus, crowd, mode or input changes.

See [sources and placement](SOURCES.md).
