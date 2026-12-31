# Rank placement

Contains information from [LTA Taxi Stop, July 2026](https://data.gov.sg/datasets/d_fa1896e73ded89dd513788d501d45033/view), Land Transport Authority, accessed on 31 December 2026 via data.gov.sg and made available under the [Singapore Open Data Licence v1.0](https://data.gov.sg/open-data-licence). LTA has not endorsed the game.

The [LTA CBD map, page 2](https://www.lta.gov.sg/content/dam/ltagov/getting_around/taxi_private_hire_cars/pdf/CBD_Map.pdf) lists A11 outside Centrepoint and E18/E19 along Shenton Way. The [DataMall guide §2.10](https://datamall.lta.gov.sg/content/dam/datamall/datasets/LTA_DataMall_API_User_Guide.pdf) distinguishes stands where taxis can wait from stops for immediate pickup/drop-off. Both consulted 31 December 2026 for facts only. No copied graphics or live API use.

`sites.ts` projects the three GeoJSON points using `src/location.ts`: X = 111291.6 × (longitude − 103.856), Z = 110574.6 × (1.285 − latitude). It regenerates the head poses from `life.bin` and checks the one-way headings against `lanes.json`. Distances in `ranks.ts` are manually chosen metres along the road, then signed offsets to the right. No new map layer.

- Orchard Road, 6497, heading 108°: TSTAND 15589 is 3.9 m behind and 4.4 m pavement-side of our queue head. The cars follow the left recess opposite Orchard Central. The kerb marker represents a facility, not a lane centre.
- Shenton Way, 8183, heading 212°: nearby 15661 and 15662 are **TSTOP**. The café rank between them is fictional. It uses the right kerb of this one-way section so the left bus approach stays clear. The cars follow traffic, never the opposing direction.

Queue length, hire timing, bodies, paint, accessibility details and plates are illustrations. Uses existing LTA kerb, lane and footpath data via Fly Around SG, SingaRide by Rajiv Cheriyan and © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Derived street data remain under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). See [transport](../../../public/map/TRANSPORT.txt) and [junctions](../../../public/map/JUNCTIONS.txt) for source layers, licences and converters.
