# Rolling pit

Four pit workers in spiky durian helmets run an endless wheel change. The gunner undoes the nut, the tyre rolls round the bay, two helpers send it back, and the jack drops for a cheer. A cat in ear defenders watches the moving tyre from the tool trolley. Base `a58632fa6e58153f1d39d2b016a7c37ffe1a2e40`.

![The cheer, WebGL at night](night.webp)

![Tighten, catch and steady pose in WebGL, then catch in Lite](night-poses.webp)

## Use

```ts
import { crew, work } from './swarm/rolling-pit'

const pit = crew()
pit.position.set(x, y, z)
scene.add(pit)
work(pit, seconds, steady) // each frame
```

- The bay spans X −2 to 2 and Z −2.5 to 2.5, and is 2.5 m high. Ground is y = 0.
- The crew works towards +X. Put the car or the track on that side, and the trolleys and lamp against the garage. For a bay on the other side of the lane, turn the group by π.
- One wheel change takes 8 seconds. The two tyres swap places, so the full loop is 16 seconds.
- The same `seconds` always gives the same pose. Offset it per bay, such as `seconds + 3 * i`, so neighbours do not move in step.
- `steady` holds one readable pose with no sparks. Repeat calls return at once.
- There is no `integrate.patch`, because nothing in a shared file needs to change.

The solid parts use the shared `mat`, so they take the scene's lighting. Lite has a fixed sun and no night mode, so the Lite stills tint `mat` blue-white. The parent decides how the whole race does that.

## Phone budget, per bay

| | Budget | Measured |
| --- | ---: | ---: |
| Draw calls | 16 | 16 |
| Triangles | 10,200 | 10,126 |
| Geometry, shared by all bays | 300 KB | 208 KB |
| Textures, lights, downloads | 0 | 0 |
| `work()` on this orb | | 0.01 ms |
| Whole Lite frame, track view, 480 × 300 | | 2.6 ms |

Draws and triangles come from `WebGLRenderer.info`, with the stage floor hidden. Times are from a Linux orb, not a phone. The meshes cast no shadows, so a shadow pass adds nothing. Flat dark ovals ground the crew instead. Hide far bays with `pit.visible = false` and skip their `work()` call.

## Check

```sh
node --import tsx tools/swarm/rolling-pit/test.ts
node --import tsx tools/swarm/rolling-pit/still.ts out    # Lite night stills
npx vite    # then /tools/swarm/rolling-pit/night.html?shot=cheer&play
```

The test measures every vertex against the bay through the full loop. It also checks that tyres roll without slipping, hands stay on the gun, jack and tyres, the loop closes without a jump, and Lite draws the night scene.

## Limits

- No physical phone or hardware GPU was used. WebGL ran in Chromium with SwiftShader.
- The practice hub stands in for a car. A parked car needs its side at x = 2 or beyond.

See [SOURCES.md](SOURCES.md).
