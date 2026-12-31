# Durian Roll from above

## Buildings

The nearest facades, openings, shops, street furniture and void decks keep their own geometry. Outside that range, `src/roofline.ts` builds a bounded batch of buildings from the streamed outlines and the measured or estimated heights in `sky.bin`. A footprint gets a single contiguous span of triangles. Collection removes that span and the corresponding horizon instance. Buildings waiting for the batch stay visible as textured footprint boxes.

`src/roof-model.ts` triangulates the outlines. It samples the longest visible walls for trim, tests that roof equipment fits, orients pitched roofs along suitable terraces and uses HDB storeys where recorded. Buildings at a distance share the facade and roof atlas in `src/skyline.ts` and `src/roof-paint.ts`. When a camera turn changes visibility, `src/horizon-cells.ts` swaps complete 256 m cells into and out of the visible range. Its reverse slot table allows a building to be picked up even while the player looks away.

The WebGL horizon uses six triangles per distant box. The vertex shader picks the two walls facing the camera and keeps the roof unchanged. The software path uses ten triangles before backface culling. Both use the same UVs. The distant buildings share a 32-byte-per-building cache of plan dimensions, bearing, height, raw terrain elevation, palette and panel layout. It warms during play in batches of 288 records and invalidates when optional layers arrive. A direct jump populates missing entries on demand.

The optional 46 KiB compressed `roofline.bin` supplies matched OpenStreetMap roof shapes, colours, finishes, equipment and URA building categories. The [source notes and rebuild command](../public/map/SKYLINE.txt) document matching thresholds and licences. Colours, plants, water tanks, solar panels and window patterns are stylised. Check the individual OSM tags before treating any specific roof feature as a real installation.

## Roads

A WebGL draw in `src/district-roads.ts` extends streets into the district view. The batch reads the same road paths and widths already streamed in the [map chunks](../public/map/build_map.py). See [map credits](../public/map/CREDITS.txt) for the Fly Around SG snapshot and OpenStreetMap attribution. It adds no data downloads.

- At diameters from 12 m to under 68 m, the outer ribbons meet the edge of the street view. The measured LTA markings and junction art remain in the foreground.
- From 68 m, connected strips follow the source polylines. The lane texture repeats along the line, sharing vertices at bends. The estimated stripe counts, verge colours and kerbs are illustrative.
- Above 145 m the strips follow the same triangulated height field as [the ground](../src/relief.ts). Long spans get extra samples. The island atlas takes over at 240 m. Existing lower resolution roads can appear at the edge of loaded chunks or across a steep ridge.
- The road batch reuses the playthrough’s cleared-land mask. WebGL samples at world coordinates. The software renderer recovers the same coordinates from the camera ray and depth, independent of the lane texture repeats.

### Street paint

The local pass uses the [LTA survey](../public/map/streets/CREDITS.txt). Two small, reproducible tables handle gaps between the survey and the roads visible in the game. They only affect the pavement mesh. Traffic, stop positions, collision and pickup sizes keep their source records.

- `src/paint-mask.json` suppresses stray marks such as a yellow turning loop in a grass field near Chin Swee Road. A trimmed line follows its original coordinates until it leaves the road.
- `src/lane-gaps.json` adds estimated white dashes along 26.3 km of otherwise unmarked stretches on 53 named roads. The builder checks full asphalt coverage, signals, turnoffs, crossings, traffic lanes and bus stops. It leaves approaches and ambiguous stretches clear. See the [street layer notes](../public/map/streets/README.txt) for limitations, thresholds and four camera views.

## Checks

Run from the project root with the dependencies installed.

```sh
npx tsc --noEmit
node --import tsx skyline-test.ts
node --import tsx district-roads-test.ts
npm run test-visibility
npm run test-map
npm run test-render
```

The skyline test checks data keys, roof orientation and coverage, removal, frustum changes and the reverse instance table. The road test rotates the camera through 360 degrees at each scale band. It verifies the terrain-relative heights, the change from street to district rendering and the location of every marked road pixel in a software render against an independent camera ray.

Optional map checks require Python 3.10+, NumPy and Shapely 2.1+. These commands compare the tables against the checked-in map layers.

```sh
python3 public/map/build_paint_mask.py --check
python3 public/map/build_lane_gaps.py --check
```

For visual checks, try these coordinates in the local view harness. All distances are metres, using east and south from 1.285° N, 103.856° E. Yaw and tilt are in radians.

| View | x | z | Diameter | Yaw | Tilt |
|---|---:|---:|---:|---:|---:|
| Tiong Bahru | -2600 | -100 | 53 | 1.80 | 0.11 |
| Outram | -1717 | 144 | 90 | 2.42 | 0.10 |
| Ang Mo Kio | -594 | -9444 | 72 | 0.72 | 0.02 |
| Punggol | 5151 | -13229 | 83 | -2.38 | 0.23 |
| Katong | 5225 | -2730 | 87 | 1.10 | 0.27 |
| Faber | -11422 | -4304 | 120 | 2.03 | 0.51 |
| Tanglin Halt | -6233 | -1710 | 154 | 1.03 | 0.40 |
