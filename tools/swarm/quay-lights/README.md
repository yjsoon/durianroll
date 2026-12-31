# Quay Lights

Navigation lights and lit bridge and cabin windows for the 30 ships that sail the harbour routes at night. Base `9ebfe4cbace370018b53bbab89088683469afe3c`, branch `swarm/quay-lights`.

![Container ship at 620 m in the game, WebGL](game.webp)

## What you see

Lights follow the bearing you see the ship from, as at sea. Green shows from starboard, red from port, both from dead ahead, and only the white stern light from astern. White masthead lights cover the forward 225°. Bridge windows are all lit; a fixed share of cabins is lit per ship. Beyond 5 to 10 ship lengths each row of panes blends into one strip, so small windows do not shimmer. Everything fades out before the haze hides the hull.

Nothing blinks or animates, so reduced motion needs no special case. The lights move only when the ship does.

## Integration

`integrate.patch` adds five statements to `src/harbour-view.ts`. `HarbourView` passes each moving hull's instance matrix to `QuayLights` right after drawing it, so the lights reuse the real position, course, scale, swell, culling and collection check. A collected ship is never drawn, so it has no lights.

`shipsLit(g)` reads `g.night` through a cast and is false in island play and on the cable ride. The patch does not add the `night` field; the shared night work owns it. The container-port tour (`?trip=container-port`) has its own scene and never reaches this code. Anchored ships stay unlit.

The material ignores scene fog and fades by vertex alpha, so it does not depend on the haze colour in either renderer.

## Budget

| | Limit in test | Measured |
| --- | --- | --- |
| Draw calls | 1 (brief: 2) | 1 |
| Triangles, busiest sampled view | 6,000 | 868 |
| Buffers, made on the first night frame | 400 KiB | 296 KiB |
| Night CPU in Node on the build machine | none | about 0.1 ms a frame |
| Night off | no mesh or buffer | none; one flag read and a skipped call per drawn moving ship |

Only the used part of the buffers uploads each frame. There are no textures, lights or downloads. No physical phone was timed.

## Test

From the repository root after `npm ci`:

```sh
node --import tsx tools/swarm/quay-lights/test.ts
```

It applies the patch to a temporary copy of `src` (or uses `src` if already integrated) and loads the shipped port data. It checks pane mounts against the ship models, sidelight sides against the course sailed, light positions at three times for all 30 ships, collection, island play, fading, depth separation, Lite pixels and the budget.

For real game captures, apply the patch, then run `node --import tsx tools/swarm/quay-lights/shoot.ts OUT_DIR container,ferry [--lite] [--day]`. It needs `agent-browser`.

![WebGL left, Lite right: 1.1 km, 4.6 km, container ship, ferry](night.webp)

The captures use a stand-in for the unpushed night palette: haze `0x515988`, hemisphere 0.56, directional 0.86. Sky, sea and land colours in them are not the final night art. The lights have not been seen with the real night branch.

## Attribution and provenance

All geometry, colours and code are original and written for this branch. Fitting positions come from the dimensions in this repository's `src/ships.ts` and `src/harbour.ts`. Ship routes come from the existing `public/map/harbour.bin`; its credits are in `public/map/HARBOUR.txt`. The light arcs follow the angles in the international collision regulations (COLREGs, Rule 21). No external media, logos, audio or models.
