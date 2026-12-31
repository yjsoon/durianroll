# Race snacks

Three snack tokens for the night race: a curry puff cut open on potato and egg, a nine-layer rainbow kueh with its top layer peeling off, and an iced gem biscuit. Base `9ebfe4cbace370018b53bbab89088683469afe3c`.

![WebGL, five turns of each snack](webgl.webp)

![WebGL on a stand-in track, at 6, 14 and 26 m](track.webp)

![The same turns in Lite](lite.webp)

![The glint at 0, 0.45, 0.9 and 1.35 s](glint.webp)

## Use

```ts
import { glint, treat } from './swarm/race-snacks'

const snack = treat(1) // 0 curry puff, 1 rainbow kueh, 2 iced gem
snack.position.set(x, 0.8, z) // y = 0 is the middle of the snack
scene.add(snack)

snack.rotation.y = seconds // the parent turns it
glint(seconds, steady) // once a frame, for every snack at once
```

**The star only twinkles if the race calls `glint`.** Without it, each star stays at full size and flashes past as the snack turns. Lite never calls `onBeforeRender`, so a mesh cannot run its own clock in both renderers. `glint` depends only on the time passed in, so it can pause or seek. Pass `steady` for reduced motion.

Snacks are 0.98 m wide and face +Z. Each call to `treat` returns a new mesh on shared geometry and one shared material. **Remove a snack without disposing either.** All snacks of one kind twinkle together, and the three kinds take turns every 0.6 s.

There is no `integrate.patch`, because no shared file changes.

## How it is drawn

The material is an opaque `MeshBasicMaterial` with vertex colours. Light from above and from both faces is baked into those colours, so the snacks need no lamps and no side goes dark in a spin. Lite gives each face one flat colour, so it looks faceted where WebGL looks smooth.

The star is 32 triangles inside the same mesh: one star over the front and one over the back. `glint` rewrites only those 18 points.

## Budget

| | Limit | Curry puff | Rainbow kueh | Iced gem |
| --- | ---: | ---: | ---: | ---: |
| Triangles | 1,000 | 882 | 768 | 708 |
| Draws | 1 | 1 | 1 | 1 |
| Width | 1 m | 0.98 m | 0.98 m | 0.98 m |
| Height | | 0.76 m | 0.91 m | 0.93 m |
| Geometry | | 23.8 KB | 19.7 KB | 14.9 KB |

`glint` takes about 3 µs a frame for all three and uploads 648 bytes for each kind. There are no textures or downloads. These figures come from a Linux orb, where WebGL ran in headless Chromium. No real phone or hardware GPU has been tested, and the snacks have not been placed in the race itself.

## Check

```sh
node --import tsx tools/swarm/race-snacks/test.ts
node --import tsx tools/swarm/race-snacks/sheet.ts /tmp/lite.png close 0.9
npx vite # then open /tools/swarm/race-snacks/gl.html (also ?view=track, &t=0.45, &steady, &turn=0.7, &play)
```

The test needs only the repository's installed packages. It draws every snack in the real Lite renderer with a stub canvas. It checks the budgets, size, centre, sharing, glint loop, front and back stars, brightness from every side, holes from back-face culling, and each snack's colours at 20 m.

`scene.ts` holds the stand-in track. It does not ship.

## Attribution and provenance

The shapes, colours and motion are original, written as code for this branch by Amp. They depict everyday Singapore snacks in general, not any brand's product. No outside models, images, textures, fonts, logos, audio or datasets are used, so there is nothing to credit. The code uses only `three`, which the game already ships.
