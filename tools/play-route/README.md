# Play a route offline

Run from the repository root with the game's usual dependencies installed.

```sh
node --import tsx tools/play-route/cats.ts
node --import tsx tools/play-route/cats.ts tools/play-route/evidence
node --import tsx tools/play-route/obstacle.ts
```

The cats test holds forward on `/?walk=cats` at 20, 30 and 60 Hz. It requires five distinct coats, unique pickup IDs and no stalls. An output directory adds JSON records for each rate and a sequence of real 640 × 360 Lite frames from the 30 Hz run. The second test idles, rolls into the wall of Block 58 and reverses away. It checks the stall detector and one 360 × 640 portrait frame.

## Adapt the example

From `tools/swarm/<slug>/`, import the utility and choose an existing walk or a legal starting pose in game metres. A new outing uses `start: { x, z, yaw, d, pitch? }` with yaw in radians clockwise from north. Use `enter({ game, map, view })` once to call your tested entry hook. Keep the normal feature update and draw hooks in the game. Include any shared-file changes in the expedition's integration patch.

```ts
import { play } from '../../play-route/route'

const result = await play({
  start: 'cats',
  hz: 30,
  seconds: 20,
  controls: ({ time }) => time < 1 ? {} : { forward: 1 },
  done: ({ game }) => !!game.walk?.done,
})
console.log(result.completed, result.stalls)
```

Each run starts a fresh Game, IslandMap and View. Run sequentially in a dedicated Node process because the local worker, canvas globals and tile reader are shared. Controls start at frame zero. Return `side`, `forward`, `turn`, `pitch` and `zoom` axes in [−1, 1] and booleans for `boost` and `flick`. Release by omitting an input. Like `src/main.ts`, each frame runs `ceil(90 / hz)` physics substeps and rolls the shell after each. Optional `capture(frame)` selects frames after movement and `png(frame, buffer)` receives the image. Use `size: [width, height]` to change the starting viewport.

## Reading the record

- `inputs` logs changes. `trace` samples the initial pose, each second and the end. `pickups` records contacts after collection, including IDs, spans and player positions. A stall means continuous movement input for at least one second with less than 20 cm displacement from the last progress point. Inspect flagged intervals for deliberate stops or turns.
- `loadMs` spans game construction through initial view and tile preparation. Later runs can reuse module and file caches. `mapBytes` counts compressed worker reads including repeats, excluding atlas images. Measure any separate feature pack independently.
- `updateMs` and `viewMs` give wall-clock p50 and p95 per simulated frame after the first second. Updates include pickups, attachment and shell rotation. View timing includes map and camera work on frames without rasterization. Tile waits, scene sampling and PNG encoding are excluded. `rasterMs` includes all selected Lite frames, including first-use costs. Compare multiple runs on the same host.
- Scene counters include all objects plus visible meshes, unique geometries and diffuse textures, and instanced triangles before camera culling. Each `captures` entry counts actual Lite mesh submissions and their input triangles after object culling. This harness omits browser UI, GPU measurements, network timing and adaptive quality. Follow [the expedition checklist](../../docs/expeditions.md) separately for WebGL, interactive controls, pause, resize and resource lifetime.
