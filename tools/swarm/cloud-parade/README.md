# Cloud parade

Five kinds of cloud on three slow banks replace the single spiky cumulus shape. It is the ordinary sky, so there is no mode, control or HUD.

**How to play.** Roll anywhere outdoors. `/?walk=siloso` has the widest view and `/?walk=merlion` puts a towering cumulus behind the skyline. Stop for half a minute and watch the near clouds pass the far ones. Reduced motion holds them still.

![Lite, before on the left and after on the right](lite.webp)

![WebGL at phone size: Merlion before and after, Siloso before and after](webgl.webp)

## Integrate

Base `72a340aee4ffc42cc30f81b549a27c3d0de8803b`, Node 24.

```sh
npm ci
dir=tools/swarm/cloud-parade
git apply --check "$dir/integrate.patch" && git apply "$dir/integrate.patch"
node --import tsx "$dir/test.ts"
npm run build
```

`src/tropics.ts` keeps the sun dome and swaps its cloud loop for `cloudParade()`. `src/view.ts` replaces two copies of three rotation lines with `drift(this.sky, t, g.steady)`. The banks are still children 1 to 3 of the sky, as Supertrees and Tekka expect. The other day trips that call `tradeWinds()` get the new clouds without changes. Pause, replay and saves are untouched.

## Why it does not flicker

The old puffs intersected one another. Outdoors the camera spans 0.035 m to 11,100 m, so a 24-bit depth buffer resolves only about 75 m at cloud distance and those seams flashed as they moved. Each new cloud is a stack of flat discs on parallel planes that never cross. WebGL paints them in order with no depth test. Lite keeps the nearer plane. Discs too small to hold a pixel are left out. `drift` advances by frame time, capped at 0.1 s, so a stall or a new clock cannot make the sky jump.

A flash is a pixel that changes and then returns within two frames. Both surveys cover six headings at 390 × 844, 360 frames in all.

| | Base | Cloud parade | New shapes at the old speeds |
| --- | ---: | ---: | ---: |
| WebGL flashes | 227,539 | 2,266 | 5,565 |
| Lite flashes | 181 | 23 | |
| Share of the Lite view that is blue, all headings | 58.6% | 58.9% | |

## Phone budget

The clouds may use 3 draws, 9,000 triangles and 350 KB. `test.ts` enforces this. There are no textures, downloads or per-frame allocations.

| | Base | Cloud parade |
| --- | ---: | ---: |
| Cloud draws, whole sky | 23 | 3 |
| Triangles, whole sky | 41,600 | 7,827 |
| Geometry | 4,742 KB | 274 KB |
| Build, median of 15 | 32 ms | 7 ms |
| Lite sky at 390 × 844, median of two runs | 2.15, 2.02 ms | 1.84, 1.72 ms |

Timings come from a two-core Linux orb. WebGL ran on SwiftShader, a software GPU, so no frame rate here describes a real phone, and none has been tested.

## Reproduce

Start a second checkout of the base with `node_modules` installed, and copy this directory into it.

```sh
BASE=/path/to/base node --import tsx "$dir/test.ts"     # Lite flicker, both builds
BASE=/path/to/base node --import tsx "$dir/bench.ts"    # Lite timing, alternated
node --import tsx "$dir/play.ts" /tmp/after             # four routes through play-route
npx vite                                                # open /tools/swarm/cloud-parade/gl.html, add ?old for the old speeds
npx vite preview                                        # then, with the printed address:
"$dir/browser.sh" http://localhost:4173 /tmp/browser    # real rolls in WebGL and Lite
```

## Sources

The shapes and colours are original and generated in code from a fixed seed. No images or datasets are used.

- [Meteorological Service Singapore](https://www.weather.gov.sg/climate-climate-of-singapore) lists cumulus among the most common low clouds here, usually covering three to four eighths of the sky by midday.
- The [WMO International Cloud Atlas](https://cloudatlas.wmo.int/en/cumulus-congestus.html) describes the nearly level, darker base and the cauliflower towers of cumulus congestus.

The arrangement, drift direction and speeds are illustrative.
