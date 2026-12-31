# Void-deck lift lobbies

Open `/?postal=521619` and roll under Block 619A with W. Let go as the lift comes into view on the left, then turn with Q or drag to look across the doors and along the noticeboard. At `/?postal=521620` the same details face the other side of the walkway. The amber indicator, call button and English–Malay signs are scenery. The lift does not open or take the player upstairs.

![Before: 619A on approach](before.webp) ![After: 619A with the indicator, level plaque and notices](after.webp)

![Before: mirrored 620A lobby in portrait](portrait-before.webp) ![After: mirrored 620A lobby in portrait](portrait-after.webp)

## Integrate and replay

Base: `72a340aee4ffc42cc30f81b549a27c3d0de8803b`. From the branch root, run the first two replays **before** applying the patch. The after runs compare the same controls, poses, pickups, map bytes and Lite submissions against the baseline. The committed frames are landscape frame 270 and portrait frame 390; both came from the normal game simulation and camera, without repositioning the player mid-route.

```sh
npm ci
kit=tools/swarm/lift-lobby
out=.amp/in/orb-backup/lift-lobby
node --import tsx "$kit/play.ts" before "$out/landscape"
node --import tsx "$kit/play.ts" before "$out/portrait" --60 --mirror --portrait
git apply --check "$kit/integrate.patch"
git apply "$kit/integrate.patch"
node --import tsx "$kit/test.ts"
node --import tsx "$kit/play.ts" after "$out/landscape"
node --import tsx "$kit/play.ts" after "$out/portrait" --60 --mirror --portrait
npm run build
npm run test-decks -- --all
node --import tsx ui-test.ts postal
npm test
```

## Phone budget

The near layer enters at 9 m and leaves at 11 m, measured from the lift core. It also hides with the existing deck camera cutoff and lift cutaway. The full building's distant art, shadow setup and collision footprint stay unchanged. The game adds no draws when away, at most one draw and eight triangles per visible lobby, and 560 bytes of vertex/index buffers per approached deck before renderer overhead. The existing building eviction disposes that geometry. All decks share one lazy 512 × 256 atlas (512 KiB RGBA, about 683 KiB with mipmaps) and one material. The atlas adds no requests, per-frame painting or shadow passes.

The phone acceptance target is no more than 0.5 ms added p95 frame time on the same route on a mid-range phone. The numbers below are one before/after pair per route in Node 26.15.1, CPU Lite on the Linux orb. They include normal run-to-run noise and do not estimate handset frame times. Chromium/WebGL was checked visually at a saved pose.

| Route | Pickups, before and after | View p50 / p95, ms | Lite raster p50 / p95, ms (41 frames) |
| --- | ---: | --- | --- |
| 619A, 880 × 496, 30 Hz | 18 | 0.887 / 1.918 → 0.847 / 1.832 | 71.30 / 98.62 → 67.80 / 91.22 |
| 620A, 480 × 854, 60 Hz | 19 | 0.698 / 1.510 → 0.798 / 1.810 | 57.08 / 84.67 → 65.59 / 88.11 |

Both runs kept the same pickup IDs, trajectory and 12,060,579 compressed map bytes per run. There were no stalls. Each pair peaked at +1 submission and +8 input triangles in a near frame. The first and last frames had no added submissions or triangles.

## Sources

The placements reuse the game's [HDB / OpenStreetMap address and footprint snapshot](../../../public/map/HDB.txt), credited there under the Singapore Open Data Licence 1.0 and ODbL 1.0 respectively. The lobby positions inherit the existing deck plan in local metres; they do not identify actual lift locations. The notices, translations, pictograms and segmented display are original illustrations, rendered from Canvas text and shapes. No new surveyed data, imported art, fonts or logos.
