# Blue cabs worth telling apart

Four original blue taxi bodies replace two near-identical ones. Base `72a340aee4ffc42cc30f81b549a27c3d0de8803b`.

![Hybrid liftback, saloon, estate and electric people mover, from five angles](fleet.webp)

| Trim | Body | Face | Wheels | Door mark | Seen from above |
| --- | --- | --- | --- | --- | --- |
| 0 | Hybrid liftback | Dark band, hooked lamps | Five blades | Rising wave | Twin stripes |
| 1 | Saloon with a boot | Six-sided chrome grille | Slotted covers | Chequers | Chequered strip |
| 2 | Estate with roof rails | Honeycomb, twin projectors | Split spokes | Kueh lapis layers | Three layers |
| 3 | Electric people mover | Closed nose, light bar | Aero discs | Leaf and bolt | Dark sunroof |

## Play

```sh
git apply tools/swarm/comfort-fleet/integrate.patch
npm ci
npm run local
```

Open `/?watch=shenton` and take over by the café, or just play. Blue cabs turn up in ordinary traffic everywhere. The queue at the café has a hybrid and an electric cab. Their roof displays still change from TAXI to HIRED before they leave. Grow to 18 m to collect any of them. The body you hit is the body that sticks. There are no new controls, modes or HUD items.

![The same moments before and after, from a small durian](street.webp)
![Looking down from a 19 m durian](distant.webp)

## Phone budget

At most 1,600 triangles per near cab and 150 per distant cab, checked by `test.ts`. No textures or downloads.

| | Base | Now |
| --- | ---: | ---: |
| Near triangles, ordinary cab | 1,376–1,392 | 1,368–1,550 |
| Near triangles, blue rank cab | 942–1,006 | 1,370–1,428 |
| Distant triangles, ordinary / rank | 212 / 192 | 134–144 |
| 60 distant cabs, Lite raster p50 | 5.8 ms | 2.8 ms |
| 8 near cabs, Lite raster p50 | 2.8–3.0 ms | 1.9 ms |
| All ordinary bodies, geometry bytes | 243,792 | 488,520 |
| All ordinary bodies, one-off build | 20–23 ms | 49–55 ms |

Two runs each of `bench.ts` in a Linux orb, CPU renderer at 390 × 844. The distant model drops the underside and small fittings but keeps the outline, door mark, lamps and lit display. Its outline overlaps the near model by at least 92% from 24 angles. Four bodies can mean up to two more draw calls at each distance than two did. The final kerb and chase frames used the same number of calls as the base. **No physical phone or hardware GPU was measured.**

## Check

```sh
node --import tsx tools/swarm/comfort-fleet/test.ts
node --import tsx tools/swarm/comfort-fleet/motion.ts
node --import tsx tools/swarm/comfort-fleet/play.ts /tmp/play
node --import tsx tools/swarm/comfort-fleet/bench.ts
node --import tsx tools/swarm/comfort-fleet/sheet.ts /tmp/sheet.png 0,1,2,3 near
```

`motion.ts` hashes every road vehicle's pose for 60 s at both ranks and Tiong Bahru. Copy it to the base to compare. All 342,040 poses matched. `play.ts` drives with real controls and the usual camera; the images above are crops of its frames. Its chase picked up the same eight cabs at the same times and diameters on both versions, two of them from ordinary traffic. `mechanics-test.ts` fails at line 150 on the untouched base too.

## Integration

The patch touches two shared files. `fleet.ts` takes the blue paint list from `palette.ts`, so `bodyVariant` picks from four bodies. `vehicles.ts` sends blue trims to `blueCab`: 0–3 in traffic, and 10, 13, 16 and 19 from [taxi-ranks](../taxi-ranks/README.md). Yellow and white rank cabs, queues, lanes, contact boxes, IDs and saves don't change. Static cars batch by trim with room for four, so a fifth body needs a new key in `map.ts`.

A blue cab already stuck to a saved durian may load with a different blue body, because the body comes from its ID. The old taxi branches in `car()` and the distant builder in `vehicles.ts` are now unused. They stay to keep the patch small.

## Sources

Bodies, badge, markings and plate numbers are invented. The door no longer carries a company name. Facts only, no copied artwork, all consulted 31 December 2026:

- [Taxis of Singapore](https://en.wikipedia.org/wiki/Taxis_of_Singapore), Wikipedia, for the mix of saloons, hybrids and electric cabs in local blue fleets.
- [Vehicle registration plates of Singapore](https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Singapore), Wikipedia, for the SH series, which skips SHE.
- [Transport notes](../../../public/map/TRANSPORT.txt) for the game's earlier cab.
