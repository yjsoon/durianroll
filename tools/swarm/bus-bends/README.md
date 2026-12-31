# Buses that hold the bend

Apply `git apply tools/swarm/bus-bends/integrate.patch` once on this branch, then `npm ci` and `npm run local` (Node 24). Base: `b31313fdf417ad17cd405dda7c35424e714dd0e5`.

Open `/?bus=33&stop=10141`. Watch the left doors, turn left with Q as the bus passes, then hold W + Shift from about 12 seconds. Ease off when the brake lamps light. On touch, turn with the right thumb and push the left stick all the way. Or circle back for small finds and catch up at the next stop. The same bus runs in ordinary play. Use `/?bus=33&stop=10149` for Bedok via Outram or `/?bus=123&stop=10141` for a double-decker turning left at Lower Delta. These are local loops, not live timetables.

## What changed

The original westbound 33 pulled 67 m ahead by 17 s in a boosted roll and retired 311 m beyond Blk 18, before the next berth at 429 m. The first longer run cut across the splitter island: the lane join mistook the bay's 7 m offset for a junction. Letting the surveyed pocket finish before blending cut peak 20 Hz yaw steps from 1.05° to 0.50°. The tyre trace also exposed a 55 mm hop as the bus crossed a market floor band. Soundwalk missed a timed door cue on the longer loop, so it keeps the local timetable.

Patch order and ownership:

1. `map.ts` supplies a late Soundwalk check. `traffic.ts` indexes onward cells and calls `through` after service selection, before constructing each local course. `src/swarm/bus-bends/index.ts` joins only matching directed edge suffixes/prefixes of one relation, checks destinations and uses measured bay offsets. Missing data keeps the original course. The three extended services use a fictional 3.65 m/s cruise and existing 3.6 s dwell.
2. `bus-path.ts` samples the extended lane, holds the kerb and caches unwrapped headings by chainage. Each chord constrains the drive axle to roll along the mean heading. No per-frame steering history, extra clocks or actor IDs. `actors.ts` keeps surface buses on the road plane. The original queue, door, passenger, camera occlusion, pickup and end-fade logic still run.
3. `bus-body.ts` uses the existing destination lettering at the rear and calls `trim.ts` for contrasting sills, brake lights and boarding rails. Far meshes retain the same extents including mirrors. Geometry and courses leave with existing model and street caches. No textures, persistent allocations, data files or save changes.

## Offline replay

```sh
T=tools/swarm/bus-bends
node --import tsx "$T/test.ts"
node --import tsx "$T/follow.ts" 33 10141 evidence/west 20
node --import tsx "$T/follow.ts" 33 10141 evidence/fast 60
node --import tsx "$T/follow.ts" 33 10149 evidence/east 30
node --import tsx "$T/follow.ts" 123 10141 evidence/deck 20
node --import tsx "$T/ride.ts" evidence/fixed
```

`test.ts` includes the full westbound chase. `follow.ts` starts a 1.15 m fruit at the link pose, sets only the initial stop clock and drives turn, forward, reverse and boost through `tools/play-route`. PNG names are seconds; `trace.json` records pose, instance visibility, scale, left/right tyre height, queue, eligibility and range. Visibility means a submitted actor, not an unobstructed screen pixel. Trees can pass in front of the camera. For the bend compare east 52/55/60/65 and deck 235/240/245. The separate contact fixture rolls towards the waiting 33 from outside reach: 47.99 m misses, 48 m collects via `Game.step`.

| Actor and calls | Hz | Seconds | Largest yaw step | Max separation |
| --- | ---: | ---: | ---: | ---: |
| car5862/0 · 33 · 10141 → 10151 → 10161 → 10171 | 20 / 60 | 308.15 / 308.12 | 0.504° / 0.168° | 21.52 m |
| car5859/0 · 33 · 10149 → 06049 → 06029 | 30 | 263.50 | 0.287° | 20.35 m |
| car5862/0 · 123 · 10141 → 10151 → 10161 → 10379 → 10369 | 20 | 421.80 | 0.504° | 21.36 m |

All runs held full coverage and 12× scale. Tyre contact Y ranged from 14.4 to 63.6 mm during kneeling. Reversing for 1.2 s on the Bedok run widened the gap to 17.5 m at 14 s; boosting recovered to 11.7 m by 30 s with 14 pickups over the run. Service 123 slowed below 0.5 m/s for 141 queued frames before continuing. The final 21 m fade begins 154 m beyond the last 33 berth and 69.53 m beyond 123's last berth at the edge of mapped coverage. Separate time seeks, including a half-second skip and opposite cameras, repeat 20 cycles per route: one active body, zero after retirement, six actor-root children retained after both first and last exit. No GPU memory claim.

## Fixed views · Lite CPU, no hardware GPU

Copy only `ride.ts` to the same path on base. Run it on each checkout in a fresh Node 24.24 process, twice internally, with the same 800 × 450 viewport, two stationary views linked by a Q turn, 17 s at 30 Hz. Linux orb, two Xeon 2.60 GHz vCPUs, 3.8 GiB. First load includes scene setup and map reads, not an OS cache flush. Warm timings below are milliseconds, p50 / p95 after the first second.

| Build | First / repeat load | Updates (480) | View, no raster (474) | Lite raster (6) | Boarding frame 114: calls / triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Base | 2412 / 1375 | 0.446 / 0.725 | 0.792 / 1.147 | 67.96 / 90.19 | 413 / 172,102 |
| Patched | 2302 / 1529 | 0.451 / 0.623 | 0.896 / 1.245 | 70.63 / 99.02 | 413 / 172,260 |

Both read 10,253,544 map bytes and had an estimated 69,868,064 visible texture bytes at frame 114 (RGBA8, no mipmaps). Peak across six submissions: 441 calls on each, 240,372 → 240,484 triangles. Warm view p95 rose 0.098 ms in this pair. Raster p95 is the slowest of six, not a frame-rate prediction. Loads and timing vary between processes.

## Sources and scale · accessed 31 December 2026

- Map © OpenStreetMap contributors, [ODbL 1.0](https://www.openstreetmap.org/copyright). Stop codes and services © Land Transport Authority of Singapore via [SG Bus Data](https://data.busrouter.sg/v1/services.min.json), [DataMall terms](https://datamall.lta.gov.sg/content/datamall/en/term-of-use.html). Contains information from LTA Bus Stop (October 2026), via [data.gov.sg](https://data.gov.sg/datasets/d_3f172c6feb3f4f92a2f47d93eed2908a/view), [Singapore Open Data Licence 1.0](https://data.gov.sg/open-data-licence). See `public/map/{BUS_TURNS,TRANSPORT,CREDITS}.txt` and `tools/swarm/bus-check/service33.json`. The deterministic runtime join uses existing `life.bin` and `turns.bin`, converting decimetres to metres east/south of 103.856° E, 1.285° N as in `src/location.ts`. No new map export.
- [33](https://landtransportguru.net/bus33/) and [123](https://landtransportguru.net/bus123/) agree with these stop sequences. Keep the game's single-deck 33 and double-deck 123. [LTA's rear displays](https://www.lta.gov.sg/content/ltagov/en/newsroom/2026/11/news-releases/more-electric-buses-from-end-2026.html) inspired the illustrated fleet-wide destination panels. No claim that every bus has this equipment. References only, no copied art or text.
- [LTA interchange criteria §§1.2.2 and 1.2.4](https://www.lta.gov.sg/content/dam/ltagov/industry_innovations/industry_matters/development_construction_resources/pdf/TransportInfrastructure/IDC_revA1_2023/IDC_VOLD1_BusInterchangeRequirements_RevA1.pdf) cover standard buses up to 12.5 m and use 15 km/h in swept-path analysis. Here: 12 m body, 12.149 m with fittings, 2.54 m collision width, 13.14 km/h nominal. At Lower Delta the 123 drive axle cuts 0.87 m inside the front track and the outer nose sweeps 3.02 m from the rear track (nearest sampled traces at 0.1 m intervals). These are game measurements, not surveyed tyre paths or certification of the interchange's 600 mm mirror clearance on public roads.
