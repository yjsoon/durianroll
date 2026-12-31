# Shop life on the five-foot ways

Twenty-four recessed shophouse fronts around Tiong Bahru get glazed tiles, sunrise grilles, letterboxes and door tiles. Overhead, each has a striped awning with ferns, a pole of laundry, bamboo blinds or two birdcages. Neighbours always differ. They are part of the ordinary roll, with no new mode, HUD, pickup, save field or download.

![Before on the left, after on the right, from the same steering](evidence/before-after.webp)

## Play

Base `72a340aee4ffc42cc30f81b549a27c3d0de8803b`. From the repository root on this branch:

```sh
git apply --check tools/swarm/shop-life/integrate.patch
git apply tools/swarm/shop-life/integrate.patch
npm ci
npm run build
node --import tsx tools/swarm/shop-life/test.ts .amp/in/orb-backup/shop-life
node --import tsx tools/swarm/shop-life/bench.ts
npm run local
```

- `/?row=Yong+Siak+Street` rolls along ten fronts. Hold W, or push up on a phone. `/?row=Kim+Tian+Road` has five and `/?row=Outram+Road` has nine.
- `/?at=1.284872,103.829443&heading=270&d=2` faces the Kim Tian awnings from the road.
- Use `d=3` in that link and roll at the shop. The awning winds in before you touch it, then opens after you leave.

## Fit

Every piece takes its position from the building outline the game already uses. `test.ts` checks each vertex against the real walls, columns, roads and street furniture:

- Hanging pieces stop at 2.12 m or higher. The walk takes a durian up to 1.6 m.
- Wall pieces fit the gap that a round durian leaves beside the wall, at every size from 0.6 to 1.6 m. Trim may overlap the shell by up to 5 cm (4.8 cm measured).
- Every part touches a wall, column, beam or another part that does.
- Awnings end at least 0.81 m short of the carriageway. Shops 57273 and 60902 have under 0.8 m of kerb, so they have none.
- The same steering at 20, 30 and 60 Hz gives the same path and pickups with the fittings on or off, out and back, with no stalls. A 1.45 m durian also gets through all three streets.

Fittings disappear with a building that is collected or cut away for the camera. Laundry swings by up to 4.7 cm at the hem and stays still in steady mode.

## Phone budget

| | Budget | Measured |
| --- | ---: | ---: |
| Extra draw calls per street in view (plus one in the shadow pass) | 1 | 1 |
| Extra triangles | 8,000 | 5,399 at most |
| New textures and downloads | 0 | 0 |
| Geometry per street | 1.5 MB | 0.49 MB (Yong Siak) |

Level of detail uses the distance to the front plus 3.8 durian diameters, which is about how far back the camera sits. Under 30 m everything is drawn. From 30 to 80 m only awnings, cloth, blinds and cages remain, then nothing. A 3 m margin stops flicker at each limit. At the Yong Siak start that takes 4,683 triangles to 1,837 to 0. A change of level only rewrites the index list. The mesh is built once per street.

`bench.ts` alternates three runs with and three without, after a warm-up pair. Yong Siak Street, 10 s at 30 Hz, 360 × 640, portable CPU renderer, Linux orb, Node 26.15. Figures are means of each run's p50 / p95 in ms.

| | Without | With |
| --- | ---: | ---: |
| Simulation | 0.952 / 1.546 | 0.975 / 1.720 |
| View, no raster | 0.900 / 1.987 | 0.930 / 2.069 |
| Raster | 43.6 / 53.0 | 45.7 / 68.2 |
| Draw calls, triangles per frame | 317.7, 103,558 | 318.7, 108,213 |

The hook itself takes 0.031 / 0.063 ms a frame. Building a street costs one 9–10 ms step, the first time it comes within 110 m. **No physical phone or hardware GPU was tested.** Chromium at 390 × 844 rendered both links through WebGL 2 in software, with no console errors.

![Phone-sized WebGL views of Yong Siak Street and Kim Tian Road](evidence/phone-webgl.webp)
![A 3 m durian approaches and the awning winds in](evidence/awning.webp)

## Hooks

`map.ts` owns one `ShopLife` and updates it in `cover()`, after the view has chosen which buildings to hide. `view.ts` passes its meshes to the existing camera sightline. Those five added lines are the whole patch. `src/swarm/shop-life/index.ts` holds the shop list, level of detail and movement. `fittings.ts` holds the art.

## Sources

Checked 31 December 2026, for reference only. No images or text were copied.

- [URA, Understanding the Shophouse](https://www.ura.gov.sg/conservation/conservation-resources/understanding-the-shophouse): floor tile patterns repeated under the shop window.
- [URA guidelines for secondary settlements](https://www.ura.gov.sg/guidelines/conservation/secondary-settlement/), which cover Tiong Bahru: retractable awnings under the main beam.
- [Tiong Bahru Heritage Trail](https://www.roots.gov.sg/-/media/Roots/Files/tiong-bahru-heritage-trail/tiong-bahru-ht-booklet-updated19July2022.ashx), National Heritage Board: the bird corner and the five-foot ways.

Outlines, streets and the ground-floor recess come from the game's existing layers, credited in [ROWS.txt](../../../public/map/ROWS.txt) and [CREDITS.txt](../../../public/map/CREDITS.txt). Map © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. **The fittings are original illustrations.** They do not record what any real shop has, and the patterns, colours and positions are invented.
