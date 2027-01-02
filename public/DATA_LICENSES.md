# Sources and reuse

The [MIT licence](LICENSE) covers the original game code, including the hand-built geometry generators. The code loads maps, measurements, artwork and fonts from sources with their own terms. A file extension does not determine the licence. Some data tables are embedded in TypeScript.

[In-game credits](public/credits.html) · [Library and font notices](public/notices.txt) · [Map format](docs/island-data.md) · [Source index](public/island/index.json)

## Map database

Map © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The island snapshot uses the 21 December 2026 [Geofabrik extract](https://download.geofabrik.de/asia/malaysia-singapore-brunei.html). Other OSM extracts supply local names, coastlines and features around the island.

The OpenStreetMap-derived database, including our changes to it, is available under the [Open Database Licence 1.0](https://opendatacommons.org/licenses/odbl/1-0/) (ODbL). You can [download the machine-readable snapshot](https://github.com/garfield-oo7/fly-around-sg/archive/refs/heads/main.zip) and inspect the [transformation scripts](scripts/island). Retain attribution when displaying the map. If you publicly use or distribute an adapted database, follow the notice, access and share-alike provisions in the ODbL. These apply to the database independently of the code licence.

We use the ODbL 1.0 option for [Google Open Buildings 2.5D Temporal v1](https://sites.research.google/gr/open-buildings/temporal/) (30 June 2023). We sampled building heights, corrected estimates against known heights and derived additional industrial structures. See Sirko et al., [High-Resolution Building and Road Detection from Sentinel-2](https://arxiv.org/abs/2310.11622). This source is distinct from the optional Google Maps 3D viewer. No Google Maps or Street View imagery or API credentials are included.

### Reading the snapshot

The game groups related layers in each download. Run `npm run map:layers` to write separate, gzip-compressed JSON layers into `tmp/map-layers/`. This optional export works offline and checks the decoded result against every tile. It never rewrites the playable map. The export shows the processed game data. For original agency records, use the source links below.

| Layer | Contents and attribution |
| --- | --- |
| `map` | Land, water, transport, building geometry, names and other map properties. OSM and Google Open Buildings under ODbL. Heights marked `t` and `l` use OSM tags and levels, `o` uses Open Buildings and `e` is an estimate. |
| `streets` | The LTA survey fields, including kerbs, markings, footpaths, lamps, crossings, covered links and overhead bridges. Singapore Open Data Licence. |
| `housing` | HDB-sourced storeys, calculated heights marked `d` and block labels. Each pair names a slot in that tile’s building array. [This index](data/hdb-labels.json) identifies the labels supplied by HDB. Other block labels come from OSM. |
| `vegetation` | Canopy samples, land cover and additional planted trees. See the CC BY sources below. Placement accounts for OSM geometry and the road survey. |
| `derived` | Façade classifications, asphalt polygons and flags for roads within them. The project’s OSM-derived database rights are under ODbL. Credit the HDB and LTA information used to construct these features as well. |

The same attribution follows compiled views. The skyline in `far.bin` combines map footprints, heights and appearance. The terrain borders, corrected paths, road surfaces and skyline windows produced by the build are alternate representations of those layers. `data/areas`, `data/places`, `data/osm-names`, the town and landmark outlines, `public/island/estate` and `public/island/names` include OSM data. The shop names and signs depict places as recorded by contributors. They imply no affiliation.

`working.bin` and `scripts/island/units.json` include OSM and Open Buildings industrial features. The project supplies additional typical industrial details such as freight, containers and verge layouts. `scripts/island/plots-undo.json.gz` records changes needed to rebuild this layer. The night-light maps use OSM. NASA image ISS070-E-80842, taken 26 January 2024 UTC, informed brightness measurements. The photograph is excluded.

## Singapore agency information

Contains information from the sources below under the [Singapore Open Data Licence](https://data.gov.sg/open-data-licence). The agencies retain their rights. The project makes this information available to enable use of the game. For additional reuse, including redistribution in another application, obtain the applicable licence directly from [data.gov.sg](https://data.gov.sg/) or [LTA DataMall](https://datamall.lta.gov.sg/content/datamall/en/SingaporeOpenDataLicence.html). Preserve source acknowledgements and links to the current terms. No government agency endorses this project.

- **Land Transport Authority**. [DataMall geospatial data](https://datamall.lta.gov.sg/content/datamall/en/static-data.html), September 2026 and the November 2026 traffic signs file. We projected and clipped street features, matched them to road and path geometry and translated signs into drawing instructions. These include `public/island/signs.bin` and ERP positions in `src/island/gantries.ts`. The gantries also use OSM toll points. The sign drawings are original.
- **Land Transport Authority ridership**. [DataMall](https://datamall.lta.gov.sg/content/datamall/en/dynamic-data.html) Passenger Volume by Train Stations, November 2026, through the table packed for [Straits Rush](https://github.com/agrimsingh/straits-rush) by Agrim Singh and accessed 29 December 2026. Passenger Volume by Bus Stops, October 2026, through [LTA_DataMall_API_Output](https://github.com/Plentk/LTA_DataMall_API_Output), and [LTA MRT Station Exit](https://data.gov.sg/datasets/d_b39d3a0871985372d7e1637193335da5/view), both accessed 2 January 2027. We reduced them to a day and night level for each place in `src/crowds.json`. See [CROWDS.txt](map/CROWDS.txt).
- **Housing & Development Board**. [HDB Property Information](https://data.gov.sg/datasets/d_17f5382f26140b1fdae0ba2ef6239d2f/view) and [HDB Existing Building](https://data.gov.sg/datasets/d_16b157c52ed637edd6ba1232e026258d/view), accessed 23 December 2026. We matched addresses and footprints to estimate height, number blocks and select façade types.
- **Urban Redevelopment Authority**. [Master Plan 2019 Land Use](https://data.gov.sg/datasets/d_90d86daa5bfaa371668b84fa5f01424f/view), accessed 23 December 2026. Selected Business 1 and 2 parcels inform industrial zoning in `public/island/zones.bin`.

## Terrain, vegetation and imagery

The first three sources below are available under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). Keep the credits, source links and modification notices with the data you reuse.

- [GEDTM30](https://zenodo.org/records/15689805), Yu-Feng Ho and colleagues, OpenGeoHub, June 2025. The project samples and adjusts elevations, including shorelines, water, bridge approaches and hills. See `public/island/terrain.bin` and `data/areas/*.terrain.json`.
- [High Resolution Canopy Height Maps](https://registry.opendata.aws/dataforgood-fb-forests/), Meta and World Resources Institute, 2024. Source imagery © 2016 Maxar. Accessed 23 December 2026. We derived tree locations and sizes from the canopy raster.
- [ESA WorldCover 10 m 2021 v200](https://doi.org/10.5281/zenodo.7254221), Zanaga et al. © ESA WorldCover project 2021. Contains modified Copernicus Sentinel data (2021) processed by the ESA WorldCover consortium. We used forest and mangrove classes.
- `base.webp` and `around.webp` contain modified [Copernicus Sentinel-2 data](https://dataspace.copernicus.eu/data-collections/copernicus-sentinel-missions/sentinel-2) (2023–2026). We masked clouds, combined several dates, resampled the colours and encoded the land mask. Retain the Copernicus acknowledgement.

## Textures, skies and signs

[Poly Haven](https://polyhaven.com/license) supplies the CC0 material below. The scripts in [scripts/assets](scripts/assets) pack, crop and resample it for the game.

| Game textures | Original assets |
| --- | --- |
| Sky panoramas | `sunflowers_puresky`, `kloofendal_38d_partly_cloudy_puresky`, `kloofendal_48d_partly_cloudy_puresky`, `wasteland_clouds_puresky`, `qwantani_dusk_2_puresky` |
| Walls of foliage | `fern_02`, `shrub_01` through `shrub_04`, `anthurium_botany_01`, `calathea_orbifolia_01`, `periwinkle_plant`, `nettle_plant`, `weed_plant_02`, `celandine_01` |
| Ground and walls | `asphalt_pit_lane`, `granite_tile_03`, `granite_tile_04`, `leafy_grass`, `dense_sand`, `wood_floor_deck`, `brushed_concrete`, `painted_plaster_wall` |
| Trees and fronds | `island_tree_01`, `fern_02`, `jolcham_oak_bark_01`, `tree_bark_03`, `palm_bark`, `japanese_hackberry_bark` |

`src/kit/letterforms.ts` contains modified subsets of Archivo Black, Bebas Neue, Yeseva One, Alfa Slab One, Righteous, Ma Shan Zheng and Noto Sans CJK. We traced and simplified outlines for shop signs. The font material retains the [SIL Open Font License 1.1](https://openfontlicense.org/). The [notices](public/notices.txt) include the upstream attributions and terms.

The menu, loading and share images are game renders. The MIT grant covers the code that draws the scene. It does not grant a separate licence for standalone artwork. Retain the applicable map and artwork acknowledgements. Names, logos, trade marks and other third-party rights remain with their respective owners.

## Software

The original code is under [MIT](LICENSE). Three.js and ws are MIT-licensed. 3D Tiles Renderer is Apache-2.0-licensed. See [public/notices.txt](public/notices.txt) for the licence texts and runtime dependency notices. The optional external tile service requires its own account and terms.
