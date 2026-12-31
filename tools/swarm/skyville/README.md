# SkyVille at Dawson

Open [SkyVille](http://localhost:5173/?trip=skyville) on the local build. Boost straight into the centre lift. Roll through the red flower on 36, turn right along the green path and board the lift to 47. Take the second flower, then cross the roof to the Dawson Road lift. Cross the peach path on 1 for 1,000 points and a Day trips stamp. Keep rolling afterwards.

Try the outer garden path before you outgrow the 1.6 m trellis, or go around it. The second bloom attaches a tiny SkyVille block to your durian. Grow to 2.28 m and bring back a roof kite for another 500 points, even on a later lap. The western lift lets you do the roof first. The trip keeps its own clock and collection. Only the stamp and preferences persist.

![Dawson Road, lift, ixora, roof entrance, roof crossing, return lift, descent and home](route.webp)

WASD/arrows roll, Shift/Space boosts, Q/E or mouse drag looks, T turns, R centres, B flicks, +/− zooms. On touch, drag left of centre to roll (farther to boost), right to look. Esc pauses. From pause, Tab then Enter returns to the original roll. Sound and steady camera use the existing settings.

## Reproduce with Node 24

The integrated build already includes the Day trips link. The old integration patch documents the original branch.

```sh
npm ci
node tools/swarm/skyville/pack.mjs
git diff --exit-code public/swarm/skyville
npm run build
npm test
npm run test-trips
node --import tsx tools/swarm/skyville/test.ts
node --import tsx tools/swarm/skyville/lift-test.ts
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

## The three landings

```text
                       West             Centre          East
47 · Roof Park         ↕ to 1                           ↕ to 36  Frangipani
36 · Sky Garden                         ↕ to 1  Ixora   ↕ to 47
01 · Dawson Road       ↕ to 47          ↕ to 36
```

The entrances on 1 and 47 face south and those on 36 face north. Every car is 5 m wide and has a clear 6 m floor. Roll to its centre to ride. Backing out before boarding cancels the call. The doors stay open briefly after you leave. A light curtain uses a conservative estimate of the loaded ball's radius and reverses both sliding leaves. The same solver supports the load on all decks and inside the cabin. The small trellis limits the shortcut, with two bypasses for bigger loads. The stamp has no time limit. Steady camera suppresses lift and viewpoint tilts, the flowers stay marked and captions work with audio off.

## Neighbourhood update, 31 December 2026

The survey now has 101 surrounding building records, 201 road segments and 142 sampled trees. The new backdrop uses the island façade atlas. The three landings use distinct paths, plantings and community boards. Traffic, ground-level post boxes and lifts are illustrative. Opening the trip loads 8,782 bytes of survey JSON.

The direct route still takes 35.6–36.2 seconds with 85 finds. The detour yields 109, including 17 diamond kites. We tested the delayed kite bonus and reversing at six entrances at 12, 30 and 60 Hz. The direct route also passed at 20 Hz. The local Lite replay checked contact height each frame, exactly one model block after 20 more rides around the route and stable scene counts (192 on entry, 238 loaded, 1 after leaving). The four shared suites for flats, passages, cargo and angles passed.

- On this shared machine, 37 Lite samples at 864 × 486 in a replay measured 45.5 ms median and 80.9 ms p95 including rasterisation, with 49,832–84,951 triangles. Initial setup took 317 ms. A concurrent run with other tasks was considerably slower. Scene maps take an estimated 21.5 MB in RGBA before mipmaps.
- Native software GL replays sampled once per second on the direct path and every two seconds on the kite route peaked at 91,367 triangles and 73 submissions. These samples give scene costs only. Browser, controller and handset performance need separate testing.

## Original branch playtest, 31 December 2026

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
