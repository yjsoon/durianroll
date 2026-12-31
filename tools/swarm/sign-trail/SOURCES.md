# Pavements and entrances

Checked 31 December 2026. Contains information from [LTA MRT Station Exit](https://data.gov.sg/datasets/d_b39d3a0871985372d7e1637193335da5/view) accessed on 31 December 2026 from data.gov.sg, made available under the [Singapore Open Data Licence v1.0](https://data.gov.sg/open-data-licence). LTA fixes the exit letters and WGS84 points below. Land Transport Guru’s station exit tables confirm the street or destination served (factual cross-check only, no images or text reproduced).

| Station and public exit | Latitude, longitude | Approach checked |
|---|---|---|
| [Bugis EW12 A](https://landtransportguru.net/bugis-station/) | 1.30120409, 103.85592408 | Victoria Street, northbound side |
| [Tiong Bahru EW17 A](https://landtransportguru.net/tiong-bahru-station/) | 1.28575946, 103.82699060 | Jalan Membina, across from the plaza (B) |
| [Tanjong Pagar EW15 B](https://landtransportguru.net/tanjong-pagar-station/) | 1.27667174, 103.84654459 | Maxwell Road |

Map © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The adapted network, board data and generator here are available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The pinned game supplies the street survey (Fly Around SG and Rajiv Cheriyan’s SingaRide) and the railway data from [Singapore’s MRT in 3D](https://github.com/satviksinha/sg-mrt) by Satvik Sinha and contributors. Preserve [streets](../../../public/map/streets/CREDITS.txt), [junctions](../../../public/map/JUNCTIONS.txt), [passages](../../../public/map/PASSAGES.txt) and [rail](../../../public/map/MRT.txt) notices and their upstream terms.

`src/location.ts` projects east X = (lon − 103.856) × 111291.6, south Z = (1.285 − lat) × 110574.6 metres. `network.ts` reads the pinned gzip street tiles’ foot and crossing polylines. Hand-traced joins follow the playable kerbs and forecourts, including gaps in divided crossings. The last point is seven metres along the local +X axis of the matching `mrt.json` stair (decimetres, yaw in 0.0001 radians), two metres beyond its mouth. `build.ts` offsets each post to a verge, faces it back along the incoming segment and computes the next turn separately in each direction. Distances follow the polyline and round to 5 m.

The routes, joins, arrow artwork and short turquoise rain hoods are game designs. A Link has a covered stretch, not continuous shelter. Streets, traffic behaviour, sign locations, exit footprints and distances are approximate. Do not plan a real walk from them.
