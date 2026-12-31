# Heap check: one leak in the find rail, the rest holds

**The HUD must release removed find cards.** In the original profile the four-card rail retained every card it had ever displayed. The game now includes the fix in `src/hud.ts`. The measurements below document the original investigation.

This was a measurement job. The harness boots the real entry point headless, drives the HUD's own travel, the replay driver and the autosave, and counts what is still alive after a forced collection. A second script counts WebGL objects in Chromium. Both are here to rerun; `evidence/` holds every run quoted below.

## Removed find cards stay reachable

`Hud.displayFinds` keeps four cards on the rail. It builds a map of the current cards, deletes the ones it reuses and removes the rest from the page. The removed cards stay in that map. Each new card's click handler closes over the scope that owns the map, so the newest card holds the cards it replaced, and those hold the ones before them. Nothing is released until the page reloads.

| Run | Before the patch | With the patch |
|---|---|---|
| `test.ts`: 400 cards through the real rail (Node, LinkeDOM) | +2,000 live elements, 6,957 heap bytes per card | +0 elements, 1,278 bytes per card (the test's own find records) |
| `soak.ts roll 120`: live elements at 20, 60 and 120 s, 157 attached throughout | 364, 537, 607 | 299, 292, 287 |
| Chromium replay `?watch=full`: DOM nodes / listeners at 0:55, 1:08, 2:04 and 2:37 of the replay | 778 / 99, 819 / 108, 1,284 / 172, 1,357 / 186 | 405 / 48, 400 / 48, 391 / 48, 391 / 48 |

![DOM nodes during the replay. Base climbs to 1,357 nodes and 186 listeners; patched stays near 400 nodes and 48 listeners.](rail.webp)

In Chromium each leaked card is 7 nodes and 1 listener (954 extra nodes for 135 extra listeners by 2:37). The replay leaks about one card a second; a player who collects more slowly leaks more slowly, but a long Free Play never gives any of it back. Geometry and GL buffer counts are identical in the two replays at the same clock (1,609 and 6,731 at 2:35), so the patch changes nothing that is drawn. V8's own heap moved between 128 and 171 MB with the street detail in both replays, which is why a JavaScript heap figure alone does not show this: the nodes live in the DOM.

The fix empties the map after the removal. The original diff is archived in `integrate.patch`.

## Travel, tiles and rendering hold steady

The travel run calls `Hud.jump` between eight districts, rolls for two seconds and repeats. Every hop evicts and reloads street tiles.

| After | Jumps | JS heap MB | Geometries | Materials | Textures | Tiles | Building names | Pose batches | Drawn then dropped without `dispose` |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Lap 0 | 8 | 262.9 | 1,394 | 352 | 107 | 8 | 19,760 | 267 | 0 |
| Lap 1 | 16 | 260.2 | 1,473 | 356 | 107 | 7 | 19,760 | 341 | 0 |
| Lap 2 | 24 | 243.0 | 1,492 | 357 | 107 | 2 | 19,760 | 373 | 0 |
| Lap 4 | 40 | 260.1 | 1,498 | 362 | 107 | 7 | 19,760 | 375 | 0 |
| Lap 6 | 56 | 270.0 | 1,506 | 366 | 107 | 7 | 19,760 | 377 | 0 |
| Lap 8 | 72 | 243.5 | 1,512 | 367 | 107 | 2 | 19,760 | 379 | 0 |
| Lap 10 | 88 | 260.5 | 1,514 | 368 | 107 | 7 | 19,760 | 380 | 0 |

The heap swings with the number of cached tiles and has no trend. Geometries follow the pose batches in `Actors.groups`, a cache of walker, animal and vehicle poses that fills as new poses are seen and levels off: 113 new batches in the first 24 jumps, 7 in the last 64. The wider run (26 districts, 130 jumps, `evidence/travel-wide.json`) lets the durian grow from 4 m to 383 m on the way, so more of the island loads each lap; it ends at 581 batches for the last two laps and 253 MB.

Opening the pause menu, map, collection, hawker, bus, rail, tower and challenge panels 31 times each (`evidence/menus.json`) holds 227 MB from the 10th round and 1,052 geometries from the 25th, with 152 or 153 attached nodes throughout.

In Chromium with WebGL (ANGLE on SwiftShader) the same circuit ran 72 jumps:

| Lap | Three geometries | Three textures | Programs | GL buffers | GL vertex arrays | DOM nodes | Listeners | V8 heap MB |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 0 | 634 | 28 | 68 | 2,669 | 1,007 | 418 | 46 | 167.3 |
| 2 | 717 | 28 | 69 | 2,939 | 1,205 | 421 | 46 | 146.8 |
| 4 | 757 | 28 | 69 | 3,055 | 1,252 | 421 | 46 | 159.7 |
| 6 | 777 | 28 | 69 | 3,105 | 1,278 | 421 | 46 | 166.7 |
| 8 | 792 | 28 | 69 | 3,147 | 1,295 | 421 | 46 | 148.0 |

The step per lap falls from 61 geometries to 5, the same pose cache. Textures and programs do not move. During the replay, geometries fall from 1,265 to 1,030 when the durian passes 76 m and the street detail is released, so disposal reaches the GPU.

The ledger in `census.ts` follows what a WebGL renderer would upload: Three r180 keeps a vertex array and its attribute arrays for every geometry it has drawn until that geometry dispatches `dispose`. In the travel runs and the offshore roll nothing drawn was collected without it. The roll to the win dropped 23 landmark souvenirs (2.7 MB, built at `src/landmarks.ts:138`) when the cargo limit evicted them. With WebGL those meshes are packed into the cargo sheet and never drawn on their own, so this costs nothing there; the canvas fallback has no GPU copy to leak.

## A long roll and its save stay bounded

| Run | JS heap MB | Peak roll save | Written to storage | Strokes in the trail | Result |
|---|---|---:|---:|---:|---|
| `roll 600 win` | 216 at 20 s, 258 at the win | 231,555 characters | 11.0 M characters in 380 s | 836 | Win at 380 s, 111,481 pickups |
| `roll 600 orbit` | 216.6 at 20 s, 251.3 at 300 s, 252.4 at 600 s | 136,941 characters | 10.8 M characters in 600 s | 1,671 | Offshore from 240 s, 19,321 pickups |

The largest save is 4.4% of the 5 MiB a browser allows an origin. At its peak the save holds 108,043 characters of collected IDs, 59,510 of finds, 27,521 of cargo, 21,646 of packed buildings and 14,169 of trail. Storage holds a fixed set of keys: the two rolls, the guide, keepsakes, settings, three ghosts and one flag per day trip. `test.ts` fails on any other key.

Offshore the trail gains about 178 strokes a minute while the durian circles (892 between 300 s and 600 s), which adds about 3,000 characters a minute to the save. A stroke is only recorded when it darkens a cell of the map mask, so the total is limited by the map, not by time. The reader keeps the last 24,000 strokes and 2,500 finds; the writer has no limit. Neither came near in these runs (1,671 strokes offshore, about 450 finds at the win), so I left the writer alone.

## Day trips reload the page

Leaving for a trip, returning and restarting all call `location.replace` or `location.reload`, so nothing in memory survives a trip; only storage does. Inside a trip, 200 s of rolling and turning held every count level:

| Trip | JS heap MB at 20, 120, 200 s | Geometries at 20, 120, 200 s | Dropped without `dispose` |
|---|---|---|---:|
| `mandai-wings` | 45.7, 45.1, 45.2 | 183, 183, 183 | 0 |
| `supertrees` | 48.7, 47.9, 48.0 | 188, 188, 188 | 0 |
| `skyville` | 49.1, 48.5, 48.6 | 283, 283, 283 | 0 |
| `container-port` | 48.8, 48.1, 48.3 | 183, 183, 183 | 0 |
| `seletar` | 46.8, 46.1, 46.3 | 192, 192, 192 | 0 |
| `river-run` | 54.1, 53.8, 54.0 | 580, 595, 595 | 0 |
| `kallang-wave` | 49.2, 48.9, 48.9 | 176, 176, 176 | 0 |
| `southern-ferry` | 48.7, 48.2, 48.3 | 189, 189, 189 | 0 |
| `jewel-interior` | 48.1, 47.4, 47.5 | 290, 290, 290 | 0 |
| `orchard-underground` | 236.3, 235.1, 240.5 | 964, 964, 1,518 | 0 |
| `little-india` | 262.4, 261.4, 261.6 | 987, 1,036, 1,039 | 0 |
| `junction-rally` | 202.3, 203.3, 203.5 | 955, 1,103, 1,168 | 0 |
| `trick-lines` | 238.7, 246.6, 247.2 | 907, 1,014, 1,043 | 0 |
| `kopi-lab` | 220.5, 222.2, 222.5 | 1,249, 1,441, 1,457 | 0 |
| `soundwalk` | 217.3, 221.4, 221.5 | 1,172, 1,368, 1,370 | 0 |

The last six run on the island map and load more street as the durian rolls away from the start, which is the rise in their geometry counts; their heaps stay within 9 MB. Orchard Underground also shows the find rail leak (343, 359, 373 live elements in its last three samples).

## Bounded costs I left alone

- `Game.names` keeps a name for every building whose tile has been loaded and `IslandMap.trim` does not remove them. Visiting all 279 tiles gives 129,861 entries and 3.1 MB. A building swept up after its tile was evicted still takes its name from this map, so trimming it would rename pickups.
- `saves.ts` keeps a second in-memory copy of every value it writes. That is the size of storage once, at most 0.26 MB here.
- The tile cache holds up to 12 tiles before it trims by distance; a tile's parsed data costs 0.4 MB of heap on average and 2.2 MB at most.
- `main.ts` rewrites `sgGuide` on every autosave whether or not it changed. That is write volume, not memory.

## What this does not cover

No phone, no real GPU and no GPU byte counts: Chromium ran on SwiftShader, and the counts are objects, not megabytes. The Node runs use the canvas renderer's scene with rasterising replaced by a census, so WebGL-only code (the cargo sheet, shader textures, context loss) is covered only by the Chromium runs. Each cell is one run. The trips were held for 200 s without playing them to the end. The two Chromium replays were stopped at 2:37 and 2:42 on the replay clock, before the win: SwiftShader needed 25 minutes to get that far. Not repeated here, as agreed: Mandai and the ferry skipping `releaseBuffers` on context loss, and the phone-mile disposal listeners.

## Replay

Use Node 24 or later and install dependencies with `npm ci`. The harness enables `gc` itself.

`npm run test-heap-check` passes `--expect-fix`. The plain test also requires four visible cards and fewer than 20 extra live elements after 400 finds. It measures retained elements directly, so a rewrite of the HUD can pass without preserving a particular line of code. For a deliberately leaky fixture only, `node --import tsx tools/swarm/heap-check/test.ts --report-leak` requires at least 1,800 retained elements. The strict flag takes precedence.

```sh
D=tools/swarm/heap-check
npm run test-heap-check

node --import tsx $D/soak.ts /tmp/travel.json travel 10 8 60
node --import tsx $D/soak.ts /tmp/wide.json travel 4 26 45
node --import tsx $D/soak.ts /tmp/win.json roll 600 win
node --import tsx $D/soak.ts /tmp/orbit.json roll 600 orbit
node --import tsx $D/soak.ts /tmp/menus.json menus 30
node --import tsx $D/soak.ts /tmp/trip.json trip river-run 200

npx vite build && npx vite preview --port 4189 --strictPort
node $D/browser.mjs /tmp/gl-travel.json http://localhost:4189/ 8 8          # agent-browser and Chromium
node $D/browser.mjs /tmp/gl-watch.json http://localhost:4189/ 40 0 watch
```

Measured on a Linux x64 orb with 4 vCPUs and 8 GB, Node 26.15.1, Chromium through agent-browser, Three r180. Base `72a340aee4ffc42cc30f81b549a27c3d0de8803b`. The patch and `test.ts` were also run against `origin/main` at `846542f`: the leak reproduces there and the patch fixes it.
