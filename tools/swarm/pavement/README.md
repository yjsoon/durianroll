# Pavement

Street traffic now keeps its tyres on the road. Cars, vans, taxis and buses no longer jump 55 mm as they drive along Lim Liak Street, or anywhere else in the strip described below.

![Front wheels at road level, before and after](step.webp)

Eye at road height on Lim Liak Street, where its line enters the strip. The van is 4 m outside it, the car and bus are inside. Any dark gap under a tyre is air.

## Provenance

Review #77's route check reported a 5.5 cm pop on Lim Liak Street and pointed at `src/actors.ts` lines 32–37 and 254–267. This work starts from `6573e74`. All of it is original code. `step.webp` is drawn by `render.ts` from the game's own models; it has no outside assets.

## Cause

`floorAt` raises anything standing on the paving around Tiong Bahru Market. It tests the position in the market's frame, and one band originally read `r < -3.58` with no far side. This created a 116 m wide strip that started at the market and never ended. Lim Liak Street, 60 to 140 m away, crosses it. So do 181 other roads, out to Lim Chu Kang 22.6 km away. A moving car steps up 55 mm on the way in and down on the way out.

Buses on a mapped course were already exempt. A bus without one took the same step as a car.

## Change

`src/swarm/pavement/index.ts` is one rule: a road vehicle that follows a street line rides at the asphalt height, 39 mm, which is 3 mm over the road paint.

[integrate.patch](integrate.patch) changes `src/actors.ts` only: one import, and that rule in place of the bus-only line in `floorAt`. The body, its shadow, the sightline box and the headlamps all read the same height, so they move together.

Nothing in the simulation reads `floorAt`. Traffic, lanes, stops, pickups and saves are untouched. An item with `pavingY` still uses it, and express traffic still takes its height from its deck.

## Measured

These original measurements describe the vehicle fix before the later [market-edge](../market-edge/README.md) correction to paving for other actors.

| | Before | After |
| --- | --- | --- |
| Height steps drawn in 60 s, 1,801 vehicles on the 239 roads in the strip | 2,343 of 55 mm on 182 roads | 0 |
| Lim Liak van, car, Seng Poh Lane taxi, buses 33 and 80: worst step between 60 Hz frames | 55 mm | 0 mm |
| Tyre over the road paint, inside the strip | 58 mm | 3 mm |
| Shadow over the paint | 70 mm | 15 mm |
| Headlamp pool over the paint | 106–116 mm | 51–61 mm |
| Lamp to body offset | same | same |
| Heights of 244,791 other items sampled across the strip | | identical |
| `floorAt` for a moving car, best of 5 × 1e6 calls | 39–62 ns | 32–53 ns |

Another 788 steps fell where the vehicle is faded out at the end of its line, including every 182 mm hop over the market's median planter. Those were never drawn.

The rule costs less than the bands it skips, and adds no draws, geometry or per-frame state.

## Verification

```sh
npm run test-pavement                           # no browser, network or server
node --import tsx tools/swarm/pavement/render.ts   # rewrites step.webp
```

The test drives traffic from `life.bin` and reads the instance matrices that `Actors.update` uploads for bodies, shadows and lamps at night. Both passes use the same renderer, roads, meshes and vehicle motion. The historical control in `source.ts` applies the original floor height to disposable copies of those poses. The integrated pass calls the current game directly. The test requires identical poses before and after drawing, and confirms that moving traffic stays 3 mm above the paint on every detailed model.

The later market-edge fix ends raised paving at `r = -7.65`. The test samples both sides of this edge, checks that parked vehicles, walkers and animals beyond it now stand at their own street heights, and checks the unchanged heights elsewhere. `integrate.patch` is kept only as a historical record.

### Limits

- No WebGL frame and no phone. The image comes from the portable renderer in Node, over a flat slab standing in for the road.
- The two buses are synthetic, driven along the real Lim Liak line. All 45 real buses in the strip run on a course and were already level.
- The headlamp pool floats 51–61 mm over the paint by its own design.
- Distant vehicle models sit 28–44 mm above their floor.
- A future vehicle meant to drive on raised paving needs `pavingY`.
