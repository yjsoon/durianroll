# Runway stars

Changi's three mapped runways light up at night: white and yellow edge lamps, green and red thresholds, amber guard beacons at 68 mapped holding positions, and lit signs naming the runway and taxiway at each one.

| WebGL 2 | Lite |
| --- | --- |
| ![WebGL](webgl.webp) | ![Lite](lite.webp) |

Left to right, top to bottom: approach to 02L, across 02C from T9, holding at A9, leaving 02L at W5, the 20R threshold, all three runways. The frames use the real `Aerodrome` on a stand-in night stage: flat ground, darkened pavement and the 0x515988 haze. YJ's night grade is not on this base, so final colours need a look once both are merged.

## What is lit

- Edge lamps stand on the painted fixtures, 32 m either side of the centreline and at most 60 m apart. They show yellow to traffic with under 600 m of runway left, and white the other way.
- Threshold bars show green to landing traffic and red to traffic running out of runway. The colour is painted on opposite faces of each lens, so nothing updates per frame.
- "Marker beacons" are read as runway guard lights: an amber pair at each holding position. They stay steady. Real ones flash, which would break reduced motion.
- Each holding position has a pavement plate and an upright sign, such as `A9 20L-02R`. The back of the sign names the taxiway for traffic leaving the runway. Lit boards enclose the six blank day boards beside the runway ends.
- 46 positions carry the designator mapped in OSM. The other 22 have no mapped name, so they show only the runway.
- Lamps, signs and glows are drawn larger than life to read from the rolling camera. They are not for navigation.

## Integration

`integrate.patch` adds three lines to `src/aerodrome.ts`: an import, a field and an `update` call. The lights are a child of the pavement's group, so they vanish with it when all four terminals or the island are collected, indoors, in the finale and out of range. The class reads `g.night` and changes nothing in the game. It adds no items, colliders, saved state, lights, textures or timers.

With night off it does one flag check. No geometry is built or attached until the first night frame at the airport.

## Budget

| Durian diameter | Draws | Triangles | Geometry |
| --- | --- | --- | --- |
| under 40 m | 2 | 25,394 | 921 KiB |
| 40 to 500 m | 2 | 25,394 | 921 KiB |
| 500 m and over | 2 | 7,512 | 210 KiB |

One draw is opaque lamps and signs, the other is transparent ground glow. Each size is built once, when first needed. In the replay below, the lights took about 1.2 ms of a 58 ms Lite frame at 854 × 480 on the build machine. No phone has been measured.

## Check

From the repository root, after `npm ci`:

```sh
node --import tsx tools/swarm/runway-stars/test.ts     # no browser or server
node --import tsx tools/swarm/runway-stars/render.ts   # rewrites both sheets; needs agent-browser
git apply tools/swarm/runway-stars/integrate.patch
node --import tsx tools/swarm/runway-stars/test.ts     # now through the patched Aerodrome
node --import tsx tools/swarm/runway-stars/play.ts     # real game, night off against on
```

`test.ts` checks lamp spacing, taxiway fit, designator order, face colours, grounding against the game's terrain, budgets, draw counts and every way the lights hide. `play.ts` steers the same six-second roll past 02L twice and requires identical positions, pickups and camera. The proof renderer swaps Lite's fixed day haze for the night colour in a temporary copy.

## Sources

Runway ends and taxiway lines come from the packaged `src/changi.json`. That file drops taxiway names, so `holds.json` adds holding positions and designators from OpenStreetMap, © OpenStreetMap contributors, [ODbL 1.0](https://www.openstreetmap.org/copyright). `sites.ts` converts them with the transform in `public/map/build_changi.py` and snaps each to its packaged taxiway, always within 2.5 m.

- Overpass data timestamp: 2026-12-31T11:28:19Z
- Response SHA-256: `64d2fcb61bc2d8805fe04439414c8b73145deea0425a645445d48e47b3ce6769`
- Query: `[out:json][timeout:50];(way["aeroway"~"^(taxiway|runway)$"](1.31,103.965,1.41,104.03);node["aeroway"~"holding_position|navigationaid"](1.31,103.965,1.41,104.03););out body geom;`

Lines guarding the same exit are merged. A12 is left out: it lies past the levelled airfield, where the game's terrain already buries the taxiway. Sign wording follows general airfield convention and was not checked against Changi's actual signs. All geometry and lettering is original, using the game's own `stencil` strokes.
