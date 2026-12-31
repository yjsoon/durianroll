# Lost turn

Swarm #90 follows up on the #76 city-ride review, based on `6573e745b65608715e59be828a6e17ba9488f1fe`. Apply `integrate.patch` to wire the branch's wall observer to the game and existing impact status. No overlay, art, package, save, physics, clock, or input changes are needed.

The steer cue requires 0.85 seconds of deliberate input into a fixed, rigid outdoor contact with less than 18% of the requested travel. Sideways travel counts as progress. A release, a move away, or an interrupted attempt clears the hold. Existing climb, catch and return prompts take priority; the HUD also reserves the slot for pinned routes, active lessons and toasts. The observer adds one small state object per game and constant-time scalar checks per step/contact, with no per-step allocations or new collision queries. The HUD reuses its existing status element and update cadence. Runtime cost was not benchmarked.

Run `node --import tsx tools/swarm/lost-turn/test.ts`. The Node test applies the patch to an isolated source copy and drives the real building collider and HUD. On the base (`--baseline`), the fixture reaches the wall at 0.500 s and fails because there is no steer cue. With the patch, the cue first appears 0.867, 0.883 and 0.908 s after first contact at 30, 60 and 120 Hz, respectively, with identical position, velocity and clock samples. Idle, stick drift, open-road rolling and wall sliding stay quiet. The test checks release/retry, steering away, and priority for a climb hint, map pin and recovery toast. TypeScript and the existing feel and drink tests pass on the integrated copy.

No browser, server, or network is used by the test. In-city play and responsive layout were not checked visually; the existing compact timed HUD rules still apply.
