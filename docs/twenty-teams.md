# Durian Roll • Twenty parallel projects

## Paste this into the swarm coordinator

> Run the 20 assignments at https://github.com/yjsoon/durianroll/blob/main/docs/twenty-teams.md. First record one exact origin/main SHA for everyone. Start one independent checkout and one lead per numbered assignment, in waves if needed. Delegate each full section and the delivery instructions. Check the matching remote branch before starting. Report existing work and avoid duplicate assignments. Give each team its own art, gameplay, research and QA responsibilities. Require an integrated real-input playtest, a fix based on what they see, repeatable tests, performance evidence, a small source note and a pushed swarm branch. Return a table with branch, base, tested tip, how to play, results, screenshots and limitations. Leave main, deployment, access and other branches to the integrator.

| # | Project | Playable goal | Team responsibility |
| --- | --- | --- | --- |
| 1 | [Wok hei in the opening aisle](#1-wok-hei-in-the-opening-aisle) | See the hawker plate your first pickup. Chase a rolling lime between the tables. | Market stall art and moving utensils |
| 2 | [Chope, makan, return](#2-chope-makan-return) | String together tissues, a drink and a tray return for a bonus. | Run-local food combos |
| 3 | [Cargo that tumbles](#3-cargo-that-tumbles) | Feel a stool catch the floor. Carry a lopsided pile through a doorway. | Cargo support and retention |
| 4 | [Passengers on a durian](#4-passengers-on-a-durian) | Spot a waving passenger, a startled cat and a flapping myna on the rolling husk. | Attached living actors |
| 5 | [Buses that hold the bend](#5-buses-that-hold-the-bend) | Follow a lime-green double-decker through a junction and its next two stops. | Bus bodies and cornering |
| 6 | [Taxi, uncle!](#6-taxi-uncle) | Catch a blue cab as the queue advances. Look for the changing roof sign. | Cabs, ranks and hire status |
| 7 | [Which block is mine?](#7-which-block-is-mine) | Recognise an estate by its windows, laundry, lifts and block numbers. | HDB appearance and address clues |
| 8 | [The five-minute shortcut](#8-the-five-minute-shortcut) | Navigate by Singapore street plates, sheltered links and signs with the radar off. | Signs for people on foot |
| 9 | [Orchard at lunchtime](#9-orchard-at-lunchtime) | Make a crowd part at a crossing. Take the quiet arcade while the lights change. | People on foot and queues |
| 10 | [The last carriage](#10-the-last-carriage) | Find an elevated train, slip underneath and roll up its cars from the tail. | Outdoor rail and train pickups |
| 11 | [Name that skyline](#11-name-that-skyline) | Recognise six CBD towers by their crowns, colours and rooftop lettering. | CBD silhouettes and facade identity |
| 12 | [The macaque has my lunch](#12-the-macaque-has-my-lunch) | Chase fruit at MacRitchie and startle a flock at the market. | Wildlife before it sticks |
| 13 | [The splash follows the pile](#13-the-splash-follows-the-pile) | Watch a loaded durian throw spray, bob, leave a wake and drip on dry land. | Water response and wet cargo |
| 14 | [Peel back Singapore](#14-peel-back-singapore) | See each block and tree disappear under you. Leave a visible route across the island. | Distant map and persistent removal |
| 15 | [Changi between flights](#15-changi-between-flights) | Watch a gate turn around, follow a taxiing jet and collect it at the right size. | Main island airport airside activity |
| 16 | [The strangest souvenir](#16-the-strangest-souvenir) | Pin your best catch, rediscover a missing landmark and print a run postcard. | Collection and personal history |
| 17 | [Feathers over Mandai](#17-feathers-over-mandai) | Follow three birds through different habitats and catch a gust over the canopy. | New trip at Bird Paradise |
| 18 | [Last ferry to Lazarus](#18-last-ferry-to-lazarus) | Ride a ferry, cross a causeway and bring picnic finds back with the tide. | New trip on the Southern Islands |
| 19 | [Start the Kallang Wave](#19-start-the-kallang-wave) | Roll a lap, send a crowd wave round the stadium and shoot through the goal. | New trip at the Sports Hub |
| 20 | [A whole roll on a phone](#20-a-whole-roll-on-a-phone) | Keep detail through a long session. Cut heat, allocation spikes and lost-context failures. | Renderer and resource lifetime |

With three slots, start **3, 5 and 14** to tackle cargo contact, bus turns and the island finale. With six, add **1, 10 and 20** for hawker detail, rail and sustained performance. With more, run the remaining assignments in any order. These are independent leads. No team needs the output of another to start or to playtest.

## 1. Wok hei in the opening aisle

**Slug** `wok-hei` · **Start** `/` · **Branch** `swarm/wok-hei`

**Market stall art and moving utensils.** Make the first tray memorable. Start a fresh Countdown and Free Play. Measure how long it takes a player to see the first dish, recognise it, roll over it and identify it again on the husk. Add two contrasting performances visible at fruit height. A drink seller pulls tea between tins. A cook portions pale chwee kueh into a paper boat and tops it with preserved radish. Have one loose lime wobble from a produce basket along the playable edge, settle and become collectible once. Let a player interrupt the motion early or sweep it up later.

**Build and scope.** Read `src/hall.ts`, `src/market.ts`, `src/market-boards.ts`, `src/diners.ts` and the merged hawker atlas. Check Tiong Bahru Market’s public listing and credible local references for preparation, counter heights and serving vessels. Match the existing stall art and include a cheap far pose. Animate steam and ladles in batches. Own stall hands, the lime transfer and its art. Leave the delivery combo, drinks logic and first-person guidance to their owners.

**Show it working.** Demonstrate the same first 20 seconds with and without boost. Turn back halfway down the aisle. Verify a single lime ID across animation, collection, save and reload, no duplicate plate on the counter, a clear ramp and no new pickup in traffic. Check `test-market`, `test-drinks`, `test-crumbs` and `test-ramp`.

## 2. Chope, makan, return

**Slug** `chope-chain` · **Start** `/?pace=free` · **Branch** `swarm/chope-chain`

**Run-local food combos.** Put a tiny optional game into an ordinary meal. Give a clearly marked table a free seat. Roll over a tissue packet to chope it, choose between two real dishes, find a matching drink and return past a tray rack. The table should change visibly at every step. Offer three equally viable combinations including a vegetarian one. Keep a short readable order strip beside the existing ticker. Make a wrong pickup useful and let the player correct the order without a restart.

**Build and scope.** Trace `src/sets.ts`, `src/collection.ts`, `src/combo.ts`, `src/market.ts`, `src/haul.ts` and `src/snacks.ts`. Work from real collectible IDs already reachable in the aisle. Score a modest once-only bonus or a special table decoration. Do not grow extra centimetres, spend an attached item, replace the main combo clock or change which ingredient goes in a cup. Own order recognition, table state and the optional hint. Keep the table usable by a player who ignores it.

**Show it working.** Drive clean, reverse, interrupted and deliberately wrong orders in both paces. Finish one after pausing and reloading. Check crossing the same rack ten times, shrinking screens, existing Kopi Lab, running late and leaving early. `test-combo`, `test-counter`, `test-collection` and `test-market` should all pass.

## 3. Cargo that tumbles

**Slug** `cargo-tumble` · **Start** `/?watch=deck` · **Branch** `swarm/cargo-tumble`

**Cargo support and retention.** Make an overloaded durian unmistakable. Keep a recognisable ring of recently attached cups, stools, bicycles and later roof shapes at every scale. Let a single long chair leg carry the ball through part of a turn. When that edge clears the floor the fruit settles back under its own weight. A protruding object can bump a doorway, slide around a corner or momentarily lift the centre. The shell, stem, face and all cargo share the actual roll. No camera-facing cheat.

**Build and scope.** Study `src/load-contact.ts`, `src/cargo.ts`, `src/cargo-draw.ts`, `src/grounding.ts`, `src/roll-feel.ts` and `src/contact.ts`. Draw a debug view of the support points for the attached models. Use conservative swept contacts and a bounded number of meaningful supports. Preserve enough distinctive trophies through growth to improve the silhouette from behind and above, including in the island phase. Leave limb animation, liquid response, map removal and diameter eligibility alone. Report any unavoidable trade between visibility and clearance.

**Show it working.** Measure centre height, maximum visible penetration and persistence of a marked object during two complete turns, a narrow entry, reversal on the ramp and a street-to-island run. Compare against base using the same steering. Try an eccentric cargo pile against a wall for 30 seconds. Check `test-load`, `test-pile`, `test-angles`, `test-mechanics` and `test-ramp`.

## 4. Passengers on a durian

**Slug** `hitchhikers` · **Start** `/?walk=orchard` · **Branch** `swarm/hitchhikers`

**Attached living actors.** Bring the living passengers to life while attached. Watch an Orchard pedestrian stick, disappear underneath, come round upside down, wave, catch their balance and react to the next bump. Give a cat a twitching tail, a dog paddling paws, a myna flapping and a macaque reaching for a handhold. Keep movement gentle, characterful and phase-offset. Make the same action readable at phone size without looking frantic at speed.

**Build and scope.** Use `src/riders.ts`, `src/people.ts`, `src/animals.ts`, `src/actors.ts` and `src/cargo-draw.ts`. Attach joints in the original model’s local frame. React to spin rate, gravity in local space and brief bump impulses. Keep contact proxies and pickup IDs identical. Reuse poses by species and sample time, stop work on hidden riders and honour reduced motion. Own attached actors only. Outdoor encounters and walking crowds belong to separate teams.

**Show it working.** Show a real pickup plus at least two full turns of five distinct riders. Test stillness, boost, rebound, water, pausing upside down and a pile with dozens of riders. Look for limbs through the floor, flashing body parts and identical synchronized movement. Profile one versus 50 riders. Run `test-riders`, `test-habitats`, `test-load` and `test-pile`.

## 5. Buses that hold the bend

**Slug** `bus-bends` · **Start** `/?bus=33&stop=10141` · **Branch** `swarm/bus-bends`

**Bus bodies and cornering.** Follow service 33 from a Tiong Bahru stop through a real turn. Make the bus look and behave like an actual long vehicle. Model a contemporary single-decker and double-decker with SG Bus lush green, dark continuous glazing, end displays, left-side doors, axles, accessible boarding details and contrasting lower panels. Show the destination for that direction. Draw only liveries and service assignments supported by the game’s route data or documented public evidence.

**Build and scope.** Trace `src/bus-body.ts`, `src/bus-path.ts`, `src/traffic.ts`, `src/boarding.ts` and `public/map/BUS_TURNS.txt`. Use the existing verified stop audit. Compare the body length, rear-wheel path and left-turn sweep to available LTA information. Fix the root cause of visible scaling, vanishing or sudden yaw at junctions. Maintain rigid world-space dimensions across interpolation, stops and detail changes. Use a debug trace for pose, wheel heights, mesh visibility, scale and pickup reason. No cab or pedestrian changes.

**Show it working.** Replay both directions, bus bays, a tight junction, traffic queues, camera reversals, frame stalls, distance changes and a legal collection. Track an identified vehicle for at least two stops, record extrema and prove it survives until a legitimate retirement or pickup. Check `test-buses`, `test-turns`, `test-fleet` and `test-soundwalk`.

## 6. Taxi, uncle!

**Slug** `taxi-ranks` · **Start** `/?watch=shenton` · **Branch** `swarm/taxi-ranks`

**Cabs, ranks and hire status.** Bring two working taxi stands into the ordinary streets. Start near Shenton Way and find a second contrasting public rank near a mall or MRT exit. Watch the first blue Comfort-style cab pull out, its rooftop status change, the queue shuffle forward and a replacement join from the correct approach. Make a passing hybrid sedan, a tall MPV and an accessible cab recognisably different from ordinary traffic. Give an observant player a chance to collect each when large enough.

**Build and scope.** Read `src/coachwork.ts`, `src/vehicles.ts`, `src/traffic.ts`, `src/lanes.ts` and `public/map/TRANSPORT.txt`. Find rank information from LTA or data.gov.sg, validate approach headings against mapped lanes and respect Singapore left-hand traffic. Treat queue slots as physical space with one live ID per vehicle. Handle a blocked rank, a disappearing lead car, a full queue and return to ordinary driving. Use existing road geometry. No bus routing or crowd edits.

**Show it working.** Capture fixed-camera and first-person passes showing two complete queue cycles. With the right diameter take the head, middle and arriving cab separately. Test a blocked entrance and scene unload during dispatch. Assert no teleports, overlap, duplicate snapshot or sudden livery swap. Run `test-fleet`, `test-lanes`, `test-junctions` and `test-mechanics`.

## 7. Which block is mine?

**Slug** `block-stories` · **Start** `/?postal=521619` · **Branch** `swarm/block-stories`

**HDB appearance and address clues.** Give players who grew up in different estates something to recognise. Build three distinct families of ordinary blocks, covering a low conserved Tiong Bahru row, a mature slab precinct and a newer Tampines cluster around 619A. Show the differences from the roadside, from level five and from far above. Let the player hunt for a lettered block by spotting its facade and plate. Add a balcony plant, a bamboo laundry pole or a lit lift landing as a quiet reward for coming close.

**Build and scope.** Follow `src/housing.ts`, `src/hdb-art.ts`, `src/hdb-windows.ts`, `src/block-plate.ts`, `src/void-deck.ts` and `public/map/HDB.txt`. Verify sample blocks using HDB Property Information, public estate information and conservation records. Keep real footprints, floor counts, numbers and passage openings. Batch window, parapet and lift treatments. Distinguish surveyed data from decorative reconstruction. Limit changes to HDB and other identified housing. Exclude the standalone Dawson trip and CBD models.

**Show it working.** Visit at least six mapped examples on foot, from the ramp, in a loaded state and after zooming out. Show both sides of each at matching scales, drive through all original passages and collect two blocks legally. Confirm address lookup, landmark criteria and collision widths are unchanged. Run `test-housing`, `test-flats`, `test-decks` and `test-tiong`.

## 8. The five-minute shortcut

**Slug** `sign-trail` · **Start** `/?watch=bugis` · **Branch** `swarm/sign-trail`

**Signs for people on foot.** Make the streets navigable with the radar switched off. Start outside Bugis, offer a pair of plausible routes to a public entrance using actual street names and signs, then repeat in Tiong Bahru and a CBD block. Let one route pass under cover while the other crosses a junction. A player should see a direction at the first decision point and a confirming plate after the turn. Give correct short text and clear arrows priority over sheer quantity.

**Build and scope.** Check `src/street-name.ts`, `src/wayfinding.ts`, `src/signs.ts`, `src/passages.ts`, `src/crossings.ts` and `public/map/JUNCTIONS.txt`. Derive headings, distances, plate placement and destination side from the pavement network. Check real MRT exits against LTA and public visitor references. Make original Singapore-style green plates, brown attraction signs and pedestrian wayfinding. Use a shared atlas, billboarding only for debug. Leave expressway gantries, shop lettering, taxi ranks and HDB plates alone.

**Show it working.** Document three walkable routes with signs visible before every real branch. Follow them forwards and backwards solely from player-visible information. Test left/right mirror errors, misleading entrances, missing links, long names, oblique daylight, loaded fruit and 360 px portrait. Run `test-streets`, `test-junctions`, `test-passages` and `test-visibility`.

## 9. Orchard at lunchtime

**Slug** `lunch-rush` · **Start** `/?walk=orchard` · **Branch** `swarm/lunch-rush`

**People on foot and queues.** Make Orchard visibly busier than a back street. Stage a moving lunchtime scene near Paragon, a queue at a Tiong Bahru crossing and a small group leaving an MRT entrance. Give pairs a reason to stay together, let people queue at red, leave a gap at a doorway, pass a slower walker and react to a tiny or enormous fruit. Vary gait, bags, umbrellas, outfits and pace. Show an unmarked side route that rewards a player who reads the crowd.

**Build and scope.** Start with `src/people.ts`, `src/crowd.ts`, `src/pavements.ts`, `src/walk-signals.ts`, `src/actors.ts` and `public/map/NEIGHBOURHOODS.txt`. Compare public station or land-use information with real covered links and crossings. Use anonymous plausible densities with seeded schedules. Bound the local neighbour search and drop rig detail at distance. Hand the original identity to existing pickup code at its current threshold. Stop walking simulation immediately on attachment. The rider team owns the pose after collection.

**Show it working.** At the same camera distance, count walkers and visible groups in busy, ordinary and quiet contexts. Record two signal cycles, a queue blocked by a huge player, a pickup from the group’s middle, a scene return and a skim along a wall. Check that a seeded walkthrough never deadlocks. Run `test-habitats`, `test-walks`, `test-passages` and `test-riders`.

## 10. The last carriage

**Slug** `mrt-snake` · **Start** `/?pace=free` · **Branch** `swarm/mrt-snake`

**Outdoor rail and train pickups.** Give the main island an elevated train worth chasing. Find a verified outdoor stretch of MRT, watch a set thread a curve and stop at a station, travel below the deck and turn back larger. At a legal diameter catch the tail carriage. Let the remaining cars react, recover or come to a safe halt. Pull in the rest one vehicle at a time. Show the door band, destination, end cap, roof units and flexible connections of a locally plausible train family.

**Build and scope.** Read `src/mrt.ts`, `src/mrt-art.ts`, `src/mrt-data.ts`, `src/platform.ts` and `public/map/MRT.txt`. Audit the existing carriage pickup path before adding anything. Choose one complete station pair from LTA alignment data. Compute bogie positions and coupling tangents by arc length, including at chunk seams. Every car needs stable identity, swept vertical clearance and a sensible scale threshold. Add a repeatable start URL using the existing location format. Leave Orchard Underground, buses, rail data packs and global diameter rules alone.

**Show it working.** Show a full stop and departure, crossing below, a too-small bump, an eligible moving tail catch and a second car on the retained pile. Test both travel directions, persistence, unload mid-stop, a terminal turnaround and a camera grazing the platform edge. Run `test-rail`, `test-angles`, `test-pile` and `test-visibility`.

## 11. Name that skyline

**Slug** `tower-crowns` · **Start** `/?watch=shenton` · **Branch** `swarm/tower-crowns`

**CBD silhouettes and facade identity.** Make the CBD readable by silhouette at 3 km and by entrance at street level. Select six independent, accurately located towers around Raffles Place, Shenton Way and Marina Bay. Compare what already ships. Prioritise six of the weakest matches and say why. Rebuild setbacks, crowns, columns, sky terraces, roof equipment and selected facade rhythms. Write a brief, factual name on a plausible face when supported by references. Give each tower a distinctive piece a player can recognise later as it rotates on the husk.

**Build and scope.** Study `src/cbd.ts`, `src/cbd-shapes.ts`, `src/cbd-mesh.ts`, `src/cbd-plans.ts`, `src/cbd-atlas.ts`, `src/cbd-arcades.json` and `public/map/CBD.txt`. Validate dimensions using official building, architect or planning material with licensed footprints. Use original letterforms, simple word signs and modular facade art. Preserve existing IDs, address lookup, ground contact, walkable arcade holes, collision proxies and the skyline handoff. Own tower-specific geometry only. The aerial removal team owns map state and the distance renderer.

**Show it working.** Provide a before-and-after 6 × 3 contact sheet at pavement, skyline and pickup scale. Drive beneath covered edges, between towers, over the legal collection boundary and back toward the cleared lot. Demonstrate readable orientation on both sides of the river. Run `test-cbd`, `test-civic`, `test-skyline`, `test-passages` and `test-visibility`.

## 12. The macaque has my lunch

**Slug** `wild-encounters` · **Start** `/?walk=macritchie` · **Branch** `swarm/wild-encounters`

**Wildlife before it sticks.** Give outdoor animals short routines you can discover without menus. At MacRitchie a macaque takes a fallen fruit, escapes up a low branch and drops it farther down the trail. At a market, mynas and pigeons peck, scatter and settle. At a quiet block, a community cat chooses sun or shade while a leashed dog passes. Give the player opportunities to anticipate movement and collect legal finds. Preserve fur and feather variation from the existing game. Keep the wildlife scenes friendly.

**Build and scope.** Study `src/wildlife.ts`, `src/habitats.ts`, `src/animals.ts`, `src/woodland.ts` and `public/map/HABITATS.txt`. Use NParks habitat information and mapped paths to choose sensible territories. Avoid precise nesting locations or suggesting that people feed real animals. Establish clear idle, alert, escape and return states. Keep one persistent ID per actor and one per dropped object. A bird in the air must clear the fruit until physical contact. Hand off the ordinary model on pickup. The attached-rider team owns the rest.

**Show it working.** Observe each scene for a minute without input. Then approach from three headings, reverse, leave the cell, return, try too-small and eligible collections, and repeat the three existing animal walks. Check bounded counts and no invisible floor pickup under a high bird. Run `test-habitats`, `test-walks`, `test-riders` and `test-greenery`.

## 13. The splash follows the pile

**Slug** `wet-wheels` · **Start** `/?walk=siloso` · **Branch** `swarm/wet-wheels`

**Water response and wet cargo.** Make the water respond to the actual pile. Take a dry durian down the Siloso beach, skim the edge, plunge with a bicycle, float, reverse in the wake and climb ashore. A cup can leave a little ring, a broad flat panel should slap the surface and a large hull should shed a curtain of drops. Let the shore show through shallow water. Keep the wave crest readable from behind and leave a briefly wet, fading mark on dry pavement after landing.

**Build and scope.** Inspect `src/buoyancy.ts`, `src/float-ripples.ts`, `src/water-sheet.ts`, `src/waterline.ts`, `src/wake.ts`, `src/foam.ts` and `src/marina-shore.ts`. Read contact points or a stable approximation without changing land collision. Drive particles by displaced volume, relative velocity and angle. Cap emission and ring buffers, use actual depth or bathymetry where known, and provide an inexpensive Lite path. Keep buoyancy stable across scales. Exclude standalone port, Grove, river and ferry scenes.

**Show it working.** Show matching entry speeds with light and heavy cargo, calm floating for 30 seconds, repeated shoreline reversals, a wall splash, collecting an object in water, jet wake overlap and a huge island pass. Check velocity and height continuity, transparency order and that dry land produces no water burst. Run `test-buoyancy`, `test-floats`, `test-shore`, `test-water`, `test-beaches` and `test-harbour`.

## 14. Peel back Singapore

**Slug** `peel-island` · **Start** `/?watch=full` · **Branch** `swarm/peel-island`

**Distant map and persistent removal.** Turn the finale into a visible record of the run. As the camera rises, retain estate blocks, major roads, working port shapes and dark canopy clusters. When the player collects one, remove its matching representation at every distance. Leave an obvious but geographically sensible opening. Turn around and follow the path of cleared blocks. The last district should still look like Singapore. At sea, show the coastline and skyline receding behind a ball full of distinct souvenirs.

**Build and scope.** Trace `src/aerial.ts`, `src/horizon-cells.ts`, `src/roofline.ts`, `src/forest-canopy.ts`, `src/islands.ts`, `src/finale.ts`, `src/paint-mask.json` and the current take ledger. Use compact spatial dirty lists and stable IDs. Persist removal through zoom bands, evictions and the existing save protocol. Never erase untouched land because a square cell overlaps the ball. Preserve island IDs, audited sizes, eligibility and the rule that the mainland comes last. Work on visibility and state only. Do not change camera maths, cargo rendering or per-tower art.

**Show it working.** Capture the same four views before clearing, immediately afterwards, after a long detour and after reload. Drive all the way to the last island, test Jurong and Tekong one step below and at their real thresholds and count stale duplicates. Bound memory, dirty uploads and new draw calls. Run `test-skyline`, `test-visibility`, `test-greenery`, `test-mechanics` and `test-ghost`.

## 15. Changi between flights

**Slug** `apron-life` · **Start** `/?changi=1` · **Branch** `swarm/apron-life`

**Main island airport airside activity.** Make Changi visibly busy even between take-offs. Follow a landing aircraft past the terminal, watch a gate-level turnaround and see a second departure pick up speed. Show a tug, service stairs, a belt loader and a baggage train taking turns in a clear sequence. Offer a little optional spotting challenge based on identifying a wide-body and a narrow-body by outline. Preserve the existing three-plane objective. Let a huge player collect a ground vehicle, then an eligible aircraft, with a clean response from the other vehicles.

**Build and scope.** Read `src/aerodrome.ts`, `src/terminals.ts`, `src/aviation.ts`, `src/flight.ts`, `src/jet-wake.ts` and `public/map/CHANGI.txt`. Work from licensed map data, the official public terminal diagrams and plane dimensions. Use a fictional condensed service apron and simulated schedule. Use original markings and general aircraft families. Model wheel paths, pushback articulation, believable lift-off, ground shadow and occlusion. Avoid live flight feeds. Own outdoor Changi only. Keep Jewel, Seletar, roads and the existing plane IDs independent.

**Show it working.** Drive or observe a complete turnaround with a missed observation, a pause during pushback and two grounded pickups. Measure separation during turns, wheel contact, rotation at speed and response to a reloaded scene. Watch from Jewel’s return, from a public terminal approach and from giant height. Run `test-airport`, `test-jewel`, `test-fleet` and `test-angles`.

## 16. The strangest souvenir

**Slug** `keepsakes` · **Start** `/?watch=mbs` · **Branch** `swarm/keepsakes`

**Collection and personal history.** Make one person’s roll feel different from another’s. In the existing collection, offer a quiet shelf for three pinned finds. A player can pin the first cat, the bus that was hard to catch and a giant tower, see where each was taken and turn the real arrangement into a small downloadable postcard. If a favourite is missing, guide the player to an eligible public location using the existing directions. Let them return to exactly the same live roll.

**Build and scope.** Read `src/collection.ts`, `src/haul.ts`, `src/postcard.ts`, `src/finds.ts`, `src/directions.ts`, `src/saves.ts` and `src/visits.ts`. Use current gallery keys and actual events. Store a small versioned local record separate from gameplay snapshots. Make pin, replace, unpin, reset and cancel clear with keyboard, touch, controller and screen-reader labels. Give unavailable artwork a fallback. Keep export local, include relevant attribution, omit private information and never send a file or require login. Only the collection panel and its editor belong to this team.

**Show it working.** Demonstrate three pins at contrasting scales, reordering, a missing collectible, an old save, denied storage, an interrupted export and re-entry from both save slots. Decode a locally generated card and inspect typography, safe area and actual item imagery. Check expiry of stale pins and no progress mutation. Run `test-collection`, `test-location`, `test-pile` and the relevant UI cases.

## 17. Feathers over Mandai

**Slug** `mandai-wings` · **Start** `/?trip=mandai-wings` · **Branch** `swarm/mandai-wings`

**New trip at Bird Paradise.** Make a new Mandai outing inspired by the public Bird Paradise paths. A little durian follows three species through a wetland, a canopy walk and a waterfall overlook. Let the player choose between a short low loop and a longer upper route that catches an updraft. A bird landing nearby should cast a moving shadow, fold its wings and leave the branch swaying. Give each species a flight pattern and a visual cue, so the trip works with the sound off.

**Build and scope.** Check Mandai’s public material, available path geometry and reliable species descriptions. Build original, lightweight bird meshes with articulated wings, distinct silhouettes and plausible lift and glide. Read `src/forest.ts`, `src/wildlife.ts`, `src/swarm/supertrees/index.ts` and `src/swarm/seletar/index.ts`. Keep birds, plants and wind local to this outing. Use fallen fruit or feathers as souvenirs. Stamp the visit after observing all three birds. Offer a harder reverse glide through the treetops after the stamp.

**Show it working.** Drive each route with steering and complete the observations in different orders. Miss an updraft, cross below a deck, reverse on a bridge, lose sight of a bird, wait for its return and finish. Verify no sighting through a wall, aim tolerance in portrait, no fan-out of bird meshes over 20 loops and an intact saved roll. Check `test-forest`, `test-habitats` and `test-trips`.

## 18. Last ferry to Lazarus

**Slug** `southern-ferry` · **Start** `/?trip=southern-ferry` · **Branch** `swarm/southern-ferry`

**New trip on the Southern Islands.** Build a playable chain from the public Marina South Pier to St John’s Island and Lazarus. Catch the ferry with an ungainly picnic haul, watch the skyline move behind you, roll across the real causeway and decide whether to return by land or brave a shallow beach shortcut. A missed sailing should reveal an interesting find at the pier and another sailing. The success moment is an afternoon picnic assembled on a real stretch of the bay.

**Build and scope.** Cross-check SLA or NParks public island information, a licensed shoreline and public ferry material. Place piers, paths, the causeway, beaches and a few identifiable waypoints at credible bearings. Mark the shortened voyage, tide loop and fictional details. Read `src/strand.ts`, `src/ships.ts`, `src/islands.ts` and `src/swarm/river-run/index.ts`. Model ramp and deck contact, heave, turning wake and relative velocity at disembarkation. Keep all travel, stamp conditions and scenery local to this outing. No rewrites of global water or island eligibility.

**Show it working.** Prove boarding early, late and with broad cargo. Leave the deck during a turn, rejoin, pause on a gangway, lose the beach shortcut to the tide and use the dry route. Bring three picnic pieces together for a stamp, then make a second trip to the city. Test `test-harbour`, `test-buoyancy`, `test-beaches` and `test-trips`.

## 19. Start the Kallang Wave

**Slug** `kallang-wave` · **Start** `/?trip=kallang-wave` · **Branch** `swarm/kallang-wave`

**New trip at the Sports Hub.** Give the National Stadium a crowd that responds to how you roll. Arrive from the Stadium MRT side, see the open end towards the skyline, circle the concourse, take a tunnel onto the pitch and start a wave. Three colours of seats respond in sequence when the player hits the right lines at speed. Let one late hit die away visibly. A complete wave lights a goal. Shoot the loose ball by striking it, then chase it down and finish the lap.

**Build and scope.** Read the Sports Hub’s public stadium descriptions and venue information. Check the roof shape, bay orientation, pitch dimensions and position relative to road, water and station. Read `src/grounds.ts`, `src/kick.ts`, `src/match-view.ts` and `src/swarm/trick-lines/index.ts`. Design original seating strips, a cheap phase-driven crowd, roof trusses, shadow transitions and signs. Mark condensed or invented parts. Do not instantiate thousands of actors. Provide a quiet mode with visual timing and a static-light reduced-motion option. Keep the entire crowd effect in the trip.

**Show it working.** Earn the stamp in both directions. Try a soft goal, a post rebound, two approaches to the tunnel, a mistaken wave, pause mid-kick, narrow phone controls and a very large durian. Follow a shot end-to-end without a cutscene. Verify lateral clearance, shadow continuity and bounded resources. Run `test-courts`, `test-grounds`, `test-angles` and `test-trips`.

## 20. A whole roll on a phone

**Slug** `phone-mile` · **Start** `/?watch=full` · **Branch** `swarm/phone-mile`

**Renderer and resource lifetime.** Keep a full four-minute rush, a long Free Play and repeated visits to the stamp book healthy on modest hardware. Find the three largest repeatable memory or render problems on a fixed recorded route. Look at textures that outlive a trip, geometry rebuilds, off-screen updates, excess target resolution and bursts of allocations. Reproduce one visible symptom, explain it, fix the underlying owner and quantify the change. Start from the already integrated frame-pacing work.

**Build and scope.** Use `tools/swarm/frame-pacing/test.ts`, `src/instance-storage.ts`, `src/lite.ts`, `src/load.worker.ts` and `src/map-loader.ts`. Inspect resource ownership when the renderer is lost and restored, when the game is backgrounded and when screens rotate. Own memory, buffer lifetime, context recovery and measured renderer efficiency. Avoid new gameplay logic, reworking the aerial team’s removal masks or changing another team’s assets. Never make results look better by dropping pickups, shrinking view distance, removing shadows, slowing the simulation or reducing the comparison resolution.

**Show it working.** Replay matched intervals on baseline and head at the same pixel budget. Include a 20-minute soak, 20 album visits, five forced loss-and-restore cycles if supported, one portrait and one landscape trial, and a complete four-minute route. Compare p50, p95 and p99, slowest five frames, resident bytes where measurable, draw calls, actual resolution and retained resources after release. Prove ordered IDs, state and finish are unchanged. Include matched screenshots and quantify image differences. Run `test-render`, `test-load`, `test-worker`, `test-visibility`, `test-bundle` and `test-trips`.

## Delivery instructions for every team

1. **Start from the same code.** Clone `https://github.com/yjsoon/durianroll` into a fresh folder at the coordinator's base commit. If running this brief alone, use the latest `origin/main` commit. Record the full SHA. Use Node 24, npm and the existing dependencies. Read the README, [architecture](architecture.md), [playtest checklist](playtest-checklist.md) and relevant map credits before making changes. Play the nearest existing route first. Record the gap that you are trying to close. If another lead already owns your branch, send the coordinator your findings and leave their work intact.
2. **Own a branch and three directories.** Replace `<slug>` below with your team slug. Your branch is `swarm/<slug>`. Keep committed changes inside `src/swarm/<slug>/`, `public/swarm/<slug>/` and `tools/swarm/<slug>/`. Your engine work belongs in tested, small hooks, supplied through your own `tools/swarm/<slug>/integrate.patch`. This may include edits to shared source. Avoid modifying other team directories, global dependency versions, lockfiles, generated global lists or existing IDs. Only the integrator combines the hooks, allocates any global IDs and publishes a release.
3. **Build inside the real game.** Use Durian Roll's own player, motion, controls, collection rules and renderer. Keep proportions credible, the sunny illustrative style and crisp silhouettes where appropriate. Make the first 15 seconds fun, offer an actual choice and make the success visible without interrupting play. Preserve momentum, physical clearance, one-quarter size eligibility, rotating face and stem, expressive living cargo and the visible pile. Time trials, previous saves, main island thresholds and the four-minute default must still work. Keep the controls practical on a phone. Let people pause, mute, use steady camera and leave. Use short, natural Singapore wording. Keep the experience original, without a story or licensed game characters.
4. **Research what the player can see.** For mapped work use the game's original data, [data.gov.sg](https://data.gov.sg/), [LTA DataMall](https://datamall.lta.gov.sg/), public visitor material or compatible open datasets. Reconcile at least two relevant sources for original factual content. Local X east, Z south, Y up, metres from 1.285° N, 103.856° E. Check `src/location.ts`. Use public-facing details and your own illustration. Identify fictional or condensed parts. Cite URLs, access dates, licence terms, credit strings and transforms in a compact source note. Preserve OSM attribution. Include a deterministic generator for derived data. Do not copy commercial map images, music or unlicensed assets. No live requests, sign-in or secrets needed for gameplay.
5. **Use the correct entrance.** Teams 1–16 improve the ordinary game directly. The stated starting link is the first place to test. Keep the improvement available during an ordinary roll without unlocking a secret mode. A temporary comparison flag is fine. Teams 17–19 each deliver one opt-in outing at the specified `?trip=` URL. Reuse [Day trips](../src/day-trips.ts) and the examples in [main](../src/main.ts) and [UI tests](../ui-test.ts). Lazy-load the outing. Provide a title, area, action caption and a 768 × 290 WebP under 100 kB from a real player frame. Supply the card and registration in your integration. Use `stampTrip` and `leaveTrip`. Preserve the street return slot. Team 20 works on renderer and resource lifetimes in the existing game. No new mode needed.
6. **Keep each change independent.** Place behaviour under your own slug and expose an explicit entry point, event or small adapter. The integration patch connects it to the existing game. Keep hooks short and document each file, call order, data access, effects and cleanup. For example, the cargo team reads a pose, the rider team animates limbs and the wet effects team samples the result. Each must work on the unmodified base. Reuse existing IDs where possible, use locally scoped keys for new objects and list any permanent allocations needed in the handoff. No team consumes a sibling branch. A clean checkout should compile and play after applying your own patch alone.
7. **Play and revise.** Build an offline test at `tools/swarm/<slug>/test.ts`. Drive the simulation with real controls after a documented starting pose. Avoid position edits, forced pickups or scripted warps through walls. A legal test fixture may set up boundary conditions separately. Play at 12 or 20, 30 and 60 Hz. Capture a normal run, a surprising player choice, a failed approach and recovery, pause during motion, a reload and re-entry. Check small and large cargo, both save slots, touch and keyboard, portrait, graphics loss and recovery. Repeat at least 20 scene or route cycles and check for leaked clocks, actors and resources. Review actual frames for clipping and unreadable signs. Name one problem you corrected and show the replay.
8. **Show the cost.** Compare fixed cameras at the same size, input and quality on your base and patched head. Report actual renderer and machine, cold and warm load time, p50 and p95 frame or update times with sample count, draw calls, triangles, CPU/GPU costs where measurable, texture and map bytes, and retained resources before and after leaving. Keep optional work off the normal startup path. A phone-sized window is an emulation. Label it. Distinguish simulation, Lite, software GL and hardware measurements. If browser access fails, use real local rendering and explain which checks remain. Keep large captures out of Git. Supply small proof images and commands to recreate the original.

## Start and finish in your own checkout

Use the slug from your assigned brief. Substitute it before invoking any commands. If a published branch already exists, pause that assignment and check who owns the work. Never force-push or replace another team’s commit. Run these in a clean, independent checkout at the recorded base.

```sh
SLUG=wok-hei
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
