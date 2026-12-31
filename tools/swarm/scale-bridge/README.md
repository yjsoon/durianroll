# Scale bridge

An ordinary roll passes three points where the view from above used to change in a single frame. Each now has a short band in which both pictures are drawn, so the city grows away under the durian instead of being swapped. The simulation is untouched: the same route gives the same pickups, bumps and checkpoints with the bridges on or off.

![Three pairs of rows from the same 20 Hz roll. Dark bar: original. Green bar: bridged. Top pair: the land atlas at 56 m. Middle pair: the coarse canopy at 385 m. Bottom pair: arriving in the strait at 1.6 km.](proof.webp)

Each pair shows four frames of the winning route, the original above the bridged roll. Top, frames 1058, 1059, 1120 and 1180 (56, 56, 65 and 75 m). Middle, 1861, 1862, 1890 and 1924 (384, 385, 412 and 447 m). Bottom, 2457, 2458, 2470 and 2488 (the last land frame, then 0, 0.6 and 1.5 s offshore).

## How to play

Apply `integrate.patch`, then `npm run local`. Play `/` as usual, or open `/?watch=full` and watch three moments.

1. **Around 56 m**, leaving Tiong Bahru for Outram. The land-use atlas dissolves in over the painted ground between 56 and 74 m.
2. **From 330 to 446 m**, over Clarke Quay. Fine street clumps shrink while the coarse forest clumps grow in the same places.
3. **At 1.6 km**, after Marina Bay Sands. For 1.5 s the grey boxes sink, the chart roofs rise, the fog clears and the expressway chart fades in. Hills have already eased flat between 1.15 and 1.54 km, so nothing drops.

Roll a loop through a park before 330 m and look back during the handover. The cleared strip stays bare in both sets of crowns. No new mode, HUD element, save field, map file or texture.

## What changed

| Where | Before | Now |
| --- | --- | --- |
| 56 m, ground | Atlas replaces the vector ground in one frame | Atlas opacity follows `veil(d)` from 56 to 74 m, over the vector ground |
| 150 to 275 m, hills | Buildings on a slope lag the rising relief by up to a quarter of its height, then jump | The building batch is rebuilt once the relief has moved 10% |
| 385 m, canopy | 97,510 fine clumps swap for 27,900 coarse ones in one frame | Both drawn from 330 to 446 m. `share()` sizes them so the squares of the two factors sum to one |
| 1.15 to 1.54 km, hills | Full height until the strait, then flat in one frame | `hills(d)` eases them to the chart datum first |
| 1.6 km, strait | Boxes, roofs, fog, sky and atlas all switch on the first frame | One 1.5 s handover on the street clock |
| Strait, later | Roofs and crowns jump in height at each 6% step of chart scale | The batch stretches smoothly between rebuilds |

## Integration

`src/swarm/scale-bridge/index.ts` holds everything. `scaleBridge(game)` returns one `ScaleBridge` per roll from a `WeakMap`, so it dies with its game. The patch touches four shared files, 40 changed lines.

* `src/map.ts`, in `IslandMap.update`, in this order. `tick(g)` advances the landfall clock. `offshore(g)` replaces `g.sea` for `Relief.setScale` and `removeBuilding`, so the atlas and box removal last through the handover. `covers(relief, g)` sets the relief scale and atlas opacity and says whether the vector ground can be skipped. `aerial(city, g, floor)` runs after `AerialCity.update` and owns the handover batch and the roof and crown stretch. `shoreline(horizon, g)` sinks the boxes. `sunk(relief, d)` asks for an extra `skyline([])`, and `level(relief)` inside `skyline` records what it was built against.
* `src/aerial.ts`: the coarse set becomes the indexed one above `coarseFrom()` (446 m, was 385), and fine crowns are sized by `fineShare(d)`.
* `src/view.ts`: `mist()` blends the two fog ranges. Sky and backdrop switch when `offshore(g)` does.
* `src/lite.ts`: a textured triangle with opacity below 1 blends with what is under it. Before, the software renderer drew it opaque. Eight frames compared from a roll with the bridges off were byte-identical with and without this hunk.

The handover batch shares the crown geometry and material of the indexed batch and peels with the same `Peel` class, so collected trees and rolled land are bare in both. It is created on entering 330 to 446 m and disposed on leaving, on sea entry, on a win and when a save is restored. A restored roll, a map jump or a stale land frame starts in the settled chart with no handover. Collecting an island during the handover finishes it at once. A paused street clock holds it.

`ScaleBridge.enabled = false` makes every hook answer as the original code did. The tests use it for the before runs. Nothing sets it in the game.

## Tests

Node 24 or later (run here on 26.15.1), `npm ci`, from the repository root.

```sh
git apply --check tools/swarm/scale-bridge/integrate.patch && git apply tools/swarm/scale-bridge/integrate.patch
node --import tsx tools/swarm/scale-bridge/test.ts .amp/in/orb-backup/scale-bridge
node --import tsx tools/swarm/scale-bridge/test.ts .amp/in/orb-backup/scale-bridge --quick
```

The full run takes about ten minutes and rolls the winning route six times: bridges off and on at 20, 30 and 60 Hz presentation, each in a fresh process with the 60 Hz `Driver` controls of `/?watch=full`. `--quick` rolls at 20 Hz only. It writes `run.json` per roll, the 24 frames, `proof.webp` and `report.json`. It checks:

* the three curves match the original at both ends of each band and move less than 2% for a 0.3% change of diameter;
* the landfall clock under pause, reload, a jump in size and an island collected mid-handover;
* the fullest window anywhere on the island holds 3,924 coarse clumps, inside the pool of 4,096;
* twenty trips through each band leave one batch at most, twenty disposals and the atlas opaque again (`fixture.ts`, the only script that sets a diameter);
* identical pickup order, bumps and one-second checkpoints with the bridges on and off;
* the per-frame limits in the table below;
* at 447 m the indexed batch takes over exactly the clumps the handover batch was drawing: same place, size within 2% and colour, none missing and none extra;
* on every tenth frame above 91 m, no crown in either batch stands on rolled land or a collected tree, and no box or roof is drawn for a collected building. The first version failed this: boxes collected in the first second offshore kept sinking in view. `removeBuilding` now hides them during the handover.

## Measurements

Linux x64 orb, 2 vCPUs, Node 26.15.1, software renderer at 640 × 360. One roll per row: 4,225, 6,363 and 12,726 presented frames, 111,516 pickups (111,517 at 30 Hz) and 22 islands, the same with the bridges off and on. Each figure is the largest change in one presented frame.

| Hz | Run | Atlas | Canopy | Roofs | Fog | Relief scale | Hill lag |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 20 | before | 100.0% | 200.0% | 98.4% | 175.9% | 1.00 | 0.247 |
| 20 | after | 1.3% | 11.5% | 12.0% | 5.5% | 0.00 | 0.097 |
| 30 | before | 100.0% | 200.0% | 98.5% | 175.7% | 1.00 | 0.246 |
| 30 | after | 0.9% | 12.4% | 8.1% | 3.6% | 0.00 | 0.097 |
| 60 | before | 100.0% | 200.0% | 98.3% | 175.7% | 1.00 | 0.253 |
| 60 | after | 0.4% | 10.9% | 4.1% | 1.8% | 0.00 | 0.099 |

Atlas is opacity gained. Canopy and roofs are the share of crown volume and of roof height within six diameters that was replaced: 200% means every crown went and a different one came. Roofs and fog are measured over the three seconds from sea entry, relief scale is its change on the entry frame, and fog is the relative change of the near distance. Hill lag is how far the building batch trails the relief scale between 140 and 300 m. Between 300 m and the strait the largest roof change is still an ordinary rebuild, 23% before and 20% after at 20 Hz. Later in the strait the largest change falls from 14.4% to 11.3% at 20 Hz and from 10.0% to 4.6% at 60 Hz, because the rebuild steps are gone and what is left is the chart growing with the durian.

## Phone budget

No phone was used. These are limits the test enforces on the orb, with the measured values.

| Cost | Budget | Measured |
| --- | --- | --- |
| Bridge CPU per frame, p95 / p99 | 0.25 / 1.5 ms | 0.04 / 0.19 ms at 20 Hz, 0.01 / 0.06 ms at 60 Hz |
| One-off on entering 330 m (index and replay) | 40 ms | 10.5 ms at 20 Hz, 5.1 ms at 60 Hz |
| Instance storage, only from 330 to 446 m | 311,296 bytes | 311,296 bytes |
| Extra draws | 1 from 330 to 446 m | 1,529 to 2,860 clumps of 8 triangles |
| Extra overdraw | ground drawn twice from 56 to 74 m and for 1.5 s offshore | same |
| Building rebuilds | one per 10% of relief scale | 6 → 12 between 150 and 275 m, 2 → 6 between 1.15 and 1.6 km |
| Whole update p50 / p95 / p99, off → on | no budget, for reference | 20 Hz 3.4/11.0/20.0 → 3.0/9.7/16.4 ms, 60 Hz 1.6/4.6/9.4 → 1.6/4.8/11.1 ms |

In Chromium 159 with WebGL 2 on SwiftShader, `/?watch=full` at 640 × 360 CSS, DPR 2, ran through all three bands with the bridges on. Sixteen screenshots from 53 to 81 m show the atlas arriving gradually with tree shadows still drawn on it. Fifteen from 311 to 466 m show both crown sets. Seven from sea entry include one inside the handover, with boxes and atlas still drawn and no blank ground, and the settled chart after it. That run only shows the WebGL path draws. It was about half real-time speed and measures no GPU time, and the first dissolve compiles one extra variant of the ground shader, which was not timed.

## Limits

* The architecture swap at 40 m, the survey silhouettes at 234 m and the small-building cull above 350 m are unchanged. They are street and district detail steps, and the last one still moves 5 to 23% of roof height on a rebuild.
* Roof and crown widths in the strait still step with the 6% rebuilds. Only heights are eased.
* Ships and cranes still change to their chart size on the first frame offshore. The harbour view owns them.
* Detail atlas tiles are released 1.5 s later than before on sea entry.
* Entering 330 m replays the inventory once to index the coarse clumps, as the original does at its own swap.

## Sources

Checked 2026-12-31. Consulted for behaviour only, no code or assets copied.

* [Three r180 `WebGLPrograms.js`](https://github.com/mrdoob/three.js/blob/r180/src/renderers/webgl/WebGLPrograms.js) and [`opaque_fragment.glsl.js`](https://github.com/mrdoob/three.js/blob/r180/src/renderers/shaders/ShaderChunk/opaque_fragment.glsl.js): an opaque material compiles with `OPAQUE` and writes alpha 1, so the atlas needs `needsUpdate` when it starts and stops dissolving. [`WebGLRenderLists.js`](https://github.com/mrdoob/three.js/blob/r180/src/renderers/webgl/WebGLRenderLists.js): `renderOrder` sorts before depth, which keeps the dissolving ground under the contact shadows. MIT, © 2010–2025 three.js authors.
* Markus Giegl and Michael Wimmer, [Unpopping: Solving the Image-Space Blend Problem for Smooth Discrete LOD Transitions](https://www.cg.tuwien.ac.at/research/publications/2007/GIEGL-2007-UNP/), Computer Graphics Forum 26(1), 2007. Why both levels are drawn through a band, and why one of them stays opaque where it can.
* Map, canopy survey and atlas are the game's own files, unchanged. © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0, via Fly Around SG. See [map credits](../../../public/map/CREDITS.txt).
