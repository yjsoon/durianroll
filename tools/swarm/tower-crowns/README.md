# Name that skyline

Start at `/?watch=shenton`. Choose **Take over** and turn across Shenton Way towards the cream lattice. Follow the shops to the UIC sign, or turn towards the bay to try the covered drive. The six sites are part of ordinary play. [Locations and sources](SOURCES.md) explain the choices.

**Reproduce** from a clean `swarm/tower-crowns` tip on base `b31313fdf417ad17cd405dda7c35424e714dd0e5`, Node 24. For the base comparison run `sheet.ts` and `test.ts --bench` before applying the patch. Use separate output folders. Omit `FRAMES` to skip saving PNGs.

```sh
npm ci
dir=tools/swarm/tower-crowns
git apply --check "$dir/integrate.patch" && git apply "$dir/integrate.patch"
npm run build
node --import tsx "$dir/sheet.ts" .amp/in/artifacts/after
FRAMES=.amp/in/artifacts/after node --import tsx "$dir/test.ts"
node --expose-gc --import tsx "$dir/test.ts" --bench
for mode in shenton interrupted restore controls; do node --import tsx ui-test.ts "$mode" || exit; done
npm test && npm run test-trips
for suite in cbd civic skyline passages visibility; do npm run "test-$suite" || exit; done
npm run local
```

**Integration.** `src/cbd-atlas.ts` paints seven signs with `lettering.ts` during normal atlas generation. `src/cbd-shapes.ts` replaces five local recipes with the exports of `src/swarm/tower-crowns/index.ts`. Existing dispatch passes a seeded `Tower` with its own plan, wings and arcade parts to each recipe. `cbdModel` caches one mesh per site and detail level; `cbdSticker` reuses the distant geometry. No new game IDs, files to fetch, actors, clocks, save keys or disposal hooks. Map, collision and skyline ownership stay with the game.

**Compare** [before](before.webp) and [after](preview.webp). Rows show pavement, 3 km telephoto and a posed sticker on a four-span husk. `north.webp` and `south.webp` put the CBD neighbours back: the silver notched Residences switch from left to right and the Shenton lattice becomes prominent from the south. These Lite studies isolate geometry, without street clutter or gameplay fog. In play, `Central` still switches to the far shell beyond 1,190 m or diameter 395 m, and culls beyond the larger of 2,550 m or ten visual diameters. At 3 km the player needs a visual diameter of at least 300 m.

**Replay.** [First pass and corrected Shenton route](replay.webp), reading across: the original attempt sampled roof equipment, then the fixed approach at 2, 6 and 8 s. The six sign rows were full. UIC now occupies the spare cell after the doors, clear of roof art. I also reduced repeated fins and planter meshes to fit the CBD budget.

`test.ts` drives three starting poses at 20/30/60 Hz, with no moves except controls after entry. Boost a 2 m durian into the wall, then reverse with a pickup. Take a 1 m durian under Marina Bay Residences and back (11.5 s covered; portrait emulation at 20 Hz). Start at 880 m east of the bay, grow through the 908 m residential threshold, then reverse diagonally towards the river. All six attach exactly once, only when eligible, and stay absent from the street. The browser check paused Shenton in motion, reloaded and took over at 390 × 844 CSS pixels. UI simulations cover keyboard, synthetic touch, save restoration, slot isolation and simulated graphics loss/recovery.

## Matched Shenton cost

Linux orb, 2 vCPU Intel Xeon 2.60 GHz, Node 24.24.0, 640 × 360 Lite CPU, 30 Hz, nine seconds × 20 new scenes per build. Cold = first in process, warm = second. Times in ms; load ends after first view update and tile drain. Warm samples exclude the first second. Timing varies with host load, so this is not a speedup claim.

| Measurement | Base | Integrated |
| --- | ---: | ---: |
| Cold / warm load | 2951 / 1992 | 2922 / 1640 |
| Warm simulation p50 / p95 (240) | 1.431 / 2.173 | 1.151 / 1.784 |
| Warm view update p50 / p95 (236, no raster) | 1.262 / 3.182 | 1.078 / 2.818 |
| Warm Lite raster at 2 / 4 / 6 / 8 s | 118.5 / 35.5 / 36.8 / 25.1 | 85.2 / 30.5 / 27.3 / 25.1 |
| Lite mesh calls at 2 / 4 / 6 / 8 s | 262 / 250 / 205 / 292 | 262 / 250 / 205 / 292 |
| Submitted triangles at 6 s | 103,435 | 103,797 |
| Whole CBD near / far triangles | 39,354 / 9,785 | 40,364 / 11,107 |

All four frames add 362 triangles. Both builds read 10,823,899 compressed map bytes and use one 2048² CBD atlas (16,777,216 RGBA bytes before mipmaps). Cycles 1, 2 and 20 start with 957 objects / 326 visible geometries / 11 textures and end at 1,165 / 343 / 11. Each cycle starts at zero elapsed and reuses the same twelve tower geometries. After a forced GC one of twenty scene references remained live on **both** builds. This measures reachability, not GPU memory. No hardware GPU or physical phone measurement.
