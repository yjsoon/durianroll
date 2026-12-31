# Durian Roll • Expedition teams

See [ten additional assignments](ten-teams.md) for a new round. Their branches are separate from this list.

## Paste this into a swarm coordinator

> Lead six parallel Durian Roll projects in https://github.com/yjsoon/durianroll. Read docs/expeditions.md on main. Assign one lead each to sections 4–9. First check the remote heads and skip work already delivered or in progress. Record one fresh main SHA. Give every team its own checkout at that SHA, the delivery contract and their full brief. Split research, gameplay, art and playtesting within each team as capacity allows. Build and play through the change with real controls, review the recording, fix problems and replay. Return one tested branch per assignment, its base and head SHAs, tests, route links, visual evidence, measurements and honest limitations. Leave shared files in each team's tested integration patch. Push only team branches. Leave main, merges, live Site and access settings to the integrator.

| Team | First thing to try | What makes the trip worth repeating |
| --- | --- | --- |
| [Orchard Underground](#1-orchard-underground) | Follow the signs from ION to the train | Transfer between two lines, or race a departure |
| [Jewel After Landing](#2-jewel-after-landing) | Follow a suitcase through arrivals | See the Skytrain pass the falls from two levels |
| [Singapore River Run](#3-singapore-river-run) | Dive off the quay into a passing wake | Find a quicker route under the bridges |
| [Katong breakfast](#4-the-east-coast-before-breakfast) | Collect breakfast in a five-foot way | Change the order of the stops and beat the delivery time |
| [Heartland bus journey](#5-a-real-bus-ride-through-the-heartlands) | Board through the front doors | Ring the bell, alight, then race the same bus |
| [Ubin trails](#6-pulau-ubin-by-bumboat-and-bicycle) | Ride the bumboat from Changi Point | Take the other trail and look for local wildlife |
| [A passing shower](#7-a-passing-shower) | Outrun the rain from a hawker awning | Compare a dry route and an exposed shortcut |
| [Watch Singapore roll up](#8-watch-singapore-roll-up) | Take an HDB town into the sky | Return to see the path you cut through it |
| [A living neighbourhood](#9-a-living-neighbourhood) | Watch a cat stalk a pigeon | Spot different behaviours in five neighbourhoods |

**Already integrated.** Teams 1–3 have shipped to main. Their briefs below are historical. See the playable [Orchard](../tools/swarm/orchard-underground/README.md), [Jewel](../tools/swarm/jewel-interior/README.md) and [river](../tools/swarm/river-run/README.md) guides. Check remote heads before starting teams 4–9. If you have three slots, run one trio at a time. Choose teams 4–6 for new places to explore or 7–9 for changes felt across the main roll. Never replace an existing branch.

## Delivery contract for every lead

**Own a finished experience.** Clone `https://github.com/yjsoon/durianroll` at the coordinator’s recorded `origin/main` commit. Read `README.md`, `docs/architecture.md`, `docs/playtest-checklist.md`, the relevant `public/map/*.txt` credits and their generators. Play the current route nearest your assignment first. State which interactions, geography and performance need work. Keep a short checklist of what you verified. Make the result part of the existing TypeScript, Vite and Three.js game. Use the same rolling durian.

**Branch and file ownership.** Each prompt below defines a slug. Work on `swarm/<slug>`. Your committed source, data, tests and notes belong in `src/swarm/<slug>/`, `public/swarm/<slug>/` and `tools/swarm/<slug>/`. Use relative paths within the repo. Avoid committing workspaces, node_modules, dist, third-party source dumps, large movies or sign-in details. For new trips, reserve `?trip=<slug>` for a shareable untimed outing and prefix all pickup IDs with `<slug>/`. Use symbolic kinds in modules and give the integrator one small registration table for any new numeric kinds. Preserve existing kind numbers. No dependency changes.

**Test the real hooks.** You can modify any file in your local checkout to prove the feature in the real game. Commit feature files inside your three folders. Save the actual tested changes to shared files as `tools/swarm/<slug>/integrate.patch`, relative to your recorded base. In a clean checkout of your committed branch, run `git apply --check tools/swarm/<slug>/integrate.patch`, apply it, run the build and replay the feature. Include new shared files in the patch if necessary. Keep glue small. Prefer an on-demand import, scoped state, a minimal call to enter, update, draw and leave, and data registration. The lead integrator will combine the patches, IDs and menus once. Push only your branch. Leave shared history, other branches, the GitHub default branch, live Site and permissions as found.

**Keep this a Singapore game.** Map X runs east, Z south, Y up, in metres. Origin is 1.285° N, 103.856° E. See `src/location.ts`. Derive new placement and scale from verified open sources such as the game's maps, data.gov.sg, LTA DataMall, Fly Around SG, SingaRide and Singapore’s MRT in 3D. Find at least two source types, reconcile disagreements, and cite links, versions, dates, terms, transforms and coverage. Distinguish measured facts, approximations and artistic inventions in a short source note. Provide a reproducible offline pack and attribution text for new data, including derivative-database requirements. Use original models and illustrations, licensed data and MIT-compatible code with credits. No copying third-party game art, branded characters, restricted floor plans, music or map imagery. Design public-facing interiors from public visitor references and mark the layouts as approximate. No live API calls required to play.

**Make it feel good at three scales.** Design an enticing first 15 seconds, a skill or choice that changes the route, a memorable payoff and an optional harder return. Free exploration remains possible after a goal. A 60 cm durian should have frequent small targets between major ones. Reward variety, momentum and smart turns. Preserve size checks at four times the object's span, real wall and overhead contact, the rotating stem, facial reactions and animated living cargo. Use the existing movement, momentum, steering, collision and camera systems. Favor vivid silhouettes, clear routes, warm sun, readable local lettering and the current cel-shaded palette. Add contextual original sound effects using the existing sound controls. Keep boost, camera orbit, pause, mute, reduced motion, keyboard, touch and a small-screen escape route. Preserve ordinary saves, trials and the four-minute main route.

**Prove it.** Supply a deterministic driver that uses real input, without teleporting, forcing pickups, altering diameter or clipping through walls after entry. Demonstrate a clean run, a different route, a missed opportunity and recovery, a very large return, and leaving and re-entering. Check 30 and 60 Hz, a low frame rate, resize, portrait, pause during moving geometry and at least 20 round trips to check for stale resources and duplicate rewards. Run `npm run build`, the relevant existing checks, and your own offline test from a clean checkout. Use the existing WebGL and Lite renderers. Report actual hardware/renderer, cold and warm load, p50 and p95 update or frame times, draw calls, triangles, texture and pack bytes, and scene sizes before and after leaving. Separate simulation measurements from GPU measurements. Aim for no additional network requests or steady frame cost while away, small optional assets, instancing or batching, distance-based detail, and no scans of all Singapore per tick. Measure before making performance claims. Include a short gameplay capture or a sequence of real frames from street height with a reproducible command. Provide a small README with a route link, controls, limitations, sources, reproducible tests and a screenshot. Return branch, base SHA, final SHA and exact commands. If a browser or push is unavailable, describe the actual blocker, include local evidence and export a git bundle or format-patch.

## Connecting to the game

Routes 4–6 use the [Day trips registry](../src/day-trips.ts). Follow the existing code in [main](../src/main.ts) and the `dayTrips` and `river` scenarios in [ui-test.ts](../ui-test.ts). Deliver one short title, an area label, an action caption, a 768 × 290 WebP crop of actual gameplay under 100 kB, and a specific win condition that calls `stampTrip` once. Put the crop in your own public folder. The shared patch may copy it into `public/trips`. A trip gets its own untimed clock and can return via `leaveTrip`. Preserve the player's original market or street save and exit to the same slot. Test both modes, both slots, re-entry, portrait, lost graphics during movement and keyboard-only exit. Confirm the trip chunk and map pack stay unloaded until entry.

Teams 7–9 improve the shared game. Demonstrate the change using the preview parameter in your brief. Keep that switch and all integration edits in the tested patch. Use the same three-folder rule and the same test, licence and performance standards as the trips. The distance team owns city-scale feedback and carried buildings. The life team owns living characters at street and cargo scales. The shower team owns sky, precipitation, shelter response and weather audio. Treat interfaces in other teams' areas as read-only. Pair each new effect with its before image from an identical start. Include a small baseline comparison so the integrator can decide which effects to enable by default.

Run the current shared checks after applying your patch. Include a short playable route, an unexpected input, a failed attempt and a recovery. A headless driver is useful for hours of motion. Actual recorded frames are how we spot a camera inside a wall or a foot below the pavement. On a machine without a browser, exercise the real simulation and Lite renderer and label the limits of that test.

## A rehearsal before the first checkpoint

Run the [offline route example](../tools/play-route/README.md) in a fresh checkout. Use Node 24. Keep the value of `BASE` through the delivery. Substitute your team slug before creating the branch.

```sh
SLUG=katong-circuit
BASE=$(git rev-parse HEAD)
echo "$BASE"
git switch -c "swarm/$SLUG"
npm ci
node --import tsx tools/play-route/cats.ts tools/play-route/evidence
node --import tsx tools/play-route/obstacle.ts
```

The first command after installation rolls up five different cats in about 15.7 seconds at each of three frame rates. The second hits a wall at Block 58 and backs out. Use those scripts as examples of how to drive the game and how to show the recovery. Keep your own scripts in `tools/swarm/<slug>/`. Include at least one real steering choice that changes the outcome. Keep a compact table of results for the playable branch and the same approach on the starting commit. Record the renderer, viewport and sample count. A Lite screenshot and an update-only timing measure different things.

## Prepare a clean handoff

Commit the files in your own folders. Then include the tested shared-file edits in the patch. If you created any new shared files, stage those individual files first so Git sees them. Review the list before saving the patch. Keep only necessary integration edits. Do this in your own checkout.

```sh
mkdir -p "tools/swarm/$SLUG"
git diff --name-status "$BASE" -- . ":(exclude)src/swarm/$SLUG" ":(exclude)public/swarm/$SLUG" ":(exclude)tools/swarm/$SLUG"
git diff --binary "$BASE" -- . ":(exclude)src/swarm/$SLUG" ":(exclude)public/swarm/$SLUG" ":(exclude)tools/swarm/$SLUG" > "tools/swarm/$SLUG/integrate.patch"
git add -- "tools/swarm/$SLUG/integrate.patch"
git commit --only -m "Supply the tested $SLUG integration" -- "tools/swarm/$SLUG/integrate.patch"
node tools/expeditions/preflight.mjs "$SLUG" "$BASE"
git rev-parse HEAD
```

The [branch check](../tools/expeditions/README.md) reads the committed files, checks the patch against a separate Git index and reports the affected shared paths. It ignores uncommitted edits. In a second, clean checkout at that head, inspect and apply the patch, run `npm ci`, `npm run build`, the route test and the relevant existing checks. Recheck the route after any fix and update the submitted SHA. Include a short playtest note describing one real problem you found, the fix and the replay that verified it. Push only the named branch to the shared repository.

If you started before the two tools landed, keep your original base. You can use the checker from a trusted checkout of main by absolute path, and adapt the examples in your own team folder. Avoid merging unrelated changes into your submission.

## 1. Orchard Underground

**Slug** `orchard-underground` · **Link** `/?trip=orchard-underground` · **Branch** `swarm/orchard-underground`

Build a continuous, playable journey through public spaces from the pavement by ION into Orchard interchange, through the North South and Thomson-East Coast concourses, onto a train and back out. Give the player a reason to make a second trip in the other direction. Start with `src/orchard.ts`, `src/mrt-data.ts`, `src/mrt-art.ts`, `src/mrt.ts`, `public/map/MRT.txt`, the mall and exit data and public interchange diagrams. Confirm NS22 and TE14, exit locations, neighbouring stops, line colours, through directions and side of travel. Do not pretend the existing surface railway survey is a detailed station interior.

- Reconcile a public entrance with the pavement. Build a believable concourse at foot height with ceiling beams, ticket machines, railings, fare readers, tactile paths, bilingual directions, shops, working lifts and escalators, and platform screen doors. Make the two lines visibly different. Render only the currently visible levels. Provide actual connected circulation in both directions.
- Implement coordinated doors, waiting and boarding crowds, train motion, braking, departure and a short ride with real stage transitions. Support boarding at the last second, missing a train, alighting, and resuming after pause. Keep the durian stable in the car's moving reference frame. Test an occupied doorway and a late arrival without trapping the player.
- Design a lost-and-found collection, a transfer challenge and an optional race against the next departure. Provide a step-free alternative and a visible way out for oversized durians. Respect the pickup size rule all the way from a ticket to a carriage.
- Prove at least two viable floor-to-floor approaches, one train trip and a return to the outdoor road with correct location, heading, cargo and save. Test high speed against pillars, glass and platform edges, and take real comparison frames at the entrance, transfer and inside the moving train.

## 2. Jewel After Landing

**Slug** `jewel-interior` · **Link** `/?trip=jewel-interior` · **Branch** `swarm/jewel-interior`

Make arriving at Changi feel like a whole excursion. Create a connected public arrivals hall, a correctly oriented pedestrian link into Jewel, Forest Valley with multi-level paths, the Rain Vortex and the passing Skytrain. Then hand the player back to the current airport at a physically plausible access point. Read `src/changi.ts`, `src/aerodrome.ts`, `src/aviation.ts`, `airport-test.ts` and `public/map/CHANGI.txt`. Check the terminal-specific connection and train alignment against official passenger maps, public dimensions and the in-game footprint. Keep the flight simulation and present airport landmarks intact.

- Build a miniature interior with ribbed glass, daylight under the toroid, terraced foliage, moving walkways, carts, families, greeters and luggage. Keep the view readable behind every tree and at the transition into the dome. A baggage belt can be a separate illustrative start before the public arrivals route. Avoid restricted operating areas.
- Create a continuous moving belt carrying individual collectible cases around curves. Show an overhead train crossing the view at its proper level. The vortex needs falling water, a real hole in the centre, spray, splash response, shallow reflections and nearby surfaces that intercept water. No fullscreen filter in dry shops. Make the effects cheap and legible in Lite.
- Give the run three optional goals, including a luggage matching challenge, a different upper-level route and a well-timed view of the passing train. Let the player find an easier way down. Preserve the airport collection when walking outside. Include working lifts or ramps, oversized escape, crowd movement, reaction and a recognisable sound transition.
- Verify there is no floor popping, falling through glass, taking a suitcase through a wall or ceiling, duplicate rewards on belt loops or stuck camera behind water. Show arrival, luggage, link bridge, crossing train, pool, upper tier and exterior handoff. Measure the cost of both the canopy and water.

## 3. Singapore River Run

**Slug** `river-run` · **Link** `/?trip=river-run` · **Branch** `swarm/river-run`

Turn the actual Singapore River from Robertson Quay through Clarke Quay and Boat Quay to the Fullerton into a continuous playable district. Use `src/water.ts`, `src/buoyancy.ts`, `src/promenade.ts`, `src/bay-paths.ts`, `src/harbour*.ts`, the shophouse survey, bridge and public-realm sources. Check the sequence, span and alignment of individual bridges and which places are on each bank. Stay upstream of the existing Merlion activity. Read the current game first and avoid placing an extra copy of an existing bridge, vessel or shophouse.

- Give each quay a distinctive silhouette, ground surface, seating, animation and shopfronts with appropriate widths, eaves, riverside stairs, bollards and jetties. Model at least five identifiable places, four usable bridge underpasses and three genuine ways to transition from bank to river. Record any gameplay-only ramps. Match all walkable levels to collision.
- Add Singapore-style electric bumboats on mapped water lanes. Model low hulls, canopies, cabins, lettering, passengers and wakes. Handle bends, passing, deceleration, waiting, docking, resuming and being collected. Keep boat motion separate from port ferries. Wakes should reach nearby boats or the durian with a visible delay.
- Make two linked activities, an escort or wake-surf run on the water and a collection trail following the historical trade from the river to the shophouses. Offer a skill shortcut under a bridge. A large durian must fit, grow and clear a crossing honestly. Allow both dry and wet travel and a recovery route if the target boat leaves.
- Test the full corridor both ways, including bridge clearance, continuous water force, quay exits, ramps, camera occlusion and two animated boats meeting at a stop. Compare the map with the implemented paths and show at least one uncut journey. Keep the market-to-MBS route unobstructed.

## 4. The East Coast before breakfast

**Slug** `katong-circuit` · **Link** `/?trip=katong-circuit` · **Branch** `swarm/katong-circuit`

Build a district-scale food and heritage circuit through Joo Chiat and Katong, starting at a verified public point near the Koon Seng Road shophouses. Use the existing URA frontage survey, commercial use data, sidewalks, public food-centre data and road crossings. Keep the circuit north of East Coast Parkway, away from the new beach work. Focus on surviving architecture, corner lots and what life looks like at a 60 cm camera height. Preserve the current shophouse locations.

- Build a connected set of at least four blocks, including a short accessible loop and a longer route with a choice of shortcuts. Add original Peranakan plaster, vents, patterned tiles, shutters, shop lighting and a handful of distinct open-front interiors, ordered by real plot width and number of storeys. Render bilingual details even on devices with limited fonts.
- Create a working breakfast economy with moving customers, queues, serving, takeaway bags, a bicycle delivery route, and dishes the player recognises. Use the existing props where appropriate and create at least eight new distinct collectibles with near, far and cargo models.
- Make the shop trail and a timed delivery optional. Let the player choose the order. A detour through a five-foot way should offer both a challenge and a shortcut. Stream the district, have realistic transitions and allow re-entry. Use publicly verified history and illustrative shop names and prices.
- Prove both directions, a missed delivery, a missed turn, low canopies, blocked doors, a 60 cm entrance, a 3 m exit and a 20 m flyover view. Return a list of real building IDs, evidence of attribution and before/after route captures.

## 5. A real bus ride through the heartlands

**Slug** `bus-journey` · **Link** `/?trip=bus-journey` · **Branch** `swarm/bus-journey`

Build a boardable Singapore bus and an end-to-end neighbourhood ride along a researched real service away from Tiong Bahru, Orchard, the airport and the quays. Pick an LTA-backed stretch of at least eight consecutive calls in Toa Payoh, Bishan or Ang Mo Kio. Give a 60 cm durian both an onboard and a parallel pavement route. Start from `src/bus-body.ts`, `src/bus-path.ts`, `src/bus-stops.ts`, `src/passengers.ts`, `src/steering.ts` and the existing bus route audit.

- Resolve both directions and one genuine stop pair with the actual service, stop codes, headsigns, crossing and vehicle type. Build a recognisably Lush Green model with Singapore doors, poles, fare readers, grab loops, seats, luggage space, stop-request buttons and displays at the right height. Simulated timing is fine. Document it.
- Implement a working bus stop, door sequence, boarding and alighting queues, a moving cabin with its own support plane, bell, stop display, smooth steering and correct kerb side. Allow the durian to leave, chase and meet the same bus. Missed stops recover. No teleporting at turns, duplicate buses, shrink-to-zero, clipping under seats or interference with the global service.
- Add an untimed ride, a stop-by-stop scavenger hunt and a race against the bus along the real paths. Make a reward for getting off at a chosen stop without stopping play. Show what happens if the fruit becomes too large for the aisle or the doors.
- Prove a full trip, reverse direction, simultaneous passengers, one missed bus, clipping/clearance at the tightest turn, rejoining normal traffic, and timings at 20, 30, 60 Hz. Include a headless stop and heading validator with an intentionally reversed case.

## 6. Pulau Ubin by bumboat and bicycle

**Slug** `ubin-trails` · **Link** `/?trip=ubin-trails` · **Branch** `swarm/ubin-trails`

Build a public trip from Changi Point Ferry Terminal to Pulau Ubin village and the accessible trail network. Changi Point is distinct from Changi Airport. Keep all the new sea routes local to this crossing. Use NParks public trail information, mapped coastline, existing park and habitat layers and verified geo-references. Work within the current island footprint. Do not change the island's global pickup threshold.

- Build working jetties with tide-aware boarding, a crossing with sea wake and docking, the village, bicycle shops, marked public paths, a quarry viewpoint and a mangrove or coastal boardwalk. Model kampong architecture, natural shade and water at several scales. Link two realistic trail choices back to the ferry.
- Add at least three locally appropriate wildlife behaviours using habitat, time and the player's approach. Make recognizable cycles, a boardwalk route and a small-object trail. Offer a non-contact wildlife spotting activity, and ordinary collectible props with a visible silhouette while attached. Keep off-limits or sensitive areas out of play.
- Give the player a three-stage exploration quest with optional returns, time to look around and a clear payoff. A failed jump, late arrival, narrow bridge, change in size and boat departure all need recovery without a restart. Hand control back to the normal map on both sides.
- Prove the entire chain with real controls, one wet shortcut, a return to Changi Point, multiple scales and the global island finale. Show how scenery, moving craft, riders and wildlife disappear once the island is collected, and that the original size test still rejects an undersized durian.

## 7. A passing shower

**Slug** `sun-shower` · **Preview** `/?weather=shower` · **Branch** `swarm/sun-shower`

Make Singapore feel like a tropical city after a hot morning. Build an optional, travelling rain shower that changes a player's route through the existing world. The default game stays sunny. A player at Tiong Bahru should hear rain hit the awning before feeling it. Leave cover and watch a sharp wet line advance past a pair of buses. Chase a patch of sunshine. Come out at Marina Bay as the clouds open and see curtains of light in the distance.

- Use public Meteorological Service Singapore and data.gov.sg descriptions or archived rainfall observations to establish believable durations, footprint and direction. Credit sources and units. Build one short, deterministic time-compressed sequence. Clearly label the weather as simulated. Avoid a live dependency. Show a moving edge in world coordinates. Rotating the camera or standing still should reveal the same patch of rain.
- Work with `src/tropics.ts`, `src/ambience.ts`, `src/grounding.ts`, `src/passages.ts` and `src/wind-water.ts`. Build original sky and cloud forms, near streaks, quieter distant curtains, dry columns under shelter, ring impacts on water, and spots of sun reflected in wet ground. Show slow drying. Vary the sound under a metal awning, in open air and under a viaduct. Keep the horizon, traffic lights, route dots, creatures and durian face readable. Leave character behaviour and mesh generation to other teams.
- Make shelter a real choice. Design a short optional dash from a verified awning to a covered linkway and a bus stop with a slower dry route and an exposed shortcut. Give the player a reason to try both. Use the actual roof heights, open ends and gaps. Keep the ordinary growth curve, traffic and physics untouched. A cloud never penalises the player for pausing, entering a station or picking the original sunny setting.
- Deliver one owned weather module with an explicit clock, shelter query, renderer update, reduced-motion option and disposal. Use shared hooks for opt-in loading, the sound switch and a return to sunshine. Give Lite a real low-cost effect. Bound render calls and texture bandwidth on phones. Avoid full-screen flashes, continuous screen shake and expensive planar reflections.
- Verify the market roof, a real five-foot way, both ends of a covered crossing, a bridge with water below it, open street and harbour. Prove rain stops under the right deck and resumes at the other end. Show paired clips from one route and seed in dry, wet and drying conditions at phone and landscape sizes. Include a stationary pan, replay after pause and graphics recovery. Measure idle cost with the option off and maximum work at the wet frontier.

## 8. Watch Singapore roll up

**Slug** `rolling-skyline` · **Preview** `/?watch=full&citydetail=1` · **Branch** `swarm/rolling-skyline`

Own the final third of the ordinary game. Make an actual path through the city legible at every scale, from a durian as high as an HDB block to one carrying islands. At a glance, show what used to stand here, what joined the fruit, what stayed behind and where to go next. Preserve the real comparison sizes, the island thresholds and the final victory. This is a visual and feedback system for the main roll.

- Play the existing full route and take matched baseline images at 90 m, 340 m, 1.36 km, a multi-kilometre offshore crossing and the mainland finale. Study `src/trail.ts`, `src/aerial.ts`, `src/horizon-cells.ts`, `src/skyline.ts`, `src/district-roads.ts`, `src/relief.ts`, `src/cargo-draw.ts` and `src/islands.ts`. Reuse the survey, height classes, existing removal mask and stable building IDs. Extend the work already there.
- Distinguish at least six real districts from a distance by their orientation, density, building silhouettes, road pattern, green space and water. Include an HDB town, the CBD, an industrial coast, an airfield and a reservoir. Use existing HDB, URA, greenery, skyline and coastal sources first. Derive batches and atlas pages offline. Avoid spawning a building where water, a runway or the player's previous roll should be.
- Create a visible sequence at contact. Small roofs lift first, taller towers peel up as they qualify, a block-sized cluster stays readable on the rotating pile and the pass leaves a lighter strip showing real road alignments. Give Marina Bay Sands, housing slabs, MRT sections and an island distinct carried silhouettes. Keep two or three earlier trophies recognisable through subsequent growth. Preserve the stem, face, horizon and a usable view of the next target. Match every removal and attachment to actual game events.
- Prove no growth, score or eligibility change with the same control trace. Test grazing, doubling back, reloading over a swept area, a late tile arriving and the final transition. Pick Jurong Island and Pulau Tekong at just below, exactly at and just above their true thresholds in boundary tests. No distance-only pickup, duplicated island, early loss of trees, forgotten aircraft or ships attached to empty sea. Check a manual approach as well as the guided route.
- Deliver a reversible display module driven by the recorded camera, trail, pickups and scale. Preserve old save data and shareable links. The implementation must keep the same low-cost street view, avoid a per-frame building sweep and work with WebGL and Lite. Supply matching frame pairs and a continuous clip showing an actual approach, contact, rotation and return to the changed area. Document update bytes, dirty regions, triangle counts, frame percentiles and retained memory.

## 9. A living neighbourhood

**Slug** `street-life` · **Preview** `/?life=neighbours` · **Branch** `swarm/street-life`

Make the existing streets reward slowing down for a moment. Build a population system that gives a hawker centre, a busy shopping street, an HDB courtyard, a park edge and a reservoir trail different rhythms. Tell small visual jokes with movement. Keep the game free of story scenes. A player should be able to interrupt an event, roll away and later see a believable street.

- Study `src/habitats.ts`, `src/neighbours.ts`, `src/actors.ts`, `src/people.ts`, `src/animals.ts`, `src/wildlife.ts`, `src/passengers.ts`, `src/riders.ts` and the existing habitat generator. Use NParks guidance, public land use, HDB, retail and walking-path data. Distinguish plausible art direction from measured distribution. Reuse each actor's stable identity, body, coat, outfit and cargo model. Check whether a bird-motion contribution is present and reuse it where compatible.
- Build at least six interruptible interactions. Try a group pausing to chope a table at Tiong Bahru, two shoppers making room on Orchard Road, a dog stopping to sniff while its walker waits, a community cat stalking a pigeon, mynas hopping out of the way and a macaque family moving between the trail and trees at MacRitchie. Include resting, anticipation, approach, reaction and recovery. Let a near miss look different from actual contact. Keep the durian in control. Keep active roads and boarding lanes passable.
- At street level add local variation in silhouettes, accessories, cat coats and body language. On the rotating fruit let feet, paws, tails, wings and arms stay expressive at the correct attachment point. Resolve the same individual in the world, in the pile and in the collection viewer. Do not change when people or animals qualify. Account for that animation in the support envelope so moving parts clear the floor, walls and camera.
- Add an optional observation activity on the ordinary map. Let players discover three different interactions, collect a small associated souvenir and continue rolling. Use environmental cues. Keep the HUD quiet and make the activity work with sound off. Do not put food trails around wildlife or encourage approaching or feeding real animals. Leave bus dispatch, new districts, weather and landmark rendering to other teams.
- Give every event a seeded short local clock. Stream in and out, pick up either participant, switch view, change scale, pause and return without stranded actors, ghost pairs or duplicate items. Use nearby actor lists and pooled poses. Prove bounded work at Orchard’s busiest crossing and no animation cost at city height. Include a population table, five real start links, crowd and rider footage at two speeds, a before/after pose sheet and a deterministic stress route with repeatable event counts.

## What to return

For each team, send a short table with the branch and hashes, what was actually played, performance measurements and limitations. Link the data credits, scripts and evidence. Include the exact command the integrating agent can use to reproduce the result. Do not mark an assignment complete if it only opens a scene, displays a research report or follows a recorded camera path. The player must be able to steer, explore, collect and leave.
