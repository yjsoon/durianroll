# Corner sight

On a tight turn in a back lane the street camera used to jump to 60 % of its distance and tip over within a few frames, and a fin or canopy on a block could still hide the durian for up to a second. It now cranes up over the fruit at the same distance, starts before the turn, and eases every move.

The camera is already integrated. Run `npm ci` and `npm run local` with Node 24. The original `integrate.patch` targeted `72a340aee4ffc42cc30f81b549a27c3d0de8803b` and is kept as a record of the contribution. Applying it again will conflict with the current view and replay controls.

## How to play

Open a lane, hold **W** and turn with **Q** or **E** as the wall arrives. On touch, push the left stick and drag to turn.

| Link | Lane |
| --- | --- |
| `/?at=1.2831636,103.8325500&heading=300&d=0.6` | Behind Blk 73 Eng Watt Street, Tiong Bahru. Fins and a canopy stand out from the block |
| `/?at=1.3077943,103.8534795&heading=352.5&d=0.6` | Back lane off Veerasamy Road, Little India, 2 m wide |
| `/?at=1.2832602,103.8430561&heading=300&d=0.6` | Back lane in Chinatown, 2.3 m wide |
| `/?at=1.3004958,103.8594942&heading=150&d=0.6` | Kampong Glam, turning beside a five-foot way |
| `/?at=1.3014312,103.8584120&heading=300&d=0.6` | Behind Haji Lane |

Watch for three things. The lens starts to rise as you roll at the end wall, before you touch Q or E. Through the turn you look down on the durian from the same distance, so it keeps its size. In the next arm the lens settles back behind you in about a third of a second. On the base the same turn pulls the lens in to 1.3 m at once and lets it out again.

## What was wrong

`src/boom.ts` casts three rays from the fruit back to the lens against building outlines. Measured on the base over 32 real drives (below):

- A tall wall behind the lens set the boom to 60 % of its length at 25 per second. Lens distance changed at up to 7.75 natural-log units per second and tilt at up to 5.99 rad/s.
- The outlines are the collision footprints. The block models add fins, canopies and ledges up to 1 m outside them. Beside Blk 73 Eng Watt Street those hid the fruit for 0.63 s at 60 cm and 0.97 s at 90 cm, with the camera reporting a clear view.
- The camera reacted only once the lens was already behind the wall.

## What changed

`src/swarm/corner-sight/` wraps Boom. Boom still answers where the outlines are, with all its cases for towers, malls, passages, the Flyer and ION.

1. **Local probes.** `field.ts` keeps the triangles of the real building models within one boom length of the player, at most 2,048 and typically 50 to 200, and tests short segments against them (Möller and Trumbore). It refills after a walk of 60 % of the boom length. Only fruit up to 3 m get these rays.
2. **Crane first.** `index.ts` walks a short ladder of poses: the full boom raised in steps of 0.17 rad up to 1.46 rad, then 82 % and 60 % of the boom. It takes the cheapest pose that Boom's outlines allow and that leaves four rays clear, to the middle, both shoulders and the crown of the fruit. Shortening costs four times as much as raising, and changing length costs extra, so the boom shortens only under a canopy or when the fruit is hard against a wall.
3. **Ahead of the turn.** The same question is asked for the heading and position 0.36 s ahead, from the measured turn rate and velocity, and one pose must satisfy both. Boom is asked about the place ahead only on alternate frames of a turn; a straight roll reuses its answer for the present. A wall across the path within about a second raises the crane by up to 0.7 rad on the approach.
4. **No snaps.** Boom length (as a logarithm) and lift follow critically damped easing with speed limits of 1.8 per second and 2.7 rad/s. A drag faster than 2.5 rad/s may raise the crane limit by up to half. The lens tucks in 0.1 s and opens out in 0.32 s, after the way has stayed clear for 0.22 s.
5. **Ceilings.** Under a void deck, lintel or arcade the view pins the lens below the slab. There the solver passes Boom's answer through its easing and does not crane. `ceiling()` holds the pin off while the crane comes down, and `rise()` eases into the level view of a five-foot way.
6. **Tours.** `Watch` sets `view.boom.manual`. Replays and the four street tours then get Boom itself, with its own easing and no rays. The test compares all 661 frames of the Bugis tour with a second Boom and requires equal numbers.

The sea, the market hall, expressway carriages and fruit of 12 m or more also get Boom unchanged. Between 9 m and 12 m the two blend.

## Camera cost in the integrated game

The arm follows Boom’s actual shoulder angle behind a bus. A predicted turn gets a separate shoulder estimate so it cannot change the current easing. The camera reads live vehicle positions and collection flags every frame. Only the nearby building IDs, landmark candidates and traffic membership are reused. The bounded search refreshes when the game replaces its index, the cells change or the camera can reach past the cached area.

Large stationary façades reuse local bounds for runs of 32 triangles, preserving their draw order and the 2,048-face cap. For each heading the camera projects faces into the centre, left and right ray strips once. It still checks each possible obstruction against the original triangle, including the crown of the fruit. The six candidate arrays use 12 KiB initially and at most 48 KiB at the cap. Mesh bounds use 24 bytes per run on translated meshes with at least 512 triangles and are released with the geometry.

A local Node 24 run of `bench.ts` measured 0.049 ms median and 0.230 ms p95 over 1,745 timed frames across eight drives. The 2,048-face spiral measured 0.071 ms p95. Individual drives can be slower. Eng Watt reached 0.366 ms p95 in the same run. These are host timings for camera calculations. They exclude rendering and do not predict a specific handset’s frame rate.

The comparisons and evidence files below describe the original camera contribution before integration with bus avoidance.

## Before and after, from real play

`drive.ts` uses `tools/play-route`: a fresh game, real physics at 90 Hz, 30 Hz frames, forward held, heading steered to the centre line of each arm at the 2 rad/s of the keys. `meter.ts` then draws each frame a second time on the software renderer without the fruit, with every building the view had hidden put back, and reads the depth buffer at 13 points on the near face of the fruit. A frame counts as clear when at least 10 of the 13 show and the lens is outside every building outline. Rates are measured from the lens to the middle of the fruit between frames.

`meter.ts`, `drive.ts`, `corners.ts`, `evidence.ts` and `bench.ts` import nothing from the solver. For the base numbers, copy the folder into a checkout of the base commit and run the same commands.

```sh
T=tools/swarm/corner-sight
node --import tsx $T/evidence.ts out/after                 # 32 drives, about 6 minutes
node --import tsx $T/evidence.ts out/frames eng-watt       # one lane, with a 640 × 360 frame every 0.2 s
node --import tsx $T/compare.ts out/before out/after       # this table
```

Thirty-two drives, 258 s of rolling on each build. `evidence/before.json` and `evidence/after.json` hold every run.

| Over all drives | Base | With the patch |
| --- | ---: | ---: |
| Time with a clear view | 98.01 % | 99.56 % |
| Time hidden | 5.14 s | 1.14 s |
| Longest hidden stretch | 0.97 s | 0.23 s |
| Lens inside a building | 0.92 % | 0.27 % |
| Pavement ahead in view | 97.7 % | 98.8 % |
| Fastest change of lens distance | 7.75 /s | 2.26 /s |
| Fastest tilt | 5.99 rad/s | 3.23 rad/s on a drag, 2.39 rad/s on the keys |

Each cell below reads base → patched. Width is the narrower arm between outlines. The boom's own length is limited to 1.8 per second; the measured figure is to the middle of the fruit, which sits below the boom's pivot and bobs as it rolls.

| Lane · direction | Place | Width m | Clear view % | Longest hidden s | Peak zoom /s | Peak tilt rad/s | Shortest boom m |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| eng-watt | Tiong Bahru | 2.55 | 89.7 → 100.0 | 0.63 → 0 | 0.16 → 1.95 | 0.00 → 2.38 | 2.27 → 1.42 |
| eng-watt-back | Tiong Bahru | 2.55 | 95.9 → 100.0 | 0.33 → 0 | 3.36 → 1.54 | 1.37 → 2.32 | 1.39 → 1.61 |
| chinatown | Chinatown | 2.29 | 100.0 → 100.0 | 0 → 0 | 5.28 → 2.19 | 4.89 → 2.32 | 1.33 → 1.32 |
| chinatown-back | Chinatown | 2.29 | 96.8 → 100.0 | 0.27 → 0 | 2.44 → 1.78 | 5.08 → 2.39 | 1.40 → 1.40 |
| ann-siang | Chinatown | 3.39 | 100.0 → 100.0 | 0 → 0 | 2.61 → 0.49 | 0.00 → 2.32 | 1.41 → 2.25 |
| ann-siang-back | Chinatown | 3.39 | 96.7 → 100.0 | 0.27 → 0 | 6.80 → 2.26 | 4.82 → 2.32 | 1.32 → 1.50 |
| little-india | Veerasamy Road | 1.96 | 100.0 → 100.0 | 0 → 0 | 5.55 → 1.63 | 5.63 → 2.32 | 1.33 → 1.62 |
| little-india-back | Little India | 1.96 | 100.0 → 100.0 | 0 → 0 | 5.48 → 0.71 | 3.59 → 2.32 | 1.33 → 2.21 |
| little-india-2 | Little India | 3.25 | 100.0 → 100.0 | 0 → 0 | 5.57 → 0.62 | 3.26 → 2.32 | 1.40 → 2.23 |
| little-india-2-back | Little India | 3.25 | 100.0 → 100.0 | 0 → 0 | 2.50 → 0.44 | 0.00 → 2.32 | 1.65 → 2.25 |
| kampong-glam | Kampong Glam | 2.12 | 98.4 → 100.0 | 0.13 → 0 | 4.26 → 1.66 | 0.72 → 2.31 | 1.37 → 1.37 |
| kampong-glam-back | Kampong Glam | 2.12 | 97.5 → 98.8 | 0.2 → 0.1 | 6.19 → 1.55 | 3.77 → 2.28 | 1.36 → 1.36 |
| kampong-glam-2 | Kampong Glam | 2.29 | 100.0 → 100.0 | 0 → 0 | 5.99 → 2.07 | 4.49 → 2.32 | 1.31 → 1.34 |
| kampong-glam-2-back | Kampong Glam | 2.29 | 100.0 → 100.0 | 0 → 0 | 6.06 → 1.53 | 3.30 → 2.31 | 1.36 → 1.40 |
| kampong-glam-3 | Haji Lane | 2.43 | 100.0 → 100.0 | 0 → 0 | 7.68 → 1.56 | 0.72 → 2.31 | 1.38 → 1.38 |
| kampong-glam-3-back | Haji Lane | 2.43 | 98.3 → 98.8 | 0.13 → 0.1 | 5.51 → 1.59 | 5.57 → 2.33 | 1.33 → 1.33 |
| kampong-glam-4 | Kampong Glam | 3.25 | 100.0 → 100.0 | 0 → 0 | 0.17 → 0.32 | 0.00 → 1.25 | 2.27 → 2.27 |
| kampong-glam-4-back | Kampong Glam | 3.25 | 100.0 → 99.6 | 0 → 0.03 | 3.81 → 0.42 | 0.00 → 2.29 | 2.02 → 2.25 |
| emerald-hill | Cairnhill | 2.94 | 100.0 → 100.0 | 0 → 0 | 5.49 → 0.47 | 0.00 → 2.32 | 1.92 → 2.24 |
| emerald-hill-back | Cairnhill | 2.94 | 100.0 → 100.0 | 0 → 0 | 4.15 → 0.48 | 2.04 → 2.32 | 1.34 → 2.24 |
| little-india-drag | Veerasamy Road | 1.96 | 100.0 → 100.0 | 0 → 0 | 4.82 → 0.36 | 0.00 → 3.23 | 1.41 → 2.24 |
| little-india-drag-back | Little India | 1.96 | 97.5 → 97.9 | 0.2 → 0.17 | 5.37 → 0.46 | 5.99 → 3.23 | 1.39 → 2.24 |
| chinatown-drag | Chinatown | 2.29 | 97.3 → 97.8 | 0.2 → 0.17 | 5.76 → 1.57 | 5.32 → 3.23 | 1.38 → 1.39 |
| chinatown-drag-back | Chinatown | 2.29 | 100.0 → 100.0 | 0 → 0 | 6.18 → 1.99 | 3.06 → 2.78 | 1.35 → 1.41 |
| kampong-glam-drag | Kampong Glam | 2.12 | 97.8 → 99.1 | 0.17 → 0.07 | 7.70 → 1.63 | 4.97 → 3.23 | 1.33 → 1.40 |
| kampong-glam-drag-back | Kampong Glam | 2.12 | 99.1 → 99.1 | 0.07 → 0.07 | 7.47 → 1.61 | 5.81 → 2.65 | 1.35 → 1.35 |
| little-india-90cm | Veerasamy Road | 1.96 | 100.0 → 100.0 | 0 → 0 | 3.46 → 0.41 | 3.96 → 2.32 | 2.03 → 3.31 |
| little-india-90cm-back | Little India | 1.96 | 94.6 → 100.0 | 0.43 → 0 | 7.75 → 0.42 | 5.00 → 2.32 | 2.00 → 3.28 |
| chinatown-90cm | Chinatown | 2.29 | 96.0 → 100.0 | 0.3 → 0 | 5.74 → 1.75 | 4.96 → 2.32 | 2.05 → 2.06 |
| chinatown-90cm-back | Chinatown | 2.29 | 100.0 → 100.0 | 0 → 0 | 4.65 → 1.86 | 2.71 → 1.83 | 1.99 → 1.99 |
| eng-watt-90cm | Tiong Bahru | 2.55 | 80.3 → 94.4 | 0.97 → 0.23 | 3.03 → 1.99 | 2.03 → 2.32 | 2.00 → 1.99 |
| eng-watt-90cm-back | Tiong Bahru | 2.55 | 99.2 → 100.0 | 0.07 → 0 | 5.35 → 1.74 | 3.65 → 2.32 | 2.02 → 2.06 |

The three `-drag` runs swing the heading at 7 rad/s, as a thumb drag does. Nothing can see that coming; the crane arrives about 0.2 s late, as Boom's cut did. `-90cm` rolls a larger fruit down the same lanes.

![Blk 73 Eng Watt Street, frames 3.4 s to 4.6 s. Top: base, a fin and the wall fill the view. Bottom: patched.](evidence/eng-watt.webp)

Behind Blk 73 Eng Watt Street, 3.4 s to 4.6 s into the drive. Top row: the base, where a fin and then the wall fill the frame. Bottom row: the patch, same frames.

![Veerasamy Road back lane, frames 4.6 s to 5.6 s. Top: base pulls in. Bottom: patched cranes up.](evidence/little-india.webp)

Off Veerasamy Road, 4.6 s to 5.6 s. Top row: the base pulls in until the durian fills a third of the height. Bottom row: the patch keeps its distance and looks down. Frames are 640 × 360 from the software renderer, shown at half size.

## Original benchmark and phone budget

Budget, in `budget.ts`: the whole camera arm, Boom plus this, takes at most 1 ms per frame at p95 on a phone, 6 % of a 60 Hz frame, with at most 60 segment tests and 1.6 outline questions a frame and at most 2,048 triangles (123 kB) held. The orb's Xeon 2.6 GHz vCPU is taken as four times a phone core, which makes the host limit 0.25 ms. That factor is an assumption. No phone was measured, and there is no GPU cost: nothing is drawn.

`node --import tsx $T/bench.ts` on each checkout, Node 26.15, two vCPUs, 3.8 GiB, nothing else running. Milliseconds per frame over the same eight drives, after the first second:

| Lane | Arm p50 | Arm p95 | Arm max | Whole view p50 | Rays a frame | Triangles held |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| eng-watt | 0.023 → 0.083 | 0.065 → 0.326 | 0.24 → 1.98 | 1.32 → 1.27 | 34.1 | 108 |
| eng-watt back | 0.045 → 0.106 | 0.107 → 0.260 | 0.78 → 0.85 | 1.45 → 1.40 | 42.6 | 198 |
| chinatown | 0.068 → 0.088 | 0.145 → 0.213 | 0.28 → 0.75 | 1.66 → 1.47 | 8.3 | 44 |
| chinatown back | 0.047 → 0.065 | 0.100 → 0.128 | 0.21 → 0.23 | 1.89 → 1.77 | 7.8 | 48 |
| little-india | 0.077 → 0.092 | 0.138 → 0.195 | 0.91 → 1.78 | 1.66 → 1.70 | 11.3 | 34 |
| little-india back | 0.089 → 0.107 | 0.146 → 0.304 | 0.78 → 0.96 | 1.80 → 1.61 | 9.2 | 6 |
| kampong-glam | 0.087 → 0.104 | 0.165 → 0.199 | 1.12 → 0.94 | 1.86 → 1.62 | 8.3 | 50 |
| kampong-glam back | 0.079 → 0.101 | 0.135 → 0.201 | 0.92 → 0.89 | 1.94 → 1.50 | 7.8 | 56 |
| **All eight, 1,745 frames** | 0.072 → 0.094 | 0.136 → 0.232 | 1.12 → 1.98 | | | |
| Worst case, patched only | 0.058 | 0.205 | 0.95 | | 24.3 | 2,048 |

Each cell reads base → patched. The worst case is the solver alone on a fruit that turns and rolls on every frame inside 342 pillars, with the triangle set full.

**Over the eight drives the arm is within the budget**: p95 0.232 ms against 0.25 ms on this host (0.232 ms again on a second run), which is 0.93 ms on the assumed phone. The solver adds 0.022 ms to Boom at p50 and 0.096 ms at p95; `budget.ts` allows it 0.125 ms. The whole view, at 1.3 to 1.9 ms on this host, did not get slower.

**One lane is over on its own.** Behind Blk 73 Eng Watt Street the p95 was 0.33 ms and 0.36 ms in two runs, and the Veerasamy Road lane driven backwards read 0.30 ms and 0.27 ms. In the Eng Watt drive the triangle set refills five times after the first second, at 0.3 to 0.5 ms each, and the lane averages 34 rays a frame against the fins, four times what the other lanes need. On the assumed phone that is about 1.4 ms on one frame in twenty in that lane. The budget is checked on the pooled figure, so the tool reports "within".

Steady state allocates one small result object per frame, as Boom does. Refilling the triangle set takes 0.2 to 0.5 ms, six to nine times per drive. The first fill after a jump took up to 8 ms in these runs with cold code, and the second about 2 ms; the first falls on the frame the map arrives, inside the second the bench leaves out.

## Tests

```sh
npm run test-corner-sight
npm run test-bus-visibility
node --import tsx tools/swarm/corner-sight/bench.ts
```

The 2,210 original checks run first. Then `shortlist.ts` compares 4,320 casts against a full triangle scan and 820 outlines against uncached Boom, including shoulder sidesteps, changing draw ranges and reloaded geometry. The service 123 check separately verifies that the bus stays full size and the lens stays outside it on landscape, portrait and ultrawide screens.

Without the map, 2,163 checks cover:

- the easing: rest to rest without overshoot, the speed limit, one very long frame, a target that reverses;
- the triangle set: what is gathered and what is left out (paving, transparent and instanced meshes, distant buildings), turned and scaled models, staleness, the 2,048 cap;
- the solver against a stand-in for Boom: a turn into a wall cranes and keeps the boom's length; a thumb drag stays inside one and a half times the crane limit; a fin outside the outline is found by the rays; a canopy shuts the crane and the boom shortens within the zoom limit; a wall ahead starts the crane before any turn; the look-ahead asks its outline question on alternate frames; ceilings, five-foot ways, the fade between 9 m and 12 m, and `reset()`;
- `manual`, the sea, the market hall and large fruit, which must return Boom's numbers and cast no rays.

With the map it drives the Eng Watt and Veerasamy Road lanes both ways through `tools/play-route` and requires, on each: at least 98 % of the time in clear view, no hidden stretch over 0.1 s, the lens inside a building at most 1 % of the time, lens distance changing no faster than 2.7 per second, tilt no faster than 2.97 rad/s, pavement ahead in view at least 95 % of the time, and the counts in `budget.ts`. All four drives measured 100 % clear. The timing fails the test only at twice the budget, since a busy machine can double a timing; `bench.ts` gives the careful numbers. Last, it plays the Bugis street tour, which swings its own camera under a link bridge, beside a second Boom and requires every frame to match.

The original contribution also passed `npx tsc --noEmit -p .`, `look-test`, `passage-test`, `location-test`, `market-test`, `bay-test`, `render-test`, `skyline-test`, `park-canopy-test`, `civic-test`, `void-deck-test`, `deck-approach-test`, and `tools/play-route/cats.ts` and `obstacle.ts`.

## Limits

- The clear-view figure comes from the software renderer's depth buffer at 480 × 270. On WebGL the game also cuts a see-through circle in walls; that is unchanged and not measured here. No browser or hardware GPU run was made.
- Only building models in `map.details` are probed. Trees, vehicles, shopfront instances and landmark models keep their existing handling.
- Where the fruit itself overlaps a fin, as beside Blk 73 at 90 cm, part of it is covered from every angle. The camera keeps the pose that shows its middle.
- The lane survey found ten corners with both arms under 3.5 m. The narrowest is 1.96 m; the map has no drivable L-turn at footpath width.
- Under ceilings the framing is Boom's, eased. A large fruit under a void deck is still pinned by the view as before.

## Sources

- Tomas Möller and Ben Trumbore, “Fast, Minimum Storage Ray-Triangle Intersection”, *Journal of Graphics Tools* 2(1), 1997. The segment test in `field.ts`.
- Thomas Lowe, “Critically Damped Ease-In/Ease-Out Smoothing”, *Game Programming Gems 4*, 2004, chapter 1.10. The follower in `ease.ts`.
- Mark Haigh-Hutchinson, *Real-Time Cameras*, Morgan Kaufmann, 2009, on predictive collision avoidance for third-person cameras. Ideas only.
- John Nesky, “50 Game Camera Mistakes”, GDC 2014, on cameras that cut or pop near walls. Ideas only.
- Map © OpenStreetMap contributors, ODbL 1.0, as shipped in `public/map`. No new data, art or dependency.
