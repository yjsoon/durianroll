# Floating Fans

A 60 m night race grandstand with 560 cheering fans, 48 handheld flags, 12 tall banners and light sticks. Base `a58632fa6e58153f1d39d2b016a7c37ffe1a2e40`, branch `swarm/floating-fans`.

![Night render in WebGL](night.webp)

[Along the road](night-road.webp) and [LiteRenderer](night-lite.webp) show the same scene. References are in [SOURCES.md](SOURCES.md).

## Use

```ts
import { cheer, grandstand } from './swarm/floating-fans'

const stand = grandstand()      // grandstand(true) beyond about 80 m
stand.position.set(x, y, z)     // middle of the front edge, at ground level
stand.rotation.y = yaw
scene.add(stand)
cheer(stand, time, game.steady) // once per frame, seconds
```

Local space is metres, with the ground at y = 0. The front board is on x = 0 facing −X, and the stand runs from z = −30 to 30 and to x = 13.81. The highest point is 12.55 m. Nothing crosses that footprint while it moves.

`cheer` also accepts a parent group and poses every stand under it, including clones. Skip the call for stands that are out of view. The pose depends only on `time`, so stands given the same time move together; add an offset per stand to vary them. `steady` sets one still pose, and later steady calls upload nothing. Nothing flashes in either mode.

No shared file needs a change, so there is no `integrate.patch`.

## Parent scene

- WebGL needs lights from the parent. The preview uses `HemisphereLight(0xc4d8ff, 0x40507c, 1.5)` and `DirectionalLight(0xe6f0ff, 2.6)` from (−30, 48, 14). Light the stand from its road side. Fans, cloth and seats have normals leaned up and towards the road to catch it.
- `LiteRenderer` ignores scene lights and lights from a fixed sun direction, so a stand turned away from that sun is darker. It also fades fog to a fixed pale daytime colour. Set `renderer.backdrop` for the night sky and keep the fog range beyond the visible stands, or distant stands turn pale.
- Geometry and materials are cached for the page and shared by every stand. Remove a stand with `InstancedMesh.dispose()` on its instanced children. Disposing the shared geometry is safe but makes other stands upload it again.

## Phone budget

| | Near | Far |
| --- | --- | --- |
| Draw calls per stand | 13 (limit 14) | 8 (limit 9) |
| Triangles per stand | 26,118 (limit 27,000) | 3,042 (limit 3,500) |
| Geometry, shared by all stands | 355 KB | 46 KB |
| Matrices uploaded per moving stand per frame | 16.3 KB | 12.5 KB |

There are no textures, lights, sprites or shadow casters. One transparent draw holds the lamp halos, near only. Keep to one or two near stands in view and use far stands elsewhere.

On the Linux orb, `cheer` took about 0.03 ms per near stand. A full LiteRenderer frame at 844 × 475, with the preview road, took 14 to 20 ms near and 4 ms far. WebGL ran on SwiftShader, a software GPU. No physical phone has been tested.

## Reproduce

```sh
node --import tsx tools/swarm/floating-fans/test.ts
node --import tsx tools/swarm/floating-fans/shoot.ts /tmp/fans hero,close,front,side,rear,far:far --time=5
node --import tsx tools/swarm/floating-fans/shoot.ts /tmp/fans hero,close,far:far --lite --time=5
```

`:far` selects the far model, and `--steady` the still pose. The first render command needs `agent-browser` with Chromium. The test checks budgets, footprint over a full crowd wave, facing, culling bounds, buffer sharing, steady mode and frame to frame continuity.
