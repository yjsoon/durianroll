# Keep collision recovery local

A durian that grows too wide to escape between three towers can **wade** out. For a short time the walls give way and the player can steer slowly. Before issue #101, jumping to another place during a wade let the player roll through a completely different building. There was also a separate first-frame shove when a large durian arrived on low roofs.

## Reproduce the two failures

Use the disk tiles and 90 Hz steps in `world.ts`. Positions are in map metres.

1. Start at (−2908, 272.81), yaw −2.3632 radians, diameter 53.99 m and 14.02 m of banked growth. Hold forward for about 7.02 seconds until the durian is wading. Its diameter is now 64.35 m.
2. Call `map.jump(-2828, 305, true)`. Face π radians and hold forward for three seconds. The destination is just south of The Regency at Tiong Bahru, building b57284, 106.5 m tall.
3. On the original build the durian continued wading and ended at z = 339.43 inside the tower. Resetting the wade alone fixes sustained penetration, but starting the landing at zero roof height still causes a jump on the first step.
4. To isolate that shove on the original build, replace the wade with a fresh `new Squeeze()` immediately after travel. The durian started below its support on b57270. Shifts from climbing that block and b57244 and b57252 pushed it from (−2828, 305) to (−2821.58, 339.43) in 1/90 s. The next step began 2.46 m inside the tower’s collision box. That is 34.43 m of positive z travel before correction, even with a fresh collision state.

With the integrated fix the landing is still at (−2828, 305), supported at 17.85 m. Over three seconds the largest single step is 0.129 m. The surveyed outline stays at least 2.448 m clear. The simpler box used above 58 m can touch the growing radius by 0.009 m between substeps. Both the direct call and the HUD route finish at (−2828, 303.02). Without a jump, continuous input still carries the durian 178.1 m in eight seconds after one 4.43 s wade.

## Rules

- A successful `IslandMap.jump` clears the pin timer, release timer, eased pushes, wall normals and steering cue before returning, even if the coordinates are unchanged. Loading happens first, so a failed request leaves the original contacts alone.
- `Ticket` checks whether consecutive street steps are continuous in elapsed play time and position. A gap over 1 μs or a displacement over half a diameter invalidates the previous wade. Contacts gathered on the new step can still start a new pin. A normal pause advances neither clock nor position.
- At diameters of 10 m and above, `settleLanding` checks nearby static building surfaces. It uses the normal polygon or rotated box, podium and tower outlines, the ordinary unboosted climb threshold and the existing sphere support curve. Collected buildings and buildings small enough to pick up are skipped. The check never runs a physics step, awards an item, consumes banked growth or advances time.
- A horizontal correction is allowed only when the whole collision disc is buried in one unmountable footprint. The solver can take up to eight passes and move at most two diameters or 100 m, whichever is less. It accepts a position only if clear of all tested solid walls. Partial intersections and impossible corrections retain the requested coordinates. Normal movement handles them.
- Existing small-fruit arrival rules still handle roads, addresses, flat openings and sheltered paths. Watch starts use the calibrated ground plane via `fixedStart`. Changi, the port, trials, cable rides and sea play have separate placement rules. Saved rolls restore their existing state. Cable rides normally start on a new page, and wire placement also clears a carried wade before launch.

This landing check covers mapped buildings. It does not search for a gap among vehicles or other moving items. If the full footprint has not streamed yet, placement uses the same box fallback as gameplay.

## Tests

Run these locally from the project root. The integrated tree already contains the changes from `integrate.patch`.

```sh
node --import tsx tools/swarm/coat-check/test.ts
node --import tsx tools/swarm/street-stalls/test.ts
node --import tsx travel-test.ts
node --import tsx cable-test.ts
node --import tsx tools/swarm/mrt-snake/test.ts
node --import tsx tools/swarm/rail-resume/test.ts
node --import tsx tools/swarm/parallel-save/test.ts
```

The first command checks an hour of simulated mixed-rate steps, a three-wall model, all 16 steering headings, the Kim Tian route through both `Hud.jump` and `IslandMap.jump`, zero-distance travel, fully buried and partial starts, removed blocks, replay height and cable launches. The HUD test supplies a minimal button panel and camera callback. It uses the real map, movement and collision routines.

For the menu and save flows use `node --import tsx ui-test.ts MODE` with `roads`, `cruise`, `controls`, `faber`, `sentosa`, `train`, `replay`, `trial`, `restore`, `airport`, `port`, `streetBoard` or `nightVisit`. These run in the local UI harness. The supplementary `headings.ts` and `wander.ts` print per-route measurements.
