# The macaque has my lunch

Use Node 24 at `b31313fdf417ad17cd405dda7c35424e714dd0e5` plus this branch. In a clean checkout of the branch:

```sh
git apply --check tools/swarm/wild-encounters/integrate.patch
git apply tools/swarm/wild-encounters/integrate.patch
npm ci
npm run build
node --import tsx tools/swarm/wild-encounters/test.ts .amp/in/orb-backup/wild
node --import tsx tools/swarm/wild-encounters/bench.ts
npm run local
```

* `/?walk=macritchie`: watch the right fork for four seconds, then hold forward to scoop the dropped durian and complete the ordinary three-macaque walk. Or rush ahead for the troop and reverse for the fruit. For a closer look use `/?at=1.3457912,103.8364971&heading=71.05&d=0.91` and look up.
* `/?at=1.2844375,103.8324725&heading=142.07&d=1.37`: approach the birds, reverse when they flush, then roll in after they settle. Or angle off-centre to intercept one. Waiting nearby no longer makes them flush repeatedly.
* `/?at=1.3591002,103.9324829&heading=8.59&d=0.65`: wait for the calico to leave its sun spot as the corgi passes. The first cut took about 21 seconds. Starting both walkers farther along their existing path brings the retreat into the first five seconds. The small durian can watch; the 3 m approach in `test.ts` can pick up both pets.

## Integration

`forest.ts` adds one local ID, `wild-encounters/windfall` (ordinary kind 6), beside `troop/4`. `stock.ts` pairs existing sp383/385 and sp384/386 on two short strips. `walks.ts` changes the hint only. No new global kind, save field, asset pack, clock or dependency.

`game.ts` binds streamed objects after replacing the item list. `Encounters.update` runs after traffic and before contact, using `streetTime`, the player's position/size and `taken`. The branch cycle carries, drops and retrieves the same item. The Tampines dog and walker share a patrol phase. Proximity triggers the cat and birds. Airborne contact includes vertical clearance and the normal four-times threshold. Pickups use the usual models and attachment path.

`map.ts` updates the windfall and ground shadow through the existing moving-prop slots. `actors.ts` draws `WildlifeArt` after actor culling. Both ends must be visible for the lead. Leaving releases local item references on refresh. The two pairs belong to permanent market stock. Up to four lazy meshes stay cached on the actor root, hidden away from their sites. No timers or listeners. [Sources and transforms](SOURCES.md).

## Replays and cost

Omit the output directory to skip PNGs. `test.ts` uses `play-route` at 20/30/60 Hz plus one isolated contact fixture. At 20 Hz compare `branch-50/63/82`, `pavement-1/21/92` and `block-1/125/1200`. Moving the cat toward the grass increased the closest pedestrian separation from 15 cm to 55 cm in the first minute. The booster leaves the fork and recovers the durian on the way back.

For extra headings, yaw ±0.32 radians from each forward start, boost 2.5 s and reverse 2.5 s. Longer round trips: 11 s each way at the block; 22 s each way from market `world(26.65,4.5)`, heading π/2 − theta, d=2.3. Run `npm test`, `npm run test-trips` and the `test-habitats`, `test-walks`, `test-riders`, `test-greenery` and `test-forest` scripts.

Same `bench.ts` before and after patch, 640 × 360 Lite, stationary MacRitchie at 30 Hz for 6 s. Node 24.24.0 on a Linux orb, two virtual Xeon 2.60 GHz CPUs, 3.8 GiB RAM. Cold means first game in process, warm means second, not a cleared OS cache. CPU wall times in ms, p50/p95 per frame. View excludes raster. These single pairs are noisy, especially the first raster; no hardware GPU or phone measurement.

| Run | Load | Update (150) | View (140) | Raster (12) |
| --- | ---: | ---: | ---: | ---: |
| Base cold | 2782 | .361/1.181 | .761/2.733 | 42.64/361.60 |
| Patched cold | 3097 | .441/.988 | .965/1.847 | 47.57/443.88 |
| Base warm | 1786 | .314/.625 | .829/2.030 | 46.90/87.78 |
| Patched warm | 2054 | .313/.492 | .845/1.557 | 45.57/91.91 |

At frame 45 Lite submitted 658 → 662 meshes and 134,007 → 135,361 triangles. Both read 12,318,445 compressed map bytes and showed eight diffuse textures. Added texture bytes: zero. On the boosted run the scene had 862 → 963 → 1009 total objects, 232 → 191 → 237 visible geometries and 8 → 4 → 8 visible textures at start, away and return, including normal pose caches and new cargo. At the close camera after 10 and 20 full drops: 926 → 938 objects, 224 → 223 visible geometries, seven textures, one windfall. Scene counts do not measure GPU allocation or heap retention.
