# Kampong flock

Two hens forage with four and three chicks on the grass north of Lorong Buangkok. Roll close and the nearest brood hurries away; stop pressing and the chicks fall back in behind the hen. The birds are scenery that reacts to the roll: no collision, pickups, progress, new HUD or game mode. The older Outram Junglefowl walk is unchanged.

## Play and reproduce

From branch `swarm/kampong-flock` (base `72a340aee4ffc42cc30f81b549a27c3d0de8803b`), with Node 24 or newer:

```sh
npm ci
node --import tsx tools/swarm/kampong-flock/test.ts
node --import tsx tools/swarm/kampong-flock/play.ts .amp/in/orb-backup/flock-before
git apply --check tools/swarm/kampong-flock/integrate.patch
git apply tools/swarm/kampong-flock/integrate.patch
node --import tsx tools/swarm/kampong-flock/play.ts .amp/in/orb-backup/flock-after
npm run local
```

On that local server, open `/?at=1.3834358,103.8787600&heading=1.43&d=0.6`. The first brood is just right of the roll. Wait for a peck, then roll straight ahead for about two seconds with **W** or the normal touch control. Back away with **S** or release and give the brood room. The second brood is farther east: `/?at=1.3834774,103.8789020&heading=1.5&d=0.6`.

The patch adds one physics hook in `Game` and one render hook in `View`. Both broods stay inside separate 3.6 m grass circles. The map audit includes a bird's body beyond the circle and finds at least 9.8 m to the nearest mapped route edge, including unnamed paths. It also checks the whole patch for buildings and tree trunks.

## Evidence and phone budget

The 30 Hz route uses the real game, map, physics and Lite renderer with only normal movement inputs. The same roll follows identical sampled positions before and after, without stalls or pickups. The hen after the patch retreats 2.39 m north of her starting position and reaches 1.72 m/s as the chicks follow.

| [Before, same spot](evidence/before.webp) | [After, four chicks](evidence/after.webp) | [Peck](evidence/peck.webp) | [Retreat](evidence/retreat.webp) | [Regroup](evidence/regroup.webp) |
| --- | --- | --- | --- | --- |
| ![Empty grass](evidence/before.webp) | ![Hen and chicks](evidence/after.webp) | ![Hen lowers her head](evidence/peck.webp) | ![Brood moves away](evidence/retreat.webp) | ![Chicks close up](evidence/regroup.webp) |

Pass `--motion` after the output directory to also write numbered 15 fps frames in `motion/`. `npm run build`, `npm test`, `npm run test-walks` and `npm run test-habitats` pass with the patch applied.

Budget for a 30 fps phone: zero off-site draws, no new texture or map requests, up to 9 birds, 6 WebGL submissions and 8,000 triangles. Both broods together use 5,760 triangles. With the near brood in view, Lite submits 25 additional instances and 3,160 additional triangles. Target at most 0.5 ms of added p95 CPU work per frame. In a paired Linux orb run (Node 26.15.1, 884 × 497 effective Lite raster), update p95 was 1.355 → 1.336 ms, and view p95 excluding raster was 1.221 → 1.198 ms. Differences that small are timing noise. These are desktop CPU samples and geometry limits, not a phone frame-rate claim.

## Sources

Placement uses the shipped tile `public/map/1_-6.bin`, credited in [Map sources](../../../public/map/CREDITS.txt): © OpenStreetMap contributors, ODbL 1.0, via Fly Around SG. Bird models, colours and motions are original procedural art made with the game's existing toon material. No external models, textures, recordings or extra map data. The broods are fictional, not a report of wildlife or public access at the real site.
