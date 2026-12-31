# Tiong Bahru’s five-storey walk-ups

Follow the bend of Block 78 on Moh Guan Terrace, roll through its covered way and look back from the courtyard. The windows and balcony bands follow the curve on both sides. Across the estate, look for the two tall louvred stairs breaking up each long façade on Chay Yan Street.

## Which buildings changed?

| Street address | Postcode | Map index | Centre x, z (m) | Game height | URA object ID | HDB object ID |
| --- | --- | --- | --- | --- | --- | --- |
| 78 Moh Guan Terrace | 162078 | 57291 | −2839, 174 | 15.5 m | 38930 | 971685 |
| 79 Chay Yan Street | 160079 | 57244 | −2805, 270 | 19 m | 40948 | 969707 |
| 80 Chay Yan Street | 160080 | 57236 | −2756, 232 | 19 m | 37863 | 980842 |

All three HDB records give 1937 and five storeys. The height filter for ordinary walk-ups excluded the two at 19 m. At 78, the generic arcade renderer had omitted the balcony bands and the address. URA treats the entire horseshoe as one conserved shape. The game retains three separate building pickups, with 57290 and 57292 continuing to use the existing artwork on the wings.

## How the detail works

`src/tiong-bahru.ts` selects these three IDs even before the optional address directory arrives. It sweeps cream and seafoam bands along the mapped walls, including the short facets rounding the corners. Windows use the existing walk-up atlas. The vents, rails, laundry and louvred doorways share the building mesh. Each address and upper number share a second draw.

On Moh Guan Terrace only the two solid ground-floor contours receive windows and doors. The café position from `shops.bin` keeps its own frontage. The 3.88 m opening and 3.58 m diameter limit come from the existing game passage. They are estimates for play. Collision, footprint, height and collection rules are unchanged. The colours, window details, signage and positions of doors and stairwells are illustrations.

## Sources and checks

The audit matched the saved residential addresses to [HDB Property Information](https://data.gov.sg/datasets/d_17f5382f26140b1fdae0ba2ef6239d2f/view) and [HDB Existing Building](https://data.gov.sg/datasets/d_16b157c52ed637edd6ba1232e026258d/view). It compared footprints in `public/map/-2_0.bin` with the [URA Master Plan 2025 SDCP Conserved Building layer](https://data.gov.sg/datasets/d_a328030a7344573a34fd92808cb5713c/view). The relevant features are marked TIONG BAHRU. The datasets are available under the [Singapore Open Data Licence](https://data.gov.sg/open-data-licence). See [HDB.txt](../public/map/HDB.txt) and [ROWS.txt](../public/map/ROWS.txt) for provenance. For the pre-war Streamline Moderne forms and the later International Style, see [Design of the SIT flats](https://en.wikipedia.org/wiki/Tiong_Bahru#Design_of_the_SIT_Flats).

The opening uses [OpenStreetMap way 1173008761](https://www.openstreetmap.org/way/1173008761). Map © OpenStreetMap contributors under ODbL 1.0. See [PASSAGES.txt](../public/map/PASSAGES.txt) for the island source and ground-floor modelling, and [SHOPS.txt](../public/map/SHOPS.txt) for the existing shop layer.

Run `npm run test-tiong` from the repository root. The test loads the street map, checks all three addresses, confirms shared glazing and a geometry budget, tests the size gate and casts rays through the rendered passage. For visual checks, visit the three postcodes in the directory or look northwest from the courtyard at (−2825, 186).

## The market exit on Seng Poh Road

From the upstairs aisle, head down the ramp. Block 58 is on the left and 71 on the right. Both sit along Seng Poh Road, with the two produce stalls facing each other in the lane. The clear width between the eaves is 4.41 m. A 60 cm durian can duck under the striped fabric and bump into the narrower counter. The 4.38 m durian at the ramp limit can squeeze through the middle.

The same URA and HDB layers show the cut corners at the two ends of each block. The URA identifiers are 40810 and 40812 and the corresponding HDB features are 974094 and 980020. We fit the sloping faces to the existing 57 by 25 m play footprints. Signs, colour bands, glazed stairs, tile motifs and shop names are illustrations. The counter dimensions and positions are for play.

Run `npm run test-flats` to check sightlines across the road and down the lane, compare the collision boundaries with all four glazed faces and measure the gap between the two canopies.
