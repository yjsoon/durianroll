# Shop Chope

Four existing Tiong Bahru market customers pause at the counters they already walk up to. They look up at the menu, indicate their order with their free hand and nod to the seller. The six through-walkers keep their old timing. The four shoppers still follow the same route, resume from the same point, and use the original contact and size rules. No dialogue, props, HUD, modes, or save changes.

## Play

Apply `git apply tools/swarm/shop-chope/integrate.patch`, run `npm run local`, and open a fresh ordinary market roll (`/?pace=free` gives you time to linger). Roll forward briefly, then let the fruit settle. Nudge **Q** or drag to look slightly left toward **Chwee Kueh**. The blue-shirted shopper arrives about six game seconds after the scene starts. Follow the same side of the aisle to see the three other counter stops. No input is needed to order; the shoppers do it themselves. Steady camera mode keeps the wait and turn but skips the hand and head animation.

![Before: the blue-shirted shopper has turned away](evidence/before.webp)
![After: the same shopper signals to the Chwee Kueh counter](evidence/after.webp)

[390 × 700 portrait frame](evidence/portrait.webp). Both wide stills are from frame 207 (6.9 s) of the same 30 Hz input replay. The before/after traces match on sampled player pose, pickups, points and stalls. Both pick up one Chope Tissue and finish without stalling.

## Check and replay

```sh
node --import tsx tools/swarm/shop-chope/test.ts
node --import tsx tools/swarm/shop-chope/play.ts .amp/in/orb-backup/shop-wide
node --import tsx tools/swarm/shop-chope/play.ts .amp/in/orb-backup/shop-portrait portrait
node --import tsx tools/swarm/shop-chope/play.ts '' portrait 20
node --import tsx tools/swarm/shop-chope/play.ts '' portrait 60
npm run test-ramp
npm run test-market
npm run test-menus
npm run build
```

For baseline evidence, run the same `play.ts` commands on the branch **before** applying the integration patch. The replay uses the normal `Game`, `View`, movement input and Lite renderer. The unit test checks the same spatial paths at aligned travel times, departure and second-lap waits, pickup just below and at the four-times-size threshold, and the standing pose in steady mode. A Chromium SwiftShader WebGL smoke check also exercised keyboard controls and pause/resume. No physical phone measurements.

## Phone budget

Target: no extra requests, materials, textures or triangles per customer; at most four extra instance batches in a render pass if every ordering customer splits from a gait batch. Cap retained CPU vertex/index buffers at 2 MiB. The 48 possible poses share colour and index buffers per outfit and total **1,376,004 B** of unique geometry buffers, before GPU copies and engine overhead. Poses bake lazily, only within 14 m; walking and cargo reuse the existing paths. No new per-frame work on outdoor routes.

One paired 390 × 700 Lite run on the Linux orb, 330 update samples, 284 non-raster view samples, 46 raster samples. Treat CPU timings as a smoke check, not a speedup or a phone frame-rate claim.

| Measure | Before | After |
| --- | ---: | ---: |
| Update p50 / p95 | 0.133 / 0.402 ms | 0.156 / 0.323 ms |
| Non-raster view p50 / p95 | 1.231 / 7.096 ms | 1.359 / 5.147 ms |
| Peak Lite submissions / input triangles | 363 / 157,022 | 363 / 157,022 |
| Visible textures at start and end | 17 | 17 |
| Compressed map reads | 10,253,544 B | 10,253,544 B |

## Sources

The feature reuses the game’s existing walker outfits, routes, and stocked counter layout. Counter positions come from the same bay order used by `src/hall.ts` and `src/market-boards.ts`. The venue is Tiong Bahru Market, 30 Seng Poh Road. [Map credits](../../../public/map/CREDITS.txt) trace its exterior to [OpenStreetMap relation 21297472](https://www.openstreetmap.org/relation/21297472) (ODbL 1.0) and its hawker-centre listing to [NEA’s register](https://data.gov.sg/datasets/d_68a42f09f350881996d83f9cd73ab02f/view) (Singapore Open Data Licence). The interior stall positions and the gestures are game interpretations. No new data, third-party assets, or licences.
