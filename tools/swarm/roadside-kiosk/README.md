# Roadside kiosk

The game's existing ice cream cart becomes a Singapore ice cream uncle's motorcycle: an ice box bolted to a small teal bike, under a pink and cream striped parasol. It carries rainbow bread, a half-sliced ice cream block, a tin of wafers and a brass bell. **Only the geometry of prop 48 changes.** Its name, 2.24 m size, two positions, contact box, saves and score stay the same.

![Before on the left, after on the right, from the same steering](evidence/before-after.webp)

## Play

Base `72a340aee4ffc42cc30f81b549a27c3d0de8803b`. From the repository root on this branch:

```sh
npm ci
git apply --check tools/swarm/roadside-kiosk/integrate.patch
git apply tools/swarm/roadside-kiosk/integrate.patch
node --import tsx tools/swarm/roadside-kiosk/test.ts
npm run local
```

- `/?at=1.2853287,103.8323579&heading=315&d=0.8` shows the cart beside Lim Liak Street, Tiong Bahru. Hold W to roll past.
- `/?at=1.2867477,103.8594417&heading=205&d=0.8` shows the cart by the palms at Bayfront.
- `/?at=1.2852656,103.8323393&heading=340&d=9.1` starts large enough to take it. Hold W. It needs an 8.96 m durian, as before.

The patch edits `src/estate.ts` (near model) and `src/props.ts` (distant model). It also applied, type-checked and passed `test.ts` on `origin/main` at `846542f`. After integrating, run `npm run badges` so the collection thumbnail stops showing the old cart.

## Where it stands

The game has two of these carts and this branch adds none. `test.ts` scans every source that could place one, then checks each drawn vertex, parasol included, against the surveyed LTA road polygons and the building outlines. Neither cart touches either.

| Cart | Place | Nearest road edge |
| --- | --- | ---: |
| `estate6` | Lim Liak Street, 0.9 m from the mapped footpath line | 5.6 m |
| `quay/ice` | Bayfront promenade | 5.6 m |

The new model stays inside the old model's bounding box. Below the parasol, no part extends more than 13 cm past the existing contact box, about as far as the old wheels did. `test.ts` also rolls into both carts from seven directions at 0.9 and 2.4 m, at 20, 30 and 60 Hz: the durian stops at the cart, then reverses away. At 9.1 m it takes the cart at all three rates.

`play.ts` ran five routes with and without the patch. Paths, pickups and draw calls matched exactly.

## Phone budget

| | Old | Budget | New |
| --- | ---: | ---: | ---: |
| Triangles within 40 m | 2,040 | 3,600 | 3,561 |
| Triangles beyond 40 m | 2,040 | 500 | 492 |
| Extra draw calls | | 0 | 0 |
| Textures, materials and downloads | | 0 | 0 |

The two carts are 3 km apart, so at most one stands near the player. A collected cart keeps the near model on the husk. **No physical phone or hardware GPU was tested.** Chromium at 390 × 844 drew both places through software WebGL 2 with no page errors.

![Phone-sized WebGL views of both carts](evidence/phone-webgl.webp)
![The model from the customer's side, the road side, the counter and at a distance](evidence/model.webp)

`render.ts <folder>` redraws the model views and `play.ts <folder>` redraws the play frames.

## Known failure at the base

`npm run test-mechanics` fails at `mechanics-test.ts:150` with and without this patch.

## Sources

Read on 31 December 2026 for facts only. No images or text were copied.

- [Singapura Seasons, Ice-cream](https://www.singapuraseasons.com/icecream): motorcycles replaced trishaws, and one seller's side box measures 60 × 100 × 70 cm. The model's box is 100 × 56 × 61 cm.
- [National Archives of Singapore, Icy Treats](http://www.nas.gov.sg/archivesonline/trades_foodbeverage2): the trade and its history.
- [The Pride, Life of an ice-cream uncle](https://pride.kindness.sg/life-of-ice-cream-uncle): the bell, the sidecar and rainbow bread.

The design, colours and food pictures are original. It has no lettering or brand, and does not copy the liveries described in those articles. Roads and buildings come from the game's existing layers, credited in [CREDITS.txt](../../../public/map/CREDITS.txt). Map © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0.
