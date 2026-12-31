# Start the Kallang Wave

Base `b31313fdf417ad17cd405dda7c35424e714dd0e5`, branch `swarm/kallang-wave`. Apply `git apply tools/swarm/kallang-wave/integrate.patch` once on the branch. Use Node 24, `npm ci`, `npm run local` and `/?trip=kallang-wave` (append `&lite` for CPU rendering). [Sources and fictional details](../../../public/swarm/kallang-wave/SOURCES.txt).

Hold Shift+W from the 60 cm CC6 start (0,92, facing −Z). Cross red, gold and jade at over 3.05 m/s, each within 6.8 s of the previous line. To break the wave, stop after red for eight seconds. Back up to Z 51 and boost again. Roll into the ball, wait for “Catch the return”, then Shift+S to the red track. Hold Shift+A or Shift+D for a lap. You can bank the lap before the wave instead. Partial laps unwind on reversal and reset on grass. Esc opens instructions, steady camera/static lights and exit. On touch, drag the left side at least 76 px to boost; use the right side to look.

## Integration

- `src/day-trips.ts` lists the card, `public/trips/kallang-wave.webp` supplies the image, and `src/main.ts` imports `launch` before island boot. No new map, dependency, numeric prop ID or roll save. The normal Toa Payoh match scores but has no timed stands or lap.
- `index.ts` reads keyboard, pointer and standard pad input. `Stadium.step` advances Game, walls, wave, Play and signed lap. `src/kick.ts` lets this Play opt into existing backspin on misses. The goal awards growth via Game.bank. Only a legal pickup plus a lap calls `stampTrip`; `leaveTrip` preserves the return slot.
- `Arena.draw` updates one crowd mesh, MatchView, player and cargo. `src/view.ts` permits mapless attach and exposes the resize callback for removal. Pause/loss stops simulation, restoration waits for Resume. Page exit cancels the loop, handlers, shots and sound and frees the scene and renderer. Back-forward cache pauses instead.
- `ui-test.ts` registers a standalone replay, including mute, steady mode, stamp, context loss and both save sentinels. Reproduce with `node --import tsx ui-test.ts kallang-wave` or add `--built` after `npm run build`. Also run `npm test`, `npm run test-trips`, `npm run test-angles`, `npm run test-courts` and `npm run test-grounds`.

## Replay and cost

`node --import tsx tools/swarm/kallang-wave/test.ts` drives both directions at 12/20/30/60 Hz, including timeout and retry, pause during flight, both tunnel edges and lap first. Separate boundary fixtures cover a 12 m fruit, soft goal and both posts. No movement warps in the runs. On Chromium SwiftShader at 340 × 700 (emulated touch), a drag from (105,495) to (110,395) originally missed by 5.4 m. After snapping near-axis drags, it scored and earned the left stamp. Keyboard earned the right stamp. The camera now lifts at the goal so the return stays in frame; the floor no longer gets cut by wall transparency. Both runs retained the stamp across forced WebGL loss, restoration and reload. To recreate the card, capture the 960 × 540 view at 2× just after jade (24 s boosted), hide only `#kallang`, crop 1920 × 725 at (0,154) and scale to 768 × 290 WebP quality 88.

Node 24.24.0, Linux x64 Xeon 2.60 GHz orb, 640 × 360 DPR 1 Lite CPU renderer. Milliseconds, one cold and one warm control at 30 Hz. `node --import tsx tools/swarm/kallang-wave/bench.ts --control` uses the same unboosted W input, Toa Payoh start and camera on each revision (copy just this script into the equivalent tools directory on base).

| Control | Load cold/warm | Update p50/p95 warm (150) | View p50/p95 warm (149, no raster) | Lite calls / triangles frames 1, 74 |
| --- | --- | --- | --- | --- |
| Base | 2280 / 1499 | 0.464 / 0.958 | 0.626 / 0.934 | 420 / 101979, 441 / 102006 |
| Integrated | 2282 / 1492 | 0.451 / 0.690 | 0.648 / 0.887 | 420 / 101979, 441 / 102006 |

Both controls loaded 12,503,341 map bytes, 10 visible textures, 198 geometries. Treat timing differences as noise. Without `--control`, the benchmark drives 20 arena lifetimes through a live shot. Scene construction after imports: 177 cold, 64 median warm (19). Update p50/p95 0.013/0.062 (1,940); full Lite draw 12.21/16.33 (129 sampled frames). Entry 28 calls / 60,974 triangles, shot 29 / 58,498. No map requests. Three label textures (1,340,592 RGBA bytes before mipmaps), 70 geometries at the shot. After each exit: no attached scene children, canvas, resize callback, moving ball, advancing clock or undisposed scene geometry/texture. These are disposal counters, not heap or driver-memory measurements. No hardware GPU timing or physical phone test.
