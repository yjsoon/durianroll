# Durian Roll • Expedition teams

## Paste this into a swarm coordinator

> Run all six Durian Roll teams in parallel. Read https://github.com/yjsoon/durianroll/blob/main/docs/expeditions.md and give each lead the shared delivery contract and one complete assignment. Start the teams from the same current main commit in separate checkouts. Have each team research, build, play, critique and revise its own trip. Split data, art, gameplay and QA among workers as capacity allows. Show the result running in the real game, measure it and fix what the playtest exposes. Push each tested branch separately. Return the base SHA, head SHA, gameplay proof, performance measurements, limits and integration steps for each team. Leave main and the live Site to the integrating agent.

| Team | First thing to try | What makes the trip worth repeating |
| --- | --- | --- |
| [Orchard Underground](#1-orchard-underground) | Follow the signs from ION to the train | Transfer between two lines, or race a departure |
| [Jewel After Landing](#2-jewel-after-landing) | Follow a suitcase through arrivals | See the Skytrain pass the falls from two levels |
| [Singapore River Run](#3-singapore-river-run) | Dive off the quay into a passing wake | Find a quicker route under the bridges |
| [Katong breakfast](#4-the-east-coast-before-breakfast) | Collect breakfast in a five-foot way | Change the order of the stops and beat the delivery time |
| [Heartland bus journey](#5-a-real-bus-ride-through-the-heartlands) | Board through the front doors | Ring the bell, alight, then race the same bus |
| [Ubin trails](#6-pulau-ubin-by-bumboat-and-bicycle) | Ride the bumboat from Changi Point | Take the other trail and look for local wildlife |

If only three teams fit, start with Orchard, Jewel and the river. Queue the others on their own branches. A smaller team can complete one entire assignment. The trip links below are acceptance targets for the new work. They become playable after integration.

## Delivery contract for every lead

**Own a finished experience.** Clone `https://github.com/yjsoon/durianroll` at the coordinator’s recorded `origin/main` commit. Read `README.md`, `docs/architecture.md`, `docs/playtest-checklist.md`, the relevant `public/map/*.txt` credits and their generators. Play the current route nearest your assignment first. State which interactions, geography and performance need work. Keep a short checklist of what you verified. Make the result part of the existing TypeScript, Vite and Three.js game. Use the same rolling durian.

**Branch and file ownership.** Each prompt below defines a slug. Work on `swarm/<slug>`. Your committed source, data, tests and notes belong in `src/swarm/<slug>/`, `public/swarm/<slug>/` and `tools/swarm/<slug>/`. Use relative paths within the repo. Avoid committing workspaces, node_modules, dist, third-party source dumps, large movies or sign-in details. Reserve `?trip=<slug>` for a shareable untimed outing and prefix all pickup IDs with `<slug>/`. Use symbolic kinds in modules and give the integrator one small registration table for any new numeric kinds. Preserve existing kind numbers. No dependency changes.

**Test the real hooks.** You can modify any file in your local checkout to prove the feature in the real game. Commit feature files inside your three folders. Save the actual tested changes to shared files as `tools/swarm/<slug>/integrate.patch`, relative to your recorded base. In a clean checkout of your committed branch, run `git apply --check tools/swarm/<slug>/integrate.patch`, apply it, run the build and replay the feature. Include new shared files in the patch if necessary. Keep glue small. Prefer an on-demand import, scoped state, a minimal call to enter, update, draw and leave, and data registration. The lead integrator will combine the patches, IDs and menus once. Push only your branch. Leave shared history, other branches, the GitHub default branch, live Site and permissions as found.

**Keep this a Singapore game.** Map X runs east, Z south, Y up, in metres. Origin is 1.285° N, 103.856° E. See `src/location.ts`. Derive new placement and scale from verified open sources such as the game's maps, data.gov.sg, LTA DataMall, Fly Around SG, SingaRide and Singapore’s MRT in 3D. Find at least two source types, reconcile disagreements, and cite links, versions, dates, terms, transforms and coverage. Distinguish measured facts, approximations and artistic inventions in a short source note. Provide a reproducible offline pack and attribution text for new data, including derivative-database requirements. Use original models and illustrations, licensed data and MIT-compatible code with credits. No copying third-party game art, branded characters, restricted floor plans, music or map imagery. Design public-facing interiors from public visitor references and mark the layouts as approximate. No live API calls required to play.

**Make it feel good at three scales.** Design an enticing first 15 seconds, a skill or choice that changes the route, a memorable payoff and an optional harder return. Free exploration remains possible after a goal. A 60 cm durian should have frequent small targets between major ones. Reward variety, momentum and smart turns. Preserve size checks at four times the object's span, real wall and overhead contact, the rotating stem, facial reactions and animated living cargo. Use the existing movement, momentum, steering, collision and camera systems. Favor vivid silhouettes, clear routes, warm sun, readable local lettering and the current cel-shaded palette. Add contextual original sound effects using the existing sound controls. Keep boost, camera orbit, pause, mute, reduced motion, keyboard, touch and a small-screen escape route. Preserve ordinary saves, trials and the four-minute main route.

**Prove it.** Supply a deterministic driver that uses real input, without teleporting, forcing pickups, altering diameter or clipping through walls after entry. Demonstrate a clean run, a different route, a missed opportunity and recovery, a very large return, and leaving and re-entering. Check 30 and 60 Hz, a low frame rate, resize, portrait, pause during moving geometry and at least 20 round trips to check for stale resources and duplicate rewards. Run `npm run build`, the relevant existing checks, and your own offline test from a clean checkout. Use the existing WebGL and Lite renderers. Report actual hardware/renderer, cold and warm load, p50 and p95 update or frame times, draw calls, triangles, texture and pack bytes, and scene sizes before and after leaving. Separate simulation measurements from GPU measurements. Aim for no additional network requests or steady frame cost while away, small optional assets, instancing or batching, distance-based detail, and no scans of all Singapore per tick. Measure before making performance claims. Include a short gameplay capture or a sequence of real frames from street height with a reproducible command. Provide a small README with a route link, controls, limitations, sources, reproducible tests and a screenshot. Return branch, base SHA, final SHA and exact commands. If a browser or push is unavailable, describe the actual blocker, include local evidence and export a git bundle or format-patch.

## A rehearsal before the first checkpoint

Run the [offline route example](../tools/play-route/README.md) in a fresh checkout. Use Node 24. Keep the value of `BASE` through the delivery. Substitute your team slug before creating the branch.

```sh
SLUG=orchard-underground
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

## What to return

For each team, send a short table with the branch and hashes, what was actually played, performance measurements and limitations. Link the data credits, scripts and evidence. Include the exact command the integrating agent can use to reproduce the result. Do not mark an assignment complete if it only opens a scene, displays a research report or follows a recorded camera path. The player must be able to steer, explore, collect and leave.
