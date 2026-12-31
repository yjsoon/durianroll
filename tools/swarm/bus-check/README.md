# Bus directory audit

The 29 December 2026 archive matches all 129 stops checked in `public/map/life.bin`
on [main at the audit baseline](https://github.com/yjsoon/durianroll/commit/ffefda9432e1251cb54d6e5b33c9cc546020caf8).
No edits are proposed. Nine stops have directory entries only. The game does not
promise animated arrivals everywhere.

From the repository root, using Python 3.11+ with no packages:

```sh
python3 -B tools/swarm/bus-check/test_check.py
python3 -B tools/swarm/bus-check/check.py
git diff --exit-code -- tools/swarm/bus-check/*.json
```

The test runs offline. The checker downloads two SHA-256 verified files into
memory and rewrites [mismatches.json](mismatches.json), [patch.json](patch.json)
and [service33.json](service33.json).
The report pins the input hashes (game in the report, downloads in the checker)
and gives the source URLs. A completed run can have findings; check `mismatchCount`.

| Area | Stops | Stop/service listings | Selectable destinations | Default signs |
| --- | ---: | ---: | ---: | ---: |
| Tiong Bahru | 39 | 282 | 280 | 39 |
| Orchard | 46 | 579 | 512 | 43 |
| Marina Bay | 44 | 604 | 466 | 38 |

## What counts as a mismatch

The report's inclusive rectangles cover the market and station, the Orchard Road
corridor and the bay waterfront respectively, including neighbouring streets.
They are study windows, not administrative boundaries. Each is `[west, east,
north, south]` in metres east and south of 103.856° E, 1.285° N. Either source's
position includes the stop. Match by five-digit code in both directions, ignore
case in names and roads, and allow 4 m for rounding and pole placement as in
`public/map/TRANSPORT.txt`. Compare service lists without regard to order,
including suffixes and terminals.

Group BusRoutes by ServiceNo and Direction, sort by StopSequence, then derive
the destination from the final BusStops description. Follow `build_life.py` for
abbreviations, LOOP signs and excluding endpoints or ambiguous through destinations
from animated choices. Check both `calls` via `panels` and default `roads` signs.
This checks destination direction, not vehicle bearings, paths or schedules.

Each difference is one field per stop (per service for signs). Look up `code`
in BusStops and `service` plus `code` in BusRoutes. Direction evidence lists
`[Direction, terminal code, display sign]`. The patch is a review-only list of
logical `before` → `after` edits keyed by code, field and optional service.
`stop` is `[x, z, name, road, services]`, `choices` holds sign strings, and
null indicates absence. Rebuild affected records rather than changing shared
panel indices. The checker never applies edits.

## Source and licence

Contains information from LTA DataMall BusStops and BusRoutes, accessed on
31 December 2026 via [Chee Aun's raw SG Bus Data archive](https://github.com/cheeaun/sgbusdata/tree/f0a21cb91f57a3949088f128cc2d30f5cdf0abec/data/v1/raw),
made available under the [Singapore Open Data Licence version 1.0](https://datamall.lta.gov.sg/content/datamall/en/SingaporeOpenDataLicence.html)
([LTA API terms, clause 1](https://datamall.lta.gov.sg/content/datamall/en/api-terms-of-service.html)).
The game uses processed files from the same project. This checks the conversion
against raw API records, not an independent survey or a live feed. LTA does not
endorse this audit.

## Check the vehicles as well as the stop list

[Service 33 at Blk 18](https://roll-lah-singapore.yjsoon.chatgpt.site/?bus=33&stop=10141) heads to Kent Ridge. [Across the road at Blk 1](https://roll-lah-singapore.yjsoon.chatgpt.site/?bus=33&stop=10149) the destination is Bedok. Try the same query strings on a local build. Both are simulated arrivals.

| Blk 18 · 10141 | Blk 1 · 10149 |
|---|---|
| ![The 33 to Kent Ridge pulling in beside the shelter at Blk 18](../../../docs/images/route33-west.webp) | ![The 33 to Bedok at Blk 1](../../../docs/images/route33-east.webp) |

Run `npm run test-buses` offline. For the pair above, [service33.json](service33.json) pins each service direction and the previous and next stop codes from the archived LTA sequence. The test checks the actual bus heading against the vector between those calls, its destination, the side of the shelter, dwell and departure. The bearing test is specific to this fairly straight corridor. Adjacent stops across a hairpin would give a misleading bearing. `npm run test-turns` separately steps vehicles through bends and checks their angular motion and body scale.
