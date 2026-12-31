# Birdwatch: a myna is not a black pigeon

The Javan myna and rock pigeon now have small heads, slim bills, gripping toes, folded wings and square tails. Their markings read from a 72 cm durian, where each bird is about 33 to 56 pixels long in a 720-pixel-high view. Names, item IDs, sizes, pickups and the 12 m level-of-detail switch stay the same.

![Market birds after](evidence/market-after.webp)

[Same frame before](evidence/market-before.webp) · [Flush, forage and return, before left and after right](evidence/poses.webp) · Birdwatching walk [before](evidence/walk-before.webp) and [after](evidence/walk-after.webp)

## Apply and test

Built on `72a340aee4ffc42cc30f81b549a27c3d0de8803b`. The patch also applies to main at `846542f`.

```sh
git apply tools/swarm/birdwatch/integrate.patch
node --import tsx tools/swarm/birdwatch/test.ts
node --import tsx tools/swarm/birdwatch/evidence.ts .amp/in/orb-backup/birds
npm run badges
```

`badges` repaints the two birds in the shared `public/finds.webp`. This branch leaves that file alone, so the collection's thumbnails show the old birds until you run it. The turntable already shows the new ones.

`evidence.ts` imports nothing from this feature. Copy it into an unpatched checkout to film the before frames.

## How to play

* `/?walk=birds`: hold forward. Pigeons join the durian after about 2.5 seconds and mynas after about 8.
* `/?at=1.2844375,103.8324725&heading=142.07&d=1.37`: approach the pair outside the market. They flush, land and forage. Roll in again to collect them.

Look for two dark bars, a green and purple neck and pink feet on the pigeon. The myna has a black hood, yellow bill and legs, and a white wing patch that flashes when it flies.

## How it fits

`bird()` and `distantAnimal()` return early for these two kinds. Chickens keep their code and geometry. Both birds keep the original clocks, joints and swing angles for walking, flying, riding and gestures. Two things move differently:

* A peck also stretches the neck, by up to a tenth of body length, because the smaller head and bill would otherwise stop short of the ground.
* Feathers slide from the folded flank to a full wing as the existing flap opens. The flying pigeon spans up to 1.64 body lengths, up from 0.65.

The old myna and pigeon branches inside `bird()` and `distantAnimal()` are now unreachable. They stay for now because removing them would edit code the chicken team shares.

## Phone budget

`test.ts` enforces the limits. Counts are per bird; poses are baked once and shared.

| | Before | After | Limit |
| --- | ---: | ---: | ---: |
| Pigeon, near triangles | 3,010 | 1,672 | 1,700 |
| Myna, near triangles | 2,938 | 1,506 | 1,700 |
| Either, beyond 12 m | 68 | 112 | 112 |
| Largest pose in memory | 117 KB | 57 KB | 60 KB |

Draw calls, materials and textures are unchanged. After 13 seconds of the Birdwatching walk the scene held 263 meshes and 14 textures both ways, and triangles fell from 229,959 to 223,337. Baking a pose took under 1 ms on a Linux orb. No physical phone was measured.

## Sources

Shapes are original and modelled in code. No photographs, meshes or textures were copied. Published descriptions guided the proportions and markings:

* Javan myna: [Taxo4254, NUS](https://singapore.biodiversity.online/taxo4254/mainSpace/Acridotheres%20javanicus.html) for hood, slate underparts, lemon iris, primary bases, tail tip, white vent and crest under 13 mm; [AVS](https://avs.nparks.gov.sg/wildlife/encountering-wildlife/house-crows-pigeons-javan-mynas/javan-mynas) and [Birds of Singapore](https://singaporebirds.com/species/javan-myna) for field marks.
* Rock pigeon: [Wikipedia](https://en.wikipedia.org/wiki/Columba_livia) for length, wingspan, bill, tail and tarsus; [New Zealand Birds Online](https://www.nzbirdsonline.org.nz/assets/95597/1691914350-273_rock-20pigeon.pdf) for bars, rump, tail band, cere and iris; [Cornell Lab](http://www.allaboutbirds.org/guide/rock_pigeon/id/ac) for build.

Heads, eyes, bills and legs are slightly larger than life so they survive at 40 pixels. Wingspans are shorter than life to keep passengers clear of each other on the durian.
