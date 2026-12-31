# Seletar flypast

After applying [the integration patch](integrate.patch), open `/?trip=seletar` or **Pause → Day trips → Seletar flypast**. This is a separate untimed outing. Your street or market roll stays in its original slot.

![The Oval approach, take-off run, twin prop at A, trainer at B, business jet at C and formation flypast](flight-log.webp)

1. Roll straight up the picnic trail to orange A. Face the runway and hold the pad as the twin prop lifts off. The fence stops the roll.
2. Move right 15 m to red B for the trainer. When the prompt changes to C, boost left 30 m for the blue business jet. Release as soon as the guide says **Hold this spot**. The aircraft cross at 5.5, 16.5 and 27.5 seconds, then repeat every 33 seconds.
3. Spot all three in any order to stamp the trip and see the formation. Each new aircraft earns 250 points. Three consecutive passes pay another 500 once. Explore after finishing or try `/?trip=seletar&return=giant` for a 12 m roll, narrower pads and a ±0.38 s window instead of ±0.85 s.

Use arrows/WASD, Shift or Space to boost, Q/E or drag to orbit, wheel to zoom, R to face the runway and T to turn. Esc pauses; Tab then Enter returns to your roll. On touch, drag on the left to roll, farther to boost, and on the right to look. Tap the prompt to face the runway or the flight log to pause. Sound and steady camera share the main preferences. Only the stamp persists from the outing.

The [source note](../../../public/swarm/seletar/SOURCES.txt) covers JTC, OSM, CAAS and OurAirports, the transform and licences. The public side is an interpretation, with a shortened runway and invented timetable. The outing uses existing kinds, rolling physics, cargo, rider animation, expressions and renderers. The local scene and sound synthesis require no live feeds or separate map pack. The patch adds a registry row, a lazy launch and a 35,150-byte copy of [the card](../../../public/swarm/seletar/seletar.webp).

## Reproduce from a clean checkout of `swarm/seletar` with Node 24

```sh
BASE=3e3f56aa45cc2d679c3250e54584e0625a5a3c44
node tools/expeditions/preflight.mjs seletar "$BASE"
git apply --check tools/swarm/seletar/integrate.patch
git apply tools/swarm/seletar/integrate.patch
npm ci --no-fund --no-audit
npm run build
npm run test-trips
npm run test-airport
node --import tsx tools/swarm/seletar/play.ts .amp/in/orb-backup/frames
npx vite preview
```

`play.ts` runs [the control checks](test.ts) before drawing. It samples stick axes and boost, without changing pose, size or pickups after entry. Inspect `trail-{1,120,165,495,825,945}.png` in order for the six frames above. To regenerate the card with ImageMagick, run `magick .amp/in/orb-backup/frames/trail-135.png -resize 768x -crop 768x290+0+95 +repage -quality 90 public/swarm/seletar/seletar.webp`.

## Playtest results

- At 20, 30 and 60 Hz, the direct run collected 27 items (1.49 m), the left detour 22 (1.37 m), and the giant 53 (12.48 m). Waiting seven seconds missed A, then B → C → A earned the stamp on the next circuit. Boosting at the rail and turning away denied a sighting at both sizes. Reversing cleared the fence.
- In the first giant replay, the loaded durian completely hid the trainer at 16.5 s. Increasing only the giant camera elevation from 0.47 to 0.78 radians cleared its silhouette in `giant-495.png`. The windsock also crossed the jet at C, so it now stands beyond that pad.
- In Chromium, played Shift+W → D → A to the stamp, muted, changed steady mode, paused and resumed, then exited via Esc → Tab → Enter. Re-entered in portrait with `&save=street&return=giant`. Both save keys retained their test strings through departure and the return URLs were `/` and `/?save=street`. `&webgl` with `WEBGL_lose_context` while rolling paused until restore and allowed the next catch. Touch emulation at 390 × 844 caught A, orbited and recentered; after resizing to 734 × 330 the exit was still reachable.

## Measurements

Linux orb, Intel Xeon 2.60 GHz, Node 24.24.0, 640 × 360 Lite at a simulated 30 Hz. Milliseconds, p50 / p95 after the first second for updates (three substeps including cargo); Lite draws include the first capture and exclude PNG encoding. Max calls and triangles are separate peaks across selected frames. Construction excludes module loading. These routes have different scope: the island streams streets, the outing only builds the park.

| Route | Construction ms | Update ms (n) | Lite draw ms (n) | Peak calls / triangles | Pack bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Outdoor baseline | 1934.12 | 0.573 / 0.997 (150) | 4 captures, 11–161 ms | 66 / 41,256 | 11,047,450 |
| Boardwalk cold | 229.52 | 0.015 / 0.098 (1050) | 23.11 / 58.75 (42) | 47 / 55,842 | 0 |
| Boardwalk warm | 164.06 | 0.011 / 0.058 (1050) | 16.06 / 33.92 (42) | 47 / 55,842 | 0 |
| Giant | 74.30 | 0.012 / 0.068 (1050) | 15.41 / 37.50 (42) | 64 / 78,012 | 0 |

The outdoor run used `tools/play-route/route.ts` at the base commit, x=1168, z=−13799.71, yaw=−56.67°, d=0.6. Roll forward for two seconds then boost right for four. Capture frames 1, 60, 120 and 180. No viewing cues, aircraft or pickups appeared there.

The trip allocated 209,088 bytes of diffuse RGBA textures before mipmaps. Scene objects including the root went 105 → 135 → 1 (giant: 105 → 151 → 1). Twenty construction, finish and disposal cycles left only empty roots and gave one finish each. This checks scene ownership, not GPU heap reclamation. The production chunks were 19,724 bytes JS and 2,247 bytes CSS before gzip. Ordinary startup made no Seletar requests; opening Day trips can load the card.

In a separate 20 browser round trips alternating slots, each entry showed one view and 0/3 spotted. Each keyboard exit returned to the requested URL without loading Seletar resources. The Lite measurements above overlapped a browser test. In Chromium 159, the first production Lite view appeared at 611 ms from navigation and a cached giant visit at 155 ms (different viewports). Forced WebGL 2 at 640 × 360 CSS pixels, DPR 2, used ANGLE Vulkan **SwiftShader**. The recovery run peaked at 37 draws and 77,382 input triangles. Frame intervals across 59 samples including context recovery and capture measured 200 / 633 ms. That software path was slow. This is neither isolated GPU time nor a phone benchmark. No physical GPU, controller or handset tested.
