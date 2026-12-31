# Beacon decks

Roll towards Blk 619A Tampines at night. Some flats have warm windows, and the tubes over the void deck cast light on the ceiling. The effect now reaches 14, 15 and 16 storeys. This adds 2,522 eligible housing records to the old 13-storey range, out of 10,239 in the map.

![Early comparison at 619A, with the 13-storey limit on the left and the new limit on the right. The four rows show the approach, the deck, a distant view and a larger durian.](proof.webp)

## What the game draws

[Void windows](../void-windows/README.md) reads the actual glass, shutters and tube fixtures in each detailed model. This module sets the height limit and the chance that a window is lit. The choice is stable for each address and window. The probability is 36% in blocks of up to 13 storeys and 18% throughout blocks of 14 to 16 storeys.

`View.draw()` supplies the current lens position once block visibility and cutaways are settled. A camera can move up to eight metres between packs, even across the plane of a wall. The test for a back-facing pane allows that much travel before discarding it. A changed block, height, collection or visibility forces a new pack immediately. On WebGL the same sightline opens through the lamps and the building. Switching to daylight removes the layer and disposes both batches.

The ordinary camera submits **at most two draws and 16,000 triangles** for all nearby windows, tubes and ceiling glows combined. There are no additional textures, light sources, downloads or shadow passes. Both batches reuse their index and vertex buffers, and upload only their active range after a repack. If a dense view exceeds the triangle budget, whole blocks are omitted, furthest from the camera first. The reference mode for tests omits the camera argument to draw all faces without the cap.

Distant boxes stay dark. The detailed model normally appears within about 79 metres for a small durian, up to 118 metres for a larger one. The lights change with that model, without a fade. Street detail ends at a 40 metre diameter.

## Checks

Run from the project root with the existing dependencies. These commands load the current checkout and local map directly. No patch, browser, network or server is needed.

```sh
node_modules/.bin/tsc --noEmit
npm run test-void-windows
npm run test-beacon-decks
node --import tsx tools/swarm/beacon-decks/render.ts dist/beacon-decks
```

- The window test traces glass and tubes to actual geometry in ten buildings, then checks hidden and collected blocks. A sweep of 60 estates peaked at 7,856 triangles.
- The Beacon test switches the ordinary game to night and back twice and checks resource disposal. Seven addresses have reference fingerprints from the earlier low-rise renderer. The geometry check verified 80,275 omitted quads across three estates. Across 504 camera positions at seven dense estates, the layer peaked at 11,160 triangles with a 0.85 m durian and 15,364 at 39 m. A separate overload test combined several neighbourhoods and reduced 32,296 requested triangles to 13,650.
- The renderer saves a pair of Lite images per viewpoint, with the window layer on and off under the same night sky. It also compares each lit frame to an uncapped reference, pixel for pixel. A 12-second drive through 619A checks matching day and night positions, 16 pickups and no stalls.

| Lite viewpoint at 619A | Draws | Triangles | All faces |
| --- | ---: | ---: | ---: |
| 24 m approach | 2 | 2,122 | 4,090 |
| Void deck | 2 | 3,466 | 6,872 |
| 74 m approach | 1 | 472 | 1,160 |
| 12 m durian at 80 m | 1 | 1,840 | 4,090 |

The counts cover all nearby homes, including neighbours. The four images matched their all-face references. The approach and deck also matched in a separate software WebGL check on Mesa llvmpipe. Hardware GPUs and phones remain unmeasured. The commands print timing samples for the local machine, including repacks at dense estates and the cost of a cold jump.

## Sources

The game's [HDB and OpenStreetMap records](../../../public/map/HDB.txt) supply positions and storey counts under the licences listed there. Lit homes are fictional. Geometry and colours come from the game. The original branch's `integrate.patch` is kept for provenance only.
