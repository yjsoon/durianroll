# Close focus

Walkers do not hide the fruit in the first 15 seconds. Dining tables and the hanging name board do, and this branch gives those two the fruit's existing sightline cut while the fruit is in the food centre. Frames with a quarter or more of the fruit hidden fall from 160 to 7 in 28,864.

The earlier review counted frames where a walker, column or stall counter filled 15% of the view. That happens, but it is a different thing from the fruit being covered. This note measures both, says what was fixed and what was left alone, and shows how to repeat every number.

![Three recorded frames drawn by WebGL before and after](proof.webp)

Base `9ebfe4cbace370018b53bbab89088683469afe3c`. Node 26.15, Linux orb, four Intel Xeon 2.60 GHz vCPUs.

## Walkers fill the view at times, and almost never cover the fruit

`src/actors.ts` already drops any walker within 1.58 m of the lens or beside the eye line, so a close walker steps out of the picture before it reaches the fruit.

| Over 28,864 frames of the base | Walkers | Columns | Stall counters |
| --- | ---: | ---: | ---: |
| Worst share of the fruit hidden in one frame | 2.8% | 2.7% | 20.2% |
| Mean share of the fruit hidden | 0.00% | 0.00% | 0.15% |
| Frames where one of them fills 15% of the view | 18 | 1,091 | 2,558 |

On the demo route's first 5 seconds (151 frames at 30 Hz, 16:9), one walker fills 15% of the view in 4 frames, about 0.13 s, and no column or stall counter does. The fruit is 0% hidden in all 151 (`measure.ts --plays demo --seconds 5`). The review's "6 of 13 frames" did not reproduce here. A column or counter that fills the side of the frame is the room, not an obstruction: the fruit stays in view beside it.

## Tables and the name board do hide the fruit

A table pops out only when its centre is within 0.33 m of the eye line at the lens, widening by about half a fruit diameter at the fruit (`cutProps` in `src/map.ts`). Its top is wider than that. Swing the lens round with a table in between and the top covers up to 41% of the fruit for spells of up to 0.60 s. The name board over the aisle is hidden only once the lens is level with it (`Hall.cover`), so from a few metres back it can cover the whole fruit for 0.30 s.

Sample: the first 15 seconds of 64 runs at 30 Hz. Eight scripted plays (the game's demo driver, straight, weave, into the tables, along the stalls, looking around, orbiting, reversing) in landscape and portrait on the WebGL code path and in landscape on the Lite path, plus 40 seeded random-stick plays. Every run uses the real `Game`, `View` and map with real controls. Nothing writes a position, diameter or pickup.

| Sample | Build | Frames | Mean hidden | Worst frame | Frames ≥ 10% | ≥ 25% | ≥ 50% | Plays with a ≥ 25% frame | Longest ≥ 25% spell |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| scripted, landscape, WebGL rules | base | 3608 | 1.12% | 58.4% | 146 | 48 | 3 | 3 of 8 | 0.60 s |
| scripted, landscape, WebGL rules | fix | 3608 | 0.47% | 58.4% | 60 | 3 | 1 | 2 of 8 | 0.07 s |
| scripted, portrait, WebGL rules | base | 3608 | 0.80% | 27.9% | 147 | 18 | 0 | 1 of 8 | 0.30 s |
| scripted, portrait, WebGL rules | fix | 3608 | 0.49% | 20.2% | 92 | 0 | 0 | 0 of 8 | 0.00 s |
| scripted, landscape, Lite rules | base | 3608 | 1.12% | 58.4% | 146 | 48 | 3 | 3 of 8 | 0.60 s |
| scripted, landscape, Lite rules | fix | 3608 | 0.47% | 58.4% | 60 | 3 | 1 | 2 of 8 | 0.07 s |
| random sticks, landscape, WebGL rules | base | 18040 | 0.30% | 100.0% | 132 | 46 | 10 | 5 of 40 | 0.37 s |
| random sticks, landscape, WebGL rules | fix | 18040 | 0.07% | 26.2% | 23 | 1 | 0 | 1 of 40 | 0.03 s |
| all 64 runs | base | 28864 | 0.57% | 100.0% | 571 | 160 | 16 | 12 of 64 | 0.60 s |
| all 64 runs | fix | 28864 | 0.22% | 58.4% | 235 | 7 | 2 | 5 of 64 | 0.07 s |

| What covers the fruit | Worst frame, base | Worst frame, fix | Mean, base | Mean, fix |
| --- | ---: | ---: | ---: | ---: |
| Name board | 100.0% | 0.0% | 0.03% | 0.00% |
| Dining table | 41.4% | 0.0% | 0.32% | 0.00% |
| Roof fitting | 58.4% | 58.4% | 0.01% | 0.01% |
| Dish on a table | 28.4% | 28.4% | 0.04% | 0.04% |
| Seated diner | 26.2% | 26.2% | 0.02% | 0.02% |
| Stall counter | 20.2% | 20.2% | 0.15% | 0.15% |
| Stool | 6.5% | 8.6% | 0.00% | 0.01% |
| Walker | 2.8% | 2.8% | 0.00% | 0.00% |
| Column | 2.7% | 2.7% | 0.00% | 0.00% |

The roll itself is unchanged: position, diameter and pickup count match frame for frame between the builds in every pair the test compares. All rows are in [measurements.json](measurements.json).

## The fix reuses the sightline that buildings already have

[`closeFocus`](../../../src/swarm/close-focus/index.ts) is 52 lines. Once a frame it hands the two table batches and the name board to `Sightline.use`, so fragments between the lens and the fruit are discarded in a feathered circle and everything beside or behind the fruit stays. `src/sightline.ts` did not need extending. The Lite renderer reads the same material flag, so the one call covers both renderers.

[integrate.patch](integrate.patch) is the only shared change: one import and one call in `View.update`, beside the existing `openFrames` loop.

Cached materials needed four precautions.

- The shared art material `mat` also draws pickups, the fruit's cargo and the player. It is never edited. Only the two table batches and the board's two meshes point at a different material object.
- `Sightline` makes one cut copy per original material. Tables take the copy of `mat` that the town's landmark models were given at load, so tables add no material. The board's poster gets one new copy, which keeps the poster's texture object.
- Table batches are created the first time a table of that detail level is drawn, so the call repeats every frame. A repeat costs two map lookups.
- `Sightline.use` skips anything it has visited, even after `restore`. Street tables share the two batches, so on leaving the hall the batches are restored, and on a return visit the module puts back the cut material it remembered instead of calling `use` again. Nothing outside the food centre changes.

## Budget

| Cost | Added |
| --- | --- |
| Draw calls, triangles, geometry, textures | 0 |
| Materials | 1 (cut copy of the board's poster material) |
| Shader programs | Up to 2 variants, each compiled the first time it is drawn: instanced toon with the cut (tables), textured basic with the cut (poster) |
| CPU per frame | About 44 ns indoors and 11 ns outdoors on this orb (3 million calls each) |
| Fragment work | The sightline test on table and board fragments only |
| Save keys, listeners, timers, assets, dependencies | 0 |

## What was left alone

- Stall counters cover at most 20.2% of the fruit, when the player presses it against a counter with the lens inside the stall line. `Hall.cover` already removes the whole stall once the lens goes behind it. Cutting stalls would also need the menu strip, servings and steam to follow.
- Dishes stay on a table that has been cut and can cover up to 28.4% of the fruit for two or three frames. They share batches with food on the floor, so cutting them would hide pickups near the fruit or cost a draw call per dish kind.
- One seated diner frame at 26.2% and one roof-fitting frame at 58.4%, each a single frame as an existing pop-out catches up.
- Walkers, columns, routes, vehicles, physics and counters are untouched.

## Apply and check

```sh
npm ci
node --import tsx tools/swarm/close-focus/test.ts
git apply --check tools/swarm/close-focus/integrate.patch
git apply tools/swarm/close-focus/integrate.patch
node --import tsx tools/swarm/close-focus/test.ts
npm run build
```

The test needs no browser or server and takes about a minute (68 s on this orb). It runs on the base checkout, where it makes the patch's call itself, and on a patched checkout, where it undoes `View`'s call to show the base. It checks that:

- the two shader rules the meter ports by hand still match `src/sightline.ts` and `src/lite.ts` line for line;
- the meter reads a hand-computed scene correctly, and a cut opens a window without removing the surface or touching anything behind the fruit;
- tables share an existing cut material, the poster keeps its texture, `mat` and other pickup batches stay plain, and batches are handed back outdoors and cut again on return;
- in the real opening a table covers 41% of the fruit on the base and 0% with the fix (orbit play, both renderers' rules), and the name board 100% against 0% (random play 139);
- the roll, growth and pickups are identical between builds, as are the food centre's draw calls and triangles;
- after rolling out to the street the table batches are plain again.

Other tools in this directory:

```sh
# One play, with ID pictures of each second and each badly covered frame
node --import tsx tools/swarm/close-focus/measure.ts --plays orbit --frames /tmp/close-focus/frames
node --import tsx tools/swarm/close-focus/measure.ts --plays orbit --frames /tmp/close-focus/fixed --fix
# The whole sample, before and after: about 20 minutes on four cores
node --import tsx tools/swarm/close-focus/report.ts --out /tmp/close-focus
```

## How the numbers are made, and how far to trust them

[meter.ts](meter.ts) draws every visible opaque mesh of the real scene into an object-ID and depth buffer, with near-plane clipping, instancing and the `visible` flags that the game's own pop-outs set. Materials carrying the sightline flag get the fragment rule from `src/sightline.ts`, or the screen-circle rule from `src/lite.ts`, ported to JavaScript. "Hidden" is the share of the fruit's sphere, on screen, with something else in front. Its cargo and sparkles count as the fruit. Frames are metered at 320 × 180, 180 × 390 or 160 × 90.

[stage.ts](stage.ts) runs `View` on the WebGL code path with a renderer stub, and on the Lite path with a `LiteRenderer` that skips painting. Physics steps at 60 Hz and the view at 30 Hz, like `capture.ts`.

The port was checked against real WebGL. [webgl.html](webgl.html) draws three recorded frames ([poses.json](poses.json), written by [pose.ts](pose.ts)) with three's `WebGLRenderer`: the real hall, pickups, fruit, `Sightline` and `closeFocus`. It counts fruit pixels by drawing each frame with and without the fruit. The picture at the top is that page.

| Frame | WebGL, base | WebGL, fix | Meter, base | Meter, fix |
| --- | ---: | ---: | ---: | ---: |
| orbit, 4.3 s (table) | 45.4% | 12.4% | 43.9% | 11.1% |
| orbit, 7.4 s (table) | 44.1% | 8.1% | 40.7% | 6.3% |
| random 139, 8.3 s (name board) | 95.1% | 0.0% | 95.9% | 0.0% |

To repeat it, run `npm run local` and open `/tools/swarm/close-focus/webgl.html`. What remains hidden in the two table frames is dishes and a stool.

Limits:

- The WebGL check ran in headless Chromium (WebGL 2) in the orb. No phone or hardware GPU was used, so shader compile time and frame time on a device are not measured.
- The page has no walkers and uses the fruit's real silhouette where the meter uses a sphere, which accounts for the few points between the two.
- Sixty-four runs sample the opening; they do not bound it. A player can still find a frame nobody played.

## Provenance

All code here was written for this task against the repository's own modules. The meter's two rules are transcriptions of `src/sightline.ts` and `src/lite.ts`. The harness follows `capture.ts` and `tools/play-route/route.ts`. No third-party code, art, data or dependencies were added, and nothing was placed under `public/`.
