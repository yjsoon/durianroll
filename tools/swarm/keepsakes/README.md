# The strangest souvenir

Branch `swarm/keepsakes`, base `b31313fdf417ad17cd405dda7c35424e714dd0e5`. The gallery remembered what I found, but not where, or which three I wanted to keep together. The existing haul card shows the current pile. This shelf lives in Collection and spans rolls.

## Play

Use Node 24. From the branch root, apply `git apply tools/swarm/keepsakes/integrate.patch` once, then `npm ci` and `npm run local`. Start at `/?watch=mbs`. Watching doesn't earn finds. Choose Play now, roll, press C or tap Collection, select a collected model and choose Pin this find. Pick a pin to view, move or unpin it. A fourth find asks which one to replace. Reset clears only pins, after confirmation. Postcard → Save PNG downloads a local 1200 × 800 print. Close returns to the roll. Tab/Enter or the controller D-pad and A operate the same buttons. LB/RB browse the models.

For a short replay use these independent entry poses in one browser, keeping the same field guide. No changes to the player or pickups after entry:

1. `/?walk=cats`: push forward with the touch stick. The objective name appears before the pickup, so check the collected list. Pin Community cat.
2. `/?at=1.2859405415,103.831829263&heading=270&d=48` starts on Tiong Bahru Road near Blk 18. Hold W west for 1.5 seconds from entry. Pin Bus 33 · BEDOK. This route catches the eastbound bus approaching Blk 1. If the third slot is empty when you reach Marina Bay Sands, pin it directly. To practise replacing a pin as in step 3, collect and pin the other direction on a separate roll first. The shelf and accessible labels distinguish BEDOK and KENT RIDGE.
3. `/?at=1.275051965,103.86067241&heading=0&d=1360`: before moving, search Collection for Marina Bay Sands. Track closes the panel and sets the existing compass. Roll north, press C during motion, find the new model and replace Kent Ridge. Move left then right and save the postcard. The browser PNG showed the cat and Bedok bus in Tiong Bahru and the tower in Bayfront. Reloading old market and street fixtures (`/` and `/?save=street`) showed those pins with their separate counts of 15 and 16.

## Integration and checks

* `src/hud.ts`: after a real guide pickup, `history.ts` remembers the first observed public area per gallery key, including bus destination. `src/main.ts` flushes dirty history alongside guide saves and reset; the cable result does likewise in HUD. Pin edits save immediately. `sgKeepsakes` v1 holds up to three keys and 1,024 place labels, outside both saves. Unknown old locations stay unknown until collected. Denied storage uses the game's memory adapter. Unrecognised or no-longer-unlocked pins expire on read. No global item IDs.
* On Collection mount `shelf.ts` adds controls styled by `style.css`, follows turntable selection, and offers Track only for eligible missing fixed atlas targets (landmarks, downtown towers, rail and islands). No jumps, moving bus predictions or invented locations. `card.ts` loads on demand and draws each gallery model on a private Lite turntable, with a letter if artwork fails. Cancelling or closing detaches the preview; a late import checks its button is still mounted. No frame loop, new network service or upload.
* Run `node --import tsx tools/swarm/keepsakes/test.ts` (optionally append an output directory for route frames, guide fixture and PNG). This runs `ui.ts` against the real entry point and Flick pickups, then drives three starts at 20/30/60 Hz, checks eligibility, decodes the card, checks storage denial, stale keys and legacy rolls. After 20 gallery cycles the test still had 31 actors, three attached canvases, identical position, diameter, count, game and street clocks and unchanged guide and save bytes. It does not measure heap retention.
* Run `npm run build`, `npm test`, `npm run test-trips`, `npm run test-collection`, `npm run test-location`, `npm run test-pile` and `node --import tsx ui-test.ts <case>` for `controls`, `controller`, `replay`, `restore`, `interrupted`, `catWalk`. Browser checks used portrait Chromium at 390 × 844, emulated touch and gamepad input, plus keyboard. No physical phone, gamepad or hardware GL measurements.

## Cost

`node --import tsx tools/swarm/keepsakes/bench.ts --base` then repeat without `--base`. Both use the same guide and ticket callback, with only the latter observing keepsakes. Node 24.24, Linux orb, two Xeon 2.60 GHz vCPUs, 640 × 360 Lite CPU renderer, 8 seconds forward on cats at 30 Hz with identical camera controls. First and second world in one process, not browser navigation. Times in ms per run, update n=210, view n=206, raster excluded from view.

| Pass | World load | Update p50 / p95 | View p50 / p95 |
| --- | ---: | ---: | ---: |
| Base cold | 2728 | 1.333 / 3.131 | 2.812 / 7.984 |
| Shelf cold | 3081 | 1.259 / 2.993 | 2.312 / 8.802 |
| Base warm | 1703 | 0.986 / 2.149 | 1.660 / 6.577 |
| Shelf warm | 1965 | 0.935 / 1.674 | 1.405 / 6.454 |

Single paired runs show higher load times; they can't establish a speedup or isolate load variance. Frames 60/120/180/240 matched at 379/420/488/512 calls and 366122/366183/378658/371252 triangles. Warm raster ms: base 182/85/100/94, shelf 243/85/84/114. Both ended with 1,243 objects, 437 visible geometries, 72 textures, 10,253,544 map bytes. Zero new texture bytes; existing `finds.webp` is 1,395,862 bytes. No GPU timings.

## Sources

Reviewed the bundled snapshots on 31 December 2026. No new dataset or downloaded artwork. The original airmail border, stamp and layout frame existing stylised gallery models at independent scales. Locations describe in-game pickups, not player addresses or real-world access.

* Map © OpenStreetMap contributors, [copyright](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). `public/map/CREDITS.txt` documents the 21 December snapshot. Use the item's X east and Z south in metres from 1.285° N, 103.856° E per `src/location.ts`, never coordinates on the card.
* Contains information from URA [Master Plan 2025 Subzone Boundary (No Sea)](https://data.gov.sg/datasets/d_704b5fbe9ee060fee8c73287ea023668/view), accessed via data.gov.sg on 30 December 2026 under the [Singapore Open Data Licence 1.0](https://data.gov.sg/open-data-licence). Match the map point to the existing simplified polygons in `src/heritage.ts`, strip “ Subzone”, use the interior name or Singapore waters outside coverage. See `public/map/NEIGHBOURHOODS.txt` and `public/map/build_neighbourhoods.py`. Boundary labels are approximate.
* The game's ticket key gives the simulated direction, independent of the pickup area. See `public/map/TRANSPORT.txt` and its [service 33 reference](https://landtransportguru.net/bus33/) (30 December 2026, reference only). Vehicle, destination and timing are illustrative. No timetable or external images copied.
