# Walking dogs, cats and birds beyond 12 m

Up close the renderer uses 16 poses for a walking dog and 12 for a walking cat or bird. Beyond 12 m the same animals once slid along the path in a fixed pose. They now keep stepping all the way to 43 m on the street. Dogs and cats use three distant poses. Birds have a fourth for pecking. Triangle counts stay the same.

![Original Bishan comparison with a Singapore Special at 18 m, a corgi at 29 m, pigeons at 23 m and dogs at 40 m](evidence/before-after.webp)

## Run the checks

From the repository root, run

```sh
npm run test-range-pets
npm run test-paw-steps
node --import tsx tools/swarm/range-pets/evidence.ts dist/range-pets
```

The game already includes the [original change](integrate.patch) and the [close-up gait](../paw-steps). The range test loads the current actor loop in place. A temporary copy restores the former static distant models and batching keys, leaving the same gait on both sides. The comparison requires no browser, server or network.

The last command optionally renders a fresh Bishan comparison with the game's software renderer. It uses a private source copy for each pass to raise the pixel cap to fit 1920 × 1080. The illustration above comes from the original branch before the new dog gait, so its footfalls occur at different times.

## How it works

- `rangePose` follows `motion.phase` through four beats of a stride. The legs pass each other between the left and right steps.
- A bird bows when `motion.peck` passes one half. At or below a tenth of walking speed, the distant model holds still between pecks.
- `rangeAnimal` bends the existing leg boxes to bring one foot forward as the other pushes off. A slight sideways rock makes the step visible from head-on.
- Each pose is built on first use. Poses share the original colours and indices, and the original far model serves as the standing pose.
- Otters, macaques and ghost crabs keep their existing far models.

## Integrated measurements

The baseline and live game both use the 16-pose close-up dog gait. The following comparison isolates the effect of animating distant animals.

| Check | Static distant models | Animated distant models |
| --- | ---: | ---: |
| Dogs within 43 m at Bishan, 4.8 s | 10 | 10 |
| Of those, past 12 m | 8 | 8 |
| Meshes drawing those 8 dogs | 2 | 4 |
| Dog poses at 11.9, 12.1, 42.9 and 43.1 m | 16, 1, 1, 0 | 16, 3, 3, 0 |
| Cat and walking bird poses at those distances | 12, 1, 1, 0 | 12, 3, 3, 0 |
| Mean pose changes per second for a walking far pet at Bishan | 0 | 10.5 |
| Active actor meshes at Bishan, mean and peak | 15.4, 20 | 17.3, 26 |
| Active actor meshes at Orchard, mean and peak | 31.2, 42 | 31.8, 43 |
| Actor draws in the sample with the largest increase | 21 | 27 |

The test samples the 60 locations with the most pet groups on the habitat map, 48 views apiece. Across 2,880 views the mean cost was one additional draw and the greatest was six. The test fails above eight. The full set of distant poses adds 89,472 bytes of vertex data.

## Verification and limits

- At 120 points in the stride for all 11 kinds, the test checks the rendered near mesh and far pose on opposite sides of 12 m. It measures which paw or foot leads whenever the distant legs separate. All four bird kinds also bow for crumbs and return to rest.
- The three six-second street checks compare animal IDs, instances, contact shadows and triangle counts across four camera directions.
- Three walking poses at a distance can look coarser than the close-up gait. The 43 m street cutoff and the existing camera culling rules stay in place. The tests measure draw counts and CPU time. WebGL and phone performance need separate checks.

## Provenance

The poses use the game's existing models. No external art, audio or dependencies were added.
