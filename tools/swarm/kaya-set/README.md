# Kaya set

Kaya toast, curry puff, the kopitiam plate, kopi peng and golden kopi, redrawn to read at 60 cm. Base `72a340aee4ffc42cc30f81b549a27c3d0de8803b`. Art only: names, sizes, positions, scores and saves are untouched, and there is no new mode, texture, download or dependency.

![The aisle before and after](evidence/aisle.webp)

## Apply and check

```sh
npm ci
git apply --check tools/swarm/kaya-set/integrate.patch
git apply tools/swarm/kaya-set/integrate.patch
npm run build
node --import tsx tools/swarm/kaya-set/test.ts
npm run badges   # redraws the collection thumbnails from the new models
```

The patch touches `src/props.ts`, `src/kopitiam.ts` and `src/snacks.ts`, and removes the models it replaces. `npm run badges` rewrites `public/finds.webp`, a shared binary, so run it once after all model branches are in. Until then the pickup ticker and collection show the old pictures, such as a paper cup for kopi peng.

## How to play

Open `/?pace=free` with a fresh roll. Kopi peng sits just left of the start. Hold W and veer left for kaya toast, then right for the curry puff behind the red stool. Golden kopi is about six metres ahead, slightly left; it still gives six seconds of snack power. The same models appear on tables, stall counters, the durian and in the collection.

## What changed

- Toast is three thin fingers stacked on a jade-rimmed plate. Kaya and butter are thicker than life and stand proud of the bread.
- The puff is a crimped half-moon with one corner torn off, showing potato, carrot and egg. Flakes stay close to the tear so they don't hover on the husk.
- Kopi peng is a handled glass, pale with condensed milk at the base and black at the top. The layers are solid colour, so there is no transparency to sort.
- Golden kopi is a stout porcelain cup, saucer and spoon with a peony. It was a lidded takeaway cup.
- One plate profile serves toast, chicken rice, chwee kueh and nasi lemak, near and far. Far plates used to be plain white or green slabs.

![Models near and far](evidence/models.webp)

## Phone budget

| Triangles | Base near | Now near | Base far | Now far |
|---|---:|---:|---:|---:|
| Kaya toast | 804 | 825 | 104 | 170 |
| Curry puff | 538 | 466 | 36 | 110 |
| Kopi peng | 512 | 516 | 72 | 122 |
| Golden kopi | 664 | 614 | 58 | 126 |
| Four together | 2,518 | 2,421 | 270 | 528 |

The three other plated dishes lose 104 triangles near and gain 36–42 far. `test.ts` enforces ceilings per model and caps the near total at the base figure. Each kind keeps one cached geometry and one instanced draw.

`play.ts` runs the same nine seconds of steering on both commits: 844 × 390, 30 Hz, Lite renderer, Node 26.15 on a Linux orb. Two runs each, in ms (p50 / p95). These are not phone frame rates.

| Measure | Base | With patch |
|---|---:|---:|
| Update | 0.22–0.23 / 0.61–1.01 | 0.23 / 0.58–0.73 |
| View | 1.48–1.68 / 4.9–7.2 | 1.44–1.48 / 5.3–5.5 |
| Raster (24 frames) | 59 / 129–171 | 58–60 / 121–123 |
| Most triangles in a frame | 211,375 | 211,798 |
| Most draw calls | 537 | 540 |

The largest increase in any sampled frame is 1,611 triangles, under 1%. Map bytes are equal. Both runs collect the same 46 items in the same order, score 4,380 and finish at the same diameter.

## Evidence

![The same roll before and after](evidence/roll.webp)

![The built game in WebGL](evidence/webgl.webp)

Real play from the ordinary market start. To repeat it, copy `play.ts`, `still.ts` and `sheet.ts` to the same path in a checkout of the base:

```sh
node --import tsx tools/swarm/kaya-set/play.ts /tmp/roll 2
node --import tsx tools/swarm/kaya-set/still.ts /tmp/aisle.png
node --import tsx tools/swarm/kaya-set/sheet.ts /tmp/models.png
```

`test.ts` draws the toast at 60 × 60 and counts each layer from eight sides. The fewest visible pixels rose from 34 to 98 for kaya, 38 to 161 for butter and 227 to 422 for crust. It also checks open handles, matching near and far outlines, footprint, floor contact, shared geometry, and collecting all four at 20, 30 and 60 Hz.

## Limits

- Not tested on a physical phone or a hardware GPU. The built game ran in Chromium with software WebGL 2 at 844 × 390: a keyboard roll collected four items, including kopi peng, with no page errors. The other frames and all timings use the Lite renderer.
- `npm run test-counter` and `tools/swarm/keepsakes/test.ts` fail the same way on the base without this patch.
- The haul solver reads pickup shapes for ground contact, so a loaded durian can settle a few millimetres differently.

## Sources

Read for facts on 31 December 2026. Nothing was copied; every shape and colour here is original code. Rights stay with the publishers.

- [Roots, Singapore's Hawker Culture](https://www.roots.gov.sg/stories-landing/stories/hawker-culture): stout porcelain cup ears, floral motifs, saucer and spoon.
- [Roots, Traditional Breakfast of Kaya and Kopi](https://www.roots.gov.sg/en/ich-landing/ich/traditional-breakfast-of-kaya-and-kopi): charcoal toast without crusts, green pandan kaya, glass cups replacing ceramic.
- [NLB Infopedia, Ya Kun](https://www.nlb.gov.sg/main/article-detail?cmsuuid=e06d326b-4870-4146-9aa8-5841439eb7ef): thin brown toast with kaya and butter between.
- [NLB Infopedia, Curry puff](https://www.nlb.gov.sg/main/article-detail?cmsuuid=ad533f77-3a8b-4802-ae69-2be213a452d0): semi-circular crimped pastry with curried potato and egg.
