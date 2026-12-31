# Void windows

At ordinary night, some homes are up on the low- and medium-rise HDB blocks around the durian, and the tubes in their void decks are on.

![Left: WebGL without the layer. Middle: WebGL with it. Right: Lite with it](proof.webp)

From the top: Blk 231 Ang Mo Kio (1977), the deck of Blk 174 Toa Payoh (1972), Blk 619B Tampines (2021) and Blk 79 Chay Yan Street (1937). These early images used a dusk preview. [Beacon decks](../beacon-decks/README.md) covers the current night lighting and how to capture it.

## What lights up

- Windows are read back from the walls that `estateBlock()` and the walk-ups actually built, using their atlas coordinates. Each lit pane covers glass only. Frames, transoms, bamboo blinds and doors stay dark, and laundry, sills and lift shafts still pass in front.
- Blocks 58 and 71 Seng Poh Road have modelled glass, so their panes sit on those boxes.
- Each void-deck lamp is the tube that `deckArt()` already hangs in that bay, plus a soft patch on the slab above it. There are no new fittings and no light sources.
- About a third of the windows are lit. The choice is a hash of the block and window, so it is the same on every visit, after a reload and on both renderers. Nothing flickers or moves.

Blocks light up to **16 storeys**, with fewer homes up above 13. [Beacon decks](../beacon-decks/README.md) sets both numbers and leaves out the walls that face away from the camera. Taller blocks stay dark in both their windows and decks.

## In the game

`View.draw()` updates the layer with the camera position after that frame's cutaways are settled. Daylight removes the layer and disposes its resources.

The layer draws only blocks in `map.details` that are visible that frame, plus 58 and 71. That is what keeps it off the horizon, removes it with a picked-up or hidden block, and drops it once the durian outgrows street scale. On WebGL it takes the wall's own cutaway around the durian. It changes no game state, cargo or save field.

## Budget

| | Limit | Measured |
| --- | ---: | ---: |
| Draws, all blocks together | 2 | 2 |
| Triangles, 60 estates across the island | 16,000 | 7,856 at most |
| Textures, downloads, lights, shadow passes | 0 | 0 |
| Per frame while the same blocks are in view | | 2.7 to 3.2 µs in two runs |
| Lighting a whole neighbourhood after a jump | | 11.9 and 34.5 ms peaks in two runs |

The original 12-second roll through Blk 619B with the flag off and on gave identical positions and 15 identical pickups, with no stalls. Lite raster p50 was 82.5 ms off and 81.1 ms on, which is within noise. These are Node timings on a Linux orb. WebGL ran in software Chromium. **No phone or hardware GPU was tested.**

## Check

```sh
node --import tsx tools/swarm/void-windows/test.ts
```

It builds the real map in Node with no browser or server. For ten blocks from 1937 to 2021 it traces every pane back to the pixel painted behind it, and every lens up to its modelled tube. It then hides and picks up each block and checks that none of its light is left.

The original preview used `play.ts` and `render.sh`. Use the [Beacon decks checks](../beacon-decks/README.md#checks) for ordinary gameplay and current night renders.

## Attribution and provenance

Original geometry and colours, written for this branch. No imported art, logos, fonts or audio. Block positions, storeys and years come from the game's existing [HDB and OpenStreetMap records](../../../public/map/HDB.txt), under the licences given there. Which homes are lit is invented and says nothing about real households.
