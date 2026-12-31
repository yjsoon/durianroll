# City gaps

From 63 m to 240 m, a durian in a housing estate now finds roofs to sweep along the covered linkways. Each is the game's existing 4.8 m Covered walkway. There are 14,008 of them in 3,762 rows, standing where the Land Transport Authority surveyed a linkway. Below 63 m nothing changes.

## The gap

Review #76 reported the pickup list within 150 m falling from 1,878 to 0, and a 13 s wait at mid-size. Its route is not in the repository, so `survey.ts` and `towns.ts` measure the same thing at twelve town centres on base 6573e74.

The street list thins twice. At 63 m the pavement furniture stops, and at 150 m `Game.refresh` returns an empty list. From 150 m until buildings a quarter of the durian's width become common, near 300 m, a roll through an estate collects almost nothing. Summed over the twelve centres, the loose pickups within 150 m of a standing durian were:

| Durian | Before | After | Of which roofs | Centres with none, before → after |
| ---: | ---: | ---: | ---: | --- |
| 5 to 62 m | 594 to 4,121 | same | 0 | 0 → 0 |
| 64 m | 1,416 | 1,610 | 194 | 0 → 0 |
| 100 m | 900 | 1,094 | 194 | 0 → 0 |
| 149 m | 815 | 1,009 | 194 | 0 → 0 |
| 151 m | 0 | 194 | 194 | 12 → 2 |
| 200 m | 0 | 194 | 194 | 12 → 2 |
| 239 m | 0 | 194 | 194 | 12 → 2 |
| 241 m | 0 | 0 | 0 | 12 → 12 |

Hougang Central and Jurong East stay empty: no kept row lies within 150 m of those two points.

## What it does

`src/swarm/city-gaps/index.ts` decodes `bays.json`, six bytes a row, into ordinary kind 38 items at their usual 4.8 m. `CityGaps.around` offers them from 63 m, which is the size where `Pavements.around` stops, to 240 m, which is where the map already stops drawing anything under 2% of the diameter. A durian of 63 m takes a 4.8 m bay on contact, so a roof is never an obstacle. An earlier version offered them at every size, and a row turned out to be a solid wall to a 3 to 4.5 m durian. That is why they wait for 63 m.

`integrate.patch` touches two shared files: 8 lines added, 3 removed.

* `src/pavements.ts`: `Pavements` owns one `CityGaps`, and `around` appends its bays to the list it already returns.
* `src/game.ts`: at 150 m and above, `refresh` returns the bays instead of an empty list, and the contact loop runs for bays only. A list left over from below 150 m is still ignored, as before.

No new kind, name, model, texture, sound, save field, input or setting. Bay IDs are `city-gaps/<tile>/<x>.<z>/<n>` from the stored integers, so they are the same in every browser and survive a rebuild of the pack. The compass can now suggest a row of roofs between 150 and 240 m when nothing is banked; before, it could only suggest a building.

## Provenance

The outlines are the `link` layer of `public/map/streets/*.bin`: covered linkways from the LTA DataMall street survey of September 2026, Singapore Open Data Licence, as projected and tiled by Fly Around SG. The full credit is in [streets/CREDITS.txt](../../../public/map/streets/CREDITS.txt) and the layer is described in [streets/README.txt](../../../public/map/streets/README.txt). Clearance also reads the OpenStreetMap-derived roads, buildings, lamps, trees and signs in `public/map/*.bin` (ODbL 1.0, [CREDITS.txt](../../../public/map/CREDITS.txt)). `bays.json` is a derived database of both and carries the same terms. Nothing was downloaded for this work.

`build.ts` is the generator, and `derive.ts` proposes the bays. Of 7,183 outlines (229 km), it proposes 35,394 bays along sides 2 to 6 m apart and keeps 14,008 (67 km):

* 14,076 are dropped for touching asphalt, a road centreline, a kerb, a rail, a crossing, a building, a bus shelter, water, or a lamp, tree, sign or bollard.
* 3,138 are dropped because 16 or more lamps, trees, signs and bus stops already stand within 45 m.
* 4,172 are dropped as lone bays. A row is two or more.

The roof is the existing stylised model, narrower and lower than a real linkway. Positions are surveyed; the bay spacing, the single size and the choice of rows are the game's.

## Cost

* Download: `bays.json` is 31,309 bytes, 22,749 gzipped, in the main bundle. The code is 1,670 bytes gzipped.
* Memory: a tile's bays become items when the durian's reach first touches the tile, and are dropped once it is more than two tiles away. Twenty passes over all 104 tiles held at most 1,405 items. Nothing is held below 63 m or above 240 m.
* Frame: no timer, no per-frame work. `around` runs when the map refreshes the list: 1.5 ms the first time it decodes a tile, 0.015 ms a call after that. Standing at each bay of the busiest tile (2_-6, around Sengkang, 658 bays) with a 200 m durian, the most it listed was 351. Roofs share the instanced mesh the game already makes for kind 38.
* The scripted main route (`ride.ts`, 60 Hz, Node 26.15.1 on a Linux orb, no rasterising) reaches Marina Bay Sands at 121.42 s and 1,439.33 m with the roofs off and on. It takes 29 bays on the way: 4,700 → 4,729 pickups. At the unhurried pace: 217.87 s and 1,387.01 m both ways, 5,065 → 5,142. Update times in these runs moved by less than their run-to-run noise on a shared machine, so they are not reported as a result.

## Verification

```sh
npm ci
node --import tsx tools/swarm/city-gaps/test.ts          # pack and index only
git apply tools/swarm/city-gaps/integrate.patch
node --import tsx tools/swarm/city-gaps/test.ts          # everything, about a minute
```

The test reads only repository files. With the patch applied it checks:

* `bays.json` is byte for byte what `build.ts` makes, and every decoded bay lies within 30 cm of a proposed bay on a surveyed outline, passes the clearance rules again at its rounded position, and has a unique ID and no neighbour within 3.3 m;
* a real `Game` holding forward across a row is neither bumped nor offered a bay at 1.6, 3, 5.3, 19.2 and 62.5 m, takes the row without a bump at 63, 100, 149, 151, 200 and 239 m, and is offered nothing at 241 m;
* the table above, from the lists the real map and game build, with every other pickup and building count unchanged;
* two 30 s rolls of a 120 m durian circling Punggol and Bedok Central with real controls, roofs off, on, and on again: identical repeats, no stalls, and more pickups between 150 and 240 m.

`towns.ts` runs that roll at all twelve centres. Between 150 and 240 m:

| Centre | Pickups, before → after | Of which roofs | Longest wait |
| --- | ---: | ---: | ---: |
| Tiong Bahru | 43 → 53 | 10 | 5.27 → 4.29 s |
| Toa Payoh Central | 75 → 95 | 20 | 1.77 → 1.77 s |
| Ang Mo Kio Central | 40 → 71 | 31 | 2.69 → 2.63 s |
| Bishan | 316 → 337 | 21 | 1.89 → 1.89 s |
| Bedok Central | 67 → 110 | 43 | 2.81 → 2.81 s |
| Tampines Central | 33 → 83 | 49 | 6.72 → 6.69 s |
| Hougang Central | 165 → 219 | 54 | 3.69 → 3.69 s |
| Punggol | 83 → 200 | 112 | 2.84 → 0.64 s |
| Yishun Central | 38 → 76 | 38 | 2.32 → 2.32 s |
| Woodlands Central | 86 → 100 | 14 | 2.98 → 2.98 s |
| Jurong East | 15 → 21 | 6 | 7.66 → 7.66 s |
| Clementi | 43 → 111 | 70 | 10.33 → 7.36 s |
| All twelve | 1,004 → 1,476 | 468 | |

Not verified: no browser, WebGL, phone or frame-rate measurement, and no rendered frame was inspected, so how the rows look from above is untested. Pickups in that band rose by 47%, but the longest wait shortened at only three centres (Clementi, Punggol, Tiong Bahru) and stayed above 6 s at Tampines, Jurong East and Clementi: where a route crosses a park, a wide road or an industrial block there is no linkway to roof. No roll stalled. `npm test` and `npm run build` pass with the patch applied.

## Risks

* Pop-in: every roof in view appears together as the durian passes 63 m, in the same band where pavement furniture and the street paint leave.
* Each bay is small for the durian that takes it: 0.6% of the diameter in growth at 63 m and 0.1% at 150 m, and it scores points only below 160 m. They fill the count and the streak more than the growth.
* The 150 m edit is in `Game.step` and `Game.refresh`, which every mode shares.
