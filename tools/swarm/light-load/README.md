# Light Load

An ordinary start no longer downloads the canopy, scans the buildings or allocates the aerial pools. They arrive in small steps once the roll reaches 16 m, well before the aerial city shows at 46 m, and the city draws exactly what it drew before.

## Provenance

Written for swarm task #103 against `393f45c672927f6fa18b41a82d8a9c506a6693f1`. Everything is original to this repository: the survey is the loop from the `AerialCity` constructor made resumable, the worker repeats the download in `src/load.worker.ts`, and pool growth follows `growInstances` in `src/instance-storage.ts`. No dependencies, assets or `package.json` changes.

## Implementation

`src/swarm/light-load/` holds three pieces, wired in by [integrate.patch](integrate.patch).

- `LightLoad` is ticked once per map update. Below 16 m it returns at once. From 16 m it asks for the canopy and reads 6,000 building footprints per update, then builds `AerialCity` when both are finished. A roll that is already above 46 m (restored save, shared location, travel) finishes the survey at once, and `jump()` and the save restore wait up to 3.5 s for the city before the first frame. A failed download is retried after 1.5 s, 3 s, 6 s and so on up to every 30 s.
- `slices.worker.ts` downloads `canopy.bin` in a worker of its own and posts it as 32 messages of at most 4,096 clumps, so the main thread never unpacks 3 MB of JSON in one task. The worker ends when it has answered.
- `lean`, `room` and `reserve` replace the fixed pools. Each batch starts empty and keeps its old size (31,000 crowns, 24,000 roofs and shadows) as a ceiling. Crowns double on demand from 1,024. Roofs and shadows are taken whole when the roll passes 1,100 m or enters the strait, the two places that index them directly. Grown slots start as identity matrices and white, as Three leaves a new pool, because the aerial code only writes the cells a turn about Y changes.

The patch also sizes the peel's slot tables by the ceiling instead of the current pool, and lets the frame-pacing harness attach its aerial counters when the city appears.

## Performance

Node 26 on the Linux x64 orb, `test.ts --measure` on the unpatched and patched checkouts. Not phone hardware.

| At an ordinary start | Before | After |
| --- | ---: | ---: |
| `canopy.bin` downloaded | 807,582 B | 0 |
| Parsed canopy kept on the JS heap | 13.1 MB | 0 |
| One-message unpack on the main thread (`structuredClone`) | 40 to 57 ms | 0 |
| `new AerialCity` (scan of 129,861 footprints, pools) | 32 ms, 91 ms cold | not built |
| Aerial instance pools | 5,056,000 B | 0 |
| Files and bytes read by the frame-pacing `road` route | 34, 10,619,263 B | 33, 9,811,681 B |
| Harness load time, `road`, median of 3 | 2,669 ms | 2,421 ms |

The load times were taken while other tests ran and overlap between runs, so treat that row as direction only.

| As the roll grows (after) | Cost |
| --- | --- |
| 16 m | 32 worker messages of about 1.1 ms each, 22 survey steps of about 0.6 ms each, `new AerialCity` 0.4 ms, pools 0 B |
| 60 to 96 m | 77,824 B |
| 180 m | 155,648 B |
| 300 to 700 m | 622,592 B |
| 1,101 m (roofs and shadows taken) | 4,605,184 B |
| 1,400 m and the strait | 5,716,000 B, the same as before once every colour is painted |

Pool sizes are from the fixed tour in `test.ts`; a denser spot grows the crowns sooner, never past 31,000. The fastest possible roll (boosted, unlimited bank, real `Game.grow`) needs 17.2 s from 16 m to 46 m, so a download that takes the worker's whole 15 s limit still leaves 2.2 s.

## Verification

```sh
node --import tsx tools/swarm/light-load/test.ts --measure          # prints "aerial tour <digest>"
git apply tools/swarm/light-load/integrate.patch
node --import tsx tools/swarm/light-load/test.ts --integrated --measure --tour=<digest>
```

The standalone test covers pool growth and its ceiling, slicing, the survey in pieces against the original loop, the gate with a fake clock (nothing below 16 m, one download, survey pacing, arrival in view, retries, the fastest roll) and the worker protocol. `--integrated` checks that lean pools hold byte-for-byte what full pools hold through 22 views (land growth, strait arrival, pickups, an island, zoom-out, restored saves at three sizes) and that the real `IslandMap` asks for no canopy at start, asks once at 16 m and has the city after a jump to 300 m. `--tour` compares that digest with the unpatched build.

What I ran with the patch applied in a scratch worktree:

- Both test modes pass, and the tour digest is `e763240cf36c41d7` before and after.
- `tsc --noEmit` and `npm run build` pass. The new worker chunk is 719 B.
- `map-test.ts`, `tools/swarm/peel-island/test.ts`, `tools/swarm/scale-bridge/test.ts --quick` and `worker-test.ts` pass on both checkouts.
- Frame-pacing `full` route (240 s, 20 Hz): simulation state, sea buffers and all 12 Lite frame hashes are identical. The canopy read moves from frame 0 to frame 588 (29.4 s). The `road` route never reads it.
- Headless Chromium on the Vite dev server: an ordinary start never requests the slices worker; `?at=1.2966,103.8520&d=20`, `d=300` and `d=1500` do, the canopy is drawn at 300 m and 1.5 km, and the console is clean.

Not verified: a phone, a slow or failing network, the save restore through the menu in a browser (it uses the same `settle()` as `jump()`), and how the browser spaces the 32 messages between frames. A `?watch=full` browser run was too slow in this orb to reach 16 m, so the mid-roll path is covered by the Node harness only.

## Risks

- The canopy now depends on the network mid-roll. A player who goes offline after loading has no far canopy or roofs until a retry succeeds. Street-tile trees are unaffected.
- A restore or jump above 46 m waits up to 3.5 s for the canopy where it used to start at once and pop the trees in.
- Growing a pool replaces its instance attributes. Nothing in the repository holds one across frames, but new code must read `mesh.instanceMatrix` fresh.
- The survey now always runs after the corrected building heights have loaded. At startup it used to race them.
- Pools are not released when a large roll is reset to a small one.
- The frame-pacing `road` request list (and any other route that stays small) no longer includes `canopy`, so `compare.mjs` against its checked-in traces will report a request difference.
- The patch context in `IslandMap.jump()` sits next to landing code and may need a manual re-apply after #102.
