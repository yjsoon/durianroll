# Market lights

At ordinary night, the lamps, sign edges and shutters in Tiong Bahru Food Centre are lit. By day the hall is unchanged.

![Left: night on the base commit. Right: the same frame with the lights](proof.webp)

From the top: the opening view, the stall fronts, the middle of the aisle, and a stall across the courtyard. All are Lite renders of the real game.

## What lights up

- The 20 ceiling lamps and the counter tube under each of the ten aisle signs. Each lamp also warms the cross beam above it.
- The narrow margin that every sign box already leaves around its painted board: ten aisle menus, 73 wing menus, the hanging food centre sign and two exit signs. Light never covers a board.
- The shutter slats above each aisle sign, the vent box above each wing sign, and the counter and tiles behind each cook.

Positions come from the models in `hall.ts` and `market-wings.ts`. No fixture is new. The night system's own lamps are all outdoors, so none overlap.

## Integrate

```sh
git apply tools/swarm/market-lights/integrate.patch
```

The patch adds one call in `View.draw()`, straight after `map.cover()`, when the frame's cutaways are settled. It reads `(g as Game & { night?: boolean }).night`. Nothing is built until the hall is first shown at night, and switching to day disposes it.

A stall cut away for the camera takes its light with it. Distant stalls switch to the edge and shutter of their simple model. The ceiling lamps go with the roof, and everything goes in the ramp cutaway or when the hall is hidden. Nothing moves, so steady mode looks the same. No game state, item, cargo or shared material changes.

## Performance

| | Measured |
| --- | ---: |
| Draws in the hall at night | 2 |
| Draws by day, or outside the hall | 0 |
| Triangles, five positions along the aisle | 1,544 at most |
| Textures, downloads, lights, shadow passes | 0 |
| Per frame while the same stalls are in view | 0.4 to 3 µs |
| When a stall appears, hides or changes detail | 33 to 132 µs |
| Lite raster p50, 40 paired draws, off / on | 71.4 / 70.8 ms |

These are Node timings on a shared Linux orb, over two test runs. The raster difference is noise.

## Check

```sh
node --import tsx tools/swarm/market-lights/test.ts
```

It builds the real map in Node, with no browser, network or server, and passes with or without the patch. It traces 18,955 points back to the modelled surface behind them, checks that surface's colour, and looks out from 96 board faces for any light within 5 cm. It also covers cutaways, detail levels, steady mode, day, and disposal.

`play.ts <directory>` renders the stills and rolls down the aisle for ten seconds. Against the base commit, the four day stills were byte-identical, and the night roll ended at the same position with the same 64 pickups and no stalls.

**WebGL was not rendered**, and no phone or hardware GPU was tested. Lit faces sit 3 mm off their fixtures with a polygon offset; check distant sign edges for shimmer on a GPU. Colours are tuned in Lite.

## Provenance

Original code, geometry and colours, written for this branch. `proof.webp` is rendered from the game. No imported art, logos, fonts or audio.
