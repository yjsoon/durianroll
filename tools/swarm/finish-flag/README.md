# Finish flag

A tiny volunteer marshal waves a black-and-cream chequered cloth from a post beside the finish. Race art only. Base `9ebfe4cbace370018b53bbab89088683469afe3c`, branch `swarm/finish-flag`.

![Six moments of the wave in WebGL](wave.webp)

## Use

```ts
import { marshal, wave } from './swarm/finish-flag'

const official = marshal()
scene.add(official)
wave(official, raceSeconds, game.steady) // every frame
```

Units are metres with the ground at y = 0. The right-hand rail is x = 0, the road lies towards −X and cars drive to −Z. Place the group's origin on the rail at the finish line.

`wave` depends only on the time it is given, so pausing, seeking and replaying work without a reset. One sweep out and back takes 1.6 s. The marshal's gaze takes four sweeps, so the whole loop is 6.4 s. `steady` holds one pose with the cloth open to the cars, uploads it once and then does no work.

Each `marshal()` owns its geometry and shares the game's cel material. A Three.js `clone()` does not move. To remove one, dispose its geometries and leave the material.

## Where it stands

| | Metres |
| --- | --- |
| Marshal | 0.95 tall, centred 0.55 behind the rail, chest facing −X, face turned to the cars |
| Post | x 0.15 to 0.95, all on the positive side |
| Soles | y 3.44, on a stool on the deck at y 3.16 |
| Marshal and cloth, whole loop | x −0.26 to 1.58, y 3.44 to 5.49, z −0.32 to 1.04 |

The brief's "gap of at most 1 m" is read both ways: she stands within 1 m of the rail, and nothing reaches more than 1 m over the road. The cloth and stick pass 0.26 m over it, above y = 3.4. Nothing spans the track.

## Budget

| | Limit | Measured |
| --- | ---: | ---: |
| Draws | 4 | 3, or 4 with a shadow pass |
| Triangles | 4,500 | 4,404 |
| Geometry | | 238 KiB |
| Uploads per moving frame | | 112 KiB |
| Uploads per steady frame | | 0 |

Only the post casts a shadow. A shadow pass redraws its 836 triangles. There are no textures, lights, transparent surfaces or downloads. `wave` took about 0.15 ms on the Linux orb. No physical phone or hardware GPU was timed.

The limbs and cloth are posed on the CPU because `LiteRenderer` has no skinning or custom shaders. Both renderers therefore draw the same vertices. Each thread of the cloth is integrated outwards from the stick, so it folds without stretching.

## Check

From the repository root, after `npm ci`:

```sh
node --import tsx tools/swarm/finish-flag/test.ts
```

The test needs no browser, server, canvas package or files. It checks the budget, cloth colours, 256 poses against the bounds above, thread length, fold depth, rhythm, seeking, the loop seam and the steady pose. It then draws the marshal and the cloth in `LiteRenderer` from four road cameras at five moments. A solid 3 m barrier must not hide a single pixel of either.

The pictures come from two other scripts. `render.ts` needs `agent-browser` and uses WebGL (SwiftShader here). `lite.ts` uses the repo's canvas package.

```sh
node --import tsx tools/swarm/finish-flag/render.ts /tmp/flag wave close 0.1,0.4,0.6,0.8,1.2,1.4 3 1500 1000
node --import tsx tools/swarm/finish-flag/lite.ts /tmp/lite.png close 0.1,0.6,0.8 3 1500 500
```

![LiteRenderer](lite.webp)
![Reduced motion, over a 3 m barrier](steady.webp)

The road, barrier and night lighting belong to `stage.ts`. `LiteRenderer` uses its own daylight, so colours are warmer there.

No shared file needs a change, so there is no `integrate.patch`. The race scene still has to place the group and call `wave`.

## Provenance and attribution

The geometry, colours, character and motion were written in code for Durian Roll by Amp. No photographs, generated images, fonts, audio, scans or models were used, and nothing was copied from another game. There are no logos, lettering, team colours or sponsors.

The marshal is invented and depicts no real person. Her permed hair, sun visor, red spectacles, striped kopitiam towel, plastic stool and bag of iced kopi are everyday Singapore details drawn from general knowledge. The chequered finish flag is a general motor racing convention.

Shared code: `Art` and the cel material from `src/art.ts`; Three.js 0.180.0 (MIT).
