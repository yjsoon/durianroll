# Paw steps: dogs that walk instead of skate

A planted paw now stays where it landed. Review #98 measured a grounded front paw sliding forward 21.6 cm (Singapore Special) and 21.5 cm (corgi) during one stance. That drift is now 0.0 cm for front and rear paws on both breeds.

![One leg cycle over a fixed ruler, before and after](strip.webp)

Each column is one leg cycle walked over a ruler fixed to the ground. A line marks where a near-side paw landed (red fore, blue rear) and a dot shows where that paw is now.

## Apply and test

Built on `393f45c672927f6fa18b41a82d8a9c506a6693f1`.

```sh
git apply tools/swarm/paw-steps/integrate.patch
node --import tsx tools/swarm/paw-steps/test.ts
node --import tsx tools/swarm/paw-steps/strip.ts out.webp   # optional: redraw the strip
```

The test runs with or without the patch applied. It builds the other side in a scratch copy of `src`, so every run measures before and after. No browser, network or server. It takes about 3 seconds.

## What was wrong

Both breeds covered 0.87 body lengths per leg cycle, but a planted paw only swept back 0.21 (Special) or 0.124 (corgi) body lengths under the body. The body outran its own feet. The leg clock also ran at full speed while the dog slowed to a stop and turned at each end of a path.

## What changed

`src/swarm/paw-steps/gait.ts` holds the gait. `integrate.patch` hooks it into four shared files with 15 added lines:

* `wildlife.ts`: a walking paw follows `paw()`. On the ground it moves back at exactly the body's forward speed. In the air it swings on a curve that leaves and meets the ground at ground speed.
* `habitats.ts`: ground covered per leg cycle comes from the same curve: 57.6 cm for the Special and 40.0 cm for the corgi.
* `motion.ts`: a dog's leg phase follows the ground it really covers (`pawTravel`). It slows with the body at each path end and steps through the half turn there.
* `actors.ts`: dogs bake 16 poses a cycle, not 12, so a held pose carries a planted paw less far.

Each paw is down for 42% of the cycle, so both diagonal pairs are briefly airborne. That allows a longer stride without the rear paw landing on the front paw ahead of it.

Unchanged: where every dog is at every moment, its speed, pickup and size; collected pets paddling on the durian; the standing pose in the collection; the far model beyond 12 m; cats, otters and birds. The test compares all of these against the unpatched game, vertex for vertex and tick for tick.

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

* Memory: four more poses per breed, 110 KB (Special) and 88 KB (corgi) each, so at most 792 KB more once both breeds have walked a full cycle within 12 m. Triangles per dog are unchanged at 2,794 and 2,276.
* Per frame: one extra function call per dog. `advance()` measured 76 to 91 ns per dog before and 84 to 114 ns after on a Linux orb.
* Baking a pose takes 0.5 to 0.8 ms, as before. Draw calls, materials and textures are unchanged.

## Verification

* `test.ts` passes on this branch, and again with the patch applied to the checkout. It checks the curve (continuous, never below ground, no ground speed at landing or lift-off), the meshes, the unchanged poses and positions, leg distance against ground covered at 20, 30 and 60 Hz, and the slip figures above. It reproduces the review's 21.6 and 21.5 cm before asserting 0.
* With the patch applied, `tsc --noEmit`, `habitat-test.ts` and `tools/swarm/hitchhikers/test.ts` pass.
* The strip is drawn by `strip.ts` from the real meshes with a small side-view painter. It is not the game's renderer.
* One portable-renderer frame of the Dog run walk rendered with the patch. Dogs are a few pixels tall there, so it shows nothing about foot contact. No browser session and no phone were used, and nobody has watched the dogs move in play.

## Provenance

Original code and measurements, written for this task. The gait follows textbook trot timing (diagonal pairs, a duty factor, a swing return). No assets, logos, audio or third-party code were copied. The dog models are the existing ones from `wildlife.ts`.
