# Feathers over Mandai

On `swarm/mandai-wings` (base `b31313fdf417ad17cd405dda7c35424e714dd0e5`), apply `git apply tools/swarm/mandai-wings/integrate.patch` once. Use Node 24, `npm ci`, then `npm run local` and open `/?trip=mandai-wings`. The [source note](../../../public/swarm/mandai-wings/SOURCES.txt) describes the fictional route.

Start at (0, 9), facing −Z, diameter 0.60 m. Roll with WASD or drag on the left. Look with Q/E or drag on the right. R or the direction button faces a perch. Watch within 5.8 m for 0.42 s. Tap the log for the map, settings and exit.

- Follow teal under the deck. Look for red ibis, gold-headed hornbill and blue macaw. Wait if a perch is empty. Return via the other side of the reeds.
- At the yellow arrows, turn right instead. Climb the ramp, explore the left spur, reverse to the ramp and centre on gold. After three observations, climb from the waterfall, catch pink and nudge right through the offset hoop for 750 points. T turns around.

## Integration

The patch adds the Day trips entry in `src/day-trips.ts`, the 38,472-byte WebP in `public/trips/`, one lazy dispatch in `src/main.ts` before island startup, and standalone cases in `ui-test.ts`. No global IDs. `index.ts` owns input, scoped CSS, audio, pause, `stampTrip` and `leaveTrip`. It uses existing sound/steady preferences and `sgTrip/mandai-wings`; the street return query survives. Only the stamp carries over.

`Trail.step` runs Game motion, deck/wind contacts and normal `take` on local keruing fruit. `Aviary` applies rotation, cargo, camera, sight rays and bird observations before drawing. `park.ts` and `bird.ts` build seeded scenery and three jointed birds once. The outing clock drives motion. Graphics loss pauses until restore; page teardown cancels the frame, closes audio and releases the scene and renderer. A cached page pauses instead.

## Replay

```sh
mkdir -p .amp/in/orb-backup
node --import tsx tools/swarm/mandai-wings/test.ts .amp/in/orb-backup
magick .amp/in/orb-backup/ibis.png -crop 864x326+0+99 +repage -resize '768x290!' -quality 88 public/trips/mandai-wings.webp
npm run build && npm test && npm run test-forest && npm run test-habitats && npm run test-trips
```

The test drives both observation orders, a loaded underpass, a missed gust and retry, and a failed then successful reverse at 20/30/60 Hz. It also checks occlusion, portrait aim, return flight and 20 fresh scenes. The optional directory receives Lite frames including the card source.

In the Grove comparison it was hard to see overhead targets and choose a route early. Here the opening fork shows both levels. The first Mandai replay exposed a blocked sign, a sighting that erased the miss prompt and a tree crowding the right rail. I separated the signs, prioritised ring guidance and moved the crowns back. Reproduce in Chromium Lite at 864 × 486, using 100 ms frame intervals: W 17 frames, D 29, coast 4, W 62 to miss. S 20, A 5, coast 4, W 17 to lift. On a fresh entry W 115 reaches the stamp; turn back from the falls to try pink. Real-time inputs vary with the clock.

## Cost

Run `node --import tsx /absolute/path/to/mandai-wings/bench.ts seletar` from both roots, then omit `seletar` in the patched root. The unmodified base has no Mandai scene. Each comparison uses the same fixed Seletar start, no input, 640 × 360 DPR 1, Node 24.24, Lite CPU on an Intel Xeon @ 2.60 GHz Linux orb. Cold/warm milliseconds measure scene creation through first raster after imports, then recreation. Percentiles cover 60 warm frames, three 1/90 s steps per frame. Update excludes raster. Counts are first-frame Lite mesh submissions including instances, not GPU calls.

| Scene | Cold/warm ms | Update p50/95 ms | Frame p50/95 ms | Calls / triangles | RGBA bytes | Geometries / maps before → undisposed |
|---|---:|---:|---:|---:|---:|---|
| Base Seletar | 496 / 207 | 0.28 / 2.50 | 15.40 / 27.73 | 44 / 63,925 | 1,048,576 | 84 / 1 → 0 / 0 |
| Patched Seletar | 308 / 185 | 0.31 / 0.60 | 16.63 / 22.43 | 44 / 63,925 | 1,048,576 | 84 / 1 → 0 / 0 |
| Mandai | 373 / 176 | 0.38 / 0.66 | 35.09 / 43.77 | 47 / 85,134 | 663,168 | 77 / 2 → 0 / 0 |

No map tiles (0 bytes). Texture bytes count base RGBA images without mip levels. Disposal events do not measure heap or driver memory. One run per case, no speedup claim. Chromium touch at 390 × 844 is emulation; context loss used software WebGL. No hardware GPU or physical phone measurements.
