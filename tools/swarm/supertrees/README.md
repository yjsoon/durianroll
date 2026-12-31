# Supertree Grove

Open [the outing](/?trip=supertrees) on the patched game. Hold ↑ and Shift to climb. Choose **Garden** before the fork for the short ground hunt instead. Both routes stay open after the stamp.

![Skyway bend, real Lite frame 700](../../../public/swarm/supertrees/supertrees.webp)

Collect coral, gold and violet on the ground, or collect all three on the Skyway and descend at the opposite end. Either earns one stamp and 500 points. The default descent is dry. With five orchids including all three sky colours, press F or **Splash?** before reaching the north lift. Release boost before takeoff for the inner lily ring. Bank with A/D, then swim out anywhere. The ride and pond are fictional.

- WASD / arrows or touch stick to roll, Shift / Space or Boost to accelerate, B to flick. Q/E or drag to look, wheel or +/− to zoom, T to turn. R chooses Garden, points back at a lift or recentres on the deck. You supply all movement.
- Esc or the score opens the route, sound is at top right. Pause for steady camera, restart, giant return or **Back to my roll**. `/?trip=supertrees&return=giant` starts at 10 m: lifts accept up to 2.6 m. `&save=street` preserves the street return.
- This is a bounded, untimed outing, not a modification to the island landmark. The private orchid kind is never registered globally. The [source note](../../../public/swarm/supertrees/SOURCES.txt) documents the ODbL pack, tower alignment, illustrative paths, lifts and skyline. With the pinned tile saved locally, `node tools/swarm/supertrees/survey.mjs path/to/1_0.gz` rebuilds the pack. Play uses no third-party requests.

## Reproduce from swarm/supertrees

Node 24.24.0, base `3e3f56aa45cc2d679c3250e54584e0625a5a3c44`. From the branch root:

```sh
base=3e3f56aa45cc2d679c3250e54584e0625a5a3c44
node tools/expeditions/preflight.mjs supertrees "$base"
git apply --check tools/swarm/supertrees/integrate.patch
git apply tools/swarm/supertrees/integrate.patch
npm ci && npm run build
node --import tsx tools/swarm/supertrees/test.ts
node --import tsx tools/swarm/supertrees/frames.ts .amp/in/orb-backup/grove
npm test
for suite in trips bay water buoyancy load angles; do npm run test-$suite || exit 1; done
npm run local
```

`frames.ts` drives 35 seconds of forward input at 30 Hz, enables Splash on unlock and releases boost at 116 m. It emits street, lift, crossing, landing, a side view marking the support under the player at frame 640, and the card source. Recreate the card with `magick card.png -resize 768x384 -crop 768x290+0+45 +repage -quality 87 supertrees.webp` in the capture folder.

For the comparison, keep the same installed dependencies and run from the branch root after capturing:

```sh
git worktree add --detach .amp/in/orb-backup/base "$base"
(cd .amp/in/orb-backup/base && node --import tsx ../../../../tools/swarm/supertrees/baseline.ts ../grove)
```

## What the replays showed

- At 20, 30 and 60 Hz, forward + boost from (830.8, 370.3) grew through boarding, rose to 22 m and returned dry in 34.38–34.40 s. Seven orchids, a myna and a picnic basket; 6,020 points. Re-boarded north, stopped on the bend, turned twice, boosted into a rail and returned south without a second award. Missed the south lift to the north and steered back onto it.
- Ground stamp under the deck in 9.63–9.65 s. A giant hit the lift limit and could still finish on the ground. At 30 Hz the two water entries landed at offsets (−1.05, +0.23) and (−5.80, −3.13) m; both rolled ashore. Initially forward input followed camera yaw during launch and drifted right. The spring now resets lateral momentum and the camera turns independently. The test checks zero uncommanded lateral travel.
- Chromium touch emulation (390 × 844, coarse pointer, DPR 2) initially put a bush across the entire fruit. Reserved 7 m behind the start and checked 0.72×, 1× and 2× zoom. Two fingers on stick and boost earned the stamp. Resized to 844 × 390, paused on a moving lift, selected Splash and hit the ring. Tested reload, both return URLs with separate save sentinels, mute, steady and keyboard-only exit. No trip resources appeared on normal entry. WebGL loss at 8 m paused the lift with 15 pickups in an earlier run; restoring it kept the same height and cargo and the ride continued. No real phone or hardware GPU tested.

## CPU cost on this orb

Linux, 2 vCPUs, Intel Xeon 2.60 GHz, Node 24, Lite at 640 × 360. Times in ms. Load measures scene setup through the first non-raster update, excluding module import and network. Cold and warm are consecutive runs in one process. Fixed raster uses the identical entrance camera, projection and boosted input for 20 frames. The ordinary map had no local pickups or climb on this approach.

| Warm unless marked | Ordinary base | Outing |
| --- | ---: | ---: |
| Setup cold / warm | 2345 / 1801 | 230 / 177 |
| Update p50 / p95, first second excluded | 0.438 / 0.755 (210) | 0.021 / 0.131 (1,020) |
| Fixed Lite raster p50 / p95 | 16.09 / 25.85 | 26.02 / 29.54 |
| First frame calls / submitted triangles | 87 / 55,054 | 58 / 90,359 |
| Map bytes | 10,444,588 | 4,085 |

The closer geometry costs more to raster at the entrance. Across 45 sampled moving frames, Lite draw including view work measured 21.71 / 30.01 ms p50 / p95. Lift frame 240: 58 calls, 101,159 triangles. Splash frame 1019: 104 calls, 75,019 triangles. No new texture files for gameplay; shared 16-byte toon ramp. The 51,972-byte menu WebP is copied into `public/trips` by the patch. Twenty runs recreated the scene, rolled up 57 items each and cleared the root on disposal (216 objects at entry, 250 at the end, zero children after leaving). These are scene counts, not heap or GPU memory. Browser WebGL used ANGLE SwiftShader, not a hardware timing measurement.
