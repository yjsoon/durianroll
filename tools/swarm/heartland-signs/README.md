# Heartland signs

At night the trim around the names on MRT entrances lights up: the band in the line or station colour, and a thin warm strip beside the name board. It covers the 183 street entrances and 41 elevated stations the map already has.

![Before and after](proof.webp)

Left is before, right is after. From the top: Ang Mo Kio and Mayflower in the real game (LiteRenderer), then Mayflower, Maxwell, Ang Mo Kio and Mayflower from 83 m in WebGL 2. The sky, ground and moonlight in the WebGL rows belong to the preview.

## What it lights

The map has no freestanding sign blades, so none were added. The signs are the boards that `wayfinding()` in `src/mrt-art.ts` puts on each building. Their lettering is already unlit and was already readable at night, so it is left alone. The painted trim beside it went dark, and that is what this module lights.

- Most entrances light the band under the roof and the pale strip below it, on all four sides.
- Havelock, Maxwell and Outram Park exit 8 have roofs that cover the band. Only a narrow strip lights at each end.
- Elevated stations light the band over the fare gates, between the columns, and the foot of the street-level board. The band keeps the station's own daytime colour, such as yellow at Clementi. Platform-level boards are unchanged.
- The two Raffles Place pavilions have no coloured trim and stay dark.

## Integrate

```sh
git apply tools/swarm/heartland-signs/integrate.patch
```

The patch changes `src/mrt.ts` and two lines of `tools/swarm/rail-glow/test.ts`. That test compares every mesh on the railway, so it has to skip this one by name.

`MRTView.update` already receives `g.night` from `src/map.ts`, so the module never reads the flag itself. Each sign uses the matrix just given to its building, so it follows the relief. The lights show only while the name board does: durian under 95 m, entrance within 115 m, elevated station within 330 m. They dim towards those limits. They go when the building is collected, swapped for its distant model or cut away from the camera. Nothing animates, so steady mode needs no special case.

## Budget

| | |
| --- | --- |
| Draws | 1 at night near a sign, 0 otherwise |
| Quads | 8 per entrance (4 on the three roofed styles), 10 per elevated station (6 at Pioneer) |
| Densest spot found | 34 quads, capacity 128 |
| Buffers | 14 KB, first built at night |
| CPU | about 0.004 to 0.007 ms for six signs, in Node on the build machine |

One opaque `MeshBasicMaterial` with vertex colours. No textures, lights, shadows or transparency. A full buffer leaves further signs dark.

## Check

After `npm ci`, from the repository root:

```sh
node --import tsx tools/swarm/heartland-signs/test.ts [folder for frames]   # no browser, network or server
node --import tsx tools/swarm/heartland-signs/render.ts <that folder>       # rewrites proof.webp; needs agent-browser
```

The test applies the patch to a temporary copy, or uses the checkout if it is already applied. It checks that:

- on all 226 signs, every lit face is the first thing seen from outside, 1 cm in front of the model, and clear of the name (the end band overlaps the top 4 cm of the board, as it does by day);
- with night on and off, every other railway mesh except the train lights matches at 226 positions, on sloping ground and at eight durian sizes;
- lights go with a hidden or collected building, and in the same frame that night ends;
- three-second rolls at Ang Mo Kio and Mayflower give the same player, camera and pickups day and night, with one extra draw.

Not checked: a phone, a physical GPU, or the full game in WebGL. The WebGL rows draw only the railway. The game frames use a fallback font because Node does not load Nunito.

## Provenance

All geometry is original code. Positions and colours come from the game's own models and `src/mrt-data.ts`. There are no logos, photographs, audio or outside files. Station data is unchanged and credited in [MRT.txt](../../../public/map/MRT.txt). Built by Amp on `6573e745b65608715e59be828a6e17ba9488f1fe`.
