# Durian Roll map data audit

**Use the packaged layer notes as the source index.** The game combines different snapshots with estimates and custom geometry. The most misleading claims are the upstream inventory presented as a local inventory, “all 210 signed turns,” and airport credits that do not separate mapped geometry from simulated operations.

Audited `origin/main` at `72a340aee4ffc42cc30f81b549a27c3d0de8803b` on 31 December 2026. Compared the [README](../../../README.md) and [in-game credits](../../../src/hud.ts#L2244) with the checked-in data, converters and consumers. Dates below are source or access dates recorded in the repository, not fresh upstream checks. A count describes game records, not completeness or current conditions in Singapore.

## What ships and what it represents

| Layer | Source and shipped evidence | Coverage limit |
| --- | --- | --- |
| Buildings and terrain | [Map credits](../../../public/map/CREDITS.txt): Fly Around SG `c8254746`, including OSM via Geofabrik, 21 Dec 2026; Google Open Buildings 2.5D Temporal v1, 30 Jun 2023, under the ODbL option; HDB inputs accessed 23 Dec. [`build_map.py`](../../../public/map/build_map.py) assembles 512 m source tiles into 279 shipped 2,048 m chunks with 129,861 building rows and matching `sky.bin` records. [`refine.py`](../../../public/map/refine.py) produces simplified skyline dimensions and GEDTM30 city-scale relief. | Footprints, building parts and heights come from mixed sources. Generic detail, relief, collision and custom geometry are adapted for play. The skyline count is neither a census nor a count of independently surveyed buildings. |
| Building detail | [HDB](../../../public/map/HDB.txt): HDB Property Information and Existing Building (30 Dec access) joined to OSM addresses and game footprints; `housing.bin` has 10,239 directory rows. [Roofline](../../../public/map/SKYLINE.txt): OSM via BBBike and URA Master Plan 2025 Building (31 Dec access), 15,727 matched IDs. [Shophouses](../../../public/map/ROWS.txt): URA conservation and land use (30 Dec access), Fly Around SG footprints and SingaRide height estimates; 7,176 `rows.bin` records before one game replacement. [Shops](../../../public/map/SHOPS.txt): 5,485 OSM-derived matches. [CBD](../../../public/map/CBD.txt), [civic sites](../../../public/map/CIVIC.txt) and [malls](../../../public/map/MALLS.txt) document custom models. | Matching and facade style do not establish ownership, heritage status, exact height or use. Void decks, five-foot-way clearances, storefronts and interiors are selective or illustrated. Tiong Bahru Market uses OSM relation [21297472](https://www.openstreetmap.org/relation/21297472) for the perimeter and courtyard; NEA totals inform the [cutaway](../../../public/map/build_food_centre.py), not its playable layout or tenants. |
| Ordinary roads and street detail | Base centre lines and names come from Fly Around SG/OSM; [`build_life.py`](../../../public/map/build_life.py) clips and filters a subset into 14,115 directed road segments. The [193 street-detail chunks](../../../public/map/streets/CREDITS.txt) use LTA DataMall survey layers via Fly Around SG (Sep 2026; Nov 2026 signs noted in the map credits). [SingaRide](../../../public/map/RIDE.txt) (downloaded 30 Dec) and [additional LTA agency layers](../../../public/map/JUNCTIONS.txt) add local features; [ERP](../../../public/map/CREDITS.txt) mixes LTA positions with OSM matching. | Chunk counts describe different layers and resolutions, not a percentage of roads with survey coverage. Some paths, paint, signs and grades are inferred; signal phases and ERP prices are simulated. Sixty physical ERP frames include pairs and exclude virtual sites. |
| Expressways and major crossings | [BBBike OSM extract, replication 26 Dec 2026 UTC](../../../public/map/EXPRESSWAYS.txt); `expressways.bin` has 20 mainline directions on ten expressways, 210 exit paths or joins (207 numbered), 143 other directed crossing sections and 304 distinct arterial overview names. | Each exit represents one traced choice even where its sign lists several destinations. One isolated CTE junction tag is deliberately omitted. Directional kilometres include both carriageways; bridge grades, tunnel depths and sign placement are estimates. |
| Changi, airport trips and traffic | [`changi.json`](../../../src/changi.json) and [converter](../../../public/map/build_changi.py): OSM via BBBike, four T1–T4 outlines, two T5 works polygons, three runway strips, 796 taxiways, 179 aprons, 298 parking lines, 132 gates and 87 jet bridges. The converter projects into metres, offsets from (14,893, −8,314) and rotates into a runway-aligned frame by 23°. [Changi notes](../../../public/map/CHANGI.txt) name the extract endpoint; the exact PBF revision is not pinned there. [CAAS 2025 commercial movements](https://data.gov.sg/datasets/d_26b26baae3317ffe90353882da4c47be/view) set the base interval, compressed 4×; [local/foreign scheduled movements](https://data.gov.sg/datasets/d_18f279334e39d96468fedf422bdaeb96/view) inform livery weights. | [`aviation.ts`](../../../src/aviation.ts) scripts flights, Skytrain paths and apron traffic; the airport pack has no Skytrain route data. Three drawn strips do not imply three active simulated runways. T5 is a construction depiction, A0 is [fictional](../apron-life/SOURCES.md), and [Jewel](../jewel-interior/README.md#what-the-maps-establish) is a shortened illustrative interior. [Seletar](../../../public/swarm/seletar/SOURCES.txt) is a separate miniature based on public references, with fictional flypasts and no imported airport map pack. |
| Buses and street fleet | `life.bin` uses LTA stops and service sequences via [Chee Aun’s SG Bus Data](../../../public/map/CREDITS.txt): 5,208 directory stops, 4,722 with 23,005 selectable simulated stop/service combinations. [LTA Bus Stop](../../../public/map/TRANSPORT.txt) (Oct 2026, accessed 30 Dec) is a separate pole/roof-code join and contributes 3,994 B-numbers. [Surface bus turns](../../../public/map/BUS_TURNS.txt) use BBBike/OSM route relations (26 Dec); `turns.bin` has 22,921 candidate matches. The expressway pack has 1,503 local bus intervals matched to 264 service numbers. [Street fleet](../../../public/map/TRANSPORT.txt) takes cues from LTA 2024 car-population figures and public vehicle references. | Stop codes and service facts are snapshots; schedules, routes through the scene, vehicle choice and shelters are game interpretations. A turn match is a candidate for one approach or departure, not a traced end-to-end trip. The 129-stop [comparison](../bus-check/README.md) used an archived LTA snapshot and checked listings and destinations, not current arrivals, bearings or all stops; its recorded `life.bin` hash matches this base. |
| Rail, cable car and harbour | [Surface MRT](../../../public/map/MRT.txt): Singapore’s MRT in 3D by Satvik Sinha and contributors, 26 Dec snapshot with 23 Dec Geofabrik OSM and LTA MRT Station Exit data. `mrt.json` has 41 elevated halls, 185 selected exits and 123 station entries; the running rail arrays are NS, EW and the Changi Airport branch. [Orchard Underground](../../../public/swarm/orchard-underground/credits.txt) separately derives local route samples from the same upstream network. [Cable car](../../../public/map/CABLE.txt) uses OSM alignments, Fly Around SG terminal footprints and GEDTM30 relief. [Harbour](../../../public/map/HARBOUR.txt) uses the Fly Around SG working-port pack dated 21 Dec. | There is no general playable underground network or full station-floor plan; Orchard offers selected short rides. Cabin clearances, movements and vessel traffic are approximations. Changi’s airport Skytrain is distinct from the MRT’s Changi Airport branch. |

## Fix the stale references and qualify the counts

- **README → upstream inventory:** [public/DATA_LICENSES.md](../../../public/DATA_LICENSES.md) describes Fly Around SG’s `public/island/` and `scripts/island/` paths, `npm run map:layers` and `public/credits.html`. Those paths and command do not exist here. Link the [pinned upstream inventory](https://github.com/garfield-oo7/fly-around-sg/blob/c8254746c3e579b1c9bb9a5f6f60780d47d1383d/DATA_LICENSES.md) as upstream and `public/map/CREDITS.txt` as local. Do not infer a game-wide MIT licence from that imported text; the checked-in [software notices](../../../public/notices.txt) identify specific grants and the map notes identify the data terms.
- **README → road turns:** “You can take all 210 signed turns” conflicts with the previous paragraph and `expressways.bin`: three mapped choices have no exit number. Say “mapped exit choices” and distinguish the 207 numbered ones. The total does not certify every real-world exit or every branch shown on a sign.
- **Map notes → building counts:** `CBD.txt` says 39 sites without explaining how that subset relates to the 46 currently in `cbd.json`. The shopping index in `CREDITS.txt` says 29 sites without distinguishing the 29 `mall-plans.json` entries from the separate ION model in `orchard.json`. The README correctly includes ION. Preserve the distinction between 7,176 source-layer shophouse rows and 7,175 after the replacement documented in `ROWS.txt`.
- **README and credits → reproducibility:** the same BBBike URL does not pin the bytes. The expressway and bus-turn notices give a replication date; the roofline notice gives input hashes; Changi names the endpoint but neither date nor hash. The Changi output is pinned by the game commit, not by that URL. The bus audit pins the archive used for comparison, not the original unversioned processed inputs listed in the README. Describe the rebuild block as a recipe for selected layers, with separate notes for layers it omits (including roofline and cable car), rather than a byte-for-byte rebuild of everything.
- **Credits → missing or ambiguous distinctions:** split CAAS flight statistics from LTA street-fleet statistics. Add a direct Seletar source link beside Jewel and say the Skytrain geometry and timings are scripted. Follow [MRT.txt](../../../public/map/MRT.txt) for surface coverage and keep Orchard separate. Orchard’s notice links the official TE13 page for a nearby station; label that as Orchard Boulevard or replace the generic visitor link with an Orchard NS22/TE14 reference. The bundled MRT names and Orchard trip data already agree on those codes.

## Proposed README wording

Use the first paragraph in place of “The game adapts the MIT geometry and collision work,” the road paragraph in place of “The road extract contains,” and the Changi and transport paragraphs in place of “Consult the CBD … notes.” In the separate Cruise paragraph, delete “You can take all 210 signed turns.” Use the last paragraph in place of “Map © OpenStreetMap contributors,” keeping the trailing audio credit. Keep the existing gameplay examples. Links in this block are relative to the root README.

```markdown
Durian Roll adapts a pinned [Fly Around SG map](https://github.com/garfield-oo7/fly-around-sg/tree/c8254746c3e579b1c9bb9a5f6f60780d47d1383d) by garfield-oo7 and contributors, including OpenStreetMap via the 21 December 2026 Geofabrik extract. The base ships 279 map chunks and a skyline index with 129,861 building records. OSM footprints and tags, estimated heights from Google Open Buildings 2.5D Temporal, and matched HDB records inform the buildings. Selected URA, SingaRide and OSM records add roof, facade and shophouse details. Custom buildings, interiors and clearances are interpretations. The Tiong Bahru Market perimeter and courtyard follow OSM; NEA stall counts inform the model, while the aisle, stalls and ramp are designed for play.

Ordinary road centre lines use OSM via Fly Around SG. LTA DataMall surveys and SingaRide add detail where available. The [expressway pack](public/map/EXPRESSWAYS.txt) uses the 26 December 2026 BBBike OSM extract for ten expressways. The mainlines total 321.88 km when each direction is counted separately. The game offers 210 mapped exit choices, 207 with an exit number. Each choice follows one traced branch or join. Road widths, grades, tunnel depths, sign positions and signal timing may differ from the real road.

[Changi](public/map/CHANGI.txt) uses OSM via BBBike for simplified runway, taxiway, apron, gate and T1–T4 geometry. T5 appears as a construction area. CAAS 2025 totals inform the pace and livery mix of simulated flights. Flight paths, apron traffic, Skytrain service and the playable Jewel interior are designed for the game. [Seletar](public/swarm/seletar/SOURCES.txt) is a separate illustrated viewing trip with fictional flypasts.

The [bus directory](public/map/CREDITS.txt) uses LTA stop and service snapshots via Chee Aun’s SG Bus Data. A separate [LTA pole dataset](public/map/TRANSPORT.txt) adds selected shelter identifiers. [OSM route segments](public/map/BUS_TURNS.txt) inform local bus turns where a match is available. The game simulates vehicles, arrivals and passengers. [Surface MRT](public/map/MRT.txt) uses Singapore’s MRT in 3D for selected street exits and elevated running tracks on the North South and East West lines, including the Changi Airport branch. [Orchard Underground](public/swarm/orchard-underground/credits.txt) offers short, illustrated rides; there is no network-wide underground simulation. [Cable car](public/map/CABLE.txt) and [harbour](public/map/HARBOUR.txt) models also use mapped layouts and simulated movements.

Map © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The adapted OSM databases are available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). See [game data sources, downloads and layer-specific terms](public/map/CREDITS.txt), the [pinned Fly Around SG source inventory](https://github.com/garfield-oo7/fly-around-sg/blob/c8254746c3e579b1c9bb9a5f6f60780d47d1383d/DATA_LICENSES.md) and [software and font notices](public/notices.txt). The game uses packaged snapshots and no live transport feeds. Do not use it for navigation, travel planning or surveying.
```

Use this lead-in immediately before the optional rebuild commands:

> The game ships with generated files. These commands rebuild selected layers. Use the input revisions or checksums in each layer’s notes where available; a current download can produce different geometry, IDs or service totals. See the linked layer notes for additional converters and input requirements.

## Proposed in-game credits wording

Replace the corresponding broad map, road, bus, Changi and MRT summaries under **Map data & credits**. Retain the more detailed layer links and notices, including the always-visible OSM credit. Links here use the deployed public paths.

> Map © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). This game adapts [Fly Around SG](https://github.com/garfield-oo7/fly-around-sg/tree/c8254746c3e579b1c9bb9a5f6f60780d47d1383d) by garfield-oo7 and contributors. The adapted OSM databases are available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Building shapes use mapped outlines and estimated heights, including Google Open Buildings 2.5D Temporal. HDB records and selected URA, OSM and SingaRide details inform the models. Interiors, clearances and many facade details are illustrated. [Sources, licences and downloads](/map/CREDITS.txt).
>
> Local streets use OSM and [LTA survey data](/map/streets/CREDITS.txt) via Fly Around SG, with additions from [SingaRide](/map/RIDE.txt) by Rajiv Cheriyan and [LTA](/map/JUNCTIONS.txt). [Expressways and mapped exits](/map/EXPRESSWAYS.txt) use OSM via BBBike. Gold traces surface roads and bridges; dashes show tunnels. Grades are estimates, signal phases are simulated and ERP prices are fictional.
>
> Bus stop and service facts © Land Transport Authority of Singapore, via [Chee Aun’s SG Bus Data](https://github.com/cheeaun/sgbusdata) under [LTA DataMall terms](https://datamall.lta.gov.sg/content/datamall/en/term-of-use.html). Contains information from [LTA Bus Stop](https://data.gov.sg/datasets/d_3f172c6feb3f4f92a2f47d93eed2908a/view), accessed 30 December 2026 via data.gov.sg under the [Singapore Open Data Licence](https://data.gov.sg/open-data-licence). [Local OSM turns](/map/BUS_TURNS.txt) cover selected approaches. Shelters, vehicles, arrivals and boarding are simulated. [Street fleet sources](/map/TRANSPORT.txt).
>
> [Changi’s outdoor geometry](/map/CHANGI.txt) adapts OSM runways, taxiways, gates and T1–T4 outlines. T5 appears as a construction area. CAAS 2025 totals from data.gov.sg under the Singapore Open Data Licence inform simulated flights. The Skytrain, apron activity, Jewel interior and [Seletar flypast](/swarm/seletar/SOURCES.txt) are game interpretations.
>
> [Surface MRT](/map/MRT.txt) uses selected exits and elevated tracks from [Singapore’s MRT in 3D](https://github.com/satviksinha/sg-mrt) by Satvik Sinha and contributors, with OSM and LTA data. [Orchard Underground](/swarm/orchard-underground/credits.txt) is a separate outing with shortened rides and illustrated interiors. These are snapshots with simulated services, not travel directions or timetables.

## Check the shipped counts offline

The central counts follow directly from the committed files. Run this from the repository root at the audited base; no downloads, regeneration or dependencies are needed.

```sh
python3 - <<'PY'
from gzip import decompress
from hashlib import sha256
from json import loads
from pathlib import Path

def read(path):
    return loads(Path(path).read_bytes())

def pack(name):
    return loads(decompress(Path(f'public/map/{name}.bin').read_bytes()))

chunks = pack('overview')['chunks']
assert (len(chunks), len(pack('sky')['sky']), sum(len(pack(k)['b']) for k in chunks)) == (279, 129861, 129861)
assert (len(pack('housing')), len(pack('roofline')), len(pack('rows')[1])) == (10239, 15727, 7176)
assert len(read('public/map/cbd.json')['sites']) == 46
assert len(read('src/mall-plans.json')) == 29 and 'canopy' in read('src/orchard.json')
road = pack('expressways')
exits = [exit for route in road['routes'] for exit in route['exits']]
assert (len(road['routes']), len(exits), sum(bool(e[1]) for e in exits)) == (20, 210, 207)
assert (len(road['elevated']), len({row[0] for row in road['arteries']}), len(read('src/street-files.json'))) == (143, 304, 193)
life = pack('life')
assert (len(life['stops']), len(life['calls']), sum(map(len, life['calls'].values()))) == (5208, 4722, 23005)
assert sum(map(len, pack('turns')['matches'].values())) == 22921
assert sha256(Path('public/map/life.bin').read_bytes()).hexdigest() == read('tools/swarm/bus-check/mismatches.json')['lifeSha256']
air = read('src/changi.json')
assert [len(air[k]) for k in ('terminals', 'works', 'strips', 'taxi', 'aprons', 'parking')] == [4, 2, 3, 796, 179, 298]
assert [sum(len(t[k]) for t in air['terminals']) for k in ('gates', 'bridges')] == [132, 87]
mrt = read('src/mrt.json')
assert [len(mrt[k]) for k in ('platforms', 'gates', 'names')] == [41, 185, 123]
assert {r['key'][:2] for r in mrt['lines']} == {'NS', 'EW', 'CG'}
print('Pack counts and bus audit input match the pinned base.')
PY
```
