# Rail resume source notes

Checked 31 December 2026 against `a58632fa6e58153f1d39d2b016a7c37ffe1a2e40`. This patch uses no external reference, dataset, image, sound or third-party text, and adds no data pack. Everything it reads is already in the game.

## Code read

- `src/swarm/mrt-snake/rail.ts:51–56` defines the brake pulse, 0.83 s × sin²(π·age/3) for three seconds. Lines 104–108 start it and set the 0.24 s pickup spacing.
- `src/mrt-data.ts:246–247` initialises `braked` and `release` to −∞ on each of the 70 trains. Line 292 subtracts the pulse from the timetable clock, at 17.5 m/s on the East West Line. The peak delay is 0.83 s × 17.5 m/s = 14.525 m, the shift the review measured at 1.5 s.
- `src/main.ts:303–359` writes the version 4 save. Lines 338–339 write `elapsed` and `streetTime`. Lines 538–567 restore it.
- `src/saves.ts:141–257` (`readRoll`) returns only listed fields, so a new key has to be passed through by name.
- `src/swarm/lunch-rush/index.ts:68–85` holds the crossing decision. The cycle is 28 s on pole `light/-2_-1/219`. The file decides at 1.55 s. Until 1.7 s, a fruit of 3 m or more whose rind is within 0.7 m of the crossing line holds it until the next cycle.
- `src/pavements.ts:61–68, 197–214` shows why the state was lost in play: removing a tile drops its materialised walkers, and re-adding it builds new ones.
- `src/game.ts:297–326` moves every listed actor in one pass, which is why one shared trip gives the same result as six identical copies.

## Review findings reproduced on the base

- MRT: `mC:EW12:12:5` taken at street time 0 with a 96 m fruit. A new `MRT` given the same time and inventory put car 4 14.524 m ahead at 1.5 s and 0.159 m ahead at 0.1 s.
- Crossing: a 3 m fruit at (−2495.2, −40.4) at 1.6 s, then 25 m away, tile rebuilt at 9 s. Slots 0–5 jumped 15.59, 15.59, 15.11, 15.11, 14.63 and 14.63 m.

## Existing attribution, unchanged

The MRT alignment and the crossing's signal pole come from layers already credited in `public/map/MRT.txt` and `public/map/JUNCTIONS.txt` and in `tools/swarm/mrt-snake/README.md` and `tools/swarm/lunch-rush/SOURCES.md`. The timetable, brake pulse, pickup spacing and the lunch crowd are invented for play.
