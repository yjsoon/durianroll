# Frame pacing on the main roll

`swarm/frame-pacing` starts at `3e3f56aa45cc2d679c3250e54584e0625a5a3c44`. **Apply [integrate.patch](integrate.patch)** before playing. Each of the three files in the patch is independently reversible. No new route, map data, dependencies, quality settings or runtime profiler.

Open `/?watch=full` for the guided inputs or `/` for manual play. Catch the loose stool, collect breakfast, reverse to reclaim the stool and turn past the tables toward the ramp. Steer with WASD, Shift to boost, Q/E to look and Escape to pause. On touch, drag left to roll and right to look. Try `/?road=ECP&cruise=1` and Z for a different turn, or `/?trip=orchard-underground` for the train and return.

![Market, ramp, street, turn, skyline, sea, islands, finale, Orchard and ECP](roll.webp)

## Three cold builds crowded two transitions

Medians of three paired full runs per build, in milliseconds of **CPU work**, excluding raster. The ramp is frame 248 (12.40 s); sea entry is 2460 (123.00 s). The budgets in [test.ts](test.ts) failed on the base, independently checked by [compare.mjs](compare.mjs). All three counts fell to zero on every patched run.

| Work on first exposure | Base → patched | Fix |
| --- | ---: | --- |
| Survey update, 42 cold street cells | 34.60 → 0.47 | `map.ts` reserves one cell per aisle frame before other queues can return early. |
| Six distant civic models | 24.35 → 0 | `central.ts` primes one hidden shell per available warm slot. Normal visibility and floor placement still apply. |
| Aerial update, 16,554 new roof/shadow pairs | 39.60 → 33.48 | `aerial.ts` fills up to 256 pairs per frame above 1,100 m in the existing idle buffers. Entry compacts them in order against the live window and pickup mask. Missing work and other scales use the normal build. |

The whole ramp frame fell **68.96 → 11.13 ms**. The first sea frame fell **83.80 → 73.63 ms**, though one pair was slower (83.80 → 103.01). Peak aerial work in the first two sea seconds, including the next rebuild, fell **66.11 → 33.48 ms**. Canopy sampling, compaction, uploads and island setup still happen. These timings do not imply a sustained frame rate.

## Gameplay stayed the same

The same 60 Hz `Driver` inputs produced a win after 4,227 updates (211.35 s of replay), 111,712 unique pickups, 256,400 points, eight bumps, Marina Bay Sands and 22 islands. The route includes a 13-item CBD update and a 1,543-item late sweep. Three runs per side matched sorted pickup ID hashes, every bump including force, one-second position/diameter/clock/score/camera checkpoints, and every active first-sea matrix and tint. All 12 full, three Orchard and three ECP Lite PNGs, mesh calls and triangle counts matched byte for byte across repeats. The trees and facade partially obscure the Orchard player at 5 s in both builds. The swept ground in the island views is also present on base.

The offline profiler runs real physics, map streaming, scene updates, cargo and camera matrices without rasterizing between captures. Node 24.24.0, Linux x64 orb, Intel Xeon 2.60 GHz, two vCPUs, 4 GB, 640 × 360 DPR 1. Each full run has 20 warm-up updates then 4,207 play updates. Orchard and ECP each have 20 + 220. Play samples below pool three runs. Times are nearest-rank p50 / p95 / p99 ms.

| CPU path | Base | Patched |
| --- | ---: | ---: |
| Full, physics only (within total) | 1.13 / 6.83 / 13.27 | 1.06 / 6.03 / 11.37 |
| Full, total | 4.21 / 14.61 / 25.20 | 3.98 / 13.11 / 21.15 |
| Orchard crowd | 2.97 / 15.23 / 22.58 | 3.07 / 14.78 / 26.43 |
| ECP Cruise with exit selected | 2.41 / 8.74 / 16.87 | 2.22 / 8.43 / 13.67 |

Full play updates over 50 ms: 16 → 9 of 12,621. The five worst on base were frames 868 (193 ms, disk), 2482 (165, aerial), 248 (157, civic + survey), 868 (144, disk), 2482 (106, aerial). Patched: 868 (138, disk), 868 (128, disk), 2460 (103 and 74, aerial + islands), 868 (69, disk). At 43.4 s the pending/planned queues go 0/0 → 2/2 → 0/0. Eight synchronous disk gunzip/JSON reads there replace asynchronous browser worker jobs. I excluded that harness stall when selecting fixes. Full Lite raster alone, 36 separate captures including cold raster: 172 / 488 / 505 → 190 / 483 / 562 ms. No raster speedup claim.

At 6 s, scene nodes rose 856 → 962 with the same 302 visible. At 24 s both had 1,409 nodes, 653 visible, 553 Lite mesh submissions and 409,807 input triangles. At 124 s both had 1,858 nodes, 485 visible, 7,683 submissions and 280,158 triangles. Peak sampled diffuse texture estimate: 192,056,800 bytes both (unique material maps, RGBA8, no mipmaps). Identical full-route reads: 40 pack loads including repeats (11,829,887 compressed bytes) and 16 WebP reads (6,049,808 bytes). No public assets added.

[loops.ts](loops.ts) observes the stock Orchard Underground driver including missed train, recovery and reverse trips. After exits 2 and 20 both builds retained four services, 21 pieces, 17 IDs, 1,680 points and no ride/lift reference. Patched post-GC process heap 33.77 → 34.54 MB versus 33.78 → 34.54 MB base; includes the driver's growing sample log. This checks gameplay retention, not GPU memory.

## Chromium reproduced the ramp improvement

Production Vite previews in Chrome 159.0.8154.112 on the same orb. **No physical phones or native GPU.** Desktop 960 × 540 and phone emulation 390 × 844 (CDP touch, verified coarse pointer, 2× CPU slowdown), both DPR 2. Three cold launches and three reloads per build/device. `ready` measures navigation to first post-splash callback, not first input latency. Lite runs 150 real animation callbacks on `?watch=full` per reload, with a fixed 120 ms game clock step to align controls on slow software rendering. Both builds followed identical adaptive canvas widths and reached 148 items at 4.38 m. Interval stats use wall time, excluding ten warm-up callbacks per run (420 samples per cell).

| Lite measurement (ms) | Desktop base → patch | Emulated phone base → patch |
| --- | ---: | ---: |
| Median cold / warm ready | 2696 / 2508 → 2833 / 2755 | 4586 / 4367 → 4443 / 4625 |
| Median ramp callback (index 104) | 168.5 → 100.0 | 272.0 → 121.9 |
| Interval p50 / p95 / p99 | 59 / 119 / 171 → 60 / 123 / 183 | 94 / 200 / 281 → 89 / 181 / 274 |
| Intervals missing 30 Hz | 404 → 399 | 420 → 420 |
| Worker round trip p50 / p95 | 423 / 900 → 350 / 1117 | 549 / 2127 → 534 / 2142 |

All intervals missed 60 Hz. No overall desktop or load win. Late market frames are still costly: callback 114 reached 479 ms in one patched emulated run. Missed deadlines are a proxy, not hardware presentation counters. Each warm navigation saw 18 page resources (3,042,219 → 3,042,542 encoded bytes, not wire traffic) plus 28 worker jobs, peak depth 17. Worker times include queueing, fetch, decode and message delivery. No browser measurement covers the sea; that result is CPU-only.

The separate **WebGL2** check used ANGLE/Vulkan SwiftShader. Three desktop starts per build, five opening frames per reload: 188 GL calls each, identical triangle sequence (245,980 / 245,980 / 245,972 / 245,956 / 245,948). Software GL took seconds per frame and shared the host with regression tests, so use those captures for submission counts only. The local DOM checks simulate touch, resize, pause, both save slots and context loss/restoration. They do not test physical GPU loss.

## Reproduce from the branch

Run at repo root with Node 24. Use a fresh checkout of this branch per side; the unpatched branch has the exact base engine. Run sequentially on an otherwise idle machine. No network needed for the driver after installation.

```sh
D=tools/swarm/frame-pacing
node tools/expeditions/preflight.mjs frame-pacing 3e3f56aa45cc2d679c3250e54584e0625a5a3c44
node "$D/compare.mjs"  # recheck the supplied traces
npm ci
# Patched checkout only:
git apply --check "$D/integrate.patch" && git apply "$D/integrate.patch"
npm run build
node --import tsx "$D/test.ts" .amp/in/orb-backup/replay full 20
node --import tsx tools/play-route/cats.ts .amp/in/orb-backup/cats
node --import tsx tools/play-route/obstacle.ts
npm test && npm run test-worker && npm run test-bundle && npm run test-render
npm run test-trips && npm run test-ui && npm run test-orchard
npm run test-ramp && npm run test-civic && npm run test-map && npm run test-skyline
npm run test-motorways && npm run test-expressways
```

For a fresh comparison, set `OUT` to an absolute results directory outside each checkout. Set `FLAGS=--baseline` only on the unpatched side. Start `npm exec vite -- preview --port 4189 --strictPort` in a separate terminal for the production browser runs (agent-browser 0.38.1). Stop it before switching sides.

```sh
for n in 1 2 3; do
  for route in full orchard road; do
    node --import tsx "$D/test.ts" "$OUT/$route$n" "$route" 20 $FLAGS || exit 1
  done
  for device in desktop phone; do
    AGENT_BROWSER_ARGS=--disable-webgl node "$D/browser.mjs" "$OUT/lite$device$n" http://localhost:4189/ "$device" || exit 1
    sleep 1
  done
  # Optional WebGL startup check on a WebGL-capable browser:
  node "$D/browser.mjs" "$OUT/gl$n" http://localhost:4189/ desktop || exit 1
  sleep 1
done
node --expose-gc --import tsx "$D/loops.ts" > "$OUT/loops.log" && tail -1 "$OUT/loops.log" > "$OUT/loops.json"
# After both sides, BASE_OUT and PATCHED_OUT name those two directories:
node "$D/compare.mjs" "$BASE_OUT" "$PATCHED_OUT" "$OUT/replay.json.gz"
```

In [traces.json.gz](traces.json.gz), the two entries are base and patched. `samples` rows: frame, zone, total ms, physics ms, pending, planned, image jobs, pickups, exclusive costs ≥0.1 ms. `shots`: frame, raster ms, calls, triangles, PNG SHA-256. `scene`: frame, nodes, visible, survey tiles, heap bytes, texture estimate. `reads`: frame, name, bytes (or outstanding images for WebP), ms. Browser `frames`: real interval, callback ms, GL calls, triangles, pending workers, canvas width. `workers`: name, round-trip ms, pending. `loops`: lap, services, pieces, IDs, points, heap bytes.

Map © OpenStreetMap contributors. Existing [map licences and sources](../../../public/map/CREDITS.txt), [civic sites](../../../public/map/CIVIC.txt) and [expressways](../../../public/map/EXPRESSWAYS.txt) unchanged. Gallery: original gameplay captures, resized and compressed for review.
