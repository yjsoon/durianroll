# Which block is mine?

Open `/?postal=521619`. Go straight through the green 619A (Shift + W), or follow the berry arrow left (Shift + A) until you face 619B, then drive through. Turn with E to check the number from the courtyard. Try `521620` from the other side: the arrow reverses. The same art works in an ordinary roll. There is no quest state or unlock.

## Integration

Base: `b31313fdf417ad17cd405dda7c35424e714dd0e5`. Use Node 24 and run from the root of the team branch:

```sh
git apply --check tools/swarm/block-stories/integrate.patch
git apply tools/swarm/block-stories/integrate.patch
npm ci
npm run build
node --import tsx tools/swarm/block-stories/test.ts --out=.amp/in/orb-backup/blocks
npm test && npm run test-trips
npm run test-housing && npm run test-flats && npm run test-decks -- --all && npm run test-tiong
npm run test-estates
for case in postal deck restore interrupted freeRoll; do node --import tsx ui-test.ts "$case" || exit 1; done
```

`src/swarm/block-stories/index.ts` has four stateless hooks. `main.ts` sets the initial tilt after postal arrival so the address clears the HUD. `hdb-art.ts` selects `precinct` colours from the existing Flat postal code; `roof-model.ts` uses the same roof colour at distance unless the map specifies one. At detail creation, `tiong-bahru.ts` adds `chayYan` to the two long elevations, or `hdb-art.ts` calls `landing` with the existing void-deck plan and gets the courtyard sign pose. Finally `block-plate.ts` paints `neighbourPlate` in the existing front panel for the four Tampines blocks. All solids and strips join the building batch. The map owns both meshes and disposes the shared front/back plate canvas texture with the detail. No new IDs, actors, timers, assets, saves, map requests or collision shapes.

## Replay

`test.ts` uses the postal entry poses (85 cm, tilt −0.14), then only controls. `--out` writes numbered 30 Hz Lite frames. Compare `hunt-1`, `-321`, `-390`, `-450` and `-720`: the old number alone gave no direction, the first coloured fin cut across the arrow, and the rear bracket faced inward. Raising the fin over the sign and turning the bracket out cleared both. The test now checks sightlines across both plates. A tree briefly hides B on the sideways approach. All three rates (20/30/60 Hz) exit B at 18.15–18.17 s with 31 pickups; straight through A takes 8.5 s at 30 Hz.

The eight street starts zoom out under load. Six decks are open; solid 79 and 80 stop the player before reversing at 8 s. `curve` crosses 78, `ramp` starts upstairs at the market and exits between 58 and 71. Those are separate starts, not a continuous route between estates. `giant` starts at 300 m outside pickup range and rolls into A and B at 303.35 and 303.44 m (thresholds 236 and 216 m). `front`, `back`, `five` and `roof` are isolated inspection views of the actual streamed meshes, not player frames: 34° lens, 114 m on either side, 17 m from the entrance at 14 m height, then 136 m up. Deck props live separately.

## Cost at Tampines

Run `node --import tsx tools/swarm/block-stories/test.ts --bench` before and after applying the patch. Node 24.24.0, Linux orb, 2 vCPUs (Intel Xeon 2.60 GHz), 3.8 GiB RAM. CPU Lite, 640 × 360, 12 s at 30 Hz, same camera and forward boost; both finish with 22 pickups at (9228.00, −8473.55). Cold means first world in a new process, warm means second world, not a flushed disk cache. Single pair of runs, not hardware GPU or phone timings.

| ms, p50 / p95 except load | Base cold | Patched cold | Base warm | Patched warm |
| --- | ---: | ---: | ---: | ---: |
| Load | 2257 | 2451 | 1506 | 1534 |
| Simulation (330) | 1.066 / 1.925 | 1.061 / 2.124 | 0.859 / 1.369 | 0.880 / 1.394 |
| View without raster (308) | 0.987 / 2.399 | 1.189 / 2.696 | 0.826 / 1.815 | 1.046 / 2.185 |
| Lite raster (25) | 44.44 / 80.85 | 47.85 / 79.01 | 42.87 / 61.60 | 47.00 / 62.45 |

25 captures: 10,941 Lite mesh submissions on each, 3,098,158 → 3,135,308 triangles (+1.20%). Both read 12,060,579 compressed map bytes. No added texture bytes: each dual plate reuses 512 × 400 RGBA (819,200 bytes before mipmaps). Both scenes go from 264 to 269 visible geometries and stay at 11 visible textures. Separate eviction check: 20 Tampines–Bedok round trips, 80 disposal events (two geometries, sign material and texture each time), zero resident while away, one on return, no clock drift.

## Sources and reconstruction

Checked 31 December 2026. Contains information from [HDB Property Information](https://data.gov.sg/datasets/d_17f5382f26140b1fdae0ba2ef6239d2f/view) and [URA Master Plan 2025 SDCP Conserved Building](https://data.gov.sg/datasets/d_a328030a7344573a34fd92808cb5713c/view), made available under the [Singapore Open Data Licence 1.0](https://data.gov.sg/open-data-licence). Matched HDB street and number to the bundled directory; checked `year_completed` and `max_floor_lvl`:

* Moh Guan Terrace 78 and Chay Yan Street 79/80: 1937, five storeys. URA TIONG BAHRU features 38930, 40948 and 37863 agree with the [conservation audit](../../../docs/tiong-bahru.md). The curved passage at 78 keeps its existing trim.
* Bedok North Street 4, 90/91: 1977, 14 storeys each.
* Tampines Street 61, 619/620: 2021, A 16 storeys and B 12. [GreenVerge directory](https://tribesg.com/hdb/tampines-greenverge) corroborates the cluster; [HDB Tampines design guide](https://www.hdb.gov.sg/-/media/about-us/our-role/plan-and-design-towns/town-design-guides/Tampines-Town-Design-Guide.pdf) provides town context. Reference only, no material reproduced.

Map © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Existing HDB Existing Building and map credits, matching and rebuild: [HDB.txt](../../../public/map/HDB.txt). No new derived dataset. `src/location.ts`: X = (longitude − 103.856) × 111291.6, Z = (1.285 − latitude) × 110574.6, Y up in metres. Flat yaw is outward from +Z. Arrows indicate in-game neighbours. Colours, fins, lights, laundry, flowers, portholes and plate locations are original illustrations, not surveyed features or real-world directions.
