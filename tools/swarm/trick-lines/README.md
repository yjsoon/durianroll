# Trick lines · Padang

Open **Day trips → Trick lines** or [play the integrated route](/?trip=trick-lines) on a server with the patch below. This is an untimed outing, starting at 60 cm on Saint Andrew’s Road. The first landing in either ring stamps the trip. Keep exploring afterwards or reverse past the striped start to try the other colour.

![WebGL run: approach, bank cue, flight and Jade landing](jade.webp)

Hold **W** over the kerb. When **Turn now!** appears, keep W down and add **D** for Jade (500), or **A + Shift** for Coral (750). On touch, drag up on the left, then diagonally; extend the drag to boost. A landing within 21 cm of the centre adds 250. Each colour pays once per outing. Escape → Back to my roll restores the original slot. Start over resets the outing. Normal look, sound, steady camera and pause controls apply.

The game checks actual forward speed, traction, direction change on the raised bank, uphill lip crossing and the first grounded centre, in that order. No steering assist, velocity rewrite, pickup grant or position snap. Course support runs after street and item contact, capped by the existing climb limit. The bank and 23 cm ramps are rideable game props, not walls. Above 2 m the course stops lifting and scoring, and its art hides. It is one local line, not a change to every street kerb. The ordinary map is still available outside the outing; the location button here opens instructions.

## Reproduce on Node 24

Base `3e3f56aa45cc2d679c3250e54584e0625a5a3c44`, branch `swarm/trick-lines`. The branch contains only team folders. In a fresh checkout at its head:

```sh
node tools/expeditions/preflight.mjs trick-lines 3e3f56aa45cc2d679c3250e54584e0625a5a3c44
npm ci
CAPTURE=../baseline node --import tsx tools/swarm/trick-lines/test.ts --base
git apply --check tools/swarm/trick-lines/integrate.patch
git apply tools/swarm/trick-lines/integrate.patch
npm run build
CAPTURE=../padang node --import tsx tools/swarm/trick-lines/test.ts
npm test
npm run test-feel && npm run test-mechanics && npm run test-load && npm run test-ramp
npm run test-passages && npm run test-decks && npm run test-streets
npm run test-trips && npm run test-bundle
npm run local
```

Open `/?trip=trick-lines` at the printed origin. The patch registers the card, copies its 768 × 290 crop from Lite frame 146, imports the outing on entry and wires support, drawing, HUD and teardown. No new kinds or dependencies. The driver recovers the starting pose from the bundled survey, then uses only input axes and boost. Compare `base-146.png` to `line-146.png` and review `line-1`, `87`, `153`, `225`, `242` and `255` in order. Browser sequence above: 896 × 504 CSS pixels at 2×, 100 ms controlled animation ticks, W for 52 ticks then W+D for 34, captured at 0, 50, 80 and 86. These are game frames, not a live frame rate.

## What the replay showed

- The first bank marker disappeared behind the shell just when steering mattered. I widened the gold marks beyond the shell, pitched the view down and added a speed-led cue. At 30 Hz the cue now appears at 4.97 s, before steering at 5.23 s. The approach touched 5.6 cm of kerb support, 15.5 cm of bank and 28.2 cm after takeoff; all three were zero on base. Jade scored at 8.40 / 8.37 / 8.35 s at 20 / 30 / 60 Hz, with four ordinary kueh pickups and no stalls. The unchanged approach on base earned zero points; Jade finished with 820 including food.
- Driving straight missed the fork. Unboosted Coral fell short. The same 30 Hz roll reversed up the run-in, boosted left for +1,000 and repeated for +0 in 35.57 s total. No pickup repeated. A separate 1.3 m start kept the course and a 120 m start rolled to 129.34 m without it. Block 58 stopped the fruit at 3.8 s; reversing freed it by 8 s. Existing tests passed for both sides of the 4× gate, momentum, walls, overheads, load, ramp, full route, trips and production entry.
- Chromium 159, ANGLE Vulkan SwiftShader: W+D landed Jade; emulated touch at 390 × 720 landed Coral. From (143,480) drag to (143,415) for 52 ticks, then to (57,394) for 26. Checked free and countdown query variants, default and street slots, Day trips entry, re-entry and keyboard exit (Escape, Tab twice, Enter). Both roll records remained byte-identical. Resized during the burst and paused; no draws for three ticks. At 390 × 844 the close button covered part of the old title. Shortened it to “Trick lines” and rechecked after `WEBGL_lose_context` during movement: recovery left the game paused with Resume and Back visible. No physical phone or hardware GPU test.

## Cost on a two-vCPU Xeon 2.60 GHz Linux orb

Node 24.24, same start, pitch and steering rule, 640 × 360 Lite. Milliseconds, p50 / p95 after one second. Update includes substeps and rolling, not HUD, scene preparation or raster. Loads are first map/view initialization in a fresh process and the next same-process initialization (no OS cache flush). Base ran first; individual readings are noisy, not a speedup claim. A separate run with Chromium competing for memory took 41.5 s to initialize, so both rows below were measured with Chromium closed.

| Run | Cold / warm load | 20 Hz update (180) | 30 Hz update (270) | 60 Hz update (540) | 30 Hz view (258) | Lite raster (13, includes first) | Frame 1 calls / triangles |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Base | 4621 / 2060 | 1.011 / 1.578 | 0.813 / 1.841 | 0.343 / 0.512 | 0.974 / 2.222 | 27.978 / 615.015 | 174 / 128,002 |
| Trip | 2765 / 1824 | 0.888 / 1.471 | 0.760 / 1.696 | 0.389 / 0.626 | 0.960 / 1.693 | 24.926 / 369.679 | 181 / 132,994 |

WebGL draw submissions over 86 controlled frames: 116 / 136 calls and 138,173 / 164,411 triangles p50 / p95. These count WebGL draws, not GPU time. Entry scenes: base 935 objects, 300 meshes, 270,136 triangles; trip 942, 306, 275,224. Both used five textures, **0 added texture bytes**, 11,131,429 bytes of existing compressed map reads and no new map pack. Twenty same-map mounts and removals stayed at 942 / 940 objects with all five snacks removed each time. Shared item pools persist. The route uses one static batch plus a short celebration. The built lazy chunk is 7,956 bytes (3,943 with `gzip -nc`); the 33,906-byte card is also copied to `public/trips` for the existing registry. No trip chunk in initial preloads or trick-lines requests on ordinary startup.

## Placement and credit

- Contains information from [LTA DataMall](https://datamall.lta.gov.sg/content/datamall/en/static-data.html), September 2026, under the [Singapore Open Data Licence](https://data.gov.sg/open-data-licence). No government endorsement. In [the bundled survey](../../../public/map/streets/CREDITS.txt), `streets/-1_-1.bin` → `kerb[2698].slice(4,8)` runs from (−453.3, −545.8) to (−379.1, −679). The midpoint (−416.2, −612.4) anchors the stripe. The course faces the easterly normal; start 4.1 m back. X east, Z south in metres from 1.285° N, 103.856° E. The survey notes a typical 15 cm edge, not a height measurement here. Match the game's 187 mm strip and 95 mm top over a 39 mm plane instead.
- Map © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), Geofabrik 21 Dec 2026 via [Fly Around SG](https://github.com/garfield-oo7/fly-around-sg/archive/c8254746c3e579b1c9bb9a5f6f60780d47d1383d.zip). The parallel Saint Andrew’s Road segment (−474.2, −516.4) to (−408.6, −633.6) in `-1_-1.bin` identifies the street and approximate 6.8 m width. A centreline is not an edge; use the survey for contact. The existing derived database remains available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) with [sources and rebuild instructions](../../../public/map/CREDITS.txt). No new database, tiles, network service or external art. Temporary ramps, paint, targets, sound sequence and kueh trail are invented.
