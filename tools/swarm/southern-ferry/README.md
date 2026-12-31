# Last ferry to Lazarus

Base `b31313fdf417ad17cd405dda7c35424e714dd0e5`, Node 24. River Run lets you ride a wake. Here the deck carries your position and velocity through a turn. The sailing and sandbar are fictional; [sources and coordinates](../../../public/swarm/southern-ferry/SOURCES.txt).

Apply `git apply tools/swarm/southern-ferry/integrate.patch` once on this branch. Run `npm ci`, `npm run build`, then `npm run local` and open `/?trip=southern-ferry`. Append `&lite` for CPU rendering, `&save=street` to return to streets. No network data or new IDs in the item catalogue.

Hold W or push the stick up. The first movement starts the clock. Hold Shift or Boost to hurry. After crossing the causeway, F or **Cut across** chooses the sandbar for the return from the ice pop. Without boost the tide catches you; keep rolling to recover. The dry route is the default. Bring the basket, rainbow bread ice cream and ice pop to the checked mat. Keep going to take the boat back. R toggles guide, drag to look, Esc pauses. To miss a sailing, tap forward, wait 11 seconds, then roll towards the calico.

## Integration

- `src/day-trips.ts` registers the card and `public/trips/southern-ferry.webp`. `src/main.ts` imports `launchFerry` only for this trip, before the outdoor Game starts. `ui-test.ts` exercises that branch, stamp, pause, graphics recovery and exit. No global simulation changes.
- `index.ts` reads the local shoreline, sound and motion settings, samples input, advances `Ferry` then draws `Crossing`. `trip.ts` uses Game.step, eligibility and take, local buoyancy, dock obstacles and rotating boat coordinates. `view.ts` uses the existing shell, flights, riders and renderer; `art.ts` builds the scenery. Only `stampTrip` writes trip progress. `leaveTrip` preserves the selected slot. On non-cached page exit the frame loop and audio stop, scene resources are disposed and the document owns the remaining listeners.

## Replay and cost

Run `node --import tsx tools/swarm/southern-ferry/test.ts` for 20/30/60 Hz inputs, hull clearance, a paused ramp, late/missed boats, a swim and reboarding, both routes, tide recovery, the loaded return and 20 Lite scene cycles. Run `node --import tsx ui-test.ts southern-ferry` for the shortcut regression. F used to be ignored just beyond the causeway; the choice now opens there. The outer bench also grazed the west headland, so the final turn starts farther south.

`node --import tsx tools/swarm/southern-ferry/capture.ts .amp/in/orb-backup/ferry` renders 25 player frames at 30 Hz (boost, F at 49 s, no UI time compression). Recreate the card with `magick .amp/in/orb-backup/ferry/19.png -resize 768x -crop 768x290+0+45 +repage -quality 88 public/trips/southern-ferry.webp`.

Linux orb, two Xeon Platinum vCPUs, Node 24.24, Lite CPU. `node --import tsx tools/play-route/cats.ts .amp/in/orb-backup/cats` on base → patched tree, same forward input and camera, 640×360: first 20 Hz load 2395 → 2452 ms, warm 30 Hz load 1694 → 1426 ms. At 30 Hz, update p50/p95 (442 samples) 0.801/1.290 → 0.783/1.284 ms. Both first frames: 406 calls, 352,618 triangles, 71 textures, 10,253,544 map bytes over the run. Single runs, not a speedup claim.

Ferry only, 960×540 viewport with 480k pixel cap: 335 ms construction through first draw; 29 calls and 69,996 triangles at the pier, 68 and 76,256 at the picnic. Update p50/p95 0.021/0.096 ms (4,021); Lite draw 25.6/42.5 ms (25 including first draw). 5,395 B map, no extra texture files, 30,316 B menu card. Each boarding cycle released 65 scene roots and emitted dispose for all 69 unique geometries, with the clock stopped. This measures scene disposal, not heap collection or hardware GPU cost. Portrait touch was emulated.
