# Durian Roll team index

Find the code and a focused check for each of the 135 integrated `swarm/` branches. Links open the implementation, a regression test or the team’s notes. Older branch patches and measurements are historical. Run the checks on the current checkout without reapplying patches.

Use Node.js 24 and run `npm ci` at the repository root. Python checks use Python 3.11+. Checks marked † need `agent-browser` with Chromium. For River Run, `--baseline` tells the touch test to use the checkout directly. The two profiles write to separate temporary directories.

[Architecture](architecture.md) · [Playtest checklist](playtest-checklist.md) · [All scripts](../package.json)

[Tiong Bahru Market](#tiong-bahru-market) · [First pickups and guidance](#first-pickups-and-guidance) · [Motion and cargo](#motion-and-cargo) · [People and wildlife](#people-and-wildlife) · [Streets and architecture](#streets-and-architecture)<br>
[Road traffic](#road-traffic) · [Trains and aircraft](#trains-and-aircraft) · [Water and island scale](#water-and-island-scale) · [Day trips](#day-trips) · [Trip controls and recovery](#trip-controls-and-recovery)<br>
[Sky and night lighting](#sky-and-night-lighting) · [Marina Bay Night Lap](#marina-bay-night-lap) · [Camera, controls and menus](#camera-controls-and-menus) · [Saves and returns](#saves-and-returns) · [Loading, memory and performance](#loading-memory-and-performance)

## Tiong Bahru Market

| Team | What to check | Run from the root |
| --- | --- | --- |
| [hawker-glass](../src/swarm/hawker-glass/index.ts) | Show stacked plastic cups and food displays behind the stall glass. | `npm run test-hawker-glass` |
| [hawker-signs](../src/swarm/hawker-signs/index.ts) | Map twelve illustrated menus to stall numbers #02-22 through #02-33. | `npm run test-menus` |
| [kaya-set](../src/swarm/kaya-set/index.ts) | Shape the toast, curry puffs, plates and kopi cups seen from the starting durian. | `npm run test-kaya-set` |
| [kopi-detail](../src/swarm/kopi-detail/index.ts) | Suspend six spinning fans from the food centre ceiling. | `npm run test-kopi-detail` |
| [shop-chope](../src/swarm/shop-chope/index.ts) | Make customers stop at counters, read the menu and gesture to order. | `npm run test-shop-chope` |
| [wok-hei](../src/swarm/wok-hei/service.ts) | Time the cook’s serving animation and tea seller’s pour in the opening aisle. | `npm run test-wok-hei` |
| [tray-art](../src/swarm/tray-art/trolley.ts) | Model the movable tray trolley and the fixed return counter. | `npm run test-tray-art` |
| [market-edge](../tools/swarm/market-edge/README.md) | Limit the raised market pavement to its mesh so roadside props stay grounded. | `npm run test-market-edge` |

## First pickups and guidance

| Team | What to check | Run from the root |
| --- | --- | --- |
| [chope-chain](../src/swarm/chope-chain/order.ts) | Guide the player from tissues to a snack, a matching drink and the tray cart. | `npm run test-chope-chain` |
| [early-errands](../tools/swarm/early-errands/README.md) | Replay eight opening input traces to check reachable meal targets and directions. | `node --import tsx tools/swarm/chope-chain/hints-test.ts` |
| [first-glints](../src/swarm/first-glints/index.ts) | Highlight one eligible food pickup in view during the first five catches. | `npm run test-first-glints` |
| [copy-guide](../src/swarm/copy-guide/index.ts) | Keep the Countdown compass and minimap pointed at the same travelator exit. | `npm run test-copy-guide` |
| [guide-bar](../src/swarm/guide-bar/index.ts) | Show the current pickup limit and the next diameter milestone without rounding eligibility up. | `npm run test-guide-bar` |
| [meal-labels](../tools/swarm/meal-labels/test.ts) | Distinguish an oversized object from a missed catch that needs a better approach. | `npm run test-meal-labels` |
| [novice-laps](../tools/swarm/novice-laps/README.md) | Reproduce wrong turns and missed kopi catches with input-only market pilots. | `npm run test-novice-laps` |
| [snack-trails](../src/swarm/snack-trails/index.ts) | Fill seven footpath gaps between Tiong Bahru and Outram with small pickups. | `npm run test-snack-trails` |
| [tiny-can](../tools/swarm/tiny-can/test.ts) | Keep tiny cans visible near the market until the durian actually collects them. | `npm run test-tiny-can` |

## Motion and cargo

| Team | What to check | Run from the root |
| --- | --- | --- |
| [fresh-momentum](../src/swarm/fresh-momentum/surge.ts) | Turn surplus pickups into short bursts of speed once the growth bank fills. | `npm run test-fresh-momentum` |
| [cargo-tumble](../src/swarm/cargo-tumble/clearance.ts) | Test ground clearance as cargo rolls and preserve the shapes of memorable catches. | `npm run test-cargo-tumble` |
| [hitchhikers](../src/swarm/hitchhikers/gestures.ts) | Animate passengers, animals and aircraft while attached to the rolling durian. | `npm run test-hitchhikers` |
| [rider-size](../src/swarm/rider-size/scale.ts) | Keep attached animals distinguishable by size as the fruit grows. | `npm run test-rider-size` |
| [lofted](../src/swarm/lofted/index.ts) | Prevent a durian perched high above a street from collecting objects far below. | `npm run test-lofted` |
| [street-stalls](../src/swarm/street-stalls/squeeze.ts) | Let the durian edge free when growth wedges it between buildings. | `npm run test-street-stalls` |
| [coat-check](../src/swarm/coat-check/index.ts) | Clear temporary collision relief when travelling so it stays local to the original trap. | `npm run test-coat-check` |
| [lost-turn](../src/swarm/lost-turn/wall-hold.ts) | Suggest a turn after sustained pressure against a wall with little movement. | `npm run test-lost-turn` |
| [keepsakes](../src/swarm/keepsakes/shelf.ts) | Record where finds came from and pin three favourites to the keepsake shelf. | `npm run test-keepsakes` |

## People and wildlife

| Team | What to check | Run from the root |
| --- | --- | --- |
| [lunch-rush](../src/swarm/lunch-rush/index.ts) | Animate shoppers carrying bags and test the eight-person Orchard Road walk. | `npm run test-lunch-rush` |
| [workday-wardrobe](../src/swarm/workday-wardrobe/wear.ts) | Assign clothing to street characters according to their jobs. | `npm run test-workday-wardrobe` |
| [birdwatch](../src/swarm/birdwatch/birds.ts) | Distinguish Javan mynas from rock pigeons by bills, plumage and body shape. | `npm run test-birdwatch` |
| [flush](../src/swarm/flush/index.ts) | Give catchable birds a short startled hop and blend their return to foraging. | `npm run test-flush` |
| [kampong-flock](../src/swarm/kampong-flock/flock.ts) | Keep chicks near their hens as two broods scatter and regroup at Lorong Buangkok. | `npm run test-kampong-flock` |
| [paw-steps](../src/swarm/paw-steps/gait.ts) | Reduce paw sliding on walking Singapore Specials and corgis. | `npm run test-paw-steps` |
| [range-pets](../src/swarm/range-pets/index.ts) | Keep dogs, cats and birds moving naturally beyond the close-up rendering range. | `npm run test-range-pets` |
| [wild-encounters](../src/swarm/wild-encounters/encounters.ts) | Stage the macaque encounter and dropped durian on the MacRitchie walk. | `npm run test-wild-encounters` |

## Streets and architecture

| Team | What to check | Run from the root |
| --- | --- | --- |
| [block-stories](../src/swarm/block-stories/index.ts) | Distinguish neighbouring Tampines blocks with painted numbers and directional arrows. | `npm run test-block-stories` |
| [lift-lobby](../src/swarm/lift-lobby/index.ts) | Add lift doors and signs beneath HDB blocks, including Tampines 619A. | `npm run test-lift-lobby` |
| [city-gaps](../src/swarm/city-gaps/index.ts) | Keep covered linkway roofs collectible as the view rises above housing estates. | `npm run test-city-gaps` |
| [shop-life](../src/swarm/shop-life/index.ts) | Detail recessed Tiong Bahru shopfronts with grilles, tilework and awnings. | `npm run test-shop-life` |
| [mural-walls](../src/swarm/mural-walls/index.ts) | Place three original murals on shophouse walls for players to discover. | `npm run test-mural-walls` |
| [roadside-kiosk](../src/swarm/roadside-kiosk/cart.ts) | Build the ice cream uncle’s motorcycle, cooler and striped umbrella. | `npm run test-roadside-kiosk` |
| [rain-trees](../src/swarm/rain-trees/index.ts) | Switch between detailed and distant rain trees with spreading crowns and ferns. | `npm run test-rain-trees` |
| [temple-roofs](../src/swarm/temple-roofs/index.ts) | Detail the Buddha Tooth Relic Temple with tiled roofs, gilt eaves and bells. | `npm run test-temple-roofs` |
| [tower-crowns](../src/swarm/tower-crowns/index.ts) | Give Shenton Way towers distinctive crowns and recognisable building names. | `npm run test-tower-crowns` |
| [sign-trail](../src/swarm/sign-trail/index.ts) | Use blue and brown wayfinding signs to trace paths to MRT entrances and back. | `npm run test-sign-trail` |
| [data-honesty](../tools/swarm/data-honesty/README.md) | Verify packaged map counts, bus input hashes and source claims against the layer notes. | `python3 tools/swarm/data-honesty/check.py` |

## Road traffic

| Team | What to check | Run from the root |
| --- | --- | --- |
| [bus-check](../tools/swarm/bus-check/README.md) | Check the route audit logic offline and review the comparison of 129 stops with LTA records. | `python3 -B tools/swarm/bus-check/test_check.py` |
| [bus-bends](../src/swarm/bus-bends/index.ts) | Keep service buses on smooth turns and visible through stops and route boundaries. | `npm run test-bus-bends` |
| [double-bus](../src/swarm/double-bus/index.ts) | Queue buses sharing a lane or berth without overlapping or reversing. | `npm run test-double-bus` |
| [junction-priority](../src/swarm/junction-priority/index.ts) | Give crossing services right of way and check the seven-bus queue clears at Delta. | `npm run test-junction-priority` |
| [green-deck](../src/swarm/green-deck/coach.ts) | Fit single- and double-deck buses with visible interiors, riders and opening doors. | `npm run test-green-deck` |
| [comfort-fleet](../src/swarm/comfort-fleet/index.ts) | Distinguish four blue taxi bodies, including a hybrid liftback and an estate. | `npm run test-comfort-fleet` |
| [taxi-ranks](../src/swarm/taxi-ranks/ranks.ts) | Queue and dispatch cabs from ranks such as the one on the Shenton Way tour. | `npm run test-taxi-ranks` |
| [pavement](../src/swarm/pavement/index.ts) | Keep moving vehicle wheels on the road as they pass pavement edges. | `npm run test-pavement` |
| [sign-audit](../src/swarm/sign-audit/index.ts) | Check gantry wording against mapped destinations, including TPE Exit 9. | `npm run test-sign-audit` |

## Trains and aircraft

| Team | What to check | Run from the root |
| --- | --- | --- |
| [mrt-snake](../src/swarm/mrt-snake/rail.ts) | Let the durian strip individual carriages from a moving surface MRT train. | `npm run test-mrt-snake` |
| [turnout](../src/swarm/turnout/index.ts) | Keep a reversing MRT train at its platform until it reaches the track crossover. | `npm run test-turnout` |
| [jewel-skin](../src/swarm/jewel-skin/index.ts) | Model Jewel’s exterior and Changi’s control tower for the street view. | `npm run test-jewel-skin` |
| [apron-life](../src/swarm/apron-life/schedule.ts) | Follow a Changi arrival from taxiing to stairs, baggage service and pushback. | `npm run test-apron-life` |

## Water and island scale

| Team | What to check | Run from the root |
| --- | --- | --- |
| [merlion-water](../src/swarm/merlion-water/index.ts) | Cut through the Merlion’s water jet and watch the stream grow back. | `npm run test-merlion-water` |
| [wet-wheels](../src/swarm/wet-wheels/index.ts) | Trigger splashes where individual pieces of cargo strike the water. | `npm run test-wet-wheels` |
| [wet-footprints](../src/swarm/wet-footprints/index.ts) | Leave fading rind impressions and tread marks on wet sand. | `npm run test-wet-footprints` |
| [shoreline-audit](../tools/swarm/shoreline-audit/README.md) | Check six shoreline approaches, including contact with a swim ring at Siloso. | `npm run test-shoreline` |
| [peel-island](../src/swarm/peel-island/peel.ts) | Reveal swept paths in the city and greenery as the durian rolls across Singapore. | `npm run test-peel-island` |
| [scale-bridge](../src/swarm/scale-bridge/index.ts) | Blend the three changes of aerial view so the city stays visible between scales. | `npm run test-scale-bridge` |

## Day trips

| Team | What to check | Run from the root |
| --- | --- | --- |
| [kopi-lab](../src/swarm/kopi-lab/index.ts) | Prepare three iced orders in Kopi Lab, then try the optional hot drinks. | `npm run test-kopi-lab` |
| [little-india](../src/swarm/little-india/index.ts) | Follow the patterned runner at Tekka Centre and finish the last food orders. | `npm run test-tekka` |
| [soundwalk](../src/swarm/soundwalk/index.ts) | Follow five sound or visual cues from Tiong Bahru Food Centre to bus 33. | `npm run test-soundwalk` |
| [skyville](../src/swarm/skyville/index.ts) | Ride lifts to gardens on levels 36 and 47 and bring the flowers home. | `npm run test-skyville` |
| [orchard-underground](../src/swarm/orchard-underground/index.ts) | Enter Orchard MRT from ION and try the interchange during Rush hour. | `npm run test-orchard` |
| [junction-rally](../src/swarm/junction-rally/index.ts) | Leave the ECP for the KPE and then the PIE by arming signed exits. | `npm run test-junction-rally` |
| [trick-lines](../src/swarm/trick-lines/index.ts) | Launch from a Padang kerb, bank a trick and land in Jade or Coral. | `npm run test-trick-lines` |
| [kallang-wave](../src/swarm/kallang-wave/index.ts) | Cross three coloured lines at speed to start a stadium wave and catch the return. | `npm run test-kallang-wave` |
| [supertrees](../src/swarm/supertrees/index.ts) | Choose a climb through Supertree Grove or a shorter ground-level garden hunt. | `npm run test-supertrees` |
| [mandai-wings](../src/swarm/mandai-wings/index.ts) | Find and watch birds on perches along the Mandai trail. | `npm run test-mandai-wings` |
| [seletar](../src/swarm/seletar/index.ts) | Spot three aircraft from the Seletar pads to unlock a formation flypast. | `npm run test-seletar` |
| [jewel-interior](../src/swarm/jewel-interior/index.ts) | Roll through Terminal 3, time a carousel pickup and visit Jewel’s Rain Vortex. | `npm run test-jewel` |
| [container-port](../src/swarm/container-port/index.ts) | Line up the crane spreader and transfer containers at Pasir Panjang. | `npm run test-container-port` |
| [river-run](../src/swarm/river-run/index.ts) | Deliver four parcels along the quays or ride a bumboat wake for a bonus. | `npm run test-river` |
| [southern-ferry](../src/swarm/southern-ferry/index.ts) | Board a moving ferry and choose a return path across the Lazarus sandbar. | `npm run test-southern-ferry` |

## Trip controls and recovery

| Team | What to check | Run from the root |
| --- | --- | --- |
| [cable-touch](../src/swarm/cable-touch/index.ts) | Brake, boost and switch cable car wires independently on a touchscreen. | `npm run test-cable-touch` |
| [river-fingers](../tools/swarm/river-fingers/README.md) | Hand River Run steering to the remaining finger when the first touch ends. | `node --import tsx tools/swarm/river-fingers/test.ts --baseline` † |
| [river-spray](../src/swarm/river-spray/index.ts) | Kick up spray when turning, braking or meeting a bumboat wave on River Run. | `npm run test-river-spray` |
| [spin-stadium](../tools/swarm/spin-stadium/test.ts) | Redraw the paused stadium after phone rotation without advancing play. | `node --import tsx tools/swarm/spin-stadium/test.ts` † |
| [restore-coast](../tools/swarm/restore-coast/test.ts) | Recover Mandai and Southern Ferry after a lost WebGL context with progress intact. | `node --import tsx tools/swarm/restore-coast/test.ts` † |
| [trip-insets](../src/swarm/trip-insets/trips.css) | Keep trip controls, notices and pause dialogs inside the phone’s safe area. | `npm run test-trip-insets` |
| [trip-rescue](../tools/swarm/trip-rescue/test.ts) | Show the trip objective while loading and preserve the destination when retrying. | `npm run test-trip-rescue` |

## Sky and night lighting

| Team | What to check | Run from the root |
| --- | --- | --- |
| [cloud-parade](../src/swarm/cloud-parade/index.ts) | Move five cloud shapes across the ordinary sky at different speeds. | `npm run test-cloud-parade` |
| [market-lights](../src/swarm/market-lights/index.ts) | Light the food centre’s shutters, sign edges and stall lamps after dark. | `npm run test-market-lights` |
| [void-windows](../src/swarm/void-windows/index.ts) | Light selected flats and void decks in low- and mid-rise HDB blocks. | `npm run test-void-windows` |
| [beacon-decks](../src/swarm/beacon-decks/index.ts) | Extend window and void-deck lighting to HDB blocks of 14 to 16 storeys. | `npm run test-beacon-decks` |
| [orchard-lights](../src/swarm/orchard-lights/index.ts) | Add illuminated displays and canopy lights at twelve Orchard Road malls. | `npm run test-orchard-lights` |
| [river-lanterns](../src/swarm/river-lanterns/index.ts) | Hang strings of lanterns above the shophouses at Boat Quay and Clarke Quay. | `npm run test-river-lanterns` |
| [smooth-river](../src/swarm/smooth-river/index.ts) | Batch lanterns and awning lights for the Lite renderer at night. | `npm run test-smooth-river` |
| [canopy-light](../src/swarm/canopy-light/index.ts) | Animate drifting points of light in the Supertree Grove crowns. | `npm run test-canopy-light` |
| [headlamps](../src/swarm/headlamps/index.ts) | Attach dipped headlights, tail lamps and glowing taxi signs to traffic. | `npm run test-headlamps` |
| [jalan-lamps](../src/swarm/jalan-lamps/index.ts) | Illuminate road lamps on mapped bridges and flyovers such as Esplanade Drive. | `npm run test-jalan-lamps` |
| [heartland-signs](../src/swarm/heartland-signs/index.ts) | Light the name boards and coloured trim at MRT entrances. | `npm run test-heartland-signs` |
| [rail-glow](../src/swarm/rail-glow/index.ts) | Give MRT trains direction-sensitive lamps, lit windows and line colours. | `npm run test-rail-glow` |
| [quay-lights](../src/swarm/quay-lights/index.ts) | Add navigation lights and lit cabin windows to moving harbour ships. | `npm run test-quay-lights` |
| [jet-lamps](../src/swarm/jet-lamps/index.ts) | Place red and green wingtip lights and white landing lamps on aircraft. | `npm run test-jet-lamps` |
| [runway-stars](../src/swarm/runway-stars/index.ts) | Mark Changi’s three runways with lit edges, thresholds and holding points. | `npm run test-runway-stars` |

## Marina Bay Night Lap

| Team | What to check | Run from the root |
| --- | --- | --- |
| [grid-lights](../src/swarm/grid-lights/index.ts) | Set the start lights and LED display over the race grid. | `npm run test-grid-lights` |
| [grid-racers](../src/swarm/grid-racers/index.ts) | Place four single-seaters with distinct liveries at the starting grid. | `npm run test-grid-racers` |
| [lamp-posts](../src/swarm/lamp-posts/index.ts) | Repeat truss-mounted floodlights along the circuit. | `npm run test-lamp-posts` |
| [bay-arcs](../src/swarm/bay-arcs/index.ts) | Model the illuminated arches on the Anderson Bridge crossing. | `npm run test-bay-arcs` |
| [floating-fans](../src/swarm/floating-fans/index.ts) | Animate cheering spectators, flags and light sticks in the grandstand. | `npm run test-floating-fans` |
| [pit-pavilion](../src/swarm/pit-pavilion/index.ts) | Build the stepped pit building, terraces and 36 garage bays. | `npm run test-pit-pavilion` |
| [rolling-pit](../src/swarm/rolling-pit/index.ts) | Animate a four-person crew changing a wheel in the pits. | `npm run test-rolling-pit` |
| [race-snacks](../src/swarm/race-snacks/index.ts) | Draw the curry puff, rainbow kueh and iced gem race tokens. | `npm run test-race-snacks` |
| [finish-flag](../src/swarm/finish-flag/index.ts) | Animate the chequered flag marshal beside the finish line. | `npm run test-finish-flag` |
| [podium-confetti](../src/swarm/podium-confetti/index.ts) | Launch rings, blooms and gold willow fireworks over the bay. | `npm run test-podium-confetti` |

## Camera, controls and menus

| Team | What to check | Run from the root |
| --- | --- | --- |
| [close-focus](../src/swarm/close-focus/index.ts) | Keep tables and the hanging market sign from hiding the fruit. | `npm run test-close-focus` |
| [corner-sight](../src/swarm/corner-sight/index.ts) | Smooth camera distance and tilt when a building corner obstructs the view. | `npm run test-corner-sight` |
| [touch-launch](../src/swarm/touch-launch/style.css) | Show a first-drag cue on touchscreens, including hybrid devices. | `npm run test-touch-launch` |
| [pinch-help](../tools/swarm/pinch-help/test.ts) | Allow browser pinch zoom and scrolling in menus while preserving game gestures. | `npm run test-pinch-help` |
| [paired-focus](../tools/swarm/paired-focus/test.ts) | Keep the gamepad’s selected action in sync with keyboard and touch focus. | `node --import tsx tools/swarm/paired-focus/test.ts` † |
| [held-pad](../tools/swarm/held-pad/test.ts) | Ignore a confirm press during navigation and on the frame a direction is released. | `npm run test-held-pad` |
| [focus-brake](../tools/swarm/focus-brake/test.ts) | Pause an active Countdown when the browser tab or window loses focus. | `npm run test-focus-brake` |

## Saves and returns

| Team | What to check | Run from the root |
| --- | --- | --- |
| [safe-retry](../tools/swarm/safe-retry/test.ts) | Confirm before replacing a timed-out roll and allow the same run to continue in Free Play. | `npm run test-safe-retry` |
| [save-decay](../tools/swarm/save-decay/test.ts) | Keep an expired Countdown at the result screen after reload, even with a launch pace. | `npm run test-save-decay` |
| [sticky-save](../tools/swarm/sticky-save/test.ts) | Check reclaimed cargo flags and age across reloads, including a full pile. | `npm run test-sticky-save` |
| [rail-resume](../src/swarm/rail-resume/index.ts) | Restore the MRT and Seng Poh crossing phases after a reload or tile change. | `npm run test-rail-resume` |
| [return-ticket](../src/swarm/return-ticket/index.ts) | Preserve the street save slot through guided tours and the full demo. | `npm run test-return-ticket` |
| [parallel-save](../src/swarm/parallel-save/index.ts) | Prevent an older tab from overwriting a newer roll or erasing field guide finds. | `npm run test-parallel-save` |
| [quota-rescue](../src/swarm/quota-rescue/index.ts) | Keep progress in memory and offer recovery when browser storage is full. | `npm run test-quota-rescue` |
| [retry-tab](../src/swarm/retry-tab/index.ts) | Reconcile queued writes with newer saves, resets and records from another tab. | `npm run test-retry-tab` |
| [trip-quota](../src/swarm/trip-quota/index.ts) | Protect day-trip stamps when storage fills before a trip departure. | `npm run test-trip-quota` |

## Loading, memory and performance

| Team | What to check | Run from the root |
| --- | --- | --- |
| [landing](../src/swarm/landing/index.ts) | Load the chosen starting street first instead of fetching market tiles on every launch. | `npm run test-landing` |
| [light-load](../src/swarm/light-load/index.ts) | Delay canopy and aerial building preparation until the durian reaches 16 m. | `npm run test-light-load` |
| [frame-pacing](../tools/swarm/frame-pacing/README.md) | Profile the full roll for frame spikes as streets, skyline and sea views appear. | `npm run profile-roll -- /tmp/dr-frames full 20` |
| [phone-mile](../tools/swarm/phone-mile/README.md) | Measure Lite memory and frame costs from the market to the sea at phone resolution. | `npm run profile-phone -- /tmp/dr-phone full 20` |
| [ark-cull](../src/swarm/ark-cull/static-art.ts) | Cull small batches of static Mandai scenery outside the Lite camera’s view. | `npm run test-ark-cull` |
| [night-memory](../src/swarm/night-memory/index.ts) | Release redundant canvas copies of uploaded WebGL textures. | `npm run test-night-memory` |
| [heap-check](../tools/swarm/heap-check/README.md) | Check that removing a find card also frees its retained HUD references. | `npm run test-heap-check` |
| [travel-cache](../tools/swarm/travel-cache/test.ts) | Compare build hashes to keep edits to one day trip from invalidating startup files. | `npm run test-travel-cache` |
