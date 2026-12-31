# The last carriage

Start with `/?pace=free` on the ordinary island. For a repeatable chase open
`/?pace=free&at=1.2982038,103.8031658&heading=133&d=96` and hold W as soon as the view appears.
Follow the gold chevron southeast towards Queenstown. Keep rolling to strip the train,
or turn alongside it to pick a different car. A shared location is a fresh outing;
use an ordinary street or market roll for autosave. A cab needs 95.32 m, a middle car 91.2 m.

## Reproduce on Node 24

From a clean checkout of `swarm/mrt-snake` based on `b31313fdf417ad17cd405dda7c35424e714dd0e5`:

```sh
git apply --check tools/swarm/mrt-snake/integrate.patch
git apply tools/swarm/mrt-snake/integrate.patch
npm ci && npm run build
mkdir -p .amp/in/artifacts
node --import tsx tools/swarm/mrt-snake/test.ts .amp/in/artifacts
node --import tsx tools/swarm/mrt-snake/bench.ts .amp/in/artifacts
npm test && npm run test-trips
npm run test-rail && npm run test-angles && npm run test-pile && npm run test-visibility
node --import tsx ui-test.ts controls && node --import tsx ui-test.ts shared
```

Omit the output folder to skip writing PNGs. `chase`, `west`, `deck` and `watch` are game frames;
`cab` and `curve` are rail-only inspection cameras and `pile` looks directly at the two retained cars at 5 s.
The fixed watch camera is at (−5510, −1088), 231°, pitch −0.44. Watch the Pasir Ris set arrive,
stand at Queenstown at 21–26 s and leave by 32 s. The same tail reaches Redhill by 109 s.

The base game already ran six-car sets, switched cabs at terminals and saved individual `mC:` IDs.
But it checked horizontal distance even when the durian was above the roof. The 35 m regression
fixture caught the cab without contact. On the real 30 Hz run the first pickup moved from 2.48 s
to 3.19 s; the last landed in the inventory at 4.76 s. The first marker disappeared behind the fruit,
so it now clears the rind and tilts towards the chase camera.

The input test collects 5→0 at 20 (360 × 640 emulation), 30 and 60 Hz. It checks braking against an
untouched timetable, two attached cars and both save readers. A 21 s wait before rolling west from
(−4490, −575) catches four cars instead. North from (−4790, −601), 4 m clears both decks; at 12 m
reverse after 3 s, then steer right at 4 s. Separate fixtures exercise a grazing sweep, camera cut,
Tanah Merah reversal and 20 unloads during a stop. No route changes position or awards a pickup.

## Integration order

1. `src/mrt-data.ts` uses the original plan-distance array and IDs. `rail.ts` samples ±7.58 m at
   the existing bogies across span boundaries. The chord sets position, yaw and grade; the last active
   car in the current direction gets the marker. Prior poses live in a weak map keyed by car.
2. `src/game.ts` passes pre-step X/Z into street contacts. `rollUp` sweeps the sphere in coach space,
   checks the tail first, and delegates small collisions and legal pickups to the game. A 0.24 s spacing
   applies per train. A three-second brake pulse uses street time, so pause freezes it. Reload keeps
   taken IDs and normal pile limits, but drops the transient brake and spacing. No IDs or save keys added.
3. `src/mrt-art.ts` closes exposed ends and carries the bands over the doors. `src/mrt.ts` draws
   `coach.ts` joints only between present neighbours and reuses the station sign cleanup and camera cuts.
   Near cabs show the current destination. The gold pointer is for eligible tails within 400 m below
   200 m diameter. Batches are reused, with no extra clock, data fetch, or new dependency.
4. `src/guide.ts` lets successive carriage pickups refresh the same ticker. `src/hud.ts` puts
   progress in its caption because a separate toast sat behind the pickup banner in portrait.

## Fixed-camera cost

Node 24.24, Lite CPU renderer, Linux orb, two Xeon 2.60 GHz vCPUs, 3.8 GiB. Run `bench.ts` in a fresh
process before and after applying the patch. Both use 640 × 360, 30 Hz, no movement for 32 s.
Load is route setup including local map reads, first and second runs in one process, not browser TTI.
Warm CPU times in ms are p50 / p95; the first second is excluded from update and view.

| Metric | Base | Integrated |
| --- | ---: | ---: |
| Cold / warm load (ms) | 2201 / 1542 | 2291 / 1588 |
| Simulation (930) | 0.391 / 0.632 | 0.396 / 0.708 |
| Scene update without raster (914) | 0.666 / 1.070 | 0.729 / 1.267 |
| Lite raster (16) | 29.681 / 74.315 | 30.425 / 81.370 |
| Mean Lite mesh calls / triangles | 444.7 / 119693 | 449.8 / 120037 |
| Compressed map bytes | 11132814 | 11132814 |
| Visible textures at 32 s | 7 | 8 |

One 256 × 48 RGBA canvas per near cab costs 49,152 bytes before mips. At 23 s the rail root held
12 → 15 children (1 → 3 signs). Away at (0, 16000) it retained 11 → 12 inactive batches, zero signs,
unchanged from cycle 1 to 20. GPU time and physical phone performance were not measured.

## Sources, accessed 31 December 2026

[LTA East-West Line](https://www.lta.gov.sg/content/ltagov/en/getting_around/public_transport/rail_network/east_west_line.html)
and [Redhill station](https://landtransportguru.net/redhill-station/) corroborate EW18–EW19 and directions.
[R151](https://landtransportguru.net/train-r151/) informed the six-car, four-door treatment. Factual
references only, no reproduced images or logos. Original illustrations use the game's mixed liveries;
the timetable, brake, pin and condensed displays are fictional.

The existing alignment comes from [Singapore's MRT in 3D by Satvik Sinha and contributors](https://github.com/satviksinha/sg-mrt),
not a fresh LTA survey. Keep [MRT.txt](../../../public/map/MRT.txt) and its upstream notices:
© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
Contains information from [LTA MRT Station Exit](https://data.gov.sg/datasets/d_b39d3a0871985372d7e1637193335da5/view)
accessed on 24 December 2026 from data.gov.sg, made available under the terms of the
[Singapore Open Data Licence version 1.0](https://data.gov.sg/open-data-licence).
No new data pack. `public/map/mrt.py` reproduces the original network. Divide stored decimetres by ten;
`src/location.ts` uses X east = (lon − 103.856) × 111291.6, Z south = (1.285 − lat) × 110574.6, Y up.
