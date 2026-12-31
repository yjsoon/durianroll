# Beacon decks

At ordinary night, HDB blocks of 14 to 16 storeys now have homes up and void-deck tubes on, including Blk 619A Tampines. That is 2,522 of the 10,239 mapped blocks. [Void windows](../void-windows/README.md) stopped at 13.

![Before on the left, after on the right: 619A from 24 m, its void deck, from 74 m, and with a 12 m durian from 80 m](proof.webp)

## Integrate

```sh
git apply tools/swarm/beacon-decks/integrate.patch
```

The patch changes `void-windows` to use this module, passes the camera position from `View.draw()`, and extends the `void-windows` test and README. The game is unchanged until it is applied.

## Implementation

- **Height.** `maxStoreys` is 16. The housing record's storey count decides, as before.
- **Restraint.** 18% of windows are lit above 13 storeys, against 36% below. Light on blocks up to 13 storeys is identical to before.
- **Facing cull.** Both renderers already discard a lit pane seen from behind, after paying for its vertices. `facing()` leaves those quads out of the buffers. It allows for the camera moving 8 m, and the layer packs again once it has moved further.

It is still the same two `MeshBasicMaterial` draws with vertex colours. There are no lights, textures or shadow passes. By day the layer does not exist.

## Performance

The cap stays at 16,000 triangles. Main already broke it: the old 60-estate sample missed 5 homes where low-rise blocks alone passed it.

| Triangles in the layer | Before | 16 storeys, no savings | This branch |
| --- | ---: | ---: | ---: |
| 60-estate sample, 0.85 m durian | 10,466 | 16,158 (reported) | 7,856 |
| Worst front door, 0.85 m | 17,560 | 44,152 | at most 12,890 |
| Worst front door, 30 m | not measured | not measured | at most 15,520 |
| Worst of 36,000 poses around the 60 densest doors, 0.85 m | not measured | not measured | 12,704 |
| The same, 39 m | not measured | not measured | 15,070 |
| Worst pose in `test.ts`, 39 m | not measured | not measured | **15,364** |

The first two front-door figures cover the 8,014 homes up to 16 storeys. This branch's cover all 10,239, and were taken at a 22% share, so 18% can only be lower. The survey scripts are not committed. `test.ts` repeats a smaller sweep of seven dense estates.

Far costs more than near because the game details blocks up to 118 m away for a large durian, against about 79 m for a small one. Beyond that, blocks are plain boxes with no lights. Headroom is about 4% at 39 m, so a higher share or a 17th storey needs a new sweep.

| Time, Node on a shared Linux orb | |
| --- | ---: |
| Frame with nothing to repack | about 2 µs |
| Repack after 8 m of camera travel, seven dense estates | p50 0.5, p95 0.9 ms |
| The same, slowest single repack in each of five runs | 3 to 28 ms |
| First lighting of a neighbourhood, 60 estates | 16 to 27 ms at worst (14 ms before) |

Three alternated 12-second rolls under 619A gave the same poses and the same 16 pickups. View p50 was 1.00 to 1.21 ms before and 1.12 to 1.25 ms after. Raster p50 was 83.9 and 82.3 ms. The ranges overlap, so no slowdown is shown or ruled out below about 0.1 ms.

## Verification

```sh
node --import tsx tools/swarm/beacon-decks/test.ts
```

It needs no browser, network or server. It patches a disposable copy, type checks it, and runs the extended `void-windows` test, which traces panes to painted glass and lamps to modelled tubes at 14, 15 and 16 storeys. It then checks the height limit on built blocks, that low-rise light is unchanged, that no culled quad could be seen from anywhere within 8 m, and the cap near and far.

`render.ts <directory>` rebuilds the stills and the paired roll. Run it before integration. At all four stops the cull changed no pixel, and daytime frames were identical before and after.

**Not verified:** WebGL output, any phone or any hardware GPU. The brief ruled out a browser. On a phone, look for hitches while rolling through Bidadari (postal 362206), where repacks are largest.

Known limit: from about 80 m with a small durian, 619A is still a distant box and stays dark (third row). Its lights appear with the detailed model, without a fade, as on lower blocks.

## Provenance

Original code and colours for this branch, built on `void-windows` (`2560626`, already on main). No copied art, logos, fonts or audio. Storeys and positions come from the game's [HDB and OpenStreetMap records](../../../public/map/HDB.txt), under the licences given there. Which homes are lit is invented.
