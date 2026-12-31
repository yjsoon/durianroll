# Smooth River

Swarm #110 follows [river-lanterns #93](../river-lanterns/README.md), commit `ece5832baa8fed4cba38dc59dfd95b55509e0dd2`, already on the requested `393f45c` main base. The compact silhouettes, cables and light bands are original geometry on the same mapped Boat Quay and Clarke Quay frontages. No new assets or dependencies.

Apply `git apply tools/swarm/smooth-river/integrate.patch` to opt in. The patch changes only the night lantern hook after `map.cover()`. WebGL keeps the original 3D lanterns and sightline. Lite draws the simplified swags, amber washes and awning lights in one depth-tested batch. It omits separate lit shells over the existing hanging awning fixtures.

Lite fades from full at 50 m to zero at 74 m from each host centre, before ordinary detail promotion. It culls the strings and awnings against the camera before packing. A hidden, taken or unloaded host and a folded or hidden awning still lose their lights immediately. The layer keeps one scene object instead of three, reuses its batch storage, and updates only colour when membership and heights stay put during a fade.

## Measured on Lite

Same 12-second night roll along Boat Quay as #93: 30 Hz simulation, one raster per second at a nominal 960 × 540, using the real map and software `LiteRenderer` in Node on the Linux orb. The legacy and compact rolls matched poses and pickups.

| Measurement | Legacy | Compact |
| --- | ---: | ---: |
| Peak lantern triangles submitted per sampled frame | 16,984 | 868 |
| Lantern draws across 12 samples | 24 | 12 |
| Sum of lantern mesh time across 12 samples | 50.32–59.03 ms | 8.87–9.51 ms |
| Whole-frame raster median | 77.53–78.31 ms | 75.55–78.08 ms |
| First visible update, median of eight fresh layers at Boat Quay | 13.61–16.99 ms | 3.47–4.88 ms |

Ranges cover two runs of the comparison. Mesh time covers the actual Lite projection and raster work for those draws. Whole-frame timing did not improve consistently and is sensitive to renderer warm-up. The 16,984 peak is for this roll, not the 18,872 maximum #93 found across ten stops.

## Verification

Run `node --import tsx tools/swarm/smooth-river/test.ts` offline. It tests the matched roll, frustum and distance culling, reversible fade, idle buffer reuse, awning folds, hidden/collected/evicted hosts, disposal, both quays, and a district without lanterns. With the patch applied it also verifies the night-to-day switch in `View.draw()`. An optional output directory emits Lite stills of the row, its awnings, the view from across the river and Clarke Quay. These were inspected. Lite is quieter at long range and less rounded close up. No phone or WebGL runtime was tested.
