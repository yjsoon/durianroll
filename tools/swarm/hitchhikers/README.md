# Passengers on a durian

Base `b31313fdf417ad17cd405dda7c35424e714dd0e5`, Node 24. From the branch root:

```sh
git apply --check tools/swarm/hitchhikers/integrate.patch
git apply tools/swarm/hitchhikers/integrate.patch
npm ci
npm run build
node --import tsx tools/swarm/hitchhikers/test.ts
npm run local
```

Open `/?walk=orchard`. Hold W and zoom in with +. Watch a shopper ride under the shell, then come up waving. Pause with Escape. Hold the line into the tree or steer away. To replay the recovery, switch to Shift+S at 8 s. Steady camera freezes gestures. These reactions also work on an ordinary roll.

![Orchard pickup, Lite player camera](orchard.webp)

The base loop kept waving the same way upside down and after impact. The first revised myna also lost its wing silhouette edge-on. The final fan overlaps four dark primaries and exposes a white bar on each wing. [References and credits](SOURCES.md).

![Brace, neutral and reach samples, inspection camera](poses.webp)

## Integration

`view.ts` passes the game to `riders.ts` after flight placement and before cargo positioning and ground support. `gestures.ts` projects up through shell and seat, then combines that with resolved diameters/s, seeded street-clock phase, water and a 460 ms impact. Speed changes amplitude, not cadence. Hidden meshes skip sampling. Other callers keep their clock-only path.

`people.ts` pivots free arms, `animals.ts` bends the carried tail and `wildlife.ts` articulates paws, fingers and the attached myna fan from `wing.ts`. Outdoor `actors.ts` still calls the original bird flight path. Dynamic riders already bypass static `cargo-draw.ts` batching. No new IDs, root transforms, save fields, collision proxies, timers or listeners. Existing seat removal releases the rider; the pose cache retains up to 18 lazy gesture meshes per kind plus shared wardrobe variants. Support reads the displayed geometry.

## Replay and cost

```sh
node --import tsx tools/swarm/hitchhikers/test.ts frames
node --import tsx tools/swarm/hitchhikers/poses.ts poses.png
node --expose-gc --import tsx tools/swarm/hitchhikers/profile.ts
```

The optional `frames` argument records 10 fps PNGs, including `orchard-027.png` above. Use `ffmpeg -framerate 10 -i frames/birds-%03d.png -pix_fmt yuv420p birds.mp4` for the revised flap. Signed post-landing turns by pickup ID: Orchard 2.35 (30 Hz), cats 2.17 (20), dogs 2.45 (30), birds 2.79 (30), MacRitchie 2.41 (60). Otters adds a boosted left turn into water in portrait at 20 Hz. No dry vertex more than 0.1 mm below support. Separate fixtures cover inversion, stillness, bump decay, colour, topology, hiding, steady mode and 20 rebuilds of 50 riders (144 dressed poses reused, zero children after clearing).

For comparison copy `profile.ts` to the same path on base. Linux orb, two Xeon Platinum vCPUs, Node 24.24, Lite CPU, 640 × 360 emulation. Straight ahead at Orchard, 6 s at 30 Hz, default zoom. First load then same process; first second excluded from timings. Times in ms, median / p95. Shared CPU varies; these runs do not establish a load speedup.

| Run | Load | Simulation (150) | View without raster (149) | Frame 120 raster (1) |
| --- | ---: | ---: | ---: | ---: |
| Base cold | 2849 | 2.15 / 4.25 | 4.42 / 12.70 | 851 |
| Patched cold | 2795 | 1.27 / 3.22 | 2.99 / 8.74 | 646 |
| Base warm | 2271 | 0.95 / 1.54 | 1.44 / 4.71 | 138 |
| Patched warm | 1884 | 1.07 / 1.85 | 1.90 / 5.34 | 155 |

Frame 120: 534 calls on both, 215,259 → 215,091 triangles. Same diffuse maps (39,399,424 bytes at RGBA8, no mipmaps counted), 13,920,884 compressed map bytes read per route. No hardware GPU timing. Isolated warm animation, 3,000 samples, median / p95 in µs: one rider 0.18 / 0.31 → 0.72 / 1.06; 50 riders 2.03 / 2.98 → 5.62 / 6.78. `--expose-gc` adds 20 complete Orchard scene cycles and reports surviving game, view and rider references after each collection.

Of 240 tracked objects across those cycles, 12 remained after the last collection. That count stayed at 12 after every cycle. Heap after collection went from 268 to 270 MB. Each four-second scene ended at 291 meshes, 281 geometries and seven diffuse maps.
