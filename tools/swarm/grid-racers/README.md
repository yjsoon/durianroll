# Grid racers

Four parked single-seaters for the night race. Base `a58632fa6e58153f1d39d2b016a7c37ffe1a2e40`.

![Starting grid under night light](night.webp)

```ts
import { racer } from './swarm/grid-racers'
const car = racer(2) // livery 0 to 3
const distant = racer(2, true)
```

`racer(livery, far?)` returns a new `THREE.Group` in metres: tyres on y = 0, nose towards -Z, centred on a 5.35 x 1.9 m footprint. The tallest point is 1.06 m. Move, turn or scale the group. An unknown livery gives livery 0. Nothing animates.

Groups share cached geometry and materials, so remove a car without disposing them. `racerSize` and `racerNames` are exported too.

| Livery | Name | No. | Theme |
| --- | --- | --- | --- |
| 0 | Nine Layer | 9 | Kueh lapis: steamed pink, white, yellow and green layers |
| 1 | Corner Kopitiam | 50 | Cream enamel, coffee with a foam line, red trim, old floor tiles |
| 2 | River Kingfisher | 72 | Cobalt back, orange breast, white throat, cyan feather tips |
| 3 | Midnight Husk | 38 | Durian thorns with yellow flesh along the split |

## How it draws

The body is one draw with the game's cel material. Livery edges and numbers are cut into the mesh, so there are no textures and both renderers show the same sharp paint. The near car adds one transparent unlit draw for the rain light, wing strips and their glow. These face rearward only. The far car paints its lamps into the single body draw.

The back of the rear wing flap uses upward normals. It would otherwise sit in shade from behind, where the number matters most.

## Phone budget

| | Near | Far |
| --- | ---: | ---: |
| Triangles, limit | 8,000 | 1,400 |
| Triangles, measured | 6,857 to 7,913 | 1,274 to 1,344 |
| Draws | 2 | 1 |
| Shadow caster | yes | no |

Keep at most four near cars, and switch to far beyond about 25 m. All eight bodies and the lamps take 1.6 MB of buffers. There are no downloads.

Measured on the Linux orb (Xeon 2.60 GHz, Node 26), LiteRenderer at 640 x 360:

| Scene | p50 | p95 |
| --- | ---: | ---: |
| 4 near | 4.2 ms | 6.7 ms |
| 4 near and 12 far | 5.4 ms | 8.9 ms |

The first call for each near livery builds its mesh, about 100 ms here and longer on a phone. **Call `racer()` for the liveries you need while the race loads**, not mid-race. Four far cars built in 40 ms.

No physical phone or hardware GPU was tested.

## Check it

```sh
node --import tsx tools/swarm/grid-racers/test.ts
tools/swarm/grid-racers/sheet.sh /tmp/racers
```

The test draws every car in LiteRenderer from 24 angles. It checks size, direction, budgets, shared buffers, holes from back-face skipping, near and far outlines, lamp visibility, and that no two liveries look alike from the chase view. `sheet.sh` needs `agent-browser` and renders the pictures here in Chromium WebGL (SwiftShader) and LiteRenderer.

`integrate.patch` only adds a `test-grid-racers` script to `package.json`. The module works without it.

![The same grid in LiteRenderer](lite.webp)
![Front three quarters](front.webp)

Sources: [SOURCES.md](SOURCES.md).
