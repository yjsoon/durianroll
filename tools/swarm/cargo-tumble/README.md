# Cargo that tumbles

Base `b31313fdf417ad17cd405dda7c35424e714dd0e5`, Node 24. On a fresh checkout of `swarm/cargo-tumble`:

```sh
git apply --check tools/swarm/cargo-tumble/integrate.patch
git apply tools/swarm/cargo-tumble/integrate.patch
npm ci
npm run local
```

Open `/?watch=deck`. Take over before the lift: boost straight through, or steer left into the lift, back off to the right and continue. In ordinary play collect kopi, grow big enough for a stool, then turn across the aisle. Watch for the red feet rolling underneath. `/?watch=full` continues to the islands. No new mode, IDs, save fields, assets or dependencies.

## Integration order

1. `src/cargo.ts` protects one kopi, stool and shared bike (prefer the first reclaimed example), leaving duplicates subject to the existing cap. Give those models room at a minimum scale of 0.262 diameter. Bias stool placement away from the axle in the rolling frame. Existing block and island silhouettes still compete within 86 slots.
2. `src/view.ts` tilts the stool child before packing into the GPU pile, including on restore. Do not change the street model. After flights, rider animation and local positioning, the existing `LoadContact` solves gravity, floor, ramp and rolling radius. `src/load-contact.ts` exposes its weakly cached part boxes and vertices to the next step.
3. `Clearance.fit` reads the active deck/passage and market ramp before ghost sampling and pile upload. Sweep the current attached shapes between the previous and current orientations at the current centre, bounding the arc beyond the chord. Use at most three nearby wall planes and one ceiling. Shift airborne objects independently. Move and compress the entire rolling matrix along the contact normal; `Ride.shape` rebuilds it next frame. Reset orientation history on arrival, water, showcase and victory. No new persistent references to cargo, clocks, listeners or GPU resources.

Clearance takes priority over a round silhouette. Rails use full-height planes, so high cargo can squeeze early. This is a local visual response, not a second movement solver or continuous collision detection through every building. It leaves world motion, diameter gates, collection, liquid and limb behaviour alone. A retained trophy can rotate out of view or sit behind another object.

## Reproduce offline

```sh
T=tools/swarm/cargo-tumble
O=.amp/in/orb-backup/cargo
node --import tsx "$T/test.ts" "$O"
node --import tsx "$T/journey.ts" "$O" --clip
ffmpeg -framerate 20 -start_number 180 -i "$O/frame-%d.png" -pix_fmt yuv420p "$O/turn.mp4"
node --expose-gc --import tsx "$T/cycles.ts"
for t in load pile angles mechanics ramp; do npm run test-$t; done
for m in deck controls interrupted restore reset haul trial; do node --import tsx ui-test.ts "$m"; done
```

For base, copy just the three test scripts into the same relative directory of a separate base checkout. Append `--base` after the output directory for test and journey. Omit `--clip` for stills only.

- `test.ts` uses the 521619 arrival (0.85 m or 2.15 m) and market aisle (21, 1) at 2.5 m. Only stick and boost after arrival. It reverses at 5 s and separately holds against the lift for over 30 s before recovering. Heights are in displayed diameters above the local floor. The first two turns integrate quaternion angle from the first settled marked piece. Persistence counts visible roots, not unobscured pixels. Penetration in metres checks cargo vertices against floor, active soffit, lift and inner rail planes, including pickups in flight. Static pressure is rescanned once a second from 7 to 35 s.
- `journey.ts` uses the full driver at 60 Hz, scene at 20 Hz. It samples attached dry floor clearance in diameters every second and tracks `kopistool` every frame. `support.png` projects the lowest vertex of each attached model at first foot contact. `drop` is the greatest fall from a contact peak within 250 ms of release. Counts are cups, stools, bikes, blocks and islands.
- Timings come from the existing Lite route runner: first scene vs subsequent loads in one process, simulation and scene CPU separately after 1 s, raster only for captures. Mesh submissions are not hardware draw calls. `cycles.ts` compares 20 arrivals including scene counts, empty start, end clock, and weak references to view, game, actors and a sticker after forced GC.

## Source note

Inspected the bundled [map credits](../../../public/map/CREDITS.txt) and [housing notes](../../../public/map/HDB.txt) on 31 December 2026. Map © OpenStreetMap contributors, [ODbL 1.0](https://www.openstreetmap.org/copyright). Contains information from [HDB Property Information](https://data.gov.sg/datasets/d_17f5382f26140b1fdae0ba2ef6239d2f/view) and [HDB Existing Building](https://data.gov.sg/datasets/d_16b157c52ed637edd6ba1232e026258d/view), accessed by the project on 30 December 2026 under the [Singapore Open Data Licence 1.0](https://data.gov.sg/open-data-licence). The existing housing join matches HDB polygons to game footprints. Use its local metres (east, up, south from 1.285° N, 103.856° E), not surveyed interiors. The procedural lift, soffit, market rails and toy-scale trophies are illustrative. No new geographic data, derived files or copied artwork.
