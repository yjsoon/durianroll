# Market paving edge

Swarm #106 follows #81 (`tools/swarm/pavement`) on `393f45c672927f6fa18b41a82d8a9c506a6693f1`. The patch and regression test are original; the test uses the checked-in market mesh and road data.

`road()` in `src/market.ts` places each market-side paving box at `z - w / 2` with depth `w = 7.65 + z`, so its back edge is always local `r = -7.65 m`. The game bounds only that side of `floorAt`. The original [integration patch](integrate.patch) is archived here. The street-side and parking-bay cutouts keep their existing approximations. Opposite pavement, planter, indoor floors, explicit overrides, and moving road vehicles keep their existing rules. The patch adds one scalar comparison to the narrow frontage branch, with no allocation or new draw work; no timing benchmark was run.

| Isolated check | Before | After |
| --- | --- | --- |
| 1 cm inside / outside the mesh edge, four positions along the market | 94 / 94 mm | 94 / 39 mm |
| Parked car, decoration and prop off the frontage | 94 mm | 39 mm |
| Off-frontage walker | 94 mm | 86 mm (normal walker floor) |
| Lim Chu Kang Lane 8 cat, 601 poses over 60 seconds | 55 mm max floor step | 0 mm |
| Authored opening stock | 15 estate props at 94 mm | Those 15 at 39 mm; the other 554 unchanged |

Run `npm run test-market-edge`. The test compares the integrated `floorAt` with the previous unbounded pavement formula. It raycasts the paving mesh, checks stock placements and advances the Lim Chu Kang cat through 601 poses from `life.bin`. No browser, network or server is needed.

The original branch also passed type checking and a 64-seed market ramp test. A close-up in the CPU renderer confirmed the cat moves down against a flat floor proxy while the market cat stays put. The branch did not include a browser, WebGL, device or full-island visual pass. If the market mesh moves, keep the floor cutoff in sync.
