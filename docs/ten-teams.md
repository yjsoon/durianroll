# Durian Roll • Ten parallel projects

All ten projects here have been integrated. See the [results and tests](swarm-results.md). For new work, use the [next twenty assignments](twenty-teams.md).

## Original coordinator prompt

> Run the ten assignments in https://github.com/yjsoon/durianroll/blob/main/docs/ten-teams.md in parallel. Start one independent checkout per lead from the same recorded main SHA. Check remote branches before assigning work. Continue a team already running on its branch without duplicating or overwriting it. Use the full project brief and common delivery instructions for each team. Have leads coordinate research, game design, engineering, art and QA. Play with real controls, inspect a recording, correct observed failures and play again. Push only one tested swarm branch per lead. Return a table of branch, base SHA, tip SHA, repeatable commands, gameplay proof, measurements and remaining limits. Leave main, the Site, other branches and permissions to the integrator.

| # | Project | First playable goal | Main risk to prove |
| --- | --- | --- | --- |
| 1 | [Dawson](#1-high-above-dawson) | Take a lift to a sky garden | Cargo at doors, correct support through height changes |
| 2 | [Little India](#2-last-orders-in-little-india) | Deliver an evening order | New paths stay open as shops close |
| 3 | [Supertree Grove](#3-two-routes-through-supertree-grove) | Cross the raised deck | Separate overhead and ground contact |
| 4 | [Container port](#4-the-container-shuffle) | Ride a crane and load a ship | Transfers retain continuous motion and unique cargo |
| 5 | [Junction rally](#5-which-exit-lah) | Navigate a fork by its sign | A missed exit leads to a legal detour |
| 6 | [Seletar](#6-the-planes-of-seletar) | Spot a take-off | Sightings need a clear view |
| 7 | [Kopi](#7-kopi-less-sugar) | Make a drink by rolling | Liquid stays inside an inverted sealed cup |
| 8 | [Tricks](#8-a-perfect-landing) | Carry momentum onto a ramp | Rewards need actual contact and control |
| 9 | [Soundwalk](#9-listen-for-singapore) | Find a hidden sound source | Muted play, direction and occlusion all work |
| 10 | [Frame pacing](#10-smooth-from-60-cm-to-singapore) | Remove three measured stalls | Same sequence and detail after the fixes |

With three slots, start **10, 7 and 8** for the core game, or **1, 4 and 5** for places that play very differently. Keep each team's checkout separate until its branch has been reviewed. If one team is already running, leave it to finish. The numbered teams here have unique slugs independent of [the earlier expedition teams](expeditions.md).

## 1. High above Dawson

**Slug** `skyville` · **Start** `/?trip=skyville` · **Branch** `swarm/skyville`

Take a small durian to the top of SkyVille @ Dawson and back to the neighbourhood with a ridiculous souvenir still attached. Start outside at a verified public arrival point, roll past a block sign and a recognisable void deck, find a lift, ride inside it, and arrive at a sky garden. The payoff is recognising the street you came from far below. Keep it one continuous roll. Let a curious player miss the lift, make a wrong turn, look back and still understand where to go.

**Research the silhouette.** Use HDB Existing Building and HDB Property Information as credited in `public/map/HDB.txt`. Cross-check the public project description from WOHA, HDB or the DesignSingapore Council. Use public dimensions and the actual orientation of the blocks, terrace levels, characteristic tree-like cores and gaps. Record surveyed, derived and illustrative values separately. Use a fictional layout for the playable interior. Keep the route in public space and keep private flats closed.

**Build the ride.** Start with `src/housing.ts`, `src/hdb-art.ts`, `src/void-deck.ts`, `src/deck-art.ts`, `src/load-contact.ts` and the Orchard station lift. Let the player call a car, squeeze in before the doors close, move with it, select a garden and use a different path back. Give the floors different plants, seats, paving, signs and things to collect. Model a working threshold and obstruction sensors. A durian that becomes too large should find a clearly marked way out. A high balcony needs a safe edge and a camera that sees over the rail without jumping through the ceiling.

**Give the outing a purpose.** Find a community gardener's missing objects on three levels in an order the player chooses. Award a tiny, recognisable version of the block. Keep the garden open after completion. Offer a second route that competes with the departing lift. Model a quiet lift interior, a breezy garden and a recognisable Queenstown horizon at modest draw cost.

**Show it working.** Record a street-to-roof-to-street run with real input and cargo. Try a missed lift, two doors reopening with a protruding pickup, a mid-ride pause, reversing over a threshold and taking the large exit. Compare all 20 repeated journeys for floor drift, stale passengers, memory growth and duplicate awards. Re-run `test-flats`, `test-passages`, `test-load` and `test-angles`. Hand over the vertical route diagram and accessibility assumptions.

## 2. Last orders in Little India

**Slug** `little-india` · **Start** `/?trip=little-india` · **Branch** `swarm/little-india`

Build a compact, explorable evening from Tekka Centre to the public streets of Little India. A durian bursts out of a stall as the signs come on, rolls among flower garlands, steel tumblers, vegetables and cloth bundles, then rushes to make a final delivery. Distinguish the everyday night market atmosphere from any specific festival. Preserve a relaxed untimed way to explore.

**Find the route.** Use NEA hawker centre data and the URA conservation or land-use layers with the game's passages and road crossings. Check National Heritage Board or Roots material about the area. Align at least three recognisable public corners. Map which pavements, five-foot ways and road crossings connect them. Respect places of worship and keep any gameplay outside. Cite sign translations. Keep shopkeepers fictional and avoid stereotypes. Use original illustrated food and textile patterns.

**Build an evening that changes.** Read `src/rows.ts`, `src/row-art.ts`, `src/shopfronts.ts`, `src/market-boards.ts`, `src/market.ts`, `src/people.ts` and `public/map/ROWS.txt`. Paint a shared, legible sign atlas that includes accurate Tamil and English where appropriate. Bake the lettering for devices without those fonts. Give different shop widths, awnings, hanging stock, layered displays, a warm lit interior and a few wheeled carts that can temporarily change the path. Use a local dusk palette and cheap emissive windows. Keep that lighting inside this outing.

**Make it replayable.** Give the player three pickup lists and a choice of two customers to serve first. Make the difference visible in the items carried. Weave time-sensitive shortcuts through narrow ways and offer a longer route for the growing fruit. Have vendors visibly prepare and hand over goods. Let a missed delivery become the next order. Offer a short closing-time rush with an opt-in timer and a collected stall sign as a reward. A wrong delivery must be recoverable.

**Show it working.** Play both orders and a wrong turn, pass a shutter in both directions, return carrying something too wide for the original shortcut and verify a legal exit. Check for overlap with vehicles and queues, readability at 360 px, light leaking between floors and a missed pickup behind a counter. Show a before/after view of a real corner and an uninterrupted run through dusk. Re-run `test-heritage`, `test-passages`, `test-market` and `test-angles`.

## 3. Two routes through Supertree Grove

**Slug** `supertrees` · **Start** `/?trip=supertrees` · **Branch** `swarm/supertrees`

Build a vertical outing in Gardens by the Bay. From a patch of real garden path, look up at the object you will climb. Follow the plant trail to a lift, roll onto the OCBC Skyway, cross between towers and return to the ground. Add a cartoon splashdown in an explicitly fictional ride area with a clear landing and an alternative dry descent. Keep real visitor routes distinguishable from invented gameplay.

**Reconcile the plan.** Verify scale, walkway height and length, support locations and planting with the public Gardens by the Bay attraction pages, OSM paths and the existing Marina Bay data. Read `src/landmarks.ts` and `src/contact.ts` together. Document which existing Supertree positions agree, where a correction is needed and how the same transform will serve gameplay and artwork. Keep the current grove collectible in the ordinary island game. Do not count a tower twice.

**Model the canopy.** Build original branch meshes, crown rings, planting panels, a cable-supported curved deck and a recognisable view back to the bay. Vary plants and rail shadows by height. Ensure the deck has thickness, curved collision, railings and reliable transitions into and out of the lift. Reuse the game's carried-object support, camera, wind and water systems. A low camera on the ground must show the deck overhead. The same camera on the deck must see the ground far below. Let the player look around.

**Give height a purpose.** Set up a flower-colour hunt with related clues above and below. Let people complete the short ground route first. Add a return where carrying extra orchids unlocks the splash ride. Bank the score once. Keep a huge durian out of the small lift with an obvious alternate finish. Use an optional original glow sequence or a wave of light as a reward. Avoid any reproduction of a real show or its soundtrack.

**Show it working.** Drive a complete loop both ways. Stop midway on a bend, reverse with tall cargo, brush a rail at boost, get under the deck, test the lift while growing and enter the water at two angles. Prove a fall or missed entry never traps the player. Check at least three camera ranges and a portrait phone. Re-run `test-bay`, `test-water`, `test-buoyancy`, `test-load` and `test-angles`. Include a side view that marks exactly which surface supports the durian.

## 4. The container shuffle

**Slug** `container-port` · **Start** `/?trip=container-port` · **Branch** `swarm/container-port`

Build a miniature working port at Pasir Panjang. Start beside the giant wheels of a container crane. Ride a moving deck, travel with a crane spreader, sort a stack and put the last box aboard a departing ship. Let the player grow big enough to take the machine that just carried them. Use a fictional play yard within the mapped harbour with a visible sea route back to the ordinary game.

**Get the proportions right.** Read `public/map/HARBOUR.txt`, `public/map/build_harbour.py`, `src/harbour.ts`, `src/harbour-view.ts`, `src/ships.ts`, `src/shunt.ts` and `src/port-run.ts`. Use public MPA descriptions of Singapore's container trade and published standard container dimensions. Show the size difference between a 20-foot and a 40-foot box. Retain the mapped shoreline and visible crane spacing. The choreography and yard markings are for a toy port. Work without operational feeds, internal access information or real control systems.

**Make it mechanical.** Give each container an identity and a physically consistent support. Move a spreader along its trolley, lower, lock, hoist, travel and release. Add suspended sway, soft stops, stack guides, a ship rising on the water, simulated yard vehicles and clearly marked safe waiting areas. Distant activity should be batched. Reserve full simulation for nearby lifts. A box cannot be simultaneously in a stack, hanging from a crane and on a durian.

**Let the player choose.** Build one short task of loading a matching box, a larger sorting puzzle with at least two solutions and a departure chase with a missed-boat recovery. A player on the water should feel the tug wake. Add a giant return using actual size thresholds. Picking up a container under the stack or the crane mid-cycle must lead to a stable, funny result. Preserve the existing `?port=1` challenge.

**Show it working.** Record a complete load from the durian's view, an unload, a wet recovery and the giant return. Verify moving-platform support and release momentum across simulation rates. Test a loaded lift at pause and restore, stacked collision, walking off the edge, a large collection wave and the original harbour manifest. Re-run `test-harbour`, `test-water`, `test-buoyancy`, `test-pile` and `test-mechanics`. Hand over a reproducible state trace and a coordinate diagram of the miniature yard.

## 5. Which exit, lah?

**Slug** `junction-rally` · **Start** `/?trip=junction-rally` · **Branch** `swarm/junction-rally`

Build a navigation rally on Singapore's existing expressways. Give the player a real destination and let them find the way by reading real direction signs at speed. The best part should be making the correct fork just in time, realising a wrong exit still goes somewhere, and choosing a different interchange on the next attempt. Keep normal road cruising intact.

**Follow the data.** Start with `public/map/EXPRESSWAYS.txt`, `public/map/JUNCTIONS.txt`, `src/expressways.ts`, `src/express-signs.ts`, `src/road-level.ts`, `src/road-directory.ts`, `src/erp.ts` and `src/express-traffic.ts`. Cross-check LTA signage and the credited mapped carriageways. Use nodes, connected segments, permitted travel direction, grade and height. Treat vertically separated crossings as disconnected unless there is a real ramp. Flag stale or missing links instead of inventing turn permissions.

**Build three distinct trips.** Offer a gentle tutorial with an unmistakable exit, a multi-interchange journey with two viable paths and a tunnel or stacked-road finale. Include at least four named expressways across the set and one correctly signed branch that a player could easily miss. Show the destination early. Model original overhead lettering, real lane arrows and left-hand driving. Sign readability must survive a small screen, a tunnel portal and the last approach to a fork. Provide an accessible alternative to colour alone.

**Give the player agency.** The player can steer, slow down, signal a choice, cancel, or continue past it. Score smooth travel, good early choices and clean recoveries. Let a late driver take the next legal connection and rejoin by continuous movement. Show a clear detour cost. A finish reveals route length, exits taken, best previous attempt and an option to retry from the start. Keep everything local and seeded. Never teleport between checkpoints, remove traffic to simplify a turn or place a collectible in an inaccessible opposing lane.

**Show it working.** Supply a route validator and an independent roller. Drive every offered route, all branches, a wrong turn followed by a valid recovery, a missed tunnel fork and at least one run at a different speed. Check heading, height, abrupt yaw, lane boundaries, sign dwell time and close vehicle contact. Include a deliberately disconnected ramp that must fail validation. Re-run `test-motorways`, `test-expressways`, `test-junctions`, `test-travel` and `test-ghost`. Provide one short uncut exit sequence and a map comparing two legal paths.

## 6. The planes of Seletar

**Slug** `seletar` · **Start** `/?trip=seletar` · **Branch** `swarm/seletar`

Build an aviation outing at Seletar with its own local character. Begin with the 60 cm durian beside a café table at The Oval or a verified public park approach. A small aircraft interrupts a quiet breakfast. Follow the shadow, find a clear view and watch a departure from the public side. The replay is about being at different viewpoints when three distinct aircraft appear.

**Find what makes Seletar different.** Check JTC's public material about Seletar Aerospace Park, visitor guidance for the area, a public map of streets and public park or heritage records. Use mapped scale, publicly visible silhouettes and the spacing of the black-and-white bungalows. Public visitor space is the playable route. For distant aviation use a compressed, fictional timing loop without live telemetry, restricted interiors, real operator markings, real flight identifiers or operational procedures. Cite the approximations.

**Build the moving scenery.** Start with `src/aviation.ts`, `src/jets.ts`, `src/aerodrome.ts`, `src/jet-wake.ts`, `src/changi.ts` and the habitat layers. Distinguish a light propeller plane, a turboprop and a small jet by actual shape, approximate size, shadow and motion. Model rotating propellers, wheels touching the runway, take-off rotation, climb, landing flare, a smooth taxi turn and a departure disappearing into cloud. Keep state continuous between distances and on frame skips. Avoid aircraft shrinking or disappearing at junctions.

**Make the spotting game legible.** Build a circuit with at least three different sight lines, ground pickups and two approaches to each viewing spot. Count a sighting only when visible and in frame for a short interval. Reward progress with a collectible model plane. Handle a late arrival with another pass. Provide silhouettes, direction cues, captions and original spatial sound that follows the mute button. Offer an optional giant outing on the ordinary map where the model and its full-size counterpart can be compared. Keep Changi's original traffic schedule separate.

**Show it working.** Capture a full cycle, a missed departure, a view blocked by a tree, a close flypast, one muted run and a return to the street with the right model attached. Verify collision altitude, shadow grounding, a large frame gap, no overlap of grounded aircraft and no additional flight updates outside Seletar. Re-run `test-airport`, `test-audio`, `test-habitats` and `test-angles`. Include a schedule diagram and side-by-side scale sheet.

## 7. Kopi, less sugar

**Slug** `kopi-lab` · **Preview** `/?orders=kopi` · **Branch** `swarm/kopi-lab`

Give the ordinary Tiong Bahru opening a small skill game the player can discover while rolling. Pick up a cup, choose ingredients by steering and carry a recognisable finished order back to a customer. A brew made while tearing down a ramp should visibly slosh. A wrong ingredient should yield a different valid drink where possible. Respect the existing market delivery and leave players free to ignore new orders.

**Study the local details.** Verify the meaning of kopi, kopi O, kopi C, kosong, siew dai and peng against at least two credible Singapore sources. Build a small tested recipe table with actual differences and clear names. Use original labels and the existing visual vocabulary. Check `src/drinks.ts`, `src/spill.ts`, `src/kopitiam.ts`, `src/market.ts`, `src/market-boards.ts`, `src/flight.ts`, `src/cargo.ts`, `src/combo.ts` and the collection viewer. Explain what existing spill behaviour already handles and reuse it. No extra real stall claims or prices.

**Make order building tactile.** Support at least six meaningful recipes including hot, iced, milk and no-sugar options. Lay out ingredient pickups on credible stall approaches. Show the cup actually filling, the shade changing, ice settling and a lid or tied bag sealing. Use a cheap damped liquid plane driven by acceleration and world up. For an inverted open cup decide where liquid can leave and where it cannot. Keep a sealed cup full as the durian rotates. Make pickup models readable attached to the peel. Avoid a new draw call per ingredient per cup.

**Design a repeatable loop.** Introduce one order at a time without a blocking dialog. Let players bank a simple drink or risk a detour to finish a more difficult one. Add friendly customer feedback, a forgiving fix for mistakes and an optional three-customer chain. Keep the ordinary 60 cm start, growth and four-minute challenge intact, including when the order is ignored. Avoid a reward that can be farmed by hovering at a counter. Make the status readable with muted sound and without relying on colour.

**Show it working.** Drive six recipes, a substitution, a cancellation, backing into a queue, a spill on the ramp, an upside-down sealed drink and a return after switching modes. Verify drink state across pause, collection display, save and resume, cargo eviction and reset. Re-run `test-drinks`, `test-counter`, `test-delivery`, `test-ramp`, `test-pile` and `test-mechanics`. Provide a visual recipe chart, a normal opening with no order and the same path with a successful drink.

## 8. A perfect landing

**Slug** `trick-lines` · **Preview** `/?tricks=1` · **Branch** `swarm/trick-lines`

Make existing movement more expressive without making the player learn a new button. The challenge should be visible in the environment. Carry speed along a kerb, bank around a pillar, flick up a short slope, brush a rail and stick the landing in a row of pickup dots. Two players following the same path should be able to get different scores through timing and control alone.

**Start with contact.** Read `src/traction.ts`, `src/flick.ts`, `src/kick.ts`, `src/roll-feel.ts`, `src/scramble.ts`, `src/grounding.ts`, `src/load-contact.ts`, `src/contact.ts`, `src/combo.ts` and `src/ghost.ts`. Instrument real resolved motion first. Learn what counts as a grade change, wall, roof, kerb, clearance step, landing, splash or intentional stop. Compare these events to recorded inputs before adding score.

**Make four moves teach themselves.** Design a flowing corner, a short controlled hop from an existing lip, a precise narrow passage with cargo and a clean landing or splash. Use speed in diameters per second, actual normals and clearances. Show the route with subtle cues in world space. Use small feedback for the first success, a stronger response for linking different moves and a clean break after repeated wall grinding. A blocked input or camera rotation is never a trick. Rewards affect points and feedback, never eligibility or physical dimensions.

**Make three real lines.** Survey Tiong Bahru's exit ramp and market lanes, an estate play space and a waterside section with a dry approach. Choose documented starts from the existing map. Design alternate routes at two scales. Preserve ordinary steering, instant reversals, player camera control, touch drag and the moving face, stem and cargo. Keep changes to shared physics tiny and isolated. Leave existing motor parameters untouched outside the preview. Let players retry a line without losing their main roll. Include a reduced-motion setting and feedback without audio.

**Show it working.** Replay the same inputs at low, regular and high frame rates with a deliberate 200 ms frame gap. Prove no double reward, tunnelling, gain from idling, boost farming against a pillar, false landing after a map jump, or pickup through a locked wall. Supply clean and failed runs, one recording with bulky cargo, a timing chart and a comparison of the underlying speed, contact and trick events. Re-run `test-feel`, `test-load`, `test-ramp`, `test-combo`, `test-ghost` and `test-mechanics`. Run the full countdown to ensure the normal pace is still finishable.

## 9. Listen for Singapore

**Slug** `soundwalk` · **Preview** `/?trip=soundwalk` · **Branch** `swarm/soundwalk`

Design an outing you can recognise with your eyes shut and complete with your sound off. Build a playable listening walk from the Tiong Bahru food stalls to a crossing, a covered way, a bus stop and a quieter residential corner. Concentrate on everyday Singapore sounds. A tray lands, a fan turns, a crossing ticks, a bus exhales, a bicycle freewheels, a myna replies and a neighbour rattles a gate. Place each sound at its actual source.

**Check the location and the rights.** Use the existing market and pavement geometry, public neighbourhood descriptions, LTA stop and crossing data, and the local bird distribution. Read `src/ambience.ts`, `src/market.ts`, `src/actors.ts`, `src/walk-signals.ts`, `src/passengers.ts`, `src/bus-stops.ts` and `src/habitats.ts`. Reuse appropriately licensed game sounds. Create original non-musical effects or use clearly licensed recordings with complete attribution, source and conversion notes. Avoid real identifiable speech, copied jingles, music or calls to remote providers during gameplay.

**Design a spatial mix.** Attach at least eight distinguishable sources to real simulation events across five place types. Smoothly vary level and stereo position as the camera moves. Pan with the camera, handle headphones and a single speaker, attenuate behind walls, vary the shelter response and keep the foreground pickup sound intelligible. Use pooled sources with sensible caps. Keep distant sounds quiet. A stationary player should be able to locate one interesting event. A big player should hear a different balance without a jumble of tiny sounds. Leave weather audio to the shower team.

**Make a listening game.** Present a mystery sound and a matching visual clue. Let the player seek, circle and identify the event with momentum intact. Reveal its illustrated keepsake, then point towards the next acoustic neighbourhood. Use a new order on a repeat visit and accept a missed bus on its next pass. In muted mode the visual clue must convey direction, distance and rhythm. The same player should be able to finish both ways and continue rolling after the last discovery.

**Show it working.** Verify cold load before the first gesture, unlock, pause, tab hide, mute, leaving, re-entry, steady camera, WebGL loss and a browser that denies audio. Record levels and emitter counts during a full lap, compare left and right energy while rotating and show a sound disappearing with its collected object. Cap retained clips, decoded bytes and simultaneous nodes. Re-run `test-audio`, `test-buses`, `test-habitats` and `test-walks`. Supply a short stereo gameplay cut with captions and a separate muted completion.

## 10. Smooth from 60 cm to Singapore

**Slug** `frame-pacing` · **Entry** `npm run build` and a repeatable local benchmark · **Branch** `swarm/frame-pacing`

Own a measurable improvement to the actual game on ordinary hardware. Prioritise the frames people feel. Time to first controllable roll, sudden stalls on new scenery, a pickup burst and a smooth turn on a modest phone matter more than an average over the menu. Ship tested fixes alongside a repeatable profiler. This is an engineering assignment with playable proof. It does not require a new route, content or interface.

**Establish the baseline first.** Inspect `src/main.ts`, `src/map-loader.ts`, `src/load.worker.ts`, `src/map.ts`, `src/regions.ts`, `src/view.ts`, `src/instance-storage.ts`, `src/cargo-draw.ts`, `src/lite.ts`, `stress.ts`, `capture.ts`, `vite.config.ts` and the build output. Choose a fixed view size, device pixel ratio, input trace and rendering path for each measurement. Run the same benchmark on a clean base and the patched head. Record hardware and actual rendering backend. If a physical phone is unavailable, label the viewport and CPU constraints as emulation. Keep native GL, software GL, Lite raster and simulation-only results separate.

**Catch real stalls.** Cover a cold market launch, first pickups and ramp, a fast turn into streaming streets, the Orchard crowd and buses, a long crossing, an expressway interchange, a dense CBD pickup burst, Marina Bay Sands and the final islands. Exercise one day trip on entry and return and at least 20 loops in a memory check. Capture frame intervals, update/draw/worker timings where measurable, heap or retained resources, requests, compressed bytes, draw calls, triangles and dropped frames. Show p50, p95, p99, worst five frames with causes and enough samples per route. Separate loading, warm-up and play. Include queue depth across a tile boundary. Do not mark work done with an FPS counter alone.

**Fix the worst three observed causes.** Prefer narrow changes such as uploading only changed instance ranges, avoiding redundant worker transfers, pooling a repeated allocation, bounding a cache, de-duplicating data work or deferring a costly route that is never opened. Let profiling pick the fixes. Keep each change independently measurable and reversible. Put instrumentation, tests and reusable runtime helpers inside your folders. Deliver the necessary shared edits in the patch. Do not redesign shared scenes or edit another team's assets. Respect the player's chosen quality settings. Avoid reducing resolution, object density, land coverage, input rate, physics substeps or camera range to obtain a faster number.

**Prove equivalence.** Re-run the same trace at least three times per configuration. Compare state checkpoints, sorted pickup IDs, diameter, route timing, collisions, scoring and matched camera frames. Explain any visible drift. Show normal map, both save slots, offline data, UI controls, context recovery, pause and restore. Include a regression that fails before each fix. Run `npm test`, `test-worker`, `test-bundle`, `test-render`, `test-trips`, `test-ui` and the nearest subsystem checks. Supply a short document with a per-fix table, raw machine-readable traces, exact reproduction commands and the remaining bottleneck. Avoid generalising from one machine.

## Delivery instructions for every team

1. **Start from the same code.** Clone `https://github.com/yjsoon/durianroll` into a fresh folder at the coordinator's base commit. If running this brief alone, use the latest `origin/main` commit. Record the full SHA. Use Node 24, npm and the existing dependencies. Read the README, [architecture](architecture.md), [playtest checklist](playtest-checklist.md) and relevant map credits before making changes. Play the nearest existing route first. Record the gap that you are trying to close. If another lead already owns your branch, send the coordinator your findings and leave their work intact.
2. **Own a branch and three directories.** Replace `<slug>` below with your team slug. Your branch is `swarm/<slug>`. Keep committed changes inside `src/swarm/<slug>/`, `public/swarm/<slug>/` and `tools/swarm/<slug>/`. Your engine work belongs in tested, small hooks, supplied through your own `tools/swarm/<slug>/integrate.patch`. This may include edits to shared source. Avoid modifying other team directories, global dependency versions, lockfiles, generated global lists or existing IDs. Only the integrator combines the hooks, allocates any global IDs and publishes a release.
3. **Build inside the real game.** Use Durian Roll's own player, motion, controls, collection rules and renderer. Keep proportions credible, the sunny illustrative style and crisp silhouettes where appropriate. Make the first 15 seconds fun, offer an actual choice and make the success visible without interrupting play. Preserve momentum, physical clearance, one-quarter size eligibility, rotating face and stem, expressive living cargo and the visible pile. Time trials, previous saves, main island thresholds and the four-minute default must still work. Keep the controls practical on a phone. Let people pause, mute, use steady camera and leave. Use short, natural Singapore wording. Keep the experience original, without a story or licensed game characters.
4. **Research what the player can see.** For mapped work use the game's original data, [data.gov.sg](https://data.gov.sg/), [LTA DataMall](https://datamall.lta.gov.sg/), public visitor material or compatible open datasets. Reconcile at least two relevant sources for original factual content. Local X east, Z south, Y up, metres from 1.285° N, 103.856° E. Check `src/location.ts`. Use public-facing details and your own illustration. Identify fictional or condensed parts. Cite URLs, access dates, licence terms, credit strings and transforms in a compact source note. Preserve OSM attribution. Include a deterministic generator for derived data. Do not copy commercial map images, music or unlicensed assets. No live requests, sign-in or secrets needed for gameplay.
5. **Use the correct entrance.** Teams 1–6 and 9 deliver an opt-in outing at the specified `?trip=` URL. Reuse [Day trips](../src/day-trips.ts) and the examples in [main](../src/main.ts) and [UI tests](../ui-test.ts). Lazy-load your module. Include an action caption, neighbourhood, title, one meaningful stamp condition, and a 768 × 290 WebP under 100 kB from a real frame in your public folder. Use `stampTrip` and `leaveTrip` in your tested integration. Preserve the original return slot including `save=street`. Teams 7 and 8 ship reversible modules in the main roll with the stated preview flag. Team 10 instruments the old and new game in a controlled environment. No card or new mode needed for that assignment.
6. **Keep the changes compatible.** The kopi team owns ingredients and drink behaviour. Soundwalk owns its own spatial mix. Tricks consumes contact events. Performance measures existing code at the recorded base and fixes stalls there. The six location teams own their respective scenes. Feature callbacks must tolerate other optional features being absent. Treat each other’s interfaces as read-only. Do not merge one branch into another. An isolated branch can refer to unfinished shared hooks until the patch is applied. Keep all dependency changes out of the submission.
7. **Play and revise.** Build an offline test at `tools/swarm/<slug>/test.ts`. Drive the simulation with real controls after a documented starting pose. Avoid position edits, forced pickups or scripted warps through walls. A legal test fixture may set up boundary conditions separately. Play at 12 or 20, 30 and 60 Hz. Capture a normal run, a surprising player choice, a failed approach and recovery, pause during motion, a reload and re-entry. Check small and large cargo, both save slots, touch and keyboard, portrait, graphics loss and recovery. Repeat at least 20 scene or route cycles and check for leaked clocks, actors and resources. Review actual frames for clipping and unreadable signs. Name one problem you corrected and show the replay.
8. **Show the cost.** Compare fixed cameras at the same size, input and quality on your base and patched head. Report actual renderer and machine, cold and warm load time, p50 and p95 frame or update times with sample count, draw calls, triangles, CPU/GPU costs where measurable, texture and map bytes, and retained resources before and after leaving. Keep optional work off the normal startup path. A phone-sized window is an emulation. Label it. Distinguish simulation, Lite, software GL and hardware measurements. If browser access fails, use real local rendering and explain which checks remain. Keep large captures out of Git. Supply small proof images and commands to recreate the original.

## Start and finish in your own checkout

Use the slug from your assigned brief. Substitute it before invoking any commands. If a published branch already exists, pause that assignment and check who owns the work. Never force-push or replace another team’s commit. Run these in a clean, independent checkout at the recorded base.

```sh
SLUG=skyville
BASE=$(git rev-parse HEAD)
echo "$BASE"
git switch -c "swarm/$SLUG"
npm ci
node --import tsx tools/play-route/cats.ts tools/play-route/evidence
node --import tsx tools/play-route/obstacle.ts
```

The two [example rollers](../tools/play-route/README.md) collect five cats with real steering and recover from a blocked wall. Work in the game, with shared files edited locally as needed. Commit your feature files in your three folders and keep shared edits unstaged. If creating a new shared file, stage just that file so the diff includes it. Review the list before creating the patch.

```sh
mkdir -p "tools/swarm/$SLUG"
git diff --name-status "$BASE" -- . ":(exclude)src/swarm/$SLUG" ":(exclude)public/swarm/$SLUG" ":(exclude)tools/swarm/$SLUG"
git diff --binary "$BASE" -- . ":(exclude)src/swarm/$SLUG" ":(exclude)public/swarm/$SLUG" ":(exclude)tools/swarm/$SLUG" > "tools/swarm/$SLUG/integrate.patch"
git add -- "tools/swarm/$SLUG/integrate.patch"
git commit --only -m "Supply the tested $SLUG integration" -- "tools/swarm/$SLUG/integrate.patch"
node tools/expeditions/preflight.mjs "$SLUG" "$BASE"
TIP=$(git rev-parse HEAD)
echo "$TIP"
```

For old checkouts that lack the new slugs, call the [checker](../tools/expeditions/README.md) from current main by absolute path. Keep the original base. In a **second clean checkout of your own tip**, set the same slug, inspect and apply the reviewed patch and run this check. Run the named tests in the brief with `npm run` as well. Play the result in that checkout.

```sh
git apply --check "tools/swarm/$SLUG/integrate.patch"
git apply "tools/swarm/$SLUG/integrate.patch"
npm ci
npm run build
node --import tsx "tools/swarm/$SLUG/test.ts"
npm test
npm run test-trips
```

If you revise anything, commit the change and repeat with the updated tip. Push your tested tip to your assigned branch only. Return the full base and head SHAs, branch URL, playable link or benchmark command, what worked, what broke, the fix, proof and real measurements. Include source notes and a short README under your own tools folder. If a push is unavailable, return a git bundle or format-patch with the SHA. Leave main, other branches, permissions and the deployed Site alone.
