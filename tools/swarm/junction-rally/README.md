# Junction Rally

Open [Junction Rally](/?trip=junction-rally) on an integrated game host, or choose **Day trips → Junction Rally**. Add `&save=street` to return to a street roll. The standard return is the market slot. The trip starts fresh at 60 cm and has no countdown.

![First choice on the ECP: let MCE pass](../../../public/swarm/junction-rally/junction-rally.webp)

Tap **Start Cruise** or press **X**. Ignore 14B. When the next board says **KPE**, press **Z** or tap the exit panel. Repeat for **PIE**. A second press cancels an armed turn. The live panels repeat the sign and count down the metres, even when a bus hides the gantry. Steer with A/D or the left thumb, boost with Shift, brake with S. Gold hoops guide you to kopi peng, curry puffs and bandung. The usual size, contact and cargo rules apply. Escape pauses; use Tab or Shift+Tab and Enter for Retry or Leave.

| Choice | Payoff | 30 Hz run with boost |
| --- | --- | ---: |
| ECP 14 → KPE 2B | Stamp 60 m down the PIE ramp | 150.62 s |
| Continue to PIE 15A → CTE (City) | Triple crown, still one stamp | 247.83 s |
| Take 14B too early → MCE 3 | Marina Coastal Drive rescue | 123.62 s |
| Miss both ECP turns → 15 with ≥6 snacks | Rochor Road rescue | 70.94 s |

Miss 2B and look for Upper Paya Lebar Road (5). Pass Marina Coastal Drive and try Shenton Way (1). Unrelated forks, abandoning the road or missing the final chance end the challenge. Keep rolling or retry. A large saved durian returns outside the trip: the game does not squeeze giants into tunnels.

## Reproduce from the team branch

Use Node 24 at the repository root. Shared edits, including the menu copy of the WebP, live only in `integrate.patch`. No new kinds or dependencies. The existing road lookup lands 230 m before ECP 14B. The rally loads on demand and hooks into the normal physics substeps and road rendering.

```sh
BASE=3e3f56aa45cc2d679c3250e54584e0625a5a3c44
node tools/expeditions/preflight.mjs junction-rally "$BASE"
git apply --check tools/swarm/junction-rally/integrate.patch
git apply tools/swarm/junction-rally/integrate.patch
npm ci
npm run build
npm run test-expressways
npm run test-motorways
node --import tsx ui-test.ts dayTrips
node --import tsx ui-test.ts cruise
node --import tsx tools/swarm/junction-rally/test.ts
node --import tsx tools/swarm/junction-rally/drive.ts ../frames
npm run local
```

The driver accepts scenario names after the output directory: `base opening clean early missed giant`. It runs the game's Cruise and exit actions and a brief left steer, then records inputs, pickups, scene stats and selected Lite frames. No jumps or size changes after entry. For the original baseline, copy the two team source and tool directories into a checkout of `$BASE` without applying the patch, install dependencies and run the driver with `../stock base`.

![Lite frames 427, 4218, 4500 and 7134: KPE, PIE, finish stripe and CTE](route.webp)

## Playtest notes

- At 20, 30 and 60 Hz, the bonus, early turn, two missed-turn rescues, cancelled selection, braking, steering and no-stamp failure passed. Twenty more rescue runs reused a highway parent with a new game per run. Each stamped once, left a single visited flag and detached all marker nodes. These are simulation cycles, not 20 browser reloads.
- The first bonus finish crashed when the cleared snack list kept its old cursor. Resetting both fixed it. The replay crossed the stripe with 115 snacks and continued without a second stamp. The 340 m free-roll control travelled 485 m, picked up 17 ordinary objects and never entered Cruise.
- Frame review caught invisible underground hoops, a missing tunnel lining behind the fork, a bore cutting across the exposed slip and lane arrows drawn over Exit 2B. Markers now share the road pass. Only in the rally, the renderer extends the lining behind the split, hides the intersecting bore on approach and leaves clearance around the sign. Compare `clean-660`, `690`, `4218`, `4426` and `4500` in the replay.
- Chromium: exercised pointer and keyboard, arm/cancel, F, pause, resize, portrait, Retry and keyboard-only Leave. During Cruise, `WEBGL_lose_context` and restore kept the game paused at 226 m to the fork. Market and street fixtures returned at 1.20 m and 340 m respectively, both at 0:14. Neither return fetched the rally chunk. The shared guide and trip stamps persist. No physical phone or hardware GPU tested.

## Measured costs

Linux x64 orb, two Intel Xeon 2.60 GHz vCPUs, Node 24.24.0. Same ECP start and controls for the first 20 s at 30 Hz. Lite at 896 × 504 (884 × 497 backing canvas), 570 update samples after warm-up. Times in ms, p50 / p95. View excludes raster, marker draw and browser UI. Calls and input triangles are from Lite frame 55, not GPU commands.

| Run | Load | Update | View | Calls / triangles | Pickups |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original base | 3215 | 1.27 / 2.22 | 2.40 / 9.06 | 588 / 107,438 | 0 |
| Patched, trip off | 3159 | 0.78 / 1.45 | 1.52 / 6.82 | 588 / 107,438 | 0 |
| Rally, warm process | 1812 | 0.64 / 1.15 | 1.16 / 4.24 | 601 / 112,804 | 11 |

Single runs with different cache states, not a speedup claim. On the final sign replay with Chromium also active, 7,405 clean-route updates took 1.09 / 3.96 ms, 7,376 view updates 1.88 / 10.43 ms and 31 selected software rasters 61.09 / 427.13 ms. Marker removal took the opening scene from 1,195 to 1,190 objects and the bonus finish from 1,974 to 1,969. The latter includes the rolling cargo and streamed city. Leave reloads the original roll.

Chromium 159 WebGL2 via ANGLE Vulkan SwiftShader, 1024 × 680 at 2×. Initial eight frame intervals: 2,350 / 3,867 ms, 164–168 draw calls and 126,400–130,712 triangles. Measured rAF intervals and wrapped draw calls, not hardware GPU time. First load to HUD 6.00 s, reload at 390 × 844 3.30 s. This software backend was too slow for real-time play. Use the Lite replay for deterministic route checks.

No new map pack or texture bytes. Existing `expressways.bin` is 162,099 bytes. Disk worker reads: 10,653,642 bytes on all three openings and 15,144,322 over the full run. Both openings ended with 30 visible diffuse textures. Optional JS 7,632 B and CSS 2,345 B (4.59 kB combined gzip); menu crop 38,780 B. Three instanced snack meshes cover at most 125 m ahead.

## Geography and credits

The game already ships the [OSM extract, attribution and ODbL 1.0 terms](../../../public/map/EXPRESSWAYS.txt), [builder](../../../public/map/build_expressways.py) and [offline pack](../../../public/map/expressways.bin). Map © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), BBBike Singapore replication 26 Dec 2026. Retain the credit and offer the adapted database and builder under ODbL 1.0, including the route node selection in [rally.ts](../../../src/swarm/junction-rally/rally.ts). No new survey or live service. X = (longitude − 103.856) × 111291.6 m, Z = (1.285 − latitude) × 110574.6 m, rounded to decimetres. The game supplies Y from span grades and its road model.

[LTA network guide](https://www.lta.gov.sg/content/ltagov/en/getting_around/driving_in_singapore/expressways.html) and [OneMotoring closure notices](https://onemotoring.lta.gov.sg/content/onemotoring/home/driving/traffic_information/traffic_updates_and_road_closures.html?qcrw=D&type=crw), consulted 31 Dec 2026 for factual cross-checks only. December notices confirm ECP (City) 14B to MCE (AYE) on 21 Dec, 14 to KPE (TPE) on 28 Dec and KPE (TPE) 2B to PIE on 23 Dec. The reverse KPE approach uses a different number (3). Use directed junction nodes, not a global exit-number match. The rescue and bonus paths follow the pack. No LTA artwork or notices redistributed. Gantry stations, traffic, tunnel profiles, snacks, sounds and finish lines are game approximations or inventions, not driving guidance.
