# Rider size

Swarm #107 follows up on review #98, based on `393f45c672927f6fa18b41a82d8a9c506a6693f1`. Apply [integrate.patch](integrate.patch) from the repository root to wire in the original, code-only change. No art, catalogue data, dependencies, or save format change.

Carried animals get a uniform scale proportional to the square root of their catalogue length. This exaggerates small animals relative to literal scale while preserving size differences. A shared diameter curve leaves even the ghost crab above 0.082 shell units at large diameters. The catch starts at world-item scale and blends toward the new carry size. The original scale still reserves the seat and stays in saves; placement, eviction, pose geometry, and the ground solver do not change. Settled scaling adds no allocations, geometry scans, cache entries, or draw calls. No device frame-time benchmark was run.

| Animal | Shell scale at d = 7.2, before → after | Model length after, over 36 poses (shell units) | Best visible pixels, before → after |
| --- | ---: | ---: | ---: |
| Myna | 0.246 → 0.125 | 0.126–0.129 | 460 → 118 |
| Pigeon | 0.246 → 0.146 | 0.135–0.139 | 1,354 → 451 |
| Corgi | 0.246 → 0.209 | 0.206–0.213 | 822 → 576 |
| Otter | 0.246 → 0.231 | 0.284–0.305 | 723 → 636 |

The base myna measured 0.249–0.256 shell units versus the corgi’s 0.243–0.251. The offline Lite renderer found visible pixels for all 15 passengers and the stool control over 18 views of the same packed shell; the smallest best-view count fell from 205 to 33 px. All tested animal vertices stayed at least 0.532 diameters from the centre before and after, and the worst passenger ground gap was zero within floating-point tolerance over 36 orientations on level and sloped ground. Occlusion by spikes, neighbours, and the far side still varies by angle; the pixel counts cover this fixture, not every pile or zoom. WebGL and on-device legibility were not tested.

```sh
node --import tsx tools/swarm/rider-size/test.ts
node --import tsx tools/swarm/rider-size/test.ts --load
git apply --check tools/swarm/rider-size/integrate.patch
```

The test applies the patch to scratch copies, leaving shared files untouched. It compares the 18 carry and 18 gesture poses, checks old saved allocations and both catch paths, and measures pixels by hiding each front-facing passenger in the same frame. `--load` also runs the integrated rolling and ramp regression. Add `--capture=<png path>` to save two matched Lite comparisons without a browser, network, or server.
