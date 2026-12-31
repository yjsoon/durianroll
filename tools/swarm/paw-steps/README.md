# Paw placement for Singapore Specials and corgis

On straight paths, a planted paw now moves an average of 2.4 cm for the Singapore Special and 1.5 cm for the corgi at 60 Hz. With the previous gait the averages were 26.1 and 23.9 cm. The original review’s separate single-stance calculation now gives zero drift for both breeds. Dogs still slide some as they pivot on the spot.

![One leg cycle over a fixed ruler, before and after](strip.webp)

Each column is one leg cycle walked over a ruler fixed to the ground. A line marks where a near-side paw landed (red fore, blue rear) and a dot shows where that paw is now.

## Run the checks

The game includes both the close-up gait and [distant pet animation](../range-pets). The [original patch](integrate.patch) against `393f45c672927f6fa18b41a82d8a9c506a6693f1` supplies the old gait for the comparison.

```sh
npm run test-paw-steps
npm run test-range-pets
node --import tsx tools/swarm/paw-steps/strip.ts out.webp   # optional illustration
```

Run from the repository root with Git installed. The test reads the integrated game directly. It reconstructs the previous gait by reversing only the habitat, motion and mesh changes in a temporary source copy and supplying the previous 12-frame count. The comparison is mandatory. A patch mismatch fails the test. Neither command uses a browser, network or server.

## What was wrong

Both breeds covered 0.87 body lengths per leg cycle, but a planted paw only swept back 0.21 (Special) or 0.124 (corgi) body lengths under the body. The body outran its own feet. The leg clock also ran at full speed while the dog slowed to a stop and turned at each end of a path.

## What changed

`src/swarm/paw-steps/gait.ts` defines the trot.

* `wildlife.ts` follows `paw()` for each leg. During contact the paw moves back at the body's forward speed. In the air it swings on a curve that leaves and meets the pavement at ground speed.
* `habitats.ts` uses the same stride, 57.6 cm for the Special and 40.0 cm for the corgi.
* `motion.ts` uses `pawTravel` for the leg phase. It slows with the body at each path end and steps through the half turn.
* `actors.ts` uses 16 poses per dog gait within 12 m. Beyond 12 m the far model uses three poses tied to that same phase.

Each paw is down for 42% of the cycle, so both diagonal pairs are briefly airborne. That allows a longer stride without the rear paw landing on the front paw ahead of it.

The test checks dog paths, speed, collection poses and paddling on the durian against the previous gait. It also checks that the other animals keep their routes and phases. The [range test](../range-pets) verifies the real actor meshes on both sides of the 12 m transition.

## Measurements

`slip.ts` reads paw pads from the game's own baked meshes and drives 84 Specials and 56 corgis from `corridor()` through `advance()` for 90 s at 60 Hz, picking poses the way `actors.ts` does. Dogs walk at 0.91 to 2.05 m/s. Figures are centimetres on the ground.

| | Special before | Special after | Corgi before | Corgi after |
| --- | ---: | ---: | ---: | ---: |
| Stance drift, front paw (review's method) | 21.6 | 0.0 | 21.5 | 0.0 |
| Stance drift, rear paw | 21.6 | 0.0 | 21.5 | 0.0 |
| Straight path, front paw, mean / max | 26.1 / 28.6 | 2.4 / 3.7 | 23.9 / 26.4 | 1.5 / 2.6 |
| Straight path, rear paw, mean / max | 26.1 / 28.6 | 2.4 / 3.7 | 23.9 / 26.4 | 1.5 / 2.7 |
| Turn at a path end, front paw, mean / max | 26.9 / 45.5 | 14.9 / 34.4 | 19.1 / 28.1 | 9.1 / 24.2 |
| Turn at a path end, rear paw, mean / max | 32.1 / 55.8 | 17.3 / 38.5 | 21.8 / 30.6 | 10.5 / 27.4 |
| Ground per leg cycle | 83.5 | 57.6 | 60.0 | 40.0 |
| Leg cycles a second | 1.10 to 2.44 | 1.59 to 3.54 | 1.52 to 3.29 | 2.28 to 4.94 |

"Stance drift" places the body at each pose's own distance and compares the paw at the first and last pose of a stance. "Straight" and "turn" are the furthest a planted paw strays from its landing spot during one stance in play. Front and rear match on straights because they share one curve half a cycle apart.

## What is left

* On a straight a planted paw still creeps about one held pose of travel before the next pose pulls it back: at worst 3.7 cm for the Special and 2.7 cm for the corgi, 2.4 and 1.5 cm on average. With 12 poses the averages are 3.3 and 1.9 cm, with 24 they are 1.7 and 1.1 cm. Change `pawFrames` to trade memory for it.
* The turn at a path end still slides. The patrol spins the dog half a turn on the spot, and a forward gait cannot hold paws still through that. The legs now step through the turn, which roughly halves the slip. A real fix needs sideways steps or a walked U-turn, which would move the dog off its leash line.
* Shorter strides mean quicker legs. The fastest free-running corgi takes 4.9 leg cycles a second, up from 3.3.

## Performance

Four extra near poses per breed cost about 792 KB in total once both have completed a cycle within 12 m. A pose occupies roughly 110 KB for the Special and 88 KB for the corgi. Triangle counts remain 2,794 and 2,276 per dog. See the [range test](../range-pets) for the cost of the distant poses.

## Verification

* The integrated test checks the gait curve, paw height and separation, stationary and carried geometry, and leg travel at 20, 30 and 60 Hz. It reproduces review #98’s 21.6 and 21.5 cm before asserting zero on that measure.
* The strip comes from a side-view painter in `strip.ts` using the game meshes. The numeric tests and this illustration do not measure legibility on phones or in WebGL.

## Provenance

Original code and measurements, written for this task. The gait follows textbook trot timing (diagonal pairs, a duty factor, a swing return). No assets, logos, audio or third-party code were copied. The dog models are the existing ones from `wildlife.ts`.
