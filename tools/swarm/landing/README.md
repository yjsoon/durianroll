# Landing

A start that is known before the map loads now waits for its own street tile. Little India no longer downloads the two Tiong Bahru market tiles first. The direct start is wired into the map and entry point on main.

## Provenance

Base `393f45c672927f6fa18b41a82d8a9c506a6693f1`, branch `swarm/landing`. Review #97 found that `IslandMap.init` always awaits tiles `-2_0` and `-2_-1`, and `launch` only then jumps to Tekka on `-1_-2`. All code here is original. No new asset, package or data file.

## Implementation

- [`src/swarm/landing/index.ts`](../../../src/swarm/landing/index.ts) exports `direct(here, chunks)`. It returns the arrival and its tile key when the start is finite, under 56 m, on an existing tile and off both home tiles. Otherwise it returns nothing and the first load is unchanged.
- `startStreets(map, diameter, away?)` posts the chosen files after the overview, network and skyline arrive, before the main thread builds the 3D scene. Each initial survey and chunk promise is used once. This preserves the worker’s retry rules, including when it has already resolved a request. A restored roll starts its saved chunk while the canopy settles.
- `IslandMap.init(network, away?, first?)` waits for `away.key` in place of the two home tiles and skips its closing `update(0)`. That paint happens at the market position and would stream the home tiles in the background. `jump()` already paints the arrival.
- `launch` passes `direct(here, data.chunks)` on the ordinary `init` call. At that point `here` is final for Tekka, trick lines, walks, after-school sessions, malls, rows, parks and `?at=` links, and the code always jumps to it next.

The existing tile selection also applies to the market start and saved rolls, Soundwalk and Orchard (both on home tiles), the 196 m port start, any start of 56 m or more, road, postcode, bus and sign starts (resolved after `init`), plane spotting, cable rides and their fallback, the Jewel handoff, and the standalone trips with their own launch. The 56 m limit keeps the direct request to exactly the files `jump()` would ask for, so no start gains a download.

## Original direct arrival measurements

These measurements predate the packed road and skyline files. The current landing test resolves worker requests before scene construction to check that a fast response cannot cause a second download.

`?trip=little-india`, cold cache, first load until the street is idle. Compressed bytes are the `.bin` files on disk. Requests and compressed bytes were measured in both the offline runner and Chrome; the other rows come from the offline runner.

| | Before | After |
| --- | ---: | ---: |
| Map requests | 38 | 30 |
| Compressed | 12,637,982 B | 11,110,768 B |
| JSON parsed | 41.86 MB | 37.01 MB |
| Tile files awaited before the first frame | 16, 3.85 MB | 6, 1.91 MB |
| Scene objects at arrival (offline runner) | 903 | 860 |

Eight files go: `-2_0`, `-2_-1` and their `streets/`, `footways/` and `grounds/` layers, 1,527,214 B compressed and 4,847,626 B of JSON. Review #97 counted ten files (1.93 MB, 5.56 MB). The other two, `habitats/0_0` and `crumbs/0_0`, also cover tile `-1_-1`, which streams in beside Tekka. They are still fetched, but in the background instead of before the first frame. A shared link in Katong, away from that region, drops all ten: 40 → 30 requests, 12.11 → 10.18 MB. Trick lines drops eight: 32 → 24, 10.73 → 9.20 MB.

Offline load time on a two-vCPU orb fell from 1.2–1.5 s to 0.9–1.2 s for Tekka over five paired runs. That reads from local disk, so it shows parse and build cost, not network time.

## Verification

```sh
npm run test-landing
```

The test needs no browser, network or server and takes about 30 s. It checks which starts go direct, then runs the real `IslandMap`, `Game` and `View` from disk in fresh processes for Tekka, trick lines and a Katong link, once with the home load and once direct. For each pair it asserts that the direct run adds no file, reads no home tile, and produces the same arrival pose, item list, visible meshes, ten-second roll and pickups (12 at the Tekka stalls). The test calls `init(network, away)` on the checkout in both cases. Child processes send their results back over IPC to avoid truncating large JSON messages.

With the patch applied: `npm run build`, `npm test`, and the Tekka, trips, load, travel, location, walks, trick-lines, soundwalk, orchard and market suites pass.

Chrome for Testing against both production builds on a local static server that logs requests gave the same counts as the table for `?trip=little-india` and the Katong link, with no added file and no 404. The Tekka objective panel and street rendered the same in both. The plain market start requested the same 28 files, 9,847,342 B, before and after.

Not verified: real network timing, phones, a physical GPU, and each individual walk, mall, row, park and after-school start in a browser. They share the code path tested above. Trees, roofs and relief were never awaited; with a shorter wait they may appear a moment after the first frame on a slow connection, as they already can.
