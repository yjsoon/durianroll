# Changi between flights

Base `b31313fdf417ad17cd405dda7c35424e714dd0e5`, Node 24. The base's arrivals finished taxiing without a gate visit. A0 links touchdown, loading and pushback, with a fresh arrival about every 126.5 s. [Sources and transforms](SOURCES.md).

```sh
git apply --check tools/swarm/apron-life/integrate.patch
git apply tools/swarm/apron-life/integrate.patch
npm ci
npm run build
node --import tsx tools/swarm/apron-life/test.ts .amp/in/orb-backup/replay
node --import tsx tools/swarm/apron-life/bench.ts
npm run local
```

Open `/?changi=1`. Stay still and tap **Apron cam**. The stairs arrive first, then the belt and baggage train. Try Wide, then Narrow, then Landing → Wide. Watch that arrival through taxi and loading, or switch to Take-off. Pause during pushback (~32–62 s after starting), then resume. Move or tap × to leave. The two silhouettes are optional, session-only and separate from collecting all three types. The same camera works on an ordinary roll within 490 m of A0 below 240 m diameter, outside time trials.

For pickups, restart and roll diagonally right towards the nose, straighten at 1.8 s and steer left at 3.1 s. `test.ts` uses the real 175 m `planeHunt` start and control axes, no position edits. At 20/30/60 Hz the baggage tug sticks at 2.96–2.97 s and the narrow jet at 3.04 s. The other route heads west first, misses and recovers at 6.05 s. The optional output directory includes these frames, the gate sequence and views from both Jewel exit poses. The 145 s observation changes the lens only. Separate fixtures check the timetable, reload, recall, pitched tyre contact and airport visibility.

## Integration order

1. `aviation.ts` registers `air/apron-life/0` through `/5` and `air/apron-life/bags` with the existing `AirTraffic` registry and pickup types. `schedule.ts` samples street time, the terminal switch and inventory each tick. It joins the existing departure curve and supplies the straight incoming wake. No new save keys, catalogue types or global allocations.
2. `aerodrome.ts` paints the taxi lines, creates `crew.ts` meshes on first approach, and reuses the airport's depth test, shadows and actor cache. Pitch pivots about the main gear. Collect the tug to remove its carts; collect the aircraft and the attending equipment withdraws over four seconds. Stairs, belt and pushback tractor are scenery. One hidden crew stays with the airport between visits.
3. `view.ts` applies the selected camera after the rolling camera and before sightline cuts. `hud.ts` loads `spotter.ts` and its CSS on demand. One HUD owns the buttons and score. Leaving, moving or losing the subject releases the lens. No extra frame loops, timers, storage or global listeners.

## Measurements

Linux orb, two Intel Xeon 2.60 GHz vCPUs, Node 24.24, CPU Lite 640 × 360, idle hunt, 8 s at 30 Hz. Run `bench.ts` before and after applying the patch. Load includes map init and first view, cold then second run in-process. Single samples vary with host load. Warm CPU times exclude the first second. Raster draws only every 60th frame, so its p95 is the slowest sample.

| Metric | Base | Integrated |
| --- | ---: | ---: |
| Load cold / warm, ms | 2317 / 2017 | 2987 / 1780 |
| Update p50 / p95, ms (210) | 0.107 / 0.199 | 0.114 / 0.215 |
| View p50 / p95, ms (206) | 0.587 / 0.938 | 0.600 / 0.917 |
| Raster p50 / p95, ms (4) | 38.96 / 99.40 | 45.68 / 87.04 |
| Mesh calls / submitted triangles, frame 240 | 785 / 188,909 | 799 / 194,941 |
| Map bytes / visible textures | 10,406,375 / 12 | 10,406,375 / 12 |

No new texture files (0 bytes). A 20 Hz schedule sweep measured a 40.64 m minimum gap against parked and low traffic using 0.54 × maximum dimension per jet, six lift-offs and 85.81 m/s minimum rotation speed. Sampled tyre height differed by at most 3.2 cm from the nominal 8 cm datum (7.8 cm on runway). Twenty visibility cycles at 145 s retained 174 airport meshes, 43 geometries, 34 materials and 98 traffic entries before and after. This measures scene retention, not driver memory.

Browser checks used Chromium WebGL2 on SwiftShader, including context loss/restore, two save sentinels, keyboard and touch emulation. No hardware GPU timing or physical phone. Initial portrait framing cut off a wing and the desk covered carts. The camera now uses the viewport aspect ratio, and wide screens use a single row. The revised stand and painted turns also keep the gear on pavement.
