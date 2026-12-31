# Last orders at Tekka

Open [Little India · Serangoon Road](/?trip=little-india) on the integrated build, or choose **Pause → Day trips → Last orders at Tekka**. Start at 60 cm beside Tekka Centre stop 07031. Follow the patterned runner for curry puff, bandung and sugarcane. Each order closes its shutter. Roll through the matching flowers at tables 1, 2 and 3 in any order for 150 points each and one trip stamp. The arrow suggests the nearest unfinished stop.

The outing is untimed. Cross the gold bell beyond table 3 to reopen the stalls, turn around and bring all three trays back through their rings in 17 seconds for 500 points. Steer between the tables, then line up with the runner. If you miss, leave the bell and cross again. Keep rolling after either goal. Food on the husk stays as a souvenir. At giant scale, tables and stalls can roll up too.

Use WASD or arrows, Shift or Space to boost, drag or Q/E to look, T to turn back. On touch, drag on the left, farther to boost; drag on the right to look or double tap there to turn back. Escape or Pause → Back to my roll returns to the original save. Start over resets the outing, not the stamp.

![Real Lite frames: pickup runner, stalls, deliveries, reverse approach and finish](route.webp)

## Replay from a clean checkout

Node 24.24.0, branch `swarm/little-india`, base `3e3f56aa45cc2d679c3250e54584e0625a5a3c44`. Only apply the patch in the test checkout. It registers the card, loads the trip on demand and connects the regular prop list, simulation, view, pause and return path. No new kind numbers or package changes.

```sh
node tools/expeditions/preflight.mjs little-india 3e3f56aa45cc2d679c3250e54584e0625a5a3c44
git apply --check tools/swarm/little-india/integrate.patch
git apply tools/swarm/little-india/integrate.patch
npm ci
npm run build
npm test
npm run test-trips
node --import tsx tools/swarm/little-india/play.ts ../proof
magick montage ../proof/clean-{1,120,240,397,540,821}.png -tile 2x3 -geometry 480x270+1+1 -quality 84 ../route.webp
```

For browser checks run `npx vite preview --port 30005` in a separate terminal. Use a local Chrome binary (`CHROME`) and an external Playwright installation, for example:

```sh
npm install --prefix ../qa --no-save playwright-core@1.66.1
export PLAYWRIGHT="$PWD/../qa/node_modules/playwright-core/index.mjs"
node tools/swarm/little-india/browser.mjs http://localhost:30005 ../frames all 20
```

## What the replay caught

The old camera hid the first flower behind the durian, and the return faces of table signs were blank. I raised the view, added the continuous runner and gave the signs backs. Frames 1, 540 and 821 show the route in both directions. The first retry driver waited at the bell twice. It now waits only on its first crossing, rolls away, then comes back. The clock expired at 32.07 s, restarted at 36.10 and finished at 48.43 without another stamp. The first landscape capture also showed a pickup over the intro. Pickups now take priority; narrow screens reserve the bottom strip for the objective.

The driver uses the shared offline runner, normal steering, turn and boost. No changes to position, size or pickups after entry. It checks unique IDs, the 4× span threshold, service order, one stamp and a successful return. The 20 m run starts large and rolls back out after collecting all three stalls, reaching 23.21 m. The alternate route bypasses table 1 on the way out and doubles back for it.

| Route | Stamp (s) | Sprint (s) | Finish (s) | Pickups |
| --- | ---: | ---: | ---: | ---: |
| 20 Hz | 13.35 | 12.46 | 27.65 | 21 |
| 30 Hz | 13.23 | 12.31 | 27.37 | 21 |
| 60 Hz | 13.13 | 12.19 | 27.13 | 21 |
| 2 → 3 → 1, 30 Hz | 19.00 | 12.42 | 38.17 | 20 |
| Miss and retry, 30 Hz | 13.23 | 12.31 | 48.43 | 21 |

## Costs on a two-vCPU Xeon 2.60 GHz Linux orb

Lite, 640 × 360. First second excluded from simulation timings. Straight rows hold forward for ten seconds from the same spot. The original rehearsal used the old pitch; the no-market control uses the final pitch and bypasses the trip. Load includes offline disk worker, map and first view, not an actual cold OS cache.

| 30 Hz | Pickups | Load ms | Updates | Simulation p50 / p95 ms |
| --- | ---: | ---: | ---: | ---: |
| Original street, first / repeat | 0 | 2892 / 1738 | 270 each | 1.121 / 2.053; 0.960 / 1.443 |
| No market, warm | 0 | 1614 | 270 | 1.005 / 1.548 |
| Straight through stalls, warm | 12 | 1749 | 270 | 1.335 / 2.012 |
| Full run, first | 21 | 2947 | 791 | 1.489 / 2.628 |

Full run: view work without raster 1.568 / 4.522 ms (769 samples). Lite raster 53.2 / 114.1 ms across 23 captured frames, 926 / 953 mesh submissions and 130,477 / 143,218 submitted triangles. These are CPU timings, not real-time FPS. The runner times `Game.step` and `View.draw` separately, excluding the trip's visual callback and DOM. The first scene has 975 objects vs 924 without the trip. Both paths read 13,044,184 compressed map bytes. Extra map bytes: zero. Lazy JS: 10,421 bytes (Vite gzip 5.18 kB). Card: 42,812 bytes, 768 × 290, WebGL street crop with HUD hidden. Eight unique canvas labels use 2,626,272 RGBA bytes before mipmaps; reverse faces reuse the textures.

Chrome 159, Three r180 WebGL2 via ANGLE Vulkan SwiftShader, 800 × 450 CSS pixels, 1360 × 765 buffer. Navigation to first observed draw: 3295 ms fresh page / 3279 ms reload. Over 35 moving frames after startup, p50 / p95 were 814.9 / 1322.4 ms wall time, 158 / 192 draw calls, 135,544 / 173,791 triangles. This is slow software rendering on shared CPUs. No physical GPU or phone timing was measured.

### Browser checks

- [x] Lite: 20 enter/exit cycles in one tab, keyboard-only exit, both market and street saves with free and countdown rolls, unchanged save bytes, no Tekka fetch on ordinary startup. The menu loads the card; gameplay code loads on entry. The existing street packs are shared.
- [x] Three scene objects / meshes on cycle 20: street 775 / 615 → Tekka 983 / 782 → street 772 / 612. Every entry had one market root; every exit had zero. Travel reloads the document. These counts check live scenes, not process heap retention. Run serially: an earlier simultaneous build and browser run exhausted the 4 GB orb.
- [x] Paused during the first pickup, resumed after resizing, tested touch drag, mute and reduced motion in 390 × 844 → 844 × 390 mobile emulation. Checked the corrected landscape labels. Forced WebGL loss while moving, restored and resumed with the same objective.
- [x] Clean patch check, build, main simulation, day trip registry, Jewel, Orchard, river and offline route replays passed. The stamp and timing assertions use simulation controls, not a claim that the software-rendered browser ran at 60 fps.

## Placement and attribution

The shipping offline inputs are the base commit's `public/map/life.bin` and `-1_-2.bin` (gzip JSON). No new database or external requests. The NEA [Hawker Centres](https://data.gov.sg/datasets/d_4a086da0a5553be1d89383cd90d07ecd/view) snapshot in `life.centres` puts Buffalo Road Blk 665, Tekka Centre/Zhu Jiao Market, at (−602.6, −2342.7), 119 cooked food stalls. Contains information from NEA under the [Singapore Open Data Licence](https://data.gov.sg/open-data-licence). Snapshot pinned by the base above; the layer does not give a retrieval date. `build_life.py` scales longitude minus 103.856° by 111291.6 and 1.285° minus latitude by 110574.6 for east/south metres.

Map © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), 21 Dec 2026 extract via [Fly Around SG c825474](https://github.com/garfield-oo7/fly-around-sg/tree/c8254746c3e579b1c9bb9a5f6f60780d47d1383d). The adapted database remains available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) with its [sources and rebuild instructions](../../../public/map/CREDITS.txt). The NEA point falls inside footprint 70241, labelled carpark in the map. Rather than place stalls inside a solid roof, the game uses open pavement beside the centre and Block 664 (70253). The 13.6 m Serangoon Road segment runs from (−532.4, −2276) towards (−505.8, −2323.4). `position` projects along it and offsets left, away from traffic. The layout spans 50 m. Stall positions, diners, closing hours, decorations and sounds are original game choices, not a survey of actual vendors or a visitor floor plan.

Stop 07031, Tekka Ctr (−533.1, −2291.1), anchors the street side. Stop facts © LTA via [SG Bus Data](https://github.com/cheeaun/sgbusdata), [DataMall terms](https://datamall.lta.gov.sg/content/datamall/en/term-of-use.html). Existing shelter layer uses LTA Bus Stop October 2026, accessed 30 Dec 2026 under SGODL 1.0. See [transport](../../../public/map/TRANSPORT.txt) and [shophouse](../../../public/map/ROWS.txt) notices. No agency endorsement.
