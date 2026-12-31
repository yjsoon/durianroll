# Singapore River Run

After applying the patch, open [the river](http://localhost:4173/?trip=river-run) or pause a regular roll and choose **Singapore River Run**. Hold ↑ and Shift. The guide turns with the bank, but you control the speed and can steer off at any time.

![Robertson Quay, looking towards Alkaff Bridge](robertson.png)

- Stay on the promenade for pepper, tea, silk and a letter. Cross Read Bridge to the right bank. The gold diamonds mark the four pickups. The Fullerton is just beyond Cavenagh. Turn back or explore after delivery.
- Steer right at the start to float. Close on a departing boat, then ease off boost to stay in its wake for two seconds. Any of the eight boats counts. Surf before delivery for an extra 500 points. Boost between the flags under Ord for a nine-second surge. Leave via a sloping bank, timber jetty or river stairs.
- Pause and choose **Giant return** to start another outing at 48 m. Roll over the bridges and collect all eight 12 m boats. Give the first one about ten seconds to clear Cavenagh. If you miss it, turn downstream and intercept it after it leaves the jetty. Bring the fleet back to Robertson.

WASD or arrows steer, Shift/Space boosts, B winds a flick, Q/E or drag orbits, wheel or −/= zooms. R restores the guide, T turns around and Esc/M/C opens the route, settings and **Back to my roll**. On touch, use the stick and Boost together, drag the scene to look, hold then release to flick, tap the destination to switch guide/free steer, ↻ to turn and the score to pause. The shared controller also supplies movement, camera, boost, wind and menu input.

## Integration

Branch `swarm/river-run`, based on [`c160550367f817788d02df6f09e82b80e377e7fc`](https://github.com/yjsoon/durianroll/commit/c160550367f817788d02df6f09e82b80e377e7fc). The committed branch contains only the three excursion folders. In a disposable checkout, apply [integrate.patch](integrate.patch) once. When combining outings, keep one early `trip` dispatcher in `launch`, one `switchMode` query setter and one menu entry per outing. No dependency changes.

The shared launch path used to have no continuous trade trail or scheduled river service. This outing loads its own corridor instead of overlaying a second set of bridges, boats and shops on the island. It reuses `Game`, the durian, cargo animation, 4× rule, buoyancy, camera, both renderers, Cavenagh and the hotel. The entire document changes on entry/exit. Main mode saves before leaving; the river writes only the shared sound and motion preferences. Outing progress is deliberately temporary. IDs start with `river-run/`; [local kinds](../../../src/swarm/river-run/boats.ts) 401–405 never enter the island catalogue or saves.

## Reproduce from the repository root

```sh
git apply --check tools/swarm/river-run/integrate.patch
git apply tools/swarm/river-run/integrate.patch
npm ci --no-fund --no-audit
python3 tools/swarm/river-run/pack.py
git diff --exit-code -- public/swarm/river-run/river.json
npm run build
node --import tsx tools/swarm/river-run/test.ts
npm test
for t in test-buoyancy test-water test-harbour test-mechanics test-audio; do npm run "$t" || exit 1; done
```

For browser checks, serve the build with `npx vite preview --port 4173 --strictPort`. In a second terminal set `PLAYWRIGHT` to the absolute path of an external `playwright/index.mjs` and `CHROME` to its Chromium executable. Run the checks and record the actual Lite scene with FFmpeg on PATH:

```sh
node tools/swarm/river-run/browser.mjs http://localhost:4173/ .amp/in/artifacts/river 20
node --import tsx tools/swarm/river-run/capture.ts trade .amp/in/artifacts/river
node --import tsx tools/swarm/river-run/capture.ts surf .amp/in/artifacts/river 10 26
node --import tsx tools/swarm/river-run/capture.ts giant .amp/in/artifacts/river 10 31
```

The clips use a small score overlay, no audio and 15 fps playback. [The driver](play.ts) feeds the game axes and boost from entry, even for clips starting later. No route playback, forced pickups, size edits or position jumps.

## What ran

| Input | To Fullerton | Home at Robertson | Result |
| --- | ---: | ---: | --- |
| Promenade, 30 Hz | 124.57 s | 217.83 s | All four parcels dry, 337 unique pickups round trip. The guide takes to the water on return when Ord is too low over the paving. |
| Water, 60 Hz | 102.10 s | 193.08 s | Seven underpasses, Ord sprint, 164 pickups. |
| Wake chase, 12 Hz | 112.42 s | 203.75 s | Two seconds of surf and Ord sprint, 164 pickups. |
| Giant, 30 Hz | Starts there | 29.80 s | All eight launches, 66.11 m finish. A separate immediate start missed one, turned back, recovered it and earned the reward once. |

The [offline checks](test.ts) compare the 2,027 m fairway and ±6 m lanes to the original `Shore`: 6,075/6,075 samples wet. At 3.3 m inland, 4,059/4,075 samples agree with the dry map. The game rounds corners and trims small cut-ins. The trail is 2,169 m including Read. The test also checks all six landing slopes, wall and bank contact, hull corners through the service cycle, two boats passing at a stop, wake delay, clearance, pause and the pickup threshold.

One combined run took the pepper, followed KAYA's wake, steered left out of the water and earned the 1,500-point express delivery. A separate camera pass sampled 137 lens positions inside bridge footprints, all below the ceilings. Coasting through Ord without boost gave no surge. The shared market-to-MBS replay reached MBS in 124.33 s at 60, 12 and 5 Hz.

See [map credits and approximations](../../../public/swarm/river-run/SOURCES.txt) for OSM, LTA and URA sources. The service timetable, river steps, low banks, bridge headroom, Read ramps and shop arrangement are for play, not navigation. Only Read has a small-player deck crossing. The other bridges are underpasses for the small durian and obstacles to roll over on the giant trip.

## Cost on the test machine

Two Intel Xeon vCPUs at 2.60 GHz, Linux, Node 26.15.1. The production build loads 38,082 / 3,547 / 8,907 bytes of outing JS/CSS/JSON (16,879 / 1,270 / 3,484 with Node gzip). No new texture or audio files. The river uses the shared ambience plus synthesized cues. Geometry batches cover 48 m of bank; detailed fronts drop out beyond 88 m.

The uncut 126 s Lite clip at 720×404 took 63.17 s to produce. Scene construction took 551 ms after module and data load. Over 1,890 frames, simulation plus rolling contact cost 1.24/5.13 ms median/p95 for six 90 Hz steps per frame. Including CPU drawing, the same samples took 29.96/47.85 ms, excluding the overlay and encoding. Scene meshes before/after disposal: trade 1,119/0, surf 1,103/0, giant 1,121/0. These are graph counts, not a heap measurement.

Chromium 159, 720×404, Playwright 1.66.1, forced WebGL 2 (`&webgl=1`): first draw observed at 1,077 ms cold and 970 ms on reload. Across 49 moving frames after warm-up, median/p95 were 109/116 draw calls, 91,477/95,022 triangles and 309.8/480.2 ms between animation frames. **This is slow software WebGL** (ANGLE Vulkan SwiftShader), not a physical GPU benchmark. The browser can still select SwiftShader despite the performance caveat check. Use `&lite=1` to force the faster CPU renderer on this machine.

The [browser check](browser.mjs) entered from the main pause menu and returned 20 times (10 market, 10 street). Each trip reset its score and cargo; both saved rolls and the guide compared byte-for-byte across each visit. One game canvas remained and no river resources loaded in the main document. After final camera and menu polish, both saves passed another round trip. Chromium touch emulation at 390×844 and 844×390 passed simultaneous stick/boost, first pickup, pause, resume, turn, reduced motion, mute, resize and exit. No physical phone, hardware GPU or gamepad was available for measurement.
