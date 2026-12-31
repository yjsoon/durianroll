# SkyVille at Dawson

Open [SkyVille](http://localhost:5173/?trip=skyville) on the **patched local build**. Boost straight into the centre lift. Roll through the red flower on 36, turn right along the green path and board the lift to 47. Take the second flower, then cross the roof to the Dawson Road lift. Cross the peach path on 1 for 1,000 points and a Day trips stamp. Keep rolling afterwards.

Try the outer garden path before you outgrow the 1.6 m trellis, or go around it. Grow to 2.28 m and bring back a roof kite for another 500 points. The western lift lets you do the roof first. The trip keeps its own clock and collection. Only the stamp and preferences persist.

![Dawson Road, lift, ixora, roof entrance, roof crossing, return lift, descent and home](route.webp)

WASD/arrows roll, Shift/Space boosts, Q/E or mouse drag looks, T turns, R centres, B flicks, +/− zooms. On touch, drag left of centre to roll (farther to boost), right to look. Esc pauses. From pause, Tab then Enter returns to the original roll. Sound and steady camera use the existing settings.

## Reproduce with Node 24

Branch `swarm/skyville`, base `3e3f56aa45cc2d679c3250e54584e0625a5a3c44`. Use a clean checkout of the branch. The patch adds one registry row, one dynamic import and the menu copy of the 31,726-byte gameplay WebP. No new kind numbers. The ordinary outdoor game remains available before applying the patch.

```sh
BASE=3e3f56aa45cc2d679c3250e54584e0625a5a3c44
node tools/expeditions/preflight.mjs skyville "$BASE"
git apply --check tools/swarm/skyville/integrate.patch
git apply tools/swarm/skyville/integrate.patch
npm ci
node tools/swarm/skyville/pack.mjs
git diff --exit-code public/swarm/skyville
npm run build
npm test
npm run test-trips
node --import tsx tools/swarm/skyville/test.ts
node --import tsx tools/swarm/skyville/frames.ts .amp/in/orb-backup/frames
node --import tsx tools/swarm/skyville/baseline.ts .amp/in/orb-backup/frames
npm run local
```

`frames.ts` saves the moving Lite view once per second. The sheet uses 00, 06, 11, 15, 22, 27, 29 and 33. `baseline.ts` uses the unchanged outdoor route runner; it also runs before patching. For a full browser lap with a simulated standard gamepad, use a **fresh disposable** agent-browser session with no stamp, against the server above:

```sh
agent-browser --session skyville --restore open 'http://localhost:5173/?trip=skyville&lite=1&save=street'
agent-browser --session skyville --restore set viewport 640 360 2
agent-browser --session skyville --restore wait '#skyville'
node --import tsx tools/swarm/skyville/browser.ts skyville
```

## Playtest, 31 December 2026

The normal Dawson approach had no lift or pickup trail. Both runs start at 60 cm facing the block and boost forward. The outing then uses steering and a compact local scene, so the costs below are different workloads, not a city speedup.

| Node 24.24, Lite 864 × 486, 30 Hz | Result | Update p50 / p95 (ms) | Scene setup (ms) |
| --- | --- | --- | --- |
| Base, 12 s | 0 finds, street only | 0.567 / 1.433 (330) | 2,546 |
| Trip, first lap | 36.1 s, 85 finds, 3.20 m | 0.041 / 0.240 (1,053) | 225 cold |
| Trip, second instance, 21 laps | stable load | 0.012 / 0.027 (19,813) | 87 warm |

Two virtual Intel Xeon CPUs at 2.60 GHz. Setup includes local data and scene construction, excluding module startup. First lap view work without raster: 0.072 / 0.277 ms (1,018 samples). Lite draw including raster: 37.6 / 73.5 ms (37 sampled frames, 27–84 mesh submissions, 51,256–111,917 triangles). 140 scene nodes at entry, 184 loaded and unchanged across 20 more laps, 1 empty scene root after leave. Unique scene maps: 4,363,920 bytes estimated RGBA before mipmaps. Dawson JSON: 2,252 bytes. Deferred JS/CSS: 9.98/0.77 kB gzip.

Chromium 159 WebGL2 via ANGLE SwiftShader, 640 × 360 CSS, DPR 2 with adaptive resolution: first 90 active frames from street through lift, p50/p95 133.3/466.6 ms, 30/36 draw calls, 82,946/87,490 triangles. These slow software frame intervals include startup. They are **not hardware GPU timings**. To sample, pass `--init-script "$PWD/tools/swarm/skyville/probe.js"` to a WebGL-capable browser session, open `/?trip=skyville&webgl=1`, hold boost and forward and inspect `skyStats.frames` (interval, calls, triangles). No physical phone, controller or discrete GPU tested.

- At 12, 20, 30 and 60 Hz the direct route finished in 35.6–36.2 seconds. Roof-first intentionally missed the ixora, failed to stamp, rode back, paused mid-lift under opposing inputs and recovered. The outer lap brought back 109 finds including 17 kites. Twenty additional loaded laps after sweeping the bypass added no points or finds.
- The loaded camera swung behind the lobby and canopy at 31–35 s, hiding the durian. Splitting foreground batches and cutting away obstructing walls, foliage and canopy kept it visible in the replay. Door edges and planters can still cross the foreground. Portrait inspection also caught a prompt shadow touching the credits; the raised prompt cleared them at 390 × 844.
- Browser replay recorded exactly one `sgTrip/skyville` write and unchanged saves. Returning via keyboard restored the market (6 finds, 16 s) and street (11 finds, 38 s) slots. Re-entry kept the stamp and reset the outing. Neither main roll requested the trip module, CSS or survey. Verified resize, mute, pause/resume and forced WebGL loss while ascending: 10 finds stayed aboard through recovery to 36.

The three playable stops and through-lifts are illustrative, not a navigation guide. See [sources, map licence and layout assumptions](../../../public/swarm/skyville/SOURCES.txt).
