# Snack trails

Twenty ordinary pickups fill seven gaps on the walks between Tiong Bahru and Outram. Roll east from Tiong Bahru Market, using the footpaths beside Tiong Bahru Road and Outram Road. Keep the durian on the pavement behind the rail, and look for little runs of curry puffs, pandan waffles, kopi peng, bandung and sugarcane juice. All five fit a 60 cm durian. There is no new mode, prompt or HUD.

To try the longest run directly, open the integrated game at `/?at=1.2826169,103.8370789&heading=302.04&d=0.6` and hold **Up** or **W** (push the stick forward on touch). This is the game's existing location link; the snacks also appear in an ordinary roll.

## What changed

The survey checks the LTA footpath lines between x = −2700 and −1730, z = −120 and 530 in the game grid. A gap is a continuous run of 1 m centreline samples on the same mapped line with no starter-size pickup within 2 m. The scan includes streamed crumbs, stock, and nearby generated fixtures, including arrival and roadside props. It splits runs at unsafe samples and never projects a footpath across a junction. Placement checks the actual rendered road widths and surveyed asphalt, plus crossings, kerbs, rails, buildings, water and fixed props. It also reserves at least 10 m either side of the scripted driving waypoints joined as a line. Two candidates in an early scan stalled against existing bikes; the final ranking excludes those obstructions.

The **longest gap fell from 18 m to 5 m** in that survey. All seven gaps of at least 6 m are gone. Each pickup sits within 15 cm of its mapped centreline (plus rounding), with a 50 cm clearance check against the exclusions. In the game, the snacks use existing pavement item art, physics, collection IDs, and cell lifetime. No routes, traffic or scoring rules change.

## Reproduce

From the repository root at the expedition branch, with `npm ci` complete:

```sh
node --import tsx tools/swarm/snack-trails/test.ts
node --import tsx tools/swarm/snack-trails/play.ts before .amp/in/artifacts/snack-trails 3
git apply tools/swarm/snack-trails/integrate.patch
node --import tsx tools/swarm/snack-trails/play.ts after .amp/in/artifacts/snack-trails 3
npm run build
npm test
git apply -R tools/swarm/snack-trails/integrate.patch
```

`play.ts` runs the same seven paths at 30 Hz with a fresh game and real map, collision, pickup and rendering code. The baseline collected **0** items on every path. With the patch it collected **5, 3, 3, 3, 2, 2 and 2**, respectively, on every pass. All 42 rolls finished without a stall. [Recorded evidence](evidence.json) contains the per-path pickup IDs, timings and map reads. The branch does not alter shared files; the one registration hook is in the patch.

Chromium also picked up the first curry puff from the location link and showed it in the regular Finds panel. The existing main-route regression reported the same 124.20 s to Marina Bay Sands and zero jams before and after.

## Phone budget

No new assets, requests, timers, or frame loop. Budget: **≤1 KiB gzip** for the placement module source, **≤20** additional item instances even with both tiles resident, and **≤1 ms** increase in the median paired per-route p95 for either update or view. Registration uses the existing pavement cells, which instantiate nearby items lazily, cull them by size, and retire them on tile eviction. The Lite route benchmark is a CPU proxy on the Linux orb, not a frame-rate measurement on a phone.

Measured: **861 bytes gzip** (`gzip -c`), identical map bytes in all 21 pairs, and median paired p95 differences of **−0.056 ms** for update and **+0.237 ms** for view.

## Sources

- [Street survey credits](../../../public/map/streets/CREDITS.txt): LTA DataMall under the Singapore Open Data Licence and OpenStreetMap contributors under ODbL 1.0, as assembled by the game from Fly Around SG.
- [Map credits](../../../public/map/CREDITS.txt), [grounds credits](../../../public/map/GROUNDS.txt) and [crumb credits](../../../public/map/CRUMBS.txt): the existing road, fixture and pickup layers used to measure and clear the placements.
- All edible props come from Durian Roll. Positions are fictional and do not describe real litter, vendors or opening hours.
