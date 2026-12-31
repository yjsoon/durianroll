# Peel back Singapore

From `swarm/peel-island` (base `b31313fdf417ad17cd405dda7c35424e714dd0e5`) with Node 24, run from the repository root:

```sh
git apply --check tools/swarm/peel-island/integrate.patch
git apply tools/swarm/peel-island/integrate.patch
npm ci
npm run build
node --import tsx tools/swarm/peel-island/test.ts .amp/in/orb-backup/peel
node --import tsx tools/swarm/peel-island/bench.ts .amp/in/orb-backup/bench
node --import tsx capture.ts --full --measure --out .amp/in/orb-backup/full --frames 110,136,151,159,168,180,194,208 --end 330 --step 5
node --import tsx ui-test.ts onCourse
npm run local
```

Watch `/?watch=full` or play `/` normally. After Marina Bay Sands, head west instead of following the compass. Cross the port, turn north into the catchment and look back for the gaps between estates. Expressways stay in place. Or try Pulau Tekukor, collect the two Sisters and return when large enough.

## Integration and lifetime

* `src/aerial.ts`: `IslandMap` still builds `AerialCity` from the canopy worker. Keep the estate styles individually, plus one other substantial roof per 160 m cell, excluding dedicated models. Reuse the original buffers. Above 46 m, `Peel.sync` reads new inventory IDs and saved circular strokes before filling the active window, or compacts only the affected slots on cache hits. Index the active crown set again across 385 m or on inventory reset. Swap shadows with their blocks. Never infer a building pickup from ground colour.
* `routes.ts` builds one indexed chart mesh from `game.express` on first sea entry. It stays with the city, hidden on exit. `src/harbour-view.ts` scales the existing quay crane, dock gantry and large ship silhouettes at sea, using the same IDs and visibility checks. No additional tick, listener, texture, map file, save field or permanent ID. The map owns all resources. See [sources and approximations](SOURCES.md).

## Replay and cost

The 86 m southbound roll near Bukit Merah caught three collected anchors still visible before the 91 m trail started. With the ledger fix, three matched and none remained at 20, 30 or 60 Hz. The 1,600 m westbound route checks 25,423 unique pickups, including 1,422 previously visible skyline IDs, and reads the same version 4 payload from both save keys. Each numbered view shows the same location `before`, `cut`, on `return` from the east and after `reload` in a fresh world. The survey cameras omit the player and use a fixed harbour time. `portrait-*` uses the ordinary player camera at 360 × 640. Only threshold and lifecycle fixtures set boundary states.

Run `bench.ts` before and after applying the patch. It replays identical input at 640 × 360, 30 Hz. Cold and warm mean first and second world in one Node process. The route measures 270 simulation updates, 265 non-raster view updates and six Lite frames per pass. Lite counts mesh visits per instance, not hardware draw calls. Read the last trace entry for the visible mesh count. No hardware GPU timing is inferred.

The chart adds one mesh, 11,682 triangles and 273,708 buffer bytes. Reverse indices, slot lists and cleared flags use at most 772,252 typed-array bytes on this map, plus JS lists proportional to the active canopy. No growth per pickup. The detour peaked at 163,788 pending bytes on incremental frames and 4,969,224 on a window rebuild (up to 31 ranges per attribute; simulated consumption, not measured GPU transfer). Twenty sea/hidden/town/sea cycles reused the same four meshes, geometries and materials with no clock advance.
