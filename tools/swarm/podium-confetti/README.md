# Bay fireworks

Six volleys of multicolour fireworks open over the bay every 8 seconds: round blooms, tilted rings and drooping gold willows, each with two small companions.

![WebGL at 2.4 s](night.webp)

![WebGL with reduced motion](steady.webp)

![Lite at 2.4 s, then with reduced motion](lite.webp)

## Use

```ts
import { burst, fireworks } from './swarm/podium-confetti'

const show = fireworks(41) // the same seed always gives the same display
show.position.set(x, 0, z) // the middle of the bay, at water level
scene.add(show)
burst(show, seconds, steady) // every frame
```

`burst` depends only on the clock, so it can pause, replay or seek. Shells cross the end of the loop, so the wrap has no gap. With `steady`, it holds one composed frame of four volleys and stops uploading.

Shells climb from y = 0 and burst 53 to 88 m up. Allow for sparks 110 m out along X, 45 m along Z and 112 m up. The display reads from every side and was composed for viewers 150 to 260 m away. The parent owns the group: dispose of its two geometries when the race ends, but keep the materials, which all displays share.

There is no `integrate.patch`, because the race scene is the only caller and no shared file changes.

## How it is drawn

Lite skips `THREE.Line`, so each spark is two crossed, tapered ribbons in one merged mesh. Lite also gives each face a single colour, taken from its first corner, so the brighter end comes first. Halos are five nested low spheres in a second mesh. Both meshes are unlit and write no depth. WebGL adds their light, while Lite blends it, so halos are fainter there.

Halos swell over 0.6 s and never strobe. The mean brightness of the test view changes by at most 0.24 of 255 between frames at 30 fps.

## Phone budget

| | Limit | Measured |
| --- | ---: | ---: |
| Draw calls | 4 | 2 |
| Triangles, moving or still | 8,000 | 7,488 |
| Geometry | 700 KB | 416 KB |
| `burst`, median | | 0.27 ms |
| Lite at 390 × 844, median added per frame, including `burst` | | 2.24 ms |

There are no textures, downloads or point lights. Timings come from a Linux orb, and WebGL ran on a software GPU. No real phone has been tested.

## Check

```sh
node --import tsx tools/swarm/podium-confetti/test.ts
node --import tsx tools/swarm/podium-confetti/sheet.ts /tmp/lite.png 2.4,steady
npx vite # then open /tools/swarm/podium-confetti/gl.html?t=1,3,5,7 (also &steady, &yaw=1.3, &d=260, &w=390&h=844)
```

`gl.html` renders to an offscreen target. The dark skyline, water and road in the pictures come from `scene.ts`, a stand-in for the race that does not ship.

## Sources

The shapes, colours and timing are original and generated in code from a seed. They use the palette and sphere in `src/art.ts` and the random generator in `src/geo.ts`. No images, datasets, sounds or outside models are used. The display is illustrative and copies no real event.
