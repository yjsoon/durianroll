# Grid Lights

A start and finish gantry for the night race. Two towers with palm-fan crowns carry a beam over a 14 m road. The beam holds five pairs of red lamps, an LED board and a chequered band. Base `a58632fa6e58153f1d39d2b016a7c37ffe1a2e40`, branch `swarm/grid-lights`.

![Three reds, five reds, go and finish](night.webp)

## Use

```ts
import { gantry, lights } from './swarm/grid-lights'

const start = gantry() // metres, ground y=0, road towards −Z
scene.add(start)
lights(start, 3, false) // the first three pairs from the left
lights(start, 0, false) // reds out, board says GO
lights(start, 0, true) // FINISH, white chequers lit
```

`reds` is an integer from 0 to 5. `finish` changes the board and band; the lamps still follow `reds`. While any red is lit, the board says SINGAPORE. `gantry()` starts in the GO state, so call `lights` before the countdown is visible.

The caller owns the timing. `lights` only changes visibility and one draw range, so it can run every frame. Each `gantry()` owns its geometry and shares materials. Build one per site: a Three.js `clone()` would share the lamp state. To remove one, dispose its geometries and leave the materials.

Drivers approach from +Z. The full model is 21.6 m wide and 11.9 m tall. Everything within 7 m of the centreline, glow included, stays above 5.6 m. The tower feet begin 7.47 m from the centreline, so keep barriers and props clear of them. The model has no road paint, kerb or collision shape. No shared file needs a hook, so there is no `integrate.patch`.

## Phone budget

| | Limit in test | Measured |
| --- | --- | --- |
| Draws | 3 | 3 with reds, 2 without |
| Triangles, five reds | 9,000 | 7,714 |
| Geometry, all states | 900 KiB | 685 KiB |
| Textures, lights, buffer uploads after load | 0 | 0 |

If the renderer casts shadows, the frame adds one draw and 4,792 triangles to the shadow pass. The lamp halos are transparent and overlap a small part of the screen. These are workload counts. No physical phone was timed.

## Test

Run from the repository root after `npm ci`:

```sh
node --import tsx tools/swarm/grid-lights/test.ts [folder for Lite frames]
node --import tsx tools/swarm/grid-lights/render.ts [folder] [view...]
```

`test.ts` checks every triangle against the road opening. It then draws 14 light states in `LiteRenderer` and reads pixels at all ten lamps and across the board. `render.ts` needs `agent-browser` and draws the views in `stage.ts` with Three's WebGL renderer under blue-white floodlight. The road and kerbs in the pictures belong to that stage.

[Corner view in WebGL](corner.webp), [LiteRenderer](lite.png), [source notes](../../../public/swarm/grid-lights/SOURCES.txt). `LiteRenderer` has its own fixed daylight for toon surfaces, so the frame looks warmer there; the lamps and board match.
