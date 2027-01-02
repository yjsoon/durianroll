# Durian Roll contributions

The menu boards, bus audit and rain trees in sections 1–3 are already on main. For more substantial projects, see the [expedition briefs and shared game improvements](expeditions.md). Check existing branches before taking a task.

Pick one prompt per agent. Give each a fresh clone. These tasks have independent paths, so the game can keep shipping while art, data and tests are reviewed.

## Start each prompt with this

> Work in your own clone of `https://github.com/yjsoon/durianroll`, branched from current `origin/main`. Use the branch and directory in your assignment. Read the README and existing implementation for context. Limit your commits to that directory, including your tests, a short README and any source notes. Do not edit the game's shared files, dependency manifests, generated indexes or distribution. Use the existing Three.js, TypeScript, tsx and @napi-rs/canvas dependencies. Keep runtime code separate from Node-only test scripts. Use original artwork or compatible, properly attributed data. Make the result useful without runtime network requests or API keys. Include a runnable test, precise integration instructions, and a preview or before/after measurements. Commit and push your named branch to origin, leaving main, other branches, deployments and access settings alone. Return the branch, commit SHA and exact test command. If a push is unavailable, return a git format-patch and the base commit.

## 1. Hawker menu boards

> Branch `swarm/hawker-signs`, directory `src/swarm/hawker-signs/`. Illustrate twelve distinct dishes and drinks in a shared atlas of Singapore hawker signs. Match the ten starting stalls in `src/hall.ts` in name, language, number, order, price and food. Add roti prata and char kway teow. Keep the cheerful style, strong silhouettes and readable numerals. A head-on sign is 3.85 by 0.83 metres. The artwork should still read from a moving 60 cm durian. Provide a typed atlas factory, tile coordinates, an overview image and two small oblique previews. Prefer a single texture no larger than 2048 by 2048. Support the software canvas used in `render-test.ts` and test row order, UVs, gutters and deterministic generation. Note which price and stall details are illustrative.

## 2. Bus route audit

> Branch `swarm/bus-check`, directory `tools/swarm/bus-check/`. Check the displayed bus services, boarding sides, stop codes and direction of travel around Tiong Bahru Market, Orchard Road and Marina Bay. Start with `public/map/CREDITS.txt`, `public/map/TRANSPORT.txt`, `src/bus-stops.ts`, `bus-test.ts` and the compressed packs. Inspect both directions of service 33 at Tiong Bahru. Compare against licensed primary data where possible. Record data dates, attribution, source links and the exact stop pairs you checked. Separate real errors from differing vintages or deliberately simplified traffic. Produce a reproducible offline validator, tests for a reversed and a correct service and a proposed corrections JSON keyed by service, direction and stop code. Preserve existing generated game data. Return an empty corrections list if the evidence supports it.

## 3. Rain trees

> Branch `swarm/rain-trees`, directory `src/swarm/rain-trees/`. Draw the unmistakable broad fork, layered umbrella canopy and bird's nest ferns of a mature Singapore rain tree. Inspect `src/park-canopy.ts` and `park-canopy-test.ts`. Supply indexed Three.js BufferGeometry with position, normal and vertex color. Centre the trunk at ground level. Each horizontal unit is one canopy radius and each vertical unit is a full tree height. Aim for the existing 800, 200 and 40 triangle limits at near, medium and far distances, maintaining the trunk, mass and silhouette across all three. Support deterministic variants and one shared material. Include a seeded test of bounds, triangles and finite normals, plus street and aerial views of the same tree.

## 4. A better HDB skyline

> Branch `swarm/hdb-facades`, directory `src/swarm/hdb-facades/`. Research recognisable HDB facade rhythms from three eras. Create a standalone canvas painter for the existing distant skyline atlas in `src/skyline.ts`. Draw original motifs such as corridor bands, end-wall stair towers, laundry rails and shaded recesses. Keep 16 bays and 21 storeys, and leave the roof band and UV convention intact. Preserve window readability at 64, 128 and 512 pixels and the single-draw approach. Return a seeded painter, test, contact sheet and references. Do not update the existing atlas, near models or building heights.

## 5. A no-stuck street survey

> Branch `swarm/street-soak`, directory `tools/swarm/street-soak/`. Build a repeatable headless roller that tries real control input in both directions at a sample of actual road and expressway starts. Use `src/road-directory.ts`, `src/road-level.ts`, `travel-test.ts` and the existing disk fixtures. Exclude deliberate waits, cruise braking, pauses and gates where the player is too small from stuck reports. Report how much of each route you exercised. Give a shortlist of reproducible failures, start links, seeds, steering samples and a test for false positives. Provide a quick deterministic smoke command and a full survey command. Avoid changes to movement or map data.

## 6. City birds in motion

> Branch `swarm/bird-motion`, directory `src/swarm/bird-motion/`. Design motion for the existing pigeon, myna and junglefowl rigs in `src/animals.ts` and `src/riders.ts`. Differentiate pecking, head bobs, short hops and the occasional wing flutter. When attached, keep feet and wings expressive without moving the attachment point or spinning the entire animal. Use game time, stable per-actor phase and no per-frame allocations. Return a small typed pose sampler and a visual comparison for ground and carried poses. Test pause, frame-rate independence, loop seams, peak reach and unchanged root transforms.

## Integration

The integrator reviews the branch changes, runs the supplied checks and owns the game hooks. Keep player saves, stable item IDs, current links and the deployment audience intact. Include any licensing and credit requirements alongside your work.

Judge a change to the look from where the player stands. Build the old and new commits, run `npm run look-review -- --before ../old/dist --out /tmp/look`, and give the pairs to a reviewer who has not seen `key.json`. Close-ups flatter: a rebuilt block can win easily at arm's length and barely register from the durian's camera. Tune on the six listed views only, then run once more with `--held` and report those four as well.

Measure what a render change costs before calling it free. Put it behind one switch and run `npm run cost-check` on a machine with a GPU. If it adds a material, `npm run test-shaders` shows whether the guided roll now links more shader programs. The three checks follow [Straits Rush's notes on its build loop](https://github.com/agrimsingh/straits-rush/tree/7e04a303265a1e044304354f55d5739c2e149c65/docs/story).
