# A whole roll on a phone

Apply `integrate.patch` on this branch. Open `/?watch=full` for the winning route, or `/` to steer. Drag up on the left, look on the right or use WASD. Bump the stool, gather breakfast, then reverse to collect the stool. Pause with Escape, try Day trips, or press C for Collection. No new mode, save keys, artwork or map data.

![Base on the left, patched on the right. Top: immediately after a redundant resize. Bottom: the same offshore view.](proof.webp)

## What changed

* `src/lite.ts`: assigning canvas dimensions clears the displayed picture even when the size hasn't changed. `View.resize()` previously did this twice through `setPixelRatio` then `setSize`. At 640 × 360 that replaces two pairs of RGBA and depth buffers (3,686,400 bytes) for nothing. The top pair captures the canvas at 3 s **before the next draw**, not a measured phone flicker. Keep the picture on a no-op and reuse depth on equal-area rotation. `src/view.ts` calls `sizeCanvas` for WebGL to update ratio and dimensions together, then updates the camera as before.
* `src/relief.ts`: `IslandMap` hides relief at sea but the old early return held the last street tiles indefinitely. Invalidate the request centre once, reject stale decodes before allocating a canvas and evict through the normal distance check. Release each patch's cached material uniforms and detail texture, restore overview UVs and leave the shared coast image alone. Re-entry requests detail again. No changes to masks, geometry, draw distance, adaptive quality or shadows.
* `src/view.ts`: one listener for the WebGL canvas lifetime. After Three marks the context lost and before it replaces caches, `releaseBuffers` visits the world and any separate scene borrowing the shell. It disposes GPU bindings once per shared geometry, compiled material, uniform texture or shadow target, plus instance buffers. The temporary set dies on return. CPU arrays and images survive for the existing restore and redraw. No frame loop or permanent resource registry. The uniform lookup depends on Three r180; repeat the loss test when upgrading.

## Replay

Node 24, `npm ci` in both checkouts. From this branch before applying the patch, or copy just `test.ts` to the same path on the base. Use separate processes and the same absolute evidence directory. Only apply the patch once, on the team branch.

```sh
D=tools/swarm/phone-mile
OUT=$PWD/.amp/in/orb-backup/phone
for r in full rush soak; do
  node --expose-gc --import tsx "$D/test.ts" "$OUT/b-$r" "$r" 20 --baseline || exit 1
done
git apply --check "$D/integrate.patch" && git apply "$D/integrate.patch"
for r in full rush soak; do
  node --expose-gc --import tsx "$D/test.ts" "$OUT/h-$r" "$r" 20 "$OUT/b-$r" || exit 1
done
for hz in 30 60; do node --import tsx "$D/test.ts" "$OUT/full-$hz" full "$hz" || exit 1; done
npm run build
npx vite preview --port 4189 --strictPort
```

In another terminal, with `agent-browser` and Chromium installed, run these against each preview (append `--baseline` to the GL command for the original). The browser test uses a fresh session, Chromium's debugging protocol and local content only.

```sh
D=tools/swarm/phone-mile
OUT=$PWD/.amp/in/orb-backup/phone
node "$D/browser.mjs" "$OUT/gl" http://localhost:4189/
AGENT_BROWSER_ARGS=--disable-webgl node "$D/browser.mjs" "$OUT/album" http://localhost:4189/ --album
magick montage "$OUT"/{b,h}-full/resize.png "$OUT"/{b,h}-full/2480.png -tile 2x -geometry 384x216+1+1 -background '#f1ecdd' -quality 80 "$OUT/proof.webp"
```

## Measurements against b31313fdf417ad17cd405dda7c35424e714dd0e5

**No real phones.** Linux x64 orb, 2 vCPUs (Xeon 2.60 GHz), 4 GB. Node 24.24.0, 640 × 360 DPR 1. Like the frame-pacing profiler, run the market start with 60 Hz Driver controls, 20 Hz scene and camera updates and rasterize selected frames only. For the countdown and relaxed Free Play, turn offshore and alternate forward/reverse every 30 s rather than win early. The soak is 1,200 simulated seconds, not a thermal test. No teleports. A separate delayed-decode fixture checks 20 land/sea release and return cycles.

One run per cell. Update wall time includes physics and scene traversal, excludes tile waits, raster, screenshots and explicit GC. Times are nearest-rank p50/p95/p99 in ms; worst five are update number:ms. RSS is process bytes after GC at the last sample.

| Run | Updates | Update ms | Worst five | RSS |
|---|---:|---|---|---:|
| Win base | 4,227 | 3.79/14.69/27.09 | 869:85 2460:76 803:68 868:63 2482:52 | 1,371,099,136 |
| Win head | 4,227 | 5.08/17.95/35.13 | 869:185 870:155 868:107 2460:103 980:89 | 1,344,995,328 |
| Rush base | 4,834 | 3.81/12.86/23.44 | 2460:105 868:75 2444:72 2560:70 3:70 | 1,335,328,768 |
| Rush head | 4,834 | 4.78/14.40/25.98 | 868:78 2460:68 763:63 6:61 1108:52 | 1,329,672,192 |
| Free base | 24,000 | 1.98/5.91/12.16 | 1142:70 4392:56 1262:54 4472:51 1263:51 | 1,309,196,288 |
| Free head | 24,000 | 1.98/5.51/11.94 | 4392:102 6:68 1262:56 2049:50 4472:50 | 1,358,426,112 |

Lite raster alone, base → head (ms): win n=15 171/482/482 → 224/547/547; rush n=16 149/398/398 → 145/489/489; Free n=31 63/368/440 → 60/302/347. These are sparse samples, not FPS. The two shorter runs had **slower update percentiles**, and soak RSS was higher. No general speed or RSS win claimed. At the end of Free Play, ArrayBuffer bytes fell from 221,445,189 to 207,793,221; both scenes had 2,018 nodes, 1,581 geometries and 86 stickers. Unique diffuse RGBA8 estimates exclude mipmaps: Free 160,902,624 → 115,027,424 bytes (8 detail tiles → 0); win and rush 161,426,912 → 113,192,416 (9 → 0). Peak win estimate unchanged at 192,056,800. Compressed reads including repeats matched: win/rush 11,829,887 map + 6,049,808 atlas bytes, Free 11,977,364 + 6,090,550.

All **62 paired Lite frames** matched raw RGBA, dimensions, mesh submissions and input triangles, including 7,683 submissions / 280,158 triangles at 124 s. `run.json` records every timing, sample and digest. Both builds matched pickup order, bumps, one-second position/clock/size/score/camera checkpoints and result. Win: 111,712 pickups, 256,400 points, 22 islands, frame 4,227; ordered ID SHA-256 `7b582984a54634fa20996bb8cc13780c758a4a37fd83587933fb3d44487f2070`. Rush: 22,410 pickups and time out at 240 game seconds. Free: 20,136 pickups, still rolling.

Chromium 159, ANGLE Vulkan SwiftShader, emulated coarse pointer 390 × 844 CSS, DPR 2. One cold/warm navigation to first post-splash callback: 3718/4050 → 2852/2494 ms. Paused at zero, actual buffers and submissions unchanged: portrait 663 × 1434, 362 GL draws / 467,424 triangles; landscape 1434 × 663, 192 / 249,576. Rotation wrote canvas width twice → once. Five `WEBGL_lose_context` cycles kept 141 geometries and 16 textures in Three. Disposal callbacks on observed geometry, instance, map and shadow objects grew 212 → 1,272 on base, stayed 212 on head. The probe keeps scenes for counting; it does not measure GPU bytes or GPU time. Landscape before vs fifth restore: 0 changed pixels in both builds. Base vs head screenshots at 780 × 1688 and 1688 × 780 differed by 2,316 and 2,098 pixels respectively (under 0.18%, around market signage). Small distant text remains hard to read.

Separate Chromium Lite trial: touch drag, switch tabs during motion, return paused, then keyboard C and Escape to open Collection and Day trips 20 times each. Both builds kept 3 document canvases, 36 DOM listeners and 0 live exhibit canvases after forced GC at visits 1/10/20. Both reloaded 3 pickups. Adaptive buffers at those visits were 316 × 683, 221 × 478, 188 × 406 on each build. These visits are lifetime checks only, excluded from fixed-resolution timings.

## Sources

Checked 2026-12-31. [Three r180 renderer](https://github.com/mrdoob/three.js/blob/r180/src/renderers/WebGLRenderer.js) and [material uniforms](https://github.com/mrdoob/three.js/blob/r180/src/renderers/webgl/WebGLMaterials.js), MIT, © 2010–2025 three.js authors. [MDN canvas width](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/width), MDN contributors, CC BY-SA 2.5 or later. Consulted for behaviour only. Proof is resized, paired Durian Roll output. Map © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0, via Fly Around SG. [Existing credits and transforms](../../../public/map/CREDITS.txt) unchanged.
