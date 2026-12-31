# Expressway sign audit

Five gantry exit panels need wording changes. Keep all gantry positions, arrow directions, route IDs and driving paths as they are. The branch carries the copy helper and audit; [integrate.patch](integrate.patch) is the only proposed edit to the shared renderer.

| Directed approach | Exit | Before | Proposed | Evidence |
| --- | --- | --- | --- | --- |
| PIE (Changi) | 30 | PIE / Toh Guan Rd | Toh Guan Rd / Boon Lay Way | The ramp rejoins the same eastbound PIE. The exit record names both local destinations; OneMotoring also calls it the Toh Guan Rd exit. |
| PIE (Changi) | 18 | PIE / Onraet Rd | Onraet Rd | The ramp rejoins the same eastbound PIE; the only destination on the exit record is Onraet Rd. |
| AYE (Tuas) | 14 | AYE / Penjuru Rd | Penjuru Rd / Teban Gardens | The ramp meets the Penjuru Road street geometry and rejoins the same westbound AYE. Teban Gardens is the mapped junction name. |
| ECP (Changi) | 8B | ECP / Marine Vista | Marine Vista | The ramp meets the Marine Vista street geometry and rejoins the same eastbound ECP. |
| TPE (SLE) | 9 | Sengkang East Rd | Punggol Rd / Sengkang East Rd | LTA names Punggol Rd. At about 410 and 422 m, the traced ramp meets Punggol Rd endpoints within 0.15 m on the ground. Its game path continues to Sengkang East Rd at Punggol West Flyover. Exit 10 joins downstream of those vertices. |

The signs describe destinations at the interchange; Cruise continues to follow the single surveyed branch the game already picked. It does not gain new local turns. The separate unnumbered TPE slip about 84 m after Exit 9 keeps its existing Punggol Rd label and shares the downstream path. The audit does not invent a number for it or merge the two nodes. Official notices sometimes use different direction shorthand from this game: for example, LTA's **KPE (ECP)** corresponds to the southbound **KPE (MCE)** here, and LTA's **MCE (ECP)** corresponds to the eastbound **MCE (KPE)** here. These game labels identify the direct mainline continuations; they aren't claims about the exact wording on physical signs.

## Reproduce

From the repository root, using Node and the existing `tsx` loader:

```sh
node --import tsx tools/swarm/sign-audit/test.ts
node --import tsx tools/swarm/sign-audit/test.ts --inventory
git apply --check tools/swarm/sign-audit/integrate.patch
```

The audit uses checked-in files, Node built-ins and local geometry modules only. It needs no browser, server, network, credentials or other npm packages. The inventory lists both original and proposed destination lines before the renderer abbreviates them, plus the directed road, station, junction node, exit ref, arrow side and advance distance.

At base `9ebfe4cbace370018b53bbab89088683469afe3c`, the standalone audit checks **595 candidate panels**, including all **210 distinct exit nodes**, across 20 directional mainlines and four road-boundary approaches. Raw footbridges and rail geometry constrain those stations in the standalone test; `node --import tsx wayfinding-test.ts` checks the full placement with fitted bridges and ERP frames and finds **596 panels**, still one advance board for each of the same 210 exits. An independent 40 m cross-product test agrees with all 209 left arrows and the one right arrow, AYE (MCE) Exit 2C. The copy assertions check exactly five differences and preserve the other 205 exit labels. Government sources provide spot checks, not a complete photographic survey of all physical boards.

## Budget and sources

Zero new map data, artwork, textures or assets. The integration changes only destination selection when the existing panel is painted. It adds no per-frame work and changes no panel layout, traffic, routing, save format or public asset.

- `public/map/expressways.bin` and `public/map/life.bin` supply the directed and local street geometry. The expressway extract is from 26 December 2026, © OpenStreetMap contributors, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), via BBBike. See [EXPRESSWAYS.txt](../../../public/map/EXPRESSWAYS.txt) and [CREDITS.txt](../../../public/map/CREDITS.txt) for layer provenance and build instructions. The audit adds no repacked geometry.
- [LTA expressway guide](https://www.lta.gov.sg/content/ltagov/en/getting_around/driving_in_singapore/expressways.html) and [NLB's TPE entry](https://www.nlb.gov.sg/main/article-detail?cmsuuid=35c6445a-44eb-45d3-bfad-f67a64584c2c): route endpoints and the distinction between Punggol Road (9) and Punggol Way (10).
- [OneMotoring temporary closures](https://onemotoring.lta.gov.sg/content/onemotoring/home/driving/traffic_information/traffic_updates_and_road_closures.html?qcrw=A&type=crw), December 2026: the signed TPE (SLE) Exit 9 to Punggol Rd and the opposite approaches at ECP/KPE Exit 14. [OneMotoring roadworks](https://onemotoring.lta.gov.sg/content/onemotoring/home/driving/traffic_information/traffic_updates_and_road_closures.html?qcrw=E&type=prw), 25 December 2026: Toh Guan Rd exit on PIE (Changi) and Marine Vista on ECP (Changi).
- [LTA MCE Motorists’ Handy Guide, hosted by PUB](https://www.pub.gov.sg/-/media/Images/Feature/Content-Pages/Public/Place-of-Interest/MCE_Traffic_Advisory_LTA.pdf): ECP (City) 14B to MCE (AYE) and MCE 5 to ECP (Changi). No government maps, notices or artwork are redistributed.
