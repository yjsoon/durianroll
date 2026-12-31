# Range pets: dogs, cats and birds keep walking past 12 m

Inside 12 m a walking pet cycles through 12 poses. Past it, every pet of a kind shared one frozen model and slid along the path until it was culled at 43 m. Far pets now step, and far birds peck. Dogs and cats have three far poses, birds have four. No triangles are added.

![The same Bishan frames before and after, enlarged: a village dog at 18 m, a corgi at 29 m, pigeons at 23 m and two village dogs at 40 m](evidence/before-after.webp)

## Apply and test

Built on `393f45c672927f6fa18b41a82d8a9c506a6693f1`. `integrate.patch` changes `src/actors.ts` only: two imports, the far pose in the mesh key, and the model lookup.

```sh
git apply tools/swarm/range-pets/integrate.patch
node --import tsx tools/swarm/range-pets/test.ts
node --import tsx tools/swarm/range-pets/evidence.ts .amp/in/orb-backup/range-pets
```

The test passes with or without the patch applied. It builds a copy of the source on each side and compares the real actor loop. It needs no browser, server or network.

## How it works

- `rangePose` splits a stride into four beats: stand, left, stand, right. The beats follow `motion.phase`, so near and far poses lead with the same foot across the 12 m switch.
- A bird whose `motion.peck` is above one half bows to the ground. Pets moving below a tenth of their speed stand still, so idle ones don't shuffle.
- `rangeAnimal` bends the existing far model once per pose and keeps it. Each slab of legs twists so one side reaches while the other pushes off. The body rocks over the feet, which is what shows when a pet walks straight at the camera.
- Poses share the original colours and indices. The standing pose is the original far model.

`motion.ts`, `wildlife.ts` and `crowd.ts` are unchanged. Otters, macaques and ghost crabs keep one far pose, as the request covered dogs, cats and birds.

## Before and after

| | Before | After |
| --- | ---: | ---: |
| Dogs within 43 m at the reviewed Bishan spot, 4.8 s | 10 | 10 |
| Of those, past 12 m | 8 | 8 |
| Meshes drawing those 8 dogs | 2, one per breed | 5 |
| Poses at 11.9 m, 12.1 m, 42.9 m, 43.1 m (dogs, a cat, city birds, no pecking) | 12, 1, 1, 0 | 12, 3, 3, 0 |
| Pose changes a second for a walking far pet, Bishan | 0 | 7.2 |

## Phone budget

No phone was used. Timings are from a Linux orb. A draw here is one active actor mesh.

| | Before | After |
| --- | ---: | ---: |
| Actor draws at Bishan, mean and most | 15.4, 20 | 17.3, 25 |
| Actor draws at Orchard, mean and most | 31.2, 42 | 31.8, 43 |
| Actor draws in the worst view found | 21 | 26 |
| Actor update there, median | 0.017 ms | 0.018 ms |

- The worst view comes from the 60 places with the most pet groups in the habitat map, each sampled 48 times. The mean cost was one extra draw and the most was five. The test fails above eight.
- If every kind were in view in every pose at once, the ceiling would be 26 extra draws.
- Triangles, instances and contact shadows match the old build on every compared frame, so culling is unchanged.
- All poses together add 89 KB of vertex data and take about 2.5 ms to build. Each is built the first time it is seen.

## Verification

- `test.ts` checks the models, both sides of the switch, three streets for six seconds in four directions, and the budget above. It failed as it should when I swapped the feet, froze the stride, removed the rest guard or pushed the peck through the ground.
- With the patch applied, `npm run build`, `npm test` and the habitat, sand crab, birdwatch, wild encounters, headlamps and lunch rush tests pass.
- The picture comes from the game's own view and software renderer at 1920 × 1080. `evidence.ts` raises that renderer's pixel cap in its disposable copy only.
- Not checked: WebGL, a real phone, and cats or chickens in a street frame. I looked at those on a pose sheet.

## Limits

- Three poses at 12.1 m are still coarser than twelve at 11.9 m, so a close look can catch the switch.
- Pets past 12 m are still not culled by the camera frustum, as before.

## Provenance

Original work: poses are computed from this repository's own far models. No assets, textures, audio, logos or packages were added.
