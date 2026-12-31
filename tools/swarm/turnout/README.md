# Turnout

A surface MRT set no longer jumps between platforms when it turns back. It keeps one platform through the cab change and changes rails on a crossover further out, where the two mapped rails already run side by side. Motion only: no new items, IDs, save keys, art or data.

![Jurong East, base and patched](jurong-east.webp)

Rows: 0.5 s before the cab change of `mC:NS10:0`, 0.5 s after, 60.5 s after. On the base the set moves from the fourth rail to the second, over the East West train standing between them.

## Provenance

Review #77 (route-check) reported a 32 m coach jump at Jurong East (`src/mrt-data.ts:306–343`, drawn by `src/mrt.ts:84–91`). Base `6573e745b65608715e59be828a6e17ba9488f1fe`. All code here is original and uses no source beyond the repository. The alignment is the existing `src/mrt.json`; its attribution in `public/map/MRT.txt` is unchanged. The crossovers are fictional: the map has no switch there, and which platform a set uses is the game's choice, not LTA's.

## Cause

At a terminal a set runs in on one path and out on its partner (`NS10` in, `NS00` out). The base swaps paths in the middle of the terminal dwell and re-places the standing train at the other path's stop. The two stops are different platforms: 31.92 m apart at Jurong East, 14.14 m at Pasir Ris, 14.33 m at Tuas Link. The Changi shuttle shares one rail at Tanah Merah and never jumped.

## Implementation

`src/swarm/turnout/index.ts` (111 lines, 1.95 kB minified) exports `turnout(run, berth, terminal)`. It returns the route a set takes on the path `run` when its platform is on `berth`: the `berth` rail from the buffers to the crossover, 12 blended pieces of 7.5 m, then the `run` rail unchanged. The crossover is the first 90 m, at least 110 m past the platform, where the mapped rails stay within 7 m and 0.3 m in height. Routes are built on first use and cached per path.

`integrate.patch` adds seven lines to `placeTrain` in `src/mrt-data.ts`: when the timetable puts a set on a path that is not its own, it uses that path's route to its own platform. So each set berths at the platform of the rail in its ID, as both Jurong East platforms did on the base, but without the move.

| Sets | Now | Crossover from platform |
| --- | --- | --- |
| `NS00`, `EW00`, `EW12` | arrive over the crossover, leave straight | 911–1000 m, 271–360 m, 791–880 m |
| `NS10`, `EW10`, `EW02` | arrive straight, leave over the crossover | 871–960 m, 271–360 m, 801–889 m |

Past the crossover the route has the original points, spans and timetable, so every stop, tunnel portal and cycle length is the base's. The two rails differ in length between platform and crossover (41 m at Jurong East, 13 m at Tuas Link); the terminal stand absorbs it.

## Integrate

```sh
git apply --check tools/swarm/turnout/integrate.patch
git apply tools/swarm/turnout/integrate.patch
npm ci && npm run build
node --import tsx tools/swarm/turnout/test.ts        # 6 s; add `full` for a whole cycle, 40–47 s
```

The test needs no patched tree: it copies five files to a temporary folder twice, base and patched, and compares them. It also runs after integration, reversing the patch for the base copy.

## Verification

Node 26.15.1, Linux orb. `test.ts full` places all 70 trains (420 cars) at 30 Hz for 3,252 s, 97,566 frames, on both copies. The default run covers one headway (356 s), which shows every timetable phase because sets on a path are evenly spaced copies; the test asserts that spacing.

| Path | Largest step in one frame, base → patched | Terminal stand | Car frames changed | Nearest other train while off the base rail |
| --- | --- | --- | --- | --- |
| `NS00` | 32.00 → 0.78 m | 4.0 s, jump, 4.0 s → 5.6 s | 18.2% | 334 m |
| `NS10` | 32.00 → 0.78 m | → 10.3 s | 20.1% | 332 m |
| `EW00` | 14.21 → 0.78 m | → 7.9 s | 2.2% | 873 m |
| `EW10` | 14.21 → 0.78 m | → 8.0 s | 2.2% | 874 m |
| `EW02` | 14.37 → 0.78 m | → 7.2 s | 1.7% | 488 m |
| `EW12` | 14.37 → 0.78 m | → 8.7 s | 1.7% | 481 m |
| `CG00`, `CG10` | 0.62 → 0.62 m | unchanged | 0 | |
| `EW01`, `EW11`, `NS01`–`NS04`, `NS11`–`NS14` | 0.78 → 0.78 m | no terminal | 0 | |

0.78 m is timetable speed (17.5 m/s) times the 4/3 a train reaches leaving a station. The test also asserts, on every frame:

- Active, cab end, tail marker and clipped length equal the base for all 420 cars; cabs change only on a standing train.
- A changed car is within 60 m of the crossover's far end and at most 3.6 m beyond the span it reports. A car is at most 3.11 m off a mapped rail, on a crossover no steeper than 1 in 8.6.
- Rolling pickups: a 6 m fruit against car 2 at the platform keeps `touchesCar` contact for the second around the cab change (base: lost on all 38 turning sets). With cars 4 and 5 taken they stay out and the tail marker matches the base. A taken span in the middle of a crossover hides exactly the cars over it.
- Saved state: a new network at the same street time gives the same six poses. A brake pulse started on the crossover stays smooth, a second network given the same `braked` and `release` (what `rail-resume` restores) matches it on every frame, and the set is back on the timetable after 3 s. `near()` still finds a set on the crossover.
- Rail glow reads only the car pose and cab end, both covered above.

On a patched tree these also pass: `mrt-test.ts`, `test.ts`, `mechanics-test.ts`, `visibility-test.ts`, `tools/swarm/{mrt-snake,rail-resume,rail-glow,return-ticket,sign-trail}/test.ts` and `npm run build`.

`render.ts <folder> <label>` drew the frames above with the Lite renderer, once on each tree; ImageMagick joined them.

## Performance

Placing all 70 trains cost 88 to 109 µs a frame across six runs, and the patched copy was within 2% of the base in each (108.5 → 106.7 µs on the last full run). Each of the six routes is built once, on the frame a set first needs it: 0.1–2.3 ms each, about 5 ms in total. They hold 2,723 points, roughly 130 kB (estimated from array sizes, not measured). No per-frame allocation, no new draw calls or textures.

## Limits

- Not run in a browser or on a phone, and no WebGL frame; the picture is the CPU renderer.
- The viaduct shows no switch. A car on a crossover overhangs the gap between the two beams, up to 2.5 m wide.
- The Jurong East stand is now 5.6 s for `NS00` and 10.3 s for `NS10` instead of 8 s. A stand below 0 s would need rails differing by more than 70 m; the test fails before that.
- For about a minute per turnback a set runs against the usual direction on its platform rail. No other train comes within 332 m, but only the timetable keeps them apart.
- A save from the base, loaded after this patch, finds a turning set that was between platform and crossover on the other rail: up to 61 m away at Jurong East, 23 m at Tuas Link, 14 m at Pasir Ris. Elsewhere poses are identical.
- The comment above `near()` in `src/mrt-data.ts` still says each car centre lies on a mapped segment. Its 32 m margin covers the longest half span (18.15 m) plus the 3.6 m; the comment was left alone.
