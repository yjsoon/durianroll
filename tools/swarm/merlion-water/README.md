# Merlion water

The Merlion now spouts one jointed stream of water. Roll through it and the water below the durian keeps falling, then the jet grows back from the cut. Ripples start only when water lands. Collect the Merlion and all of it goes at once.

## How to play

- **Shower:** open `/?at=1.2865826,103.8547133&heading=338.801&d=2.85` and hold ↑ or W (slide up on a phone). You reach the jet in about five seconds.
- **Collect:** open `/?at=1.2865374,103.8551913&heading=290.1&d=34.6` and hold forward for about three seconds. The Merlion needs a 34.4 m durian.
- **On foot:** `/?walk=merlion` starts beside the statue.

It is part of the ordinary roll. There is no new mode, control or HUD.

## Install and test

Base `72a340aee4ffc42cc30f81b549a27c3d0de8803b`, branch `swarm/merlion-water`, Node 24. Run `bench.ts` and `film.ts` before applying the patch to get the stock pictures.

```sh
npm ci
node --import tsx tools/swarm/merlion-water/bench.ts /tmp/before
node --import tsx tools/swarm/merlion-water/film.ts /tmp/film-before
git apply tools/swarm/merlion-water/integrate.patch
node --import tsx tools/swarm/merlion-water/test.ts
npm run build && npm run test-bay
```

The patch touches three shared files. `merlion.ts` swaps the old `Fountain` for `Spout`, brightens the stone and frees the water on collection. `map.ts` keeps calling the park after the statue is taken, so that release can run. `view.ts` opens the usual sightline window when the stream crosses in front of the durian.

`merlion-jet.ts`, buoyancy, contacts and the shower trigger are unchanged. Four stock and patched rolls with the same input end at identical positions.

## What scales, and how

| Part | Size |
| --- | --- |
| Arc path and width | Metres, from the same parabola as the hit test |
| Ripple radius | About 3 m for every durian, always over water |
| Ripple line and drops | Grow with the durian. The largest drop is 0.14 m at 0.6 m and 0.55 m at 30 m |
| Ripple height | Follows the water sheet, which rises as the durian grows |

## Evidence

- [Stock and patched, fixed cameras](before-after.webp): mouth, landing, in the jet, leaving. Forward is held in the last two rows.
- [Scale and collection](scale-collect.webp): the stock jet hid a 0.6 m durian. Stock also hid the water on collection, but kept its buffers.
- [390 × 844 WebGL](phone.webp): the first three frames follow a forced context loss and restore. The last three are the collection.

`test.ts` checks the arc against the hit test, link motion, cut and regrowth at 12, 20, 30 and 60 Hz, ripple size, twenty departures and returns, and collection at 20, 30 and 60 Hz. It failed as it should when I removed the map hook, the falling water, the timed regrowth or the fixed ripple size.

Two fixes came from watching replays. The stream covered small durians, so it now opens the sightline window. Shaded stone looked lavender in WebGL, so its tint is warmer.

## Phone budget

| | Stock | Patched | Limit in test |
| --- | ---: | ---: | ---: |
| Draws | 2 | 3 | 3 |
| Triangles, peak | up to 4,960 | 4,422 | 4,960 |
| Water update, p50 / p95 | 0.08 / 0.14 ms | 0.13 / 0.23 ms | p95 under 1 ms |
| Buffers | not measured | 91 kB | 160 kB |

There are no new textures, downloads or dependencies. Times are from a Linux orb running Node, so use them only to compare the two versions.

**Not tested:** a physical phone, a hardware GPU or touch input. Browser checks used Chromium with software WebGL and keyboard events. Chrome ran out of memory once after several full page loads in one session on the 4 GB orb. The collection passed in a fresh browser. I did not run the same sequence on stock.

## Sources

The code and art here are original. The arc follows the existing `src/merlion-jet.ts`. Fall time uses standard gravity. The statue is the game's existing sculpture, adapted from Fly Around SG (MIT) and credited in [MARINA.txt](../../../public/map/MARINA.txt). Only its tint changes. No new outside data or images were used. Colours, drops and ripple timing are artistic choices.
