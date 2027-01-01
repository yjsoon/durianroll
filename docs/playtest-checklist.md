# Durian Roll playtest checklist

Follow these checks in the playable build after changing the map, movement or models. [README](../README.md) has controls, routes and the full test list. [Architecture](architecture.md) explains the simulation and save files.

## Rolling and contact

- [x] Start still at Tiong Bahru Market. Look around without moving the fruit. Roll forward until the face passes over the top and the stem goes underneath. Reverse, then roll sideways. The shell, face, stem and stuck objects must travel as one. Check both manual play and the guided roll. `427a1d4`, site 21.
- [x] Check the travelator at both ends. Look underneath attached cups, wheels and roofs as the load turns. The centre lifts to keep the contact point on the floor. The pickup arc must clear the ground independently. Run `npm run test-load`.
- [x] Collect a few tissues and drinks, then a stool, a table and a vehicle. Keep a varied silhouette as the diameter increases. Check expressions on bumps and in a rush.
- [x] Find a clear stretch, hold a direction for four seconds, bank through a bend, coast and reverse. A wall should stop the buildup. Test both paces with and without boost. `ef4d121`, site 22.
- [x] Bump the red stool in the market when small. Come back when the hint says it fits. Check the bonus, Flick, bounced fruit, golden kopi, streak expiry and personal best.
- [x] Leave the market, reach Marina Bay Sands at 1.36 km or larger, keep rolling and collect the surrounding islands. Confirm twenty-one offshore places before the mainland. Check timed and untimed play.

- [x] Roll off the Bayfront boardwalk, release, bob, reverse and climb out. Check the camera, rim and visible submerged cargo at the Merlion, under the Helix and around Sentosa. Compare steering, dip and recovery at 20, 30, 60 and 120 Hz. Confirm that pausing the renderer leaves physics unchanged. Run `npm run test-buoyancy`, `npm run test-shore` and `npm run test-water`.

## Life at street level

- [x] Watch a bus through a full junction. It must keep its size and use a smooth curve. Try a second heading near a stop and wait while stationary. `5be05e0`, site 21.
- [x] Visit stop 10141 on service 33 and 03509 on service 106. Check Lush Green bus shapes, blue taxis, lane markings, signs, doors, boarding and alighting.
- [x] Test walkers below and above four times their height. Check people at stops, duplicate pickups, clothing in the collection and moving arms and legs on the fruit. `c8a89d2`, site 22.
- [x] Look for ginger, tuxedo, calico, silver tabby and seal-point cats. Check all 20 kinds of living passengers, including the ghost crab. The rolling support test checks animated poses against the floor.
- [x] Compare shopping, residential, food-centre, waterfront and forest encounters. Look for crowds outside Orchard Road malls, flocks by food centres, dogs on walks, junglefowl on grass, otters near water and long-tailed macaques at MacRitchie. `3a0bd96`, `1d79eeb`. Run `npm run test-habitats` and `npm run test-walks`.
- [x] Follow a path of small items between marked objectives. Check a market exit, shophouses, a park and a housing estate. Keep moving traffic lanes clear. `1e89a9a`. Run `npm run test-crumbs`.
- [x] Enter the MacRitchie Nature Trail and find a troop on the mapped route. Check the trail in the game, its map label and its start link at `/?walk=macritchie`. `ae77522`. Try `node --import tsx ui-test.ts walks` and `node --import tsx ui-test.ts catWalk`.

- [x] Open `/?walk=merlion`, collect the camera, postcard and keyring, then explore the waterfront. Swim into the jet and check for one splash per entry. The stream stops at the durian, then flows back into the bay. Run `npm run test-bay`.

- [x] Enter Garden Path under the Singapore Flyer, collect the souvenirs, roll through the pond and leave. A 5.1 m boosted durian must hold extra growth until it clears the ceiling. Use the marked lift to escape once too big to fit.

## Singapore at larger scales

- [x] Check the named roads and expressways, ERP, bridges, tunnels, MRT sections, HDB void decks, conserved terraces and the shopping belt against their source notes under [public/map](../public/map).
- [x] Fly past Changi, find Jewel and the control tower, then pick up three types of aircraft. Check ship traffic, wakes, rain trees, clouds and the skyline at the waterfront.
- [x] Track landmark pickups in the collection. Verify that taking a landmark during play keeps the controls active. Check the changed coastline, cleared vegetation and size gates for Jurong Island and Pulau Tekong.
- [x] Compare the shape, windows and roofs of flats, offices and towers on the way out to the island view. Confirm picked buildings stay gone on return. `cd0dc6f`, `abdc5d3`. Run `npm run test-skyline` and `npm run test-district-roads`.

## Market, streets and the lagoon

- [x] Start at the market. Check the numbered menu panels from both ends of the aisle. At the ramp, roll between Blocks 58 and 71 and check that the load clears both awnings. Run `npm run test-menus` and `npm run test-flats`.
- [x] Open `?postal=162078`. Inspect the curve at Block 78 and check the sightline through the covered way. Run `npm run test-tiong`.
- [x] Compare `?bus=33&stop=10141` (Kent Ridge) with `?bus=33&stop=10149` (Bedok). Check the pole, bus sign and tree branches at the curb. The [audit](../tools/swarm/bus-check/README.md) lists the sampled stops.
- [x] Check the plaques on Connaught Drive and the smaller tree models in the parks. Run `npm run test-rain-trees` and `npm run test-greenery`.
- [x] Follow the floating toys in `?walk=siloso`. Check shore entry, rebound, the wake and the landing beside the sandcastle. Check that the swim ring leaves the water when picked up. Run `npm run test-strand`, `npm run test-floats` and `npm run test-walks`.

## Night and Marina Bay

- [x] Use N in the ordinary market, switch back to day, try the direct night link and check that a trip preserves the stored setting.
- [x] Start a lap under floodlights, steer, brake, draft and take snacks. Finish, look for a stamp and a saved best. Return to the same market diameter, timer and pickups.
- [x] Exercise pause and restart, controller and touch input, storage failure, stale best laps and recovery from a lost WebGL context in the scene tests.
- [x] Replay to Marina Bay Sands and then the full island finish, including long display frames and a simulated pause. Check the rolling face and stem at the start.
- [ ] Check glare, readability and the steering pedals on physical iOS and Android devices.

## Day trips

- [x] From Time trials and Pause, check all sixteen pictured trips. Toggle All, Stamped and To try. Check partial and complete stamp counts. Verify countdown and Free Play with the market and street slots. Visit, pause, exit and resume the same game. A trip stamp never consumes the original clock.
- [x] At Orchard, enter through Exit 7. Miss departures and catch the next train in each direction. Take lifts and both sets of escalators. Turn the camera towards the tracks on the way down and towards the brown line on the way up. Verify the name on a postcard while underground.
- [x] At Jewel, find a gold suitcase on each carousel, gather three orchids and wait at the Skytrain marker. Leave with cargo attached. Steer a large load out through the bridge. Verify that two far-apart taps never reverse the camera. Lose graphics while rolling. Resume by controller without exiting the trip.
- [x] At Robertson Quay, cross Read Bridge and find the letter at the Fullerton. Follow a wake for two seconds. On the giant return take eight bumboats. Verify the map, pause and audio controls, the depth of the water and the removal of old wakes.
- [x] Build and run `npm run test-bundle` to check separate scene loads. Verify the default route imports none of the trip modules, including on a system with a software renderer.

- [x] Drive the SkyVille lifts carrying the block. Reverse in a closing door and take another lap. Cross above and below the Grove Skyway, including a lily-ring landing.
- [x] Load, undo and reload a ship at Pasir Panjang. Miss the tug and intercept it on a later turn. Check the giant exit. Follow all three spotting pads at Seletar.
- [x] Complete three deliveries at Tekka and turn back for trays. Serve three iced orders, then the three hot cups. Compare against the ordinary roll. Check the no-added-sugar choice.
- [x] Land a Trick lines jump, find five Soundwalk events, and take 14, 2B and 15A in Junction Rally. Check the missed-window or missed-turn cases.
- [ ] Verify all sixteen day trips on a real touch phone, including the stamp grid, landscape rotation and launch from the home screen. Portrait renders and touch emulation cover only part of this test.

## Release checks

- [x] Keep the title **Durian Roll**, earlier location links and prior saves. Check the Free Play default, Turbo and optional Countdown.
- [x] Keep map credits available in the game and document generated data and rebuild steps.
- [x] [Cloudflare](cloudflare.md#release-history), `98d39e6`. `check-release`, `npm run test-render` and `npm run test-peel-island` passed before release. The `f908a83` live checks passed again, including the saved roll and the Kopi break hunt. The [full roll](https://durianroll.tk.sg/?watch=full) was captured every 2 s from the aerial city at 1.2 km to the finish. It crossed from Pulau Brani at 1.6 km to 22/22 islands in 88 s, against 84 s on `f908a83`. Every island frame drew its terrain cleanly, with no stand-in shapes, page errors, console errors or lost WebGL context. `check-live --all` passed 1,110 of 1,110.
- [x] Cloudflare, `f908a83`. `check-release` and `npm run test-render` passed before release. `npm run test-ui` and `npm run test-collection` passed on the set hunts before the shader change joined. Before the deploy, a fresh profile on the `e136d6f` site saved a 69 cm roll at the market with three pickups, including a Chope tissue. After the deploy, the same roll loaded with the same pickups, size and collection. In Collection, choosing **Kopi break** from Singapore sets showed 1/3, the upstairs aisle clue and its three rows. Rolling the aisle picked up a Kaya toast, the clue moved to 2/3 with it ticked, and a reload kept all 10 pickups. The `e136d6f` live checks passed again, and the [full roll](https://durianroll.tk.sg/?watch=full) drew Seng Poh Road cleanly after the market exit and reached all 22 islands with no page errors, console errors or lost WebGL context. `check-live --all` passed 1,110 of 1,110.
- [x] Cloudflare, `e136d6f`. `check-release`, `npm run test-render` and `npm run test-crumbs` passed before release. The `312f3d6` live checks passed again, including the market Bandung, Back to my roll and reload, audio, six landmarks, the Dragon Playground walk at 3 pickups, the 1.6 km roll and the phone layouts. The [full roll](https://durianroll.tk.sg/?watch=full) reached all 22 islands in 33 frames with no page errors, console errors or lost WebGL context. `check-live --all` passed 1,110 of 1,110.
- [x] Cloudflare, `312f3d6`. `check-release` and `npm run test-render` passed. The `d911399` live checks passed again, and the full-roll watch reached all 22 islands with no page errors, console errors or lost WebGL context. The [Dragon Playground walk](https://durianroll.tk.sg/?walk=dragon) opened beside the rainbow hoops and the dragon slide at 0/3 toys. After five seconds of rolling it reached 1/3 with a gasing and a chapteh picked up, and pointed on to the kuti-kuti. `check-live --all` passed 1,110 of 1,110.
- [x] Cloudflare, `d911399`. `check-release` and `npm run test-render` passed on the combined build. The first deploy, version `8c374b57`, was rolled back within seconds because the release script read the live version before Cloudflare's API had updated. No check had failed, and the same commit was redeployed as `c3b652ae`. The `0bf234e` live checks then passed again. In the close watch of the [full roll](https://durianroll.tk.sg/?watch=full), the market aisle, the ramp, Seng Poh Road and Lim Liak Street drew cleanly, and the roll reached all 22 islands with no page errors, console errors or lost WebGL context. `check-live --all` passed 1,110 of 1,110.
- [x] Cloudflare, `0bf234e`. `npm run test-render` passed before release. The `352c2e5` live checks passed again: market drink, Night Lap and reload, after dark, audio, six landmarks, the 1.6 km roll and the phone layouts. The close watch of the [full roll](https://durianroll.tk.sg/?watch=full) captured 33 frames, drew Seng Poh Road, Outram and the aerial city cleanly, and reached all 22 islands with no page errors, console errors or lost WebGL context. `check-live --all` passed 1,110 of 1,110.
- [x] Cloudflare, `352c2e5`. `npm run test-render` passed before release. The `6e84d9a` live checks passed again, including the 1.6 km roll, six landmarks and audio. On the live site, frames every 3 s of the [full roll](https://durianroll.tk.sg/?watch=full) showed the market, Seng Poh Road, Outram and the 56 to 90 m stretch where shadows stop drawing cleanly. The roll reached all 22 islands with no page errors, console errors or lost WebGL context. `check-live --all` passed 1,110 of 1,110.
- [x] Cloudflare, `6e84d9a`. The `9abeb21` live checks passed again, including the six landmarks and the audio check. A [1.6 km durian](https://durianroll.tk.sg/?at=1.2900,103.8400&heading=90&d=1600) rolled from Havelock to Clarke Quay and picked up more than 1,600 things. Before release, its first frame matched `9abeb21` in all but 23 of 921,600 pixels. On the live site, the [full roll](https://durianroll.tk.sg/?watch=full) drew the aerial city and the sand trail at 1.2 km and 10 km and finished all 22 islands in 3:30. `check-live --all` passed 1,110 of 1,110.
- [x] Cloudflare, `9abeb21`. The `07eda0c` live checks passed again, including sound after the first tap and Pause → Volume. Shared locations opened facing the Capitol Building from North Bridge Road, Raffles Hotel by City Hall, Thian Hock Keng on Telok Ayer Street and Nagore Dargah from Boon Tat Street. From the second batch, VivoCity's wave roof showed from Maritime Square and the striped wall of Sri Veeramakaliamman Temple from Belilios Road. `check-live --all` passed 1,110 of 1,110.
- [x] Cloudflare, `07eda0c`. The same live checks as `82ffbf4` passed, with the Bandung, the 69 cm durian, three pickups and the Free Play clock intact after Night Lap and a reload. On a fresh page the game made no sound until the first tap, then played through the shared mixer. In Pause, Volume 0% silenced it while audio kept running, and 100% brought it back and saved. `check-live --all` passed 1,110 of 1,110.
- [x] Cloudflare, `a01cdc0`. The `82ffbf4` live checks passed again, and `tools/swarm/parallel-save/test.ts` passed before release, including a day trip straight after a map jump.
- [x] Cloudflare, `82ffbf4`. In a fresh Chromium profile on the live site, pick up a Bandung at the market, enter Night Lap, race and choose **Back to my roll**. The 69 cm durian, three pickups and Free Play clock survived the return and a reload. [After dark](https://durianroll.tk.sg/?night=1) showed a night sky over Marina Bay Sands from Helix, and [the full roll](https://durianroll.tk.sg/?watch=full) played. With touch at 390 × 664 on Helix and 320 × 568 at Bedok, the place name sat below the district, clear of the steering tips. The Bedok label sat 14 px below Cruise. `check-live --all` passed 1,110 of 1,110.
- [x] Cloudflare, `258e5db`. `check-live --all` passed 1,110 of 1,110 and the full replay played in a fresh profile. The manual checks above were not run on this build before `82ffbf4` replaced it.
- [x] Cloudflare, `60f1e8b`. Chromium touch emulation passed 25 layouts across 12 viewport sizes. The location label cleared the steering tips at Helix, Cavenagh, Orchard and Bedok. On the live site, the Bedok label sat 14 px below Cruise at 320 × 568. In a fresh Chromium profile, collect a Chope tissue at the market, toggle night with N, enter Night Lap and choose **Back to my roll**. The tissue and the 3:59 countdown survived a reload.
- [x] A fresh build from the source archive reproduced all 1,087 files in `dist/` byte for byte. The 65 gallery images and three launcher shortcuts led to 55 distinct URLs. Each opened the current game directly over HTTPS.
- [x] Cloudflare, `9871f22`. In Chrome, open the [Helix Bridge](https://durianroll.tk.sg/?road=Helix). The bridge sits to the left of Marina Bay Sands, with room to roll along the waterfront. Press W and toggle night with N. Open [Cavenagh Bridge](https://durianroll.tk.sg/?road=Cavenagh) on the grass. Roll forward, pause and choose **Back to my roll**. The market save from the previous release kept its five pickups, 79 cm diameter, 19 cm pickup limit and 3:53 countdown.
- [x] On the same commit, run `npm run test-angles` at 960 × 540 and 390 × 844. All 13 featured bridge approaches kept their landing positions and camera clearance. Both riverfront starts held the bridge in frame on dry ground. A separate six-second WebGL drive straight ahead at each site went from shore into water, with the camera staying more than 7 m behind the durian.
- [x] Cloudflare, `3034d2c`. Start without signing in. Collect five things at the market, switch to night, enter Night Lap, return to the same roll and reload. The five pickups and 3:59 remained. Check the first screen at 390 × 844 with touch emulation.
- [x] On the same release, load a [70 cm practice roll](https://durianroll.tk.sg/?at=1.27850,103.84966&heading=30&d=0.7). Pause showed a 17 cm pickup limit. Return to [the market](https://durianroll.tk.sg/) in the same browser. The saved 79 cm durian kept five pickups and 3:53. Both Pause and the live guide showed 19 cm.
- [x] Cloudflare, `56215be`. Complete a [Night Lap](https://durianroll.tk.sg/?trip=night-lap) in Chrome, check the ghost and return to the market. Watch the [full replay](https://durianroll.tk.sg/?watch=full) at 2× through Marina Bay Sands and all 22 islands. The win screen showed 3:29 of game time.

### Earlier builds

- [x] Site 25, `831e357`. Verify manual play, MacRitchie and replay draw calls turn both face and stem, plus the worker, bundled game entry, walks, touch controls, two full playthroughs and all 22 islands. Check the deployed version and access list. These checks used the local build for browser testing.
- [x] Site 26, `342ace2`. Roll forward from the 73 park starts, pick up the new finds and compare the five park tree silhouettes after a reload. Check wildlife starts and both bus directions. Run `npm run test-parks`, `npm run test-park-canopy`, `npm run test-walks` and `npm run test-turns`.
- [x] Revisit all 486 starts and 532 map jumps. Keep earlier IDs stable. At Jelutong Tower, face the tower from Sime Track and collect three windfalls. `d8a9b56`.
- [x] At Bayfront, check all four otters before reaching the jetty. Roll through each pond in both directions. Cross the water underneath the Helix and check that the wake continues. Confirm the low podium can stop a small fruit and support a large one. `bb867ed`, `660ccc8`, `5eee877`.
