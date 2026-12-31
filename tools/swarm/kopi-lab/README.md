# Kopi Lab at Tiong Bahru Market

Choose [Kopi Lab](/?trip=kopi-lab) in Day trips to roll from 60 cm without a timer. You earn the stamp after three iced drinks. Stay for three optional hot orders or head down the market ramp whenever you like. The trip leaves your current roll alone.

For an ordinary game with the iced orders, use [Free Play](/?kopi=lab&pace=free) or [your current pace](/?orders=kopi). Both links use the same market save as an ordinary roll. Unfinished drinks keep their ingredients. Only the Day trip offers the hot round.

## Follow the ticket

Hold W or push the stick forward. Aim left of the loose stool for the lime, then cut right for the ice. The first cup you picked up gets first dibs. An order can take its two ingredients in either order. If you miss a saucer, double back. On a keyboard S backs up without turning the camera.

| Ticket | First pickup | Next stop | Finish |
| --- | --- | --- | --- |
| Bandung | Pink cup | Milk | Ice |
| Kopi peng | Brown cup | Milk | Ice |
| Sugarcane | Green cup | Lime | Ice |
| Kopi O kosong | Coffee pot | Black, no sugar | Bell |
| Kopi | Coffee pot | Sweetened condensed milk | Bell |
| Kopi C siew dai | Coffee pot | Evaporated milk, then the small spoon | Bell |
| Kopi C kosong | Coffee pot | Evaporated milk, skip the spoon | Bell |

The last customer accepts either preparation. *Peng* means iced, *O* leaves out milk, *C* uses evaporated milk, *kosong* skips added sugar and *siew dai* asks for less sugar. The spoon represents a smaller serving for gameplay. The amount varies by stall.

Find the teal pot along the aisle. On your return, steer towards the tin or bell shown on the ticket. The arrow and distance follow the camera. The pot and bell are about 12 metres apart. The arrows over their saucers stay visible as you grow. On the third return, take the detour for less sugar or go straight back to the bell to serve kopi C kosong. Waiting on the bell cannot serve a drink twice.

## Reproduce from the integrated checkout

Run these with Node 24 from the repository root. The old `integrate.patch` is a historical artifact of the original team submission. The current game includes the hooks.

```sh
node --import tsx tools/swarm/kopi-lab/test.ts
node --import tsx tools/swarm/kopi-lab/hot-test.ts
node --import tsx tools/swarm/kopi-lab/cup-test.ts
node --import tsx tools/swarm/kopi-lab/resume-test.ts
for t in drinks counter delivery ramp pile mechanics; do npm run test-$t || exit 1; done
```

Add an optional output directory after `hot-test.ts` for 640 × 360 Lite frames at ticket changes. The route test rolls with the real axes. All six orders took 29.6–29.9 seconds at 20, 30 and 60 Hz on the tested route. A second 20 Hz run with steady motion skipped sugar. The 30 Hz replay without orders matched all ordinary pickups, points, elapsed time and diameters. The three hot orders only update the in-memory ticket and effects. At most two single-mesh markers are visible in the bonus round and five are reused. No extra textures or dependencies are needed.

The stock spill and delivery systems still handle loose drinks knocked off tables. An attached tumbler is sealed, so its liquid can bank or invert without spilling. The clipped surface approximates volume. It rotates through a half-turn even if the cup inverts in a single frame. The bonus refills the attached kopi tumbler if present. If cargo evicts the cup, the ticket still works and the next attached kopi can display the brew. The inventory test covers a partial order, eviction, recollection and restoring a completed ordinary roll.

## Original iced round captures

| Original at 69 cm | Same input with orders |
| --- | --- |
| ![Standard bandung](before.webp) | ![Milk carton and order arrow](milk.webp) |

![Bandung on the shell at 1.1, 2.0 and 2.9 seconds: picked up, milk, ice](pour.webp)

## Original iced round playtest, 31 December 2026

- Steered: 6 distinct additions, all three served at 20, 30 and 60 Hz. Straight: 5 additions, missed lime, same 45 ordinary pickups and 4,050 points as without orders. All 12 unpatched baseline PNGs matched the disabled feature byte for byte.
- Reverse and boost: 20 round trips across the 14 m boundary, one reused group of three batches, no duplicate serves. The last lime completed the set at 3.79 m. Whole scene: 900 objects on first exit and 907 on return, including changing market traffic and cargo. The lab removes all four station nodes on exit. From 860 m away at street level, 340 m and 436 m starts both crossed the market without activating orders. Only the latter collected the building.
- WebGL: 768 × 460 CSS pixels at DPR 2. Fresh Free Play, W held, `=` through 0.4 s, pause at 2.3 s, resume W, A from 2.9 to 3.7 s, D until 4.6 s. Four paused ticks produced zero draws and retained “Add ice”. All served by 5.4 s. Resized to 390 × 844; ticket clear of pause and cargo. Reload after completion restored the collection without another serve. These are Chromium checks, not a physical phone test.
- The early WebGL frames showed milk sinking through the tiles. The base used deck height rather than the indoor prop floor. Raised stations 7.2 cm and enlarged the chevrons. Replayed the same approach: the orange saucer and carton are both visible, the cup fills in two steps, and the score still matches. An earlier cue pointed behind the starting camera; it now favours a nearby forward target but will point back for the missed lime.

## Original iced round cost on two Intel Xeon 2.60 GHz vCPUs

Node 24.24, Lite 640 × 360, 9 s at 30 Hz. Times in ms, p50 / p95: 240 simulation updates and 229 non-raster view updates after the first second; 12 raster samples including startup. Draw counts below are Lite mesh submissions at frame 105. Fresh processes for unpatched and off; on ran second in the patched process, so its warmer caches do **not** establish a speedup.

| Run | Load | Update | View | Raster | Calls / triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Unpatched | 1,856 | 0.214 / 0.683 | 1.384 / 5.589 | 57.0 / 397.5 | 455 / 179,864 |
| Off | 1,957 | 0.245 / 0.751 | 1.423 / 5.487 | 61.8 / 384.5 | 455 / 179,864 |
| Straight, on | 1,404 | 0.116 / 0.407 | 0.893 / 3.914 | 53.4 / 115.8 | 462 / 181,249 |
| Steered, on | 1,294 | 0.080 / 0.266 | 0.631 / 4.285 | 55.0 / 111.3 | 450 / 193,452 |

WebGL2 used Chromium ANGLE Vulkan **SwiftShader**, software rendering, not a hardware GPU benchmark. Navigation to first scheduled game frame on Vite, fresh browser / reload: off 3.16 / 2.54 s, on 3.30 / 2.68 s (one pair each). Across 64 active 100 ms input steps, the median draw calls / triangles were 180 / 241,481 off and 183 / 243,178 on. On frame 11 above: 184 / 249,642 off vs 187 / 253,397 on. With orders, callback p50 / p95 was 9.7 / 37.2 ms, rising to 1,273 / 2,302 ms with forced synchronous pixel readback. The off draw-count replay shared CPU with tests. The captures advance by game time, not real-time playback.

Both straight runs read 10,253,544 map bytes. Added map packs, textures and public assets: **0 bytes**. The optional JS and CSS load only with the switch, about 5 kB gzipped combined. No live API. The glass stays in the stock cargo system; each liquid surface is one dynamic mesh, at most three.

## Sources and scale

Map © OpenStreetMap contributors, [ODbL 1.0](https://www.openstreetmap.org/copyright). Existing [Tiong Bahru Market relation 21297472](https://www.openstreetmap.org/relation/21297472) supplies the perimeter, from the game's [map snapshot and attribution](../../../public/map/CREDITS.txt) including the 21 December 2026 extract. Contains information from NEA’s [List of Government Markets Hawker Centres](https://data.gov.sg/datasets/d_68a42f09f350881996d83f9cd73ab02f/view), accessed 30 December 2026 under the [Singapore Open Data Licence](https://data.gov.sg/open-data-licence). NEA identifies 30 Seng Poh Road and 83 cooked-food stalls, not their locations. The footprint does not resolve the upstairs counter layout either. We use the game's invented aisle, not surveyed stall coordinates: `aisle(u,v)` in metres forward/right, rotated into X east/Z south about 1.285° N, 103.856° E. The saucers, simplified recipes, models and synthesised sounds are original gameplay devices. No new geographic data; the existing offline rebuild and licence terms stay unchanged.
