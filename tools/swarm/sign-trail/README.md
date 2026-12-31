# The five-minute shortcut

Apply `git apply tools/swarm/sign-trail/integrate.patch` at the branch tip, then `npm ci` and `npm run local` with Node 24. Try `/?watch=bugis` first. On the original tour you roll under the glass link without a pedestrian direction to the station. Take control or use the starts below. The plates also appear in ordinary rolls. `radar=off` hides the minimap for this visit only.

Follow blue faces to the MRT and brown faces back. Yellow arrows are relative to the approach. **Link** passes under cover, **Cross** takes the junction. Look for the next plate after turning, then the station name and the letter on the physical stair. No checkpoint, forced turn or extra clock. Move with the usual stick or WASD, turn with a drag or Q/E, boost with Shift. Back away if a bus stops across the crossing.

| Walk | Start path | Choice at the fork | Return from the exit |
|---|---|---|---|
| Bugis+ to Bugis A | `/?at=1.29913299,103.85448147&heading=29.53&d=2&radar=off` | Continue past Bugis Street under the hood (155 m), or go right towards Bugis Junction and left along Victoria St (225 m). Rejoin at Rochor Rd. | `/?at=1.30123323,103.85595051&heading=127.44&d=2&radar=off` |
| Plaza to Tiong Bahru A | `/?at=1.28602465,103.82737610&heading=282.61&d=1.05&radar=off` | Straight along Tiong Bahru Rd then left to the covered dogleg (95 m), or left now towards Jln Membina (75 m). | `/?at=1.28572836,103.82702836&heading=164.02&d=1.05&radar=off` |
| Maxwell Rd to Tanjong Pagar B | `/?at=1.27736714,103.84677738&heading=136.39&d=1.05&radar=off` | Bear right towards Wallich St (95 m), or continue across towards Cecil St, then turn right twice (170 m). | `/?at=1.27668825,103.84660631&heading=78.88&d=1.05&radar=off` |

## Replay and cost

From the repository root, regenerate with `node --import tsx tools/swarm/sign-trail/build.ts` and check `git diff --exit-code src/swarm/sign-trail/boards.json`. See [sources and transforms](SOURCES.md).

```sh
for RATE in 20 30 60; do RATE=$RATE node --import tsx tools/swarm/sign-trail/test.ts; done
SITE=1 PORTRAIT=1 node --import tsx tools/swarm/sign-trail/test.ts .amp/in/orb-backup/portrait
SITE=0 node --import tsx tools/swarm/sign-trail/test.ts .amp/in/orb-backup/bugis
for mode in bugis controller interrupted restore shared trial; do node --import tsx ui-test.ts "$mode"; done
node --import tsx tools/swarm/sign-trail/bench.ts
```

The driver uses the real game, streamed tiles, camera, pickup rules and steering axes. It follows surveyed waypoints, not OCR. It checks arrow handedness, exit proximity, coverage, streaming and camera projection before each split. Projection alone cannot rule out occlusion. Inspect the Lite frames (`site-arm-return-frame.png`, every two seconds) for traffic and foliage. No pose changes after spawn. At Bugis the first reverse Cross attempt pressed against a bus. The replay now retreats to the kerb and retries. The first Lite run also lost directions while the upper blade stayed visible: invalidate the moving geometry’s cached bounds. Compare `0-link-0-0480.png` at 20 Hz.

On a 360 × 640 emulated portrait screen the old Maxwell Rd return board lost the rightmost distances. Both station-side forks now sit nearer the split and the camera check projects all four corners of each approach face. Reproduce with `SITE=2 PORTRAIT=1 node --import tsx tools/swarm/sign-trail/test.ts .amp/in/orb-backup/cbd` and inspect `2-link-1-0001.png`.

For the baseline run the same benchmark **before** applying the patch. Linux orb, 2 vCPU Intel Xeon @ 2.60 GHz, 4 GB, Node 24.24.0, Lite CPU raster at 640 × 360, 330 frames at 30 Hz from the Bugis tour pose, same forward/boost and final X/Z (−132.47, −1605.01). Cold = first world in process, warm = second, not a disk-cache flush. One pair, noisy timings, no hardware GPU or physical phone measurements.

| Milliseconds | Base cold / warm | Integrated cold / warm |
|---|---|---|
| Load | 3174 / 1733 | 3105 / 1993 |
| Simulation p50, p95 (300) | 1.32, 2.17 / 1.17, 1.98 | 1.52, 2.40 / 1.43, 1.87 |
| View without raster p50, p95 (294) | 1.47, 5.09 / 1.34, 3.78 | 1.74, 8.74 / 1.50, 4.99 |
| Raster p50, p95 (7 including first) | 49, 383 / 51, 134 | 70, 837 / 62, 119 |

Final Lite mesh calls / submitted triangles: 1,074 / 150,504 → 1,084 / 151,972. Visible geometries 334 → 339, textures 14 → 15. Both read 11,497,148 compressed map bytes. Board JSON adds 6,684 bytes before bundling. One lazy 2048 × 1024 RGBA canvas (8 MiB plus Lite’s pixel copy or GPU upload and mipmaps), one panel mesh and three hood meshes stay cached with the map after leaving. Zero visible on empty plate frames. The test cycles the same plate scene in and out 20 times per site and checks object reuse. No actors, timers or listeners added.

## Engine hooks

`pavements.ts` registers `sign-trail/x/z` street items by tile. `items.ts` carries an optional face index. `contact.ts` accounts for the lower panel at shell height. `map.ts` passes visual diameter into `plates.ts`, which resets visibility, places both faces and reuses the blade’s bend and camera cutaway matrices. Hoods fold away at 2.9 m. The existing type 63 plate remains the collectible and souvenir; no new global ID, save field or unlock. `hud.ts` honours the optional radar query without changing the full map. Only the patch touches shared code.
