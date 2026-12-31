# Orchard Underground

After applying the patch, open [the outing](/?trip=orchard-underground) on the game server or pick **Orchard Underground** from pause. Start with a 60 cm durian at ION. Swap lines or enable **Rush hour** before entering Exit 7.

![B4 travelators, looking towards TE14](transfer.webp)

Follow yellow through the reader. At the cross stripe on B3, turn left or right and go through an open pair of doors. Stay aboard for the return or alight and catch another shuttle. Roll out at Orchard, take the B4 link, tap out and climb back to Orchard Turn. Another pass reverses the route. The lift beside each escalator gives a step-free route. In a hurry? Pause → **Lift to street** keeps your cargo without a completion bonus.

Use WASD/arrows or drag on the left. Shift or a long drag boosts. Drag on the right or use Q/E to look, R or the ↑ button to centre, T or double-tap to turn around. Pause lists the four orange-ring finds. The transfer, set, both directions and rush-hour sprint pay once each. Race to C (A in reverse) on the second island before the marked departure. A miss never ends the outing. There is no main-run timer here.

## Integration and checks

Base `c160550367f817788d02df6f09e82b80e377e7fc`. The branch intentionally contains **no applied shared edits**. Apply the patch from the root of a disposable checkout. It adds the mode link, lazy load, frame and movement hooks, pause/return actions and read access to the existing cargo batch. No new IDs in the kind table, dependencies, local save slots or network services. Main-run saves stay put; the game still shares its discovery guide and sound/steady preferences.

```sh
dir=tools/swarm/orchard-underground
git apply --check "$dir/integrate.patch" && git apply "$dir/integrate.patch"
npm ci
npm run build
npm test
npm run test-rail && npm run test-malls && npm run test-feel && npm run test-mechanics
npm run test-ui && npm run test-bundle
node --import tsx "$dir/route-test.ts"
npm run local -- --port 5180
```

The offline driver feeds stick vectors into the real `Game.step` at 12/30/60 Hz with the game's substeps. It tests both directions, all six lifts at 60 and 112 cm, a platform miss, the door sensor, alighting, glass, a pillar, the race and 20 consecutive completions. A 96 m street fixture checks size exclusion. The 4× boundary includes a real surface train car. Underground clearance is 112 cm; extra growth waits for the street. You cannot take a full-size train through a ticket gate.

To replay in a fresh Chromium profile, use an external installation of `playwright-core` (tested with 1.66.1) and set `CHROME` to the executable. Keep the dev server running. These commands use a scratch directory outside the project in ordinary checkouts; in an Amp orb use `.amp/in/orb-backup/proof`.

```sh
dir=tools/swarm/orchard-underground
proof=.amp/in/orb-backup/proof
npm install --prefix "$proof" playwright-core@1.66.1
export NODE_PATH="$PWD/$proof/node_modules"
node "$dir/play.cjs" "$proof/webgl"
node "$dir/play.cjs" "$proof/lite" --lite --repeat
node "$dir/play.cjs" "$proof/touch" --lite --phone
node "$dir/play.cjs" "$proof/movie" --lite --movie
ffmpeg -framerate 30 -i "$proof/movie/%04d.jpg" -vf 'tpad=start_mode=clone:start_duration=1:stop_mode=clone:stop_duration=2' -pix_fmt yuv420p -vcodec libx264 -crf 18 "$proof/orchard.mp4"
```

The replay advances the main animation clock at 100 ms per frame and sends browser inputs. It observes the Vite module instances; it never moves the fruit or grants cargo. The silent clip plays at 3×. Use 10 fps for game time. `--phone` exercises touch emulation, reverse rush hour, camera drag/reset, rotation, steady mode, mute and escape. `--repeat` adds 18 quick exits after the full circuit and lift return to check scene reuse. Frame timings include simulation and drawing, plus a one-pixel readback in WebGL, excluding screenshots and automation.

## Reference run

In the offline street fixture I held forward and boost at 60 Hz for nine seconds from the same 60 cm start. The original game stopped at the canopy with no pickups. With the patch, the durian entered on frame 90 and cleared the first gate with three pickups by frame 540. In the browser, I also opened the trip from a normal roll and used **Back to my roll** at NS22. The 1,904-byte market save matched exactly on return.

On the first phone playtest, resetting the camera after a drag failed when the browser skipped the click. The button now acts on pointer down as well as keyboard activation. The touch replay checks the heading after a drag and reset, then rotates the screen while paused and takes the street lift.

On a 2-vCPU Xeon 2.60 GHz Linux orb (4 GB), the 60 Hz input run finished in 66.68 seconds; reverse rush hour in 73.97. The browser returned with 15 pickups, all four finds, 1,160 points and both original save values. The station cache stayed at 255 nodes after leaving, including after 20 entries in Lite. Street scene children went from 186 before play to 187 after the first and last exits. The four shared player objects returned to the street each time.

| Work | Median | p95 | First entry / re-entry |
| --- | ---: | ---: | ---: |
| Simulation only, 60 Hz input, 98,846 frames | 0.002 ms | 0.005 ms | |
| Chromium 159 Lite, 656 frames | 24.2 ms | 35.9 ms | 103 / 13 ms |
| Chromium 159 WebGL 2, ANGLE SwiftShader, 656 frames | 163.1 ms | 225.8 ms | 552 / 114 ms |

I ran each renderer separately on the development server in an 896 × 504 viewport. The game adjusted its drawing buffer from 884 × 497 to 619 × 348 in Lite and 896 × 504 to 645 × 362 in WebGL by the first street return. First street draw took 2.94 s in Lite and 3.24 s in WebGL. Both renderers ran on the CPU; these are not phone or hardware GPU measurements. WebGL draws: 33 median, 55 p95, 64 peak. Triangles: 29,676 median, 44,742 p95, 47,752 peak.

The 695-byte rail pack is in the optional chunk. JS and CSS together take about 15 kB gzip. The 42 generated 512 × 128 RGBA signs use 10.5 MiB before mipmaps. They stay cached until leaving the outing. Normal play never imports the station.

## What the map supports

[Sources, licence and attribution](../../../public/swarm/orchard-underground/credits.txt) · [surface MRT](../../../public/map/MRT.txt) · [mall survey](../../../public/map/MALLS.txt). Use the pinned 26 December 2026 network file from the credits. Rebuild offline with `node --import tsx tools/swarm/orchard-underground/pack.ts network.json > src/swarm/orchard-underground/rail.ts`. The generator verifies the SHA-256, projects the two local equirectangular frames as in `mrt.py` (metres east/south of 1.285° N, 103.856° E), checks the running rails against each island's axis and differences adjacent stops along each track. The adapted data remains ODbL 1.0. No floor plan, graphics or recorded audio were imported.

The LTA-derived Exit 7 point projects to (−2651.90, −2008.87). Use the existing pavement-adjusted `NS22:7` canopy at (−2660.4, −2007.7), 8.6 m away, to match the playable mall street. Approach from 9.2 m out, heading 311°. The red NS22 island is 11.55 m wide in the network, brown TE14 11.84 m. A → Newton → Jurong East; B → Somerset → Marina South Pier; C → Great World → Sungei Bedok; D → Orchard Boulevard → Woodlands North. The adjacent TE13 frequency page still mentions Bayshore; the pinned network and Orchard visitor reference supply the later destination.

[Public station descriptions](https://landtransportguru.net/orchard-station/) place the shared access at B1, ticket halls at B2, island platforms at B3 and the paid transfer with travelators at B4. We unfold those connections into 134 m of playable space with the two ends representing the same B1 access. Depths, bends, lift shafts, art, shops, gate banks, a single short car per side and the four abbreviated neighbouring platforms are inferred. These are same-side return shuttles, not real scheduled turnbacks. The 10/12 s peak and 16.5/19.8 s regular cycles, 4.8/7.2 s dwell and crowd counts are gameplay choices informed by LTA’s roughly 2–3 versus 5–6 minute service intervals. The simplified stations are not a navigation aid.
