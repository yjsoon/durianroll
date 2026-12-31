# Night memory

On WebGL, a downloaded sheet no longer keeps a second full-size RGBA copy in a 2D canvas. The food-centre sign sheet and the land-use squares near the fruit upload the decoded picture itself. Measured in Chromium, live canvas memory falls by 16.8 MB at the market start and by 55.3 MB downtown, and the GPU holds byte-identical texels.

Nothing visible changes: no asset, texture size, filter, mip level, draw call or shader differs. The CBD and skyline sheets are untouched.

![Base then patched, downtown and at the market start. The pairs differ only by cloud drift and capture time.](proof.webp)

The patch targets `9ebfe4cbace370018b53bbab89088683469afe3c`. Apply [integrate.patch](integrate.patch) once from the repository root.

```sh
npm ci
node --import tsx tools/swarm/night-memory/test.ts
git apply --check tools/swarm/night-memory/integrate.patch
git apply tools/swarm/night-memory/integrate.patch
node --import tsx tools/swarm/night-memory/test.ts
npm run build
```

## What was wrong

`src/relief.ts` and `src/market-boards.ts` draw each downloaded picture into a canvas and hand the canvas to Three. The canvas exists because `LiteRenderer` samples canvas pixels. Under WebGL it is only a staging copy, but the texture keeps it alive for as long as the GPU copy lives. A 1,536 px square pins 9.4 MB of canvas beside 12.6 MB of mipmapped texture.

`src/swarm/night-memory/index.ts` (36 lines) returns the decoded `HTMLImageElement` when a `WebGLRenderer` draws the island, and the same canvas copy as before otherwise. The shared change is 10 lines added and 13 removed:

- `src/view.ts` tells the module which renderer draws the island.
- `src/relief.ts` builds a square's texture through `sheet()`. The island overview stays a canvas, because the mainland keepsake shows it in the Collection, which always draws through `LiteRenderer`.
- `src/market-boards.ts` assigns `picture()` to the existing texture.

The Lite fallback, the Collection, the cable scene and every Node harness keep their canvases. After a lost context the browser decodes the picture again from the compressed bytes it already holds.

## Budget

No new assets, dependencies, textures or draw calls. Canvas bytes held for downloaded sheets under WebGL, from the real atlas headers:

| Sheet | Before | After |
|---|---:|---:|
| Food-centre signs, 2,048 px | 16,777,216 | 0 |
| 12 squares at the Somerset corner (four at 1,536 px) | 55,312,384 | 0 |
| Most squares within the 6,100 m request range anywhere | 56,623,104 | 0 |
| Most squares held out to the 7,550 m release range | 61,341,696 | 0 |
| Island overview and shophouse sheet, kept for Lite | 32,137,216 | 32,137,216 |

GPU texture bytes are unchanged (73,749,756 for the 12 squares with mipmaps). The cost is that the compressed files stay resident: 4,505,932 bytes for those 12 squares and 451,660 for the signs.

## Measurements

**No real phones.** Linux x64 orb, 4 vCPUs (Xeon 2.60 GHz), 7 GB. Chromium 159 headless, ANGLE Vulkan SwiftShader, `MAX_TEXTURE_SIZE` 8192, emulated coarse pointer at 390 × 844 CSS and DPR 2. Production builds of the base and the patched tree. Both scenes start idle, so nothing moves the fruit. The probe waits until no sheet has been copied or uploaded for five seconds, forces a collection, then reads Chromium's own memory dump. Five fresh browsers per cell. Times are median (range) in ms and include a `gl.finish()` the probe adds after each sheet upload. [results.json](results.json) has every run.

| | Market base | Market patched | Downtown base | Downtown patched |
|---|---:|---:|---:|---:|
| Live canvases | 70 | 69 | 88 | 76 |
| Live canvas bytes | 74,010,080 | 57,232,864 | 145,452,512 | 90,140,128 |
| Chromium `canvas` dump, median | 74,648,160 | 57,870,944 | 145,812,512 | 90,500,128 |
| Renderer private footprint, median | 400,523,264 | 380,411,904 | 505,937,920 | 445,300,736 |
| GPU process footprint, median | 210,759,680 | 210,522,112 | 252,166,144 | 252,510,208 |
| Compressed image cache | 145,290 | 601,740 | 145,290 | 4,708,630 |
| Picture copies into a canvas | 1 | 0 | 13 | 1 |
| Copy time | 8.2 (7.5–9.5) | 0 | 34.4 (32.6–46.5) | 8.5 (7.7–9.2) |
| Sheet upload time | 187.1 (178.7–207.5) | 168.9 (163.6–180.5) | 632.8 (606.6–666.3) | 624.3 (609.6–640.7) |
| Copy plus upload | 195.6 (186.3–217.0) | 168.9 (163.6–180.5) | 667.0 (639.2–712.8) | 633.4 (617.8–648.4) |
| Slowest frame with an upload | 143.1 (134.0–154.9) | 127.8 (120.9–134.7) | 596.5 (568.1–607.7) | 576.0 (554.0–632.4) |
| WebGL textures | 21 | 21 | 18 | 18 |

The canvas saving is exact and the same in every run. The renderer footprint follows it, by 20.1 MB and 60.6 MB at the median. The GPU process does not move, as expected for identical textures.

**Loading is a small win at most.** The market saves about 27 ms of main-thread time once. Downtown the ranges overlap, so no claim is made beyond the 12 copies that no longer run. The upload itself dominates and is unchanged. Software GL says little about a phone GPU here, and a phone usually keeps a 2D canvas on the GPU, which would make the removed copy GPU memory. That is not measured.

## Proof that nothing visible changed

- **Every atlas file, both ways.** `browser.mjs parity` uploads all 98 files through a canvas and directly, with Three's unpack state, and reads back every mip level: 990 levels, 90,403,989 texels, 0 differing.
- **The game's own textures.** After each run the probe reads level 0 of every sheet back from the game's context. All 21 sheets downtown and all 4 at the market have the same SHA-256 in all 10 runs of base and patched.
- **Lost context.** `browser.mjs restore` loses and restores the context downtown. All 21 sheets, 12 of them direct, read back identical afterwards.
- **Preconditions.** `test.ts` reads every atlas header and fails if a file gains alpha, an orientation tag, animation or a profile that is not sRGB. Three uploads with colour conversion off, so only then could a canvas and a direct upload differ.
- **The shared code.** With the patch applied, `test.ts` drives the real `Relief` and `MarketBoards` on both renderers. WebGL allocates one terrain canvas (the overview). Lite allocates the same 13 as before. Settings, UVs, eviction and the shared sign texture object are unchanged.

In the patched tree `npm test`, `test-render`, `test-map`, `test-market`, `test-menus`, `test-collection`, the phone-mile rush replay, `tsc` and the build pass.

Screenshots cannot be compared pixel for pixel: clouds drift and the view adapts its resolution to the frame rate.

## Replay the browser runs

With `agent-browser` and Chromium installed. Build the base into one directory and the patched tree into another, then preview each.

```sh
T=tools/swarm/night-memory/browser.mjs
OUT=$PWD/.amp/in/orb-backup/night
npm run build && cp -r dist "$OUT/dist-base"
git apply tools/swarm/night-memory/integrate.patch
npm run build && cp -r dist "$OUT/dist-head"
npx vite preview --outDir "$OUT/dist-base" --port 4191 --strictPort &
npx vite preview --outDir "$OUT/dist-head" --port 4192 --strictPort &
node $T "$OUT/h" http://localhost:4192/ parity
for scene in market town; do
  node $T "$OUT/b" http://localhost:4191/ $scene 5
  node $T "$OUT/h" http://localhost:4192/ $scene 5
done
node $T "$OUT/h" http://localhost:4192/ restore
```

Run one browser at a time. Each scene writes `<scene>.json` and a screenshot of its first run.

## Not verified

- Safari, Firefox and phone hardware. How long a browser keeps the decoded bitmap of an image is its own policy. Chromium's footprint above shows it is not held.
- Frame time in play. Both scenes are idle starts.

## Audit: what still holds canvases

Downtown after the patch, 90,140,128 bytes of canvas remain. Sheets of 512 px or more hold 66,760,848 of that:

| Sheet | Canvas bytes | Why it stays |
|---|---:|---|
| Skyline and CBD sheets, 2,048 px each | 33,554,432 | Outside this brief. Painted in code, so freeing one needs a repaint after a lost context. |
| Island overview, 2,400 × 1,600 | 15,360,000 | The mainland keepsake shows it through `LiteRenderer`. |
| Two 1,024 px painted sheets | 8,388,608 | Painted in code. |
| Four 1,024 × 384 painted sheets | 6,291,456 | Painted in code. |
| One 2,025 × 132 label and two 512 px sheets | 3,166,352 | Painted in code. |

The other 23,379,280 bytes are 64 smaller canvases, mostly labels. Elsewhere the shophouse sheet `rows.webp` (16,777,216) stays a canvas because collected rows appear in the Collection, and the HDB window sheet (8,388,608) is painted in code.

Two follow-ups would be actionable but are not low-risk enough for this change:

1. Teach `texture()` in `src/lite.ts` to read a picture that is not a canvas. That frees the overview and the shophouse sheet under WebGL, 32.1 MB, and needs a Collection check for rows and the mainland.
2. Nearly all of the 11 sheet uploads after a cold start downtown land in one frame, about 0.6 s here on either build. Uploading one sheet per frame with `renderer.initTexture` before a square swaps to its own texture would spread that.

Only the island overview exceeds 2,048 px, the smallest limit WebGL 2 allows. Three shrinks a canvas or an image the same way on such a device, so this change does not affect it. No texture was made smaller.

## Sources

Checked 2026-12-31. [Three r180 texture upload](https://github.com/mrdoob/three.js/blob/r180/src/renderers/webgl/WebGLTextures.js), MIT, © 2010–2025 three.js authors. [MDN `HTMLImageElement.decode`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLImageElement/decode), MDN contributors, CC BY-SA 2.5 or later. [Chromium memory-infra](https://chromium.googlesource.com/chromium/src/+/main/docs/memory-infra/README.md), BSD. Consulted for behaviour only. The proof image is paired Durian Roll output, resized. Map © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. [Existing credits and transforms](../../../public/map/CREDITS.txt) are unchanged, and no file under `public/` is added or edited.
