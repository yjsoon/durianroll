# Pit Pavilion

The Singapore F1 Pit Building at night, for the Marina Bay race. Four stepped roofs shelter two terraces and 36 garages. The tall sea-green shell, winners' terrace and braced sky deck stand at the final-corner end.

![Night view in WebGL](night.webp)

[Close view of the garages](garages.webp) · [The same night view in LiteRenderer](night-lite.webp)

## Use

```ts
import { paddock } from './swarm/pit-pavilion'

const near = paddock()
const far = paddock(true)
```

Each call builds a new `THREE.Group`, 24 × 15 × 320 m, centred on x and z with the ground at y = 0. The front faces +X. Cars drive towards −Z with the building on their left, so they pass the sky deck (+Z end) first. The group sets no position, yaw or scale. Everything stays inside the box, including the pit tools and light on the ground, which reach x = 12. The track, pit-lane surface and stands belong to the parent.

Both versions share the same outline, bay order and board colours, so they can be swapped by distance. Around 250 m is a reasonable first try. Dispose the geometries when removing a group, but keep the materials, which all copies share.

The near structure casts shadows and the far one does not. Set `castShadow = false` on `Pit building structure` if the race has no shadow pass. The lamps are unlit materials with tone mapping off. They do follow scene fog.

No scene hook is included. `integrate.patch` only adds an `npm run test-pit-pavilion` script.

## Check

From the repository root, after `npm ci`:

```sh
node --import tsx tools/swarm/pit-pavilion/test.ts [folder for Lite frames]
npx vite --port 5199
tools/swarm/pit-pavilion/shoot.sh http://localhost:5199 [output folder]
```

The test checks the bounding box, budget, all 36 openings and their boards in both versions, the reading direction of the numbers, and seven Lite views of each version. `shoot.sh` needs `agent-browser` and captures the same views in WebGL. The preview uses a hemisphere light and one blue-white directional light. Its dark ground is not part of the model.

LiteRenderer ignores scene lights and uses its own daytime sun, so unlit walls look paler there. The Lite captures set a navy `backdrop` and move the renderer's fixed pale-blue fog out of range. The race needs to do the same.

## Phone budget

| | Draws | Triangles | Geometry | Limit in the test |
| --- | ---: | ---: | ---: | --- |
| Near | 3 | 22,990 | 1,596 KiB | 24,000 triangles, 2,200 KiB |
| Far | 2 | 1,542 | 104 KiB | 1,800 triangles, 130 KiB |

There are no textures, lights, sprites, animations or downloads. If shadows are on, the near structure adds one shadow draw. The translucent layer is 276 triangles in one pass without depth writes. These are workload counts. Frame time on a physical phone has not been measured.

## Sources

Photographs were used only as visual references. None is included or traced.

| Fact or feature | Source |
| --- | --- |
| Three storeys, 6 m column grid, ground-floor halls, upper-floor suites, sky deck and porch | [Singapore Tourism Board rental guide, January 2026](https://isomer-user-content.by.gov.sg/1/4b9ba3cb-4a16-4017-b673-a13a86e8727a/F1%20Pit%20Building%20Rental%20Info%20Kit%20-%20Effective%20April%202026.pdf) |
| 36 garages for 12 teams, about 350 m long | [Fosroc project notes](http://www.fosroc.com/case-studies/singapore-f1-grand-prix), [National Library Board](https://www.nlb.gov.sg/main/article-detail?cmsuuid=1abeafea-77bc-4efa-ac84-865a08814645) |
| 1,396 rooftop solar panels, added in 2023 | [Singapore GP, Annex A](http://singaporegp.sg/media/2023/press-release/20230609/Annex_A.pdf) |
| Curled shells, white rims, raked glass, deck bracing | [2019 trackside photograph](https://commons.wikimedia.org/wiki/File:Singapore_(SG),_Marina_Bay_Street_Circuit,_F1_Pit_Building_--_2019_--_4478.jpg), Dietmar Rabich, CC BY-SA 4.0 |
| Rear walkways, planted stair towers, roof plant | [2008 photograph from above](https://commons.wikimedia.org/wiki/File:Singapore_F1_-_Pit_building.jpg), Christopher Ong, CC BY 2.0 |
| Roof lettering in red and blue lamps | [2012 race-night photograph](https://commons.wikimedia.org/wiki/File:Singapore_GP_Pit_Building_-_panoramio.jpg), Ong Chi Hang, CC BY-SA 3.0 |

### Where the model departs from the building

- The real building is about 350 m long. The brief sets 320 m, 24 m and 15 m, so proportions and heights are estimates fitted to that box.
- The even split of nine garages under each of four roofs is a simplification. The photographs also show doors beneath the head block.
- The rear lift tower stands closer than in the photographs to stay inside the footprint.
- The 2012 roof lamps and 2023 solar panels appear together, and there are 84 solar tiles instead of 1,396 panels.
- Crew colours, tools, guests and the winners' backdrop are invented. No team, sponsor or event branding is used.
