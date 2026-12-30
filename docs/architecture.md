# Working on Roll Lah!

## Frame lifecycle

1. `src/main.ts` reads the chosen mode, initialises the scene, loads the overview, skyline and street network, then restores a saved roll when applicable. It turns keyboard or pointer input into forward and sideways motion. It subdivides each frame before calling `Game.step`.
2. `src/game.ts` advances the street clock even while a new durian is stationary. The run clock, growth and rolling physics wait for the first movement. The pause menu suspends the simulation. The input driver in `src/drive.ts` uses the same simulation at 60 Hz.
3. `src/map.ts` requests nearby chunks, manages the terrain, chooses the detail level and removes collected objects. `src/view.ts` rotates the shell by distance travelled divided by radius, animates pickups, then positions the camera. `src/sightline.ts` cuts out foreground fragments that obscure the fruit.
4. `src/boom.ts` checks the centre and edges of the camera path before placing the lens. `src/flight.ts` animates a notable pickup towards its slot, and `src/cargo.ts` chooses that slot on the rotating fruit. The face looks towards the lens independently of shell rotation.
5. `src/hud.ts` updates the location, size, compass, radar, collection and menus. `film.ts` draws the equivalent overlays for the offline capture tool. Both use the same names, captions and scale rules.

## Drawing budget

The default renderer uses WebGL 2. If context creation fails, `src/lite.ts` draws the same Three.js meshes into a 2D canvas. It uses reciprocal depth, clips faces at the near plane, samples smaller textures in the distance and applies the land clearing mask. It has simpler lighting, a gradient sky and no shadow map. This path can be slower on large scenes.

The view measures presented frames over two-second windows. Pauses, hidden tabs and offline renders do not contribute. Individual stalls are capped at 280 ms and gaps above 1.5 s are ignored. Resolution can decrease after a slow window, and two slow windows disable dynamic shadows near the ground. Buffer resizing clears the canvas. Apply the change immediately before drawing the next frame. `npm run test-render` verifies that a sequence of 350 ms frames lowers the drawing resolution and that the previous image remains intact until its replacement.

## Modes and clocks

- `streetTime` drives passers-by, MRT trains, aircraft, taxis, red lights and buses. `elapsed` begins on movement. The four-minute clock is derived from elapsed time. Switching to Free Play preserves elapsed time and changes the movement and growth rates. A timeout offers a continuation.
- `src/directions.ts` advances a series of street cues near the market. It can rejoin the route after a missed turn. A manually tracked destination supersedes the suggestion. At sea the compass selects an island the durian can already take. Directions never provide input. The `onCourse` UI test uses compass text and pointer events.
- `src/combo.ts` limits the scoring benefit of collecting identical items repeatedly or swallowing a whole block in a single step. A streak affects points and pickup pitch. The golden kopi checks loose items, eligibility and obstacles before attracting food. It cannot make buildings or offshore islands easier to collect.
- `src/ghost.ts` saves a trial best as a sequence of poses at 20 Hz plus the finish. It draws a translucent shell and compares progress. There is no second physics body.
- `src/aviation.ts` runs the airport schedule. Plane Spotting starts at 175 m. The first three jet classes depend on span, height above ground and contact. The hunt continues to the tower and Jewel. `src/jet-wake.ts` isolates the flyby effect from the rest of the street audio.
- A normal landmark pickup never suspends movement. Only the short `?watch=mbs` replay requests the cinematic close-up. The `?watch=full` input driver rolls straight through to the finale.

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
| Wide-body jet | 66.8 m | 267.2 m |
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

## Expressway simulation

- `src/expressways.ts` indexes directed OSM segments in 256 m cells. One route metre corresponds to one metre along its polyline. Headings are clockwise from north. The perpendicular offset is positive to the right. A shared endpoint allows a handover between through routes. A connector references vertices on the source and receiving alignments. A missing receiver returns control at the end of the slip road. A direct turn references the destination without making a zero-length segment. Shared ramp tails get a single traffic stream.
- `src/road-directory.ts` combines names from the local traffic graph with the arterial overlay and both directions of every expressway. It joins contiguous spans of each named flyover or tunnel before centring a starting point. The map pin sits at the exit node. Its landing point sits up to 230 m upstream and after the preceding fork.
- `src/road-level.ts` computes approximate bridge and tunnel heights, joins, player clearance and Cruise. Vehicles and road meshes sample the same profile. The target of a pending turn is a particular junction on a particular road. The next fork clears it on taking the ramp, and cancelling Cruise clears it immediately. A connector eases between the heights of its endpoints. A road crossing is a separate surface unless the player entered from the approach or explicitly travelled to its carriageway.
- `public/map/build_expressways.py` traces one-way stretches on named trunk and primary roads, including surface approaches to 37 short flyovers. The model holds a level section over the traffic below. On the 17 exits that join those structures, each vertex across the ramp takes the slope of the road it meets. At Tuas, `src/mrt-data.ts` raises trains and spans together to clear the AYE. Heights are approximations. The [road data notes](../public/map/EXPRESSWAYS.txt) describe the fields.
- `src/board-layout.ts` assigns each advance sign a clear position along the approach, including approaches on the previous carriageway. It checks the road above, train spans, footbridges and gantries before cutting the road into view patches. The game's 210 advance signs reference 210 distinct OSM junction nodes with playable turns. Their distance labels use the actual remaining travel rounded to ten metres.
- `src/erp.ts` aligns the 60 mapped gantries with their carriageways. The beam and supports have separate collision boxes. Crossing the beam's projected line triggers the free pass chime and ticker. A roll above or below the relevant road does not trigger it. `src/wayfinding.ts` fits the 155 pedestrian bridges to the same road profiles. Eight get a height adjustment and one support moves within the measured walkway.
- `src/express-traffic.ts` converts distance to travel time using each posted speed. It streams a window of vehicle slots per lane, retains slowed vehicles across tile changes and updates the queue front to back. Destinations stay with each bus until the end of its mapped interval. The inventory keeps the small vehicle description and discards the route graph.
- `src/express-art.ts` streams 120 m pieces. Each tunnel opening clears a small rectangle of the depth buffer before the interior draws. Street buildings still appear above the mouth. The camera remains under the ceiling and the surface layer can be skipped deep inside. `src/lite.ts` applies the same draw order to its software buffer.
- `npm run test-motorways` checks every directed through route, connected exit, arterial crossing and live queue. It samples five offsets across flyover decks and measures clearance beneath elevated trains. Add `-- --traffic` to drive the exits and arterial crossings against streamed vehicles. Run `npm run test-streets` to check the signs, ERP and footbridge geometry. `node --import tsx ui-test.ts cruise` verifies an automatic turn from a shared road URL. `node --import tsx ui-test.ts roads` exercises travel, signs on the map, steering, braking, copying a tunnel viewpoint and the return to the previous roll.

## Map layers and performance

- The worker fetches the bundled gzip files. The fixed sky index supplies cheap spatial searches across Singapore. The scene requests detailed chunks near the camera, including a separate surveyed road layer. Local corners, shopfronts and heritage additions use the same world coordinates. [The reference ride](reference-ride.md) explains how to test a street link against the source map.
- `src/survey.ts` blends mapped paving into nearby road meshes. The optional `footways/` tiles sit below the asphalt, forecourts and kerbs. Only files listed in `src/footways.json` are requested. A failed paving request leaves the road survey in place. WebGL adds scored paving joints and the software renderer uses the surface colours.
- `src/wayfinding.ts` and `src/crossings.ts` handle signals and overhead bridges. `src/corners.ts` indexes street furniture. `src/plates.ts` batches name plates and draws their text from a small atlas. `src/shopfronts.ts` places actual names on plausible walls. The camera tests the glass and awning separately. Obstructing triangles are temporarily masked while the pavement and other shops remain. Check pedestrian access against doorway collisions after changing a building.
- `src/housing.ts` indexes residential addresses by sky ID and postal code. A postal link waits for this optional directory before resolving an address. Exact street arrivals and restored rolls under a block also load the nearby footprints before testing clearance. In 200 cases the centre and the viewing spot belong to different chunks. Rendered walls and collision use the same corrected sky entry before the first step. Each correction checks its original coordinates and height. Rebuild `housing.bin` and `src/flat-heights.json` together when the base footprints change. The two market blocks map to special IDs `58` and `71`.
- `src/void-deck.ts` builds one ground floor per eligible footprint. Its optional twelfth address field is the measured distance through the polygon in metres. Lifts, piers, props and the two walking paths use the same local coordinates. A weak cache releases the plan with its footprint. The map places the numbered plate over the entrance. Nav labels take priority over the general planning area while inside. Changi's label uses the URA boundary to keep Tampines and Pasir Ris addresses distinct.
- A durian can enter at up to 2.5 m. The simulation banks growth when the diameter plus the height of a supporting object would exceed this limit. The extra clearance below the 3.08 m slab is for cargo. The camera stays below the lintel. `DeckView` in `src/deck-art.ts` temporarily collapses the index ranges of piers or lifts blocking the camera and restores them on turning. The other geometry stays visible on both renderers. The physics shapes stay solid.
- `deck-approach-test.ts` tests stationary street objects before baking routes. Run it with `--apply` only when rebuilding the map. The ordinary `audit-decks` check is read-only. `void-deck-test.ts` checks all layouts and drives an 85 cm durian through the selected interiors with the same walking residents, cats, furniture, pickups, growth and collision rules. The optional `--all` run covers all 3,232 interiors. It does not simulate every possible crossing of live traffic. `ui-test.ts` checks the postal link, deck filter, a cross-chunk jump and preservation of the primary save.
- `src/traffic.ts` creates cars, stops and the bus schedule. `src/lanes.ts` assigns measured through lanes where available, maintains following gaps as cars are collected, and checks crossing paths near the player. `src/motion.ts` turns a distance along a route into a pose. The game consults the body and route for pickup and display. Rerun the lane and bus tests after editing any of these files.
- `src/mrt-data.ts` advances trains and exposes individual carriages, viaduct sections, stations and gates. `src/central.ts` and `src/map.ts` prepare models before they enter the view. `src/terminals.ts` and `src/aerodrome.ts` separate terminal geometry from the ground layers so the remaining airport keeps working after one terminal is taken.
- The clearing mask in `src/trail.ts` accumulates 32 m cells as sparse strokes. `src/aerial.ts` groups distant trees and selects a building per 132 m cell. At 5.5 km of **visual** diameter the whole survey fits. The renderer reuses those batches, reducing crown size along the trail and removing taken slots by swapping in the last live instance. This relies on permanent pickups and a trail that only grows. `map-test.ts` compares the result with a fresh build, including colours, rotations and shadows. Changing this into an undoable operation would require invalidating the batches.
- The post-collection island cutout uses its own material and reuses the original coastline geometry. Keep the landing test, comparison chart and collection tied to measured sizes, independently of the decorative thickness of the cutout.

## Memory and persistence

At most 86 visible models travel on the fruit. The list favours unique buildings, islands and recent pickups. Each aircraft type has its own limit, so three passenger jets can never suppress a first superjumbo. A full inventory is separate from those visible stickers. A bit set stores taken building indices. Other IDs, including trains, flights and food, remain strings. The terrain records sparse strokes for the aerial view. See `src/saves.ts` for validation and older save migration.

Save version 4 stores the picked-up model, position, orientation, original size and growth reference for each surviving sticker. A restored roll waits for fresh input. The main game uses browser storage on its current origin. Shared locations, trials, replays and Plane Spotting do not replace it. Collection discoveries made during play can still enter the guide. A browser that denies storage uses an in-memory fallback. Do not use real player data in tests.

## Reproducing a problem

Record the mode, location, diameter, camera direction, last object, elapsed time and input method. For map problems include the item or building ID. Compare an ordinary keyboard run with the fixed-step input driver. Use `npm run test-ui` for event and save tests. Use the geometry tests for scale and model errors. The portable renderer is useful for deterministic comparisons. Inspect the WebGL view separately to verify shader behaviour and performance.
