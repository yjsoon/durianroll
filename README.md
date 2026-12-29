# Roll Lah! Singapore

An original browser game built with TypeScript, Vite and Three.js. Start on Seng Poh Road outside Tiong Bahru Market with a 60 cm floral ball. A pickup must be no larger than one quarter of its diameter. Roll through street furniture, vehicles, blocks and landmarks, collect Marina Bay Sands and grow to 1.6 km. Then follow the compass to all 21 named offshore islands and finally Singapore. Island bonuses increase the measured diameter while the visible size stays capped for navigation.

## Play

- WASD or arrow keys roll. Drag or use Q and E to look. Scroll or use + and − to zoom. R resets the camera. Hold Shift or Space to boost.
- On touchscreens, drag the left side to roll and the right side to look. Drag farther on the left to boost.
- M opens the map. Free travel is available on land outside trials. C opens the guide. Escape pauses. The pause menu also contains data credits and the reset option.
- Free play saves in the current browser. Trial attempts begin at the market and leave the free save intact. A browser blocking storage can play but may lose progress on reload.

## Build and verify

Use Node 22 or later. Run `npm ci`, `npm run local` and open the Vite address. To deploy, run `npm run build` and serve the contents of dist at the root of a static site. No API keys or outside services are needed at runtime.

- `npm test` runs the deterministic roller from street level through Marina Bay Sands, offshore collection and the win state. It checks pickup thresholds, growth, model vertices and trial success.
- `npm run audit-roads` samples all 206,328 road polylines at intervals no larger than 1.5 m with a 60 cm ball. The check covers mapped building walls and the custom market area. Props, landmark colliders, other moving objects, railways, bridges and real-world access restrictions are outside this check.
- `npm run test-render` exercises the portable CPU renderer at street, portrait, bay, skyline and offshore scales. Pass a directory after `--` to retain the frames. This test does not measure browser or GPU performance.
- `npm run test-map` checks scene construction, geometry bounds, triangle counts and transitions across diameter levels.

## World and sources

This is a local adaptation of [Fly Around SG](https://github.com/garfield-oo7/fly-around-sg/tree/c8254746c3e579b1c9bb9a5f6f60780d47d1383d). The geometry helpers and wall resolution derive from its MIT code. The island pipeline converts the original 512 m snapshot tiles into 279 larger streaming chunks. The compact sky index retains a common building ID, dimensions and facade orientation across detail changes. The opening market, Blocks 71 and 58 and 19 Singapore landmarks use custom geometry.

Map © OpenStreetMap contributors. The OSM-derived database is available under ODbL 1.0. See [all source credits and licences](public/map/CREDITS.txt), [upstream inventory](public/DATA_LICENSES.md) and [software notices](public/notices.txt). To rebuild the data from that upstream checkout, install Python 3.10+, Shapely 2.1+ and NumPy. Run `python public/map/build_map.py /path/to/fly-around-sg public/map` followed by `python public/map/refine.py /path/to/fly-around-sg`.

Coordinates are metres east and south of 1.285° N, 103.856° E. Building dimensions use mapped footprints, recorded or estimated heights and artist corrections. Broad views use simplified rectangles. City relief uses decimated GEDTM30 elevations. Streets stay flat and road crossings take precedence over overlapping building geometry. The vehicles, stalls, individual props and shopfronts are decorative placements. District labels use nearby reference points. This game is unsuitable for navigation or survey work.

