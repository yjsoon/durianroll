# Working on Roll Lah!

## Frame lifecycle

1. `src/main.ts` reads the chosen mode, initialises the scene, loads the overview, skyline and street network, then restores a saved roll when applicable. It turns keyboard or pointer input into forward and sideways motion. It subdivides each frame before calling `Game.step`.
2. `src/game.ts` advances the street clock even while a new durian is stationary. The run clock, growth and rolling physics wait for the first movement. The pause menu suspends the simulation. The input driver in `src/drive.ts` uses the same simulation at 60 Hz.
3. `src/map.ts` requests nearby chunks, manages the terrain, chooses the detail level and removes collected objects. `src/view.ts` rotates the shell by distance travelled divided by radius, animates pickups, then positions the camera. `src/sightline.ts` cuts out foreground fragments that obscure the fruit.
4. `src/hud.ts` updates the location, size, compass, radar, collection and menus. `film.ts` draws the equivalent overlays for the offline capture tool. Both use the same names, captions and scale rules.

## Metres, size and collisions

The positive x axis points east, positive z south and positive y up. Angles are radians. Ground positions use metres relative to 1.285° N, 103.856° E. The airport layers use a 23° runway frame around Jewel. Use `changi` and `airfield` for both directions of the transform. `Batch.box` takes a base elevation and a map bearing. `Art.box` takes a centre height and a Three.js yaw.

An item has a stable string ID, kind `k`, nominal span `s` and search radius `r`. The radius limits collision queries. The span determines the minimum durian diameter, which is exactly four times the span. `Game.eligible` also excludes people, taken IDs and islands that are still locked. `Game.contact` resolves the actual surfaces, including multiple levels for viaducts, airliners and towers. A short obstacle can be climbed before it is small enough to take. The camera tracks that supported height.

`Game.d` drives thresholds, growth and the HUD. `Game.visual` sets the visible shell and contact scale. They match up to 1.9 km. The late-game map stays fixed as the fruit scales down relative to the world. Island span is the maximum separation of convex hull vertices, rounded up to metres. Area determines the growth award. The gold marker must also be reached. The mainland requires all 21 offshore islands.

| Object | Nominal size | Collect at |
| --- | ---: | ---: |
| Chope tissue | 10.5 cm | 42 cm |
| Kopi peng | 14 cm | 56 cm |
| Comfort blue taxi | 4.5 m | 18 m |
| SG Bus | 12 m | 48 m |
| Passenger jet | 39.5 m | 158 m |
| Superjumbo | 79.8 m | 319.2 m |
| Jewel Changi Airport | 208 m | 832 m |
| Marina Bay Sands | 340 m | 1.36 km |
| Changi Terminal 3, including piers | 1,350 m | 5.4 km |
| Jurong Island | 9.64 km | 38.56 km |
| Pulau Tekong | 12.794 km | 51.176 km |
| Singapore | 50.756 km | 203.024 km |

## Adding a collectible

- Append a prop in `src/props.ts` or add a named structure through `src/districts.ts`. Never renumber an existing kind. A named structure needs a physical footprint, height, centre, near and far meshes, and any IDs of generic buildings it replaces.
- Keep the detailed and distant model centred on the same local origin. Draw the mesh in metre units for structures. A small prop is normalised to unit size. Make a collision test just below and exactly on its size boundary.
- Preserve a stable ID across streaming, movement and reload. Include the kind in `isFind`, `souvenirKey`, the collection and save validation as appropriate. An entry in `src/sets.ts` must use the exact item name. Use `npm run badges` after changing a mesh or name. Commit the manifest and sprite sheet together.
- Set up the angle and story in `src/collection.ts`. Check the silhouette at street level, in the turntable, and as a sticker on the rotating durian. Check that the model disappears from the scene and the radar when taken. Include sources and licences in `public/map` and the in-game credits.
- For a travel destination, append it to `landmarksForTrips` in `src/visits.ts`, add a landing point, and run `npm run arrivals` then `npm run test-travel`. Preserve the existing order because saved snacks refer to arrival IDs.

## Memory and persistence

At most 86 visible models travel on the fruit. The list favours unique buildings, islands and recent pickups. A full inventory is separate from those visible stickers. A bit set stores taken building indices. Other IDs, including trains, flights and food, remain strings. The terrain records sparse strokes for the aerial view. See `src/saves.ts` for validation and older save migration.

The main game uses browser storage on its current origin. Trials, replays and Plane Spotting do not replace it. Collection discoveries made during play can still enter the guide. A browser that denies storage uses an in-memory fallback. Do not use real player data in tests.

## Reproducing a problem

Record the mode, location, diameter, camera direction, last object, elapsed time and input method. For map problems include the item or building ID. Compare an ordinary keyboard run with the fixed-step input driver. Use `npm run test-ui` for event and save tests. Use the geometry tests for scale and model errors. The portable renderer is useful for deterministic comparisons. Inspect the WebGL view separately to verify shader behaviour and performance.
