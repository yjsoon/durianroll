# Mural Walls

Three original paintings reward a short detour in the regular roll. There is no quest, pickup, marker, prompt, new mode or save state. The designs are fictional; the game walls and their nearby streets are map-anchored.

## Roll past the paintings

Apply `integrate.patch` from the repo root and start the game normally. Roll with WASD, arrow keys or the usual touch controls. Slow down at the turn-ins and drag to look along the wall. The query strings below use the existing share-location feature; append one to the game URL for an easy starting view without changing your main roll.

| Painting | Where to look | Start query |
| --- | --- | --- |
| **Kopi Chorus** | At the Yong Siak Street end of Chay Yan Street in Tiong Bahru, look into the open turn-in beside the Yong Siak shophouses. The northwest-facing end wall sits beyond the storefront, south of Block 78 and by the row that includes Plain Vanilla. | `?at=1.2821775,103.8303745&heading=81.09&d=0.76` |
| **Kueh Parade** | In Chinatown, turn into the narrow lane north of Smith Street, east of Chinatown Complex. Look at the broad northwest-facing wall on the right as you enter from Smith Street. | `?at=1.2823592,103.8442156&heading=77.35&d=0.76` |
| **Lantern Cat** | Follow the back lane behind the Sago Street row, between Smith Street and Sago Street, near the Chinatown Visitor Centre and northwest of the Buddha Tooth Relic Temple. Look south into the bend for the smaller northeast-facing wall. | `?at=1.2821214,103.8439551&heading=157.20&d=0.76` |

## How the walls were checked

- Tiong Bahru uses building `57270`, edge 3 in `-2_0`; Chinatown uses `67674`, edge 4, and `67691`, edge 2, in `-1_0`. The edges have no furnished elevation in `rows.bin`. The test pins both endpoints, checks that the normal points toward the playable approach, and checks the neighbouring footprints and mapped Chinatown lanes. The screenshots follow an actual roll into each view. The Tiong Bahru wall faces the open turn-in, not the main carriageway.
- Footprints, street names and lane positions come from the game’s [OpenStreetMap-derived data](../../../public/DATA_LICENSES.md#map-database), © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. The National Heritage Board’s [Horse-Shoe Block entry](https://www.roots.gov.sg/places/places-landing/Places/landmarks/tiong-bahru-heritage-trail/the-horse-shoe-block) and [trail booklet](https://www.roots.gov.sg/-/media/Roots/Files/tiong-bahru-heritage-trail/tiong-bahru_pdf_roots.pdf) corroborate Block 78 and its Chay Yan Street approach. The [Chinatown walking trail](https://chinatown.sg/walking-trail) and [NLB’s Chinatown Complex entry](https://www.nlb.gov.sg/main/article-detail?cmsuuid=ed1f5021-0acb-47b1-b1f7-b6350d29c155) corroborate the complex, Sago Street and temple. These sources locate landmarks; they do not certify real-world access or that the walls are blank outside the game.
- All illustration shapes and stipple are generated in Canvas from original code. No photo, font, logo, texture pack or existing mural was imported.

## Phone budget and evidence

The close building mesh owns the paint. The mural goes away when its wall streams out or is collected. Budget: **1 opaque draw and 10 triangles per visible mural**, at most 3 draws and 30 triangles total. Three lazy 512 × 256 RGBA8 canvases use 1.5 MiB for base pixels; complete GPU mip chains use at most 2 MiB total. There are no art downloads, extra shadow-caster passes, per-frame mural updates or new collision checks. This is a resource budget, not an FPS promise on a physical phone.

| Matched 30 Hz Lite play | Before | After |
| --- | --- | --- |
| Kopi Chorus | [Blank wall](evidence/kopi-before.jpg) | [Painted wall](evidence/kopi-after.jpg) |
| Kueh Parade | [Blank wall](evidence/kueh-before.jpg) | [Painted wall](evidence/kueh-after.jpg) |
| Lantern Cat | [Blank wall](evidence/moon-before.jpg) | [Painted wall](evidence/moon-after.jpg) |

Run the offline geometry and resource checks, then capture both sides of the integration on a clean checkout of this branch:

```sh
node --import tsx tools/swarm/mural-walls/test.ts
node --import tsx tools/swarm/mural-walls/test.ts --before .amp/in/orb-backup/mural-evidence
git apply tools/swarm/mural-walls/integrate.patch
node --import tsx tools/swarm/mural-walls/test.ts --after .amp/in/orb-backup/mural-evidence
git apply -R tools/swarm/mural-walls/integrate.patch
```

The paired test compares the roll trajectories, inputs, pickups and map bytes. It also checks that each captured close view submits one extra draw and ten extra triangles. The captures and route metrics are in [`evidence/`](evidence/).
