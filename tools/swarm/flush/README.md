# Catchable birds still startle

Pigeons, mynas and junglefowl give one wingbeat and a short hop as the durian closes in, then carry on foraging. Smaller durians still scare birds into a full escape flight. The hop leaves the bird’s path and the durian’s pickup reach unchanged.

![Pigeon before and after](evidence/hop.webp)

The original branch used the Lite renderer to show the same five frames 0.6 seconds apart in total. The top row shows the previous walk at `393f45c`. The bottom row shows a hop as a 1.36 m durian approaches pigeon `walk/-64069/-7026/a0` behind Bukit Ho Swee.

## Run the checks

The game includes the [original patch](integrate.patch) and the landing fixes below. From the repository root, run

```sh
npm run test-flush
npm run test-habitats
npm run test-birdwatch
npm run test-wild-encounters
npm run test-kampong-flock
```

The test calls the integrated motion and contact code directly. It also gives the bird a distant observer to replay the same walk without a hop. All comparisons use local game data.

## How the birds move

- `flutter()` in [the hop module](../../../src/swarm/flush/index.ts) shares `motion.flight` with escape flights. The renderer reuses the existing 12 wing poses per kind. The height varies between flockmates according to their path seed.
- A normal pigeon or myna hop lasts 0.36 s and reaches 26–32% of body length. Junglefowl hop for 0.30 s to 13–19% of body length.
- The bird uses the durian’s velocity, a walking allowance and a two-step safety margin to decide whether there is enough time to jump. A bird already near contact stays down. The full-flight threshold uses the same tolerance as pickup eligibility.
- When a flick accelerates the durian mid-hop, the bird descends from its current height over the remaining safe approach. If no time remains, it lands immediately. `Game.contact` still requires vertical overlap for an airborne pickup.
- A hop can repeat after three seconds. A full flight has a seven-second cooldown. The landing point is limited to how far the bird’s seeded walk can reach by the end of that cooldown. This prevents a slow pigeon or myna from jumping backwards when the patrol resumes. Head motion eases into and out of the rest.
- [Tiong Bahru’s paired birds](../wild-encounters) keep their staggered flight and second-pass catches. [Buangkok’s hens and chicks](../kampong-flock) still retreat and regroup as scenery. Neither authored encounter uses the corridor hop.

## Pickup checks

The review pigeon was approached head-on through `Game.step` at 90 physics steps per second.

| Measurement | Original walk | Integrated game |
| --- | ---: | ---: |
| Peak and airtime at 1.35 m | 0.79 m, 0.88 s | 0.79 m, 0.88 s |
| Peak and airtime at 1.36 m | 0 | 0.095 m, 0.36 s |
| Peak and airtime at 1.39 m | 0 | 0.095 m, 0.36 s |
| Pickup time at 1.36 m | 2.378 s | 2.378 s |
| Pickup time at 1.39 m | 2.344 s | 2.344 s |

- Of 4,896 straight passes across four bird kinds, 4,815 triggered a hop and 3,827 resulted in a catch. Every ground track, catch and miss matched the comparison. Each catch happened at the same step.
- All 160 catches during flicks at takeoff still happened on the ground at the expected instant.
- The Birdwatching walk collected six birds in 8.34 s at 20, 30 and 60 Hz.

## Landing checks

The test starts each of the 376 pigeons and mynas in habitat tile `-2_-1` on a full flight at 0, 7, 20 and 40 seconds. It tracks the birds from touchdown to the return to patrol and checks position, heading and walking phase. With the old fixed landing distance, 96 of the 1,504 cases exceeded walking speed at the seven-second boundary at 20 Hz. The largest jump was 24.14 cm.

| Frequency | Largest step at the boundary | Steps above walking and sway speed |
| --- | ---: | ---: |
| 20 Hz | 3.65 cm | 0 |
| 30 Hz | 2.43 cm | 0 |
| 60 Hz | 1.22 cm | 0 |
| 120 Hz | 0.61 cm | 0 |

For flicks triggered at the crest of a hop, all 421 local birds landed before contact in both physics runs. The largest vertical drop per step fell from 12.77 to 3.33 cm at 90 Hz and from 12.17 to 2.55 cm at 120 Hz.

## Cost and limits

The test times `advance()` on the CPU. A weak map holds each active bird’s hop time, duration, height and optional descent rate. The effect adds no meshes, textures or draw calls. The comparisons exercise the native game loop and Node fixtures. WebGL, browser and phone legibility need separate checks.

The code uses the game’s existing art, routes and motion system. No external assets or dependencies were added.
