# Tiny pickups by Tiong Bahru Market

Base: `6573e745b65608715e59be828a6e17ba9488f1fe`. The [#76 city-ride review](https://ampcode.com/threads/T-01a2cbdb-a25c-72a7-8dbb-24fc37d0dbb7) logged this on `9ebfe4c`: fresh Countdown, boost out of the market towards Tiong Poh Road, then turn past the overpass. During a D + Shift hold at 64.39675 s, the 9.6421567 m durian took `edge7022/21/21` with no full or coarse mesh. The review recorded hold durations and sampled player positions, not a replay. This patch reuses the shipped road data and original pickup art; it adds no assets.

## Exact offline repro

Run `node --import tsx tools/swarm/tiny-can/test.ts` from the unintegrated branch. The test generates the real five-item cluster from `public/map/life.bin` (road 7022, cluster 21). The can sits at x −2426.196096, z 113.768802 with yaw 1.799612 rad. Set the outdoor Countdown durian to 9.6421567 m at x −2420.673793, z 109.467154 (7 m out along the review's sampled direction). The real prop rebuild emits zero cluster instances. At x −2421.304913, z 109.958771 (6.2 m out), stock `Game.contact` takes the can. At that size the renderer rejects props below 0.192843 m, including the 0.13 m can, before LOD or frustum culling. The stock can is present at diameter 6.49 m and absent at 6.51 m, on either side of the 6.5 m cutoff.

## Patch and evidence

`integrate.patch` only changes `IslandMap.updateProps`. During ordinary outdoor rolls within 300 m of the market start and below 14 m diameter, nearby grounded static pickups under 0.2 m can use their existing coarse batch below the cutoff. The exception is bounded to `max(12 m, 2 × diameter)` along each horizontal axis. A render-only size floor (5% of diameter) gives the pickup an on-screen silhouette and retains its ground pivot and authored yaw. Actor data, physics, pickup rules, HUD, and other modes are unchanged. Distance checks and `VisibleRows` frustum culling still run.

| Offline sample | Stock | Patched |
| --- | ---: | ---: |
| Reported cluster: instances / batches / triangles | 0 / 0 / 0 | 5 / 4 / 166 |
| Can pixels in the 720 × 480 Lite fixture, forward / reverse | 0 / 0 | 15 / 15 |
| 83 streamed street items: instances / batches / triangles before frustum | 24 / 12 / 13,000 | 30 / 16 / 13,190 |
| Warm CPU prop rebuild median / p95 ranges (two orb runs, 101 samples each) | 0.021–0.049 / 0.084–0.095 ms | 0.023–0.061 / 0.073–0.093 ms |

The test exercises unchanged pickup contact, both view directions, offscreen culling and return, taken-item removal, and distance, diameter and mode controls. `--baseline` intentionally fails the can-instance assertion. An optional output directory writes 8× crops of the actual Lite fixture. No browser, network, or server runs in the test. The fixture uses flat pavement and controlled cameras; it does not measure street occlusion, WebGL, device readability, or full-frame performance. Tiny items can pop at the range boundary. Rebuild times varied between runs and do not establish a speedup or slowdown.
