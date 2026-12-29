# Roll Lah! Singapore

Roll a 60 cm durian through the upstairs food centre at Tiong Bahru Market. Pick up a packet of tissues, a kopi peng and a plate of chwee kueh, then head down the ramp to Seng Poh Road. Objects can stick when their size is at most one quarter of the durian’s diameter. People step aside and cannot be collected.

The SkyPark sets Marina Bay Sands’ size at 340 m, so it first fits at 1.36 km. Collect the hotel and grow to 1.6 km to start island hopping. Pick up 21 named offshore islands and finish with mainland Singapore. Bonuses help you reach each new threshold at sea. The visible diameter stops growing at 2.8 km so you can still see where you’re going.

## Play

- Roll with WASD or the arrow keys. Drag or press Q and E to look. Use the wheel or + and − to zoom. R resets the camera. Hold Shift or Space to boost.
- On a touchscreen, drag the left side to roll and the right side to look around. Drag farther on the left to boost.
- M, the minimap and the location name open the map. Drag to pan. Pinch, scroll or use the buttons to zoom. Tap a place to track it on the compass or jump there. The gold dots on the small map mark eligible pickups. At sea, gold diamonds on the large map mark islands you can collect now. The list shows the required size for the others.
- The Bus stops directory accepts names, codes and numbers together. Try `33 10141` for Kent Ridge at Blk 18 or `106 03509` for Shenton Way at Bayfront. Green service numbers start a simulated arrival. Grey numbers are directory entries. The hawker directory searches 122 NEA centres by name.
- C opens your collection. Drag a model or focus it and use arrow keys to rotate it. Bus tickets keep the service and destination you picked up.
- Escape pauses. The menu includes controls, credits, restart, the guided replay and any earlier street save. The free roll, collection and personal bests save in the browser when storage is available. Timed challenges keep your free roll intact.
- Open `/?watch=mbs` to watch the same game steered by an input driver. Continue with **Island finale** or use `/?watch=full` for both stages. The replay starts muted, has speed and pause controls and leaves player saves untouched.

## Build and checks

Use Node 24 and npm. Install with `npm ci`, run `npm run local` to develop, or `npm run build` to type-check and produce a static site in `dist`. Serve it at the root of an HTTPS origin. The game uses TypeScript, Vite and Three.js. A worker reads local map assets. Bundled fonts, sound effects and map data require no API keys or third-party runtime requests.

| Command | Coverage |
| --- | --- |
| `npm test` | Market pickups, size rules, three timed challenges, moving crowds, service directions, MBS and island completion at several presentation rates |
| `npm run stress` | 512 varied starts, turns around tables, boosted movement and 20,000 repeated pickup checks |
| `npm run test-buses` | Service and destination pairs, correct-side boarding, stop dwell, departure and yielding at every animated stop |
| `npm run test-ui` | Keyboard and touch input, a full free roll via simulated pointer events, map, collection, replay, retry, graphics restoration and save isolation via LinkeDOM |
| `npm run test-audio` | Ambient crossfades, event timing, mute, recovery from a missing loop using a test audio context |
| `npm run test-travel` | District and landmark arrivals, food directory, transit jumps, pickups and map cache eviction |
| `npm run test-worker` | Built worker, all map chunks and survey payloads, plain and gzip data, duplicate requests, HTTP failures and retries. Run after building |
| `npm run test-render`, `npm run test-angles`, `npm run test-collection` | Rendered viewpoints, framing and collectible previews. Add `-- /path/to/output` to retain PNGs |
| `npm run test-map` | Scene construction, skyline orientations, finite geometry bounds, level-of-detail transitions and minimap invalidation |
| `npm run audit-roads` | 206,328 centreline polylines sampled at intervals of at most 1.5 m for a 60 cm ball intersecting building walls |
| `npm run audit-verges`, `npm run audit-surfaces` | Generated roadside props and local paths checked against road, coast, water and building data. The surface check uses Python dependencies listed below |

Run `node --import tsx ui-test.ts freeRoll /tmp/maps` to retain minimap snapshots along the input test route. It simulates the thumbstick and camera at uneven intervals, pauses, resumes and verifies that winning retains the collection and clears the free roll. It never sets the player's position or size.

Tests substitute disk access, a software renderer or a DOM without page layout where needed. They cannot measure a device’s browser frame rate. The centreline audit excludes vehicles, props, bridges, grade separation and access restrictions. The surface checks exclude individually placed market props and surveyed fixtures.

`npm run capture -- --out /tmp/roll --hud --frames 0,3,15,21,45,78,133,136,139` saves sample frames with the portable renderer. With FFmpeg available, `--video --step 2` records at 30 fps. Add `--full` for the island stage. The capture writes a simplified scoreboard, a raw 48 kHz mono track of pickup effects, timing data for environmental effects and a route and pickup log. Use `--measure --frames none --end 150` for CPU update timings without rasterisation.

## World and limitations

The game adapts the MIT geometry and collision work in [Fly Around SG](https://github.com/garfield-oo7/fly-around-sg/tree/c8254746c3e579b1c9bb9a5f6f60780d47d1383d). The data pipeline combines 3,621 source tiles of 512 m into 279 streaming chunks of 2,048 m. The sky index contains 129,861 building records. The opening market, Blocks 71 and 58, and 19 landmarks use bespoke geometry. The market footprint and courtyard follow [OpenStreetMap relation 21297472](https://www.openstreetmap.org/relation/21297472). Its ten illustrated stalls represent part of the centre. Interiors, businesses, prices, furniture and the exit ramp are artistic interpretations. Other hawker centres have mapped outdoor arrivals.

Coordinates are metres east and south of 1.285° N, 103.856° E. Mapped footprints, recorded or estimated heights and artist corrections inform the buildings. Broad views use simplified rectangles and GEDTM30 relief. Streets stay level. The LTA street layer adds kerbs, markings, footpaths, signs, crossings and furniture. Bus service numbers and terminals are snapshot data. Vehicles and pedestrians follow local paths. Arrival times, stops along those paths, vehicle types and boarding animations are simulated. The game is unsuitable for navigation or survey work.

Map © OpenStreetMap contributors. The derived OSM database is available under ODbL 1.0. See [sources and licences](public/map/CREDITS.txt), [street survey](public/map/streets/CREDITS.txt), [upstream inventory](public/DATA_LICENSES.md) and [software notices](public/notices.txt). The six original environmental and event clips were made with OpenAI Sound. Pickup effects use Web Audio.

## Rebuild the optional data pipeline

The repository includes the generated files. To regenerate them, use the linked Fly Around SG snapshot as `BASE`. Use Python 3.10+, Shapely 2.1+ and NumPy. In a separate `TRANSIT` folder, save the [NEA Hawker Centres GeoJSON](https://data.gov.sg/datasets/d_4a086da0a5553be1d89383cd90d07ecd/view) as `hawker.json`, [stops.min.json](https://data.busrouter.sg/v1/stops.min.json) as `stops.json` and [services.min.json](https://data.busrouter.sg/v1/services.min.json) as `services.json`. The latter two come from [Chee Aun’s SG Bus Data](https://github.com/cheeaun/sgbusdata), © LTA. New snapshots can change IDs and service totals. Use an isolated checkout for regeneration.

```sh
python public/map/build_map.py "$BASE" public/map
python public/map/refine.py "$BASE"
python public/map/streets/build_streets.py "$BASE" public/map/streets
cp public/map/streets/index.json src/street-files.json
python public/map/streets/validate.py public/map/streets
python public/map/build_signs.py "$BASE"
node --import tsx atlas.ts "$BASE"
python public/map/build_life.py "$BASE" "$TRANSIT"
python public/map/build_bays.py
npm run arrivals
npm run curbs
python public/map/build_stops.py
npm run audit-surfaces
```
