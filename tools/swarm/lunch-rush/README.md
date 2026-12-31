# Orchard at lunchtime

Start at `/?walk=orchard` and hold forward (W, ↑ or drag up on the left). Follow the shoppers past Paragon until eight ride along. The base walk took 3.49 s going straight, but walkers mostly patrolled alone and nobody crossed at the nearby Tiong Bahru lights. The new groups also appear in an ordinary roll. No unlock, new mode or HUD.

Try the street views below. These are ordinary location links, each a fresh start:

* `/?at=1.3033897,103.8351935&heading=297.548&d=1.35` Watch the runner move out to pass. Look for the gap between the lunch crowd and the glass.
* `/?at=1.3034270,103.8352128&heading=297.548&d=0.6` Roll straight under the awnings for 12 snacks. On the first replay the roofs ran across the aisle. Rotating them along the frontage puts the posts against the wall. The wall test deliberately jams against the glass, backs out sideways and picks up food.
* `/?at=1.2853712,103.8335234&heading=111.154&d=1.4` Watch the six cross, regroup and come back in 56 s. A large fruit in the way at departure costs them a cycle. A late arrival doesn't halt the file in traffic.
* `/?at=1.3030991,103.8321941&heading=309.58&d=1.05` Watch four leave Orchard Exit 7. They initially bunched at the turn. The replay now checks that their formation rotates clear of the doorway and centres stay over 72 cm apart.

## Integrate on b31313fdf417ad17cd405dda7c35424e714dd0e5

In a clean checkout of `swarm/lunch-rush` with Node 24:

```sh
team=tools/swarm/lunch-rush
git apply --check "$team/integrate.patch" && git apply "$team/integrate.patch"
npm ci && npm run build
node --import tsx "$team/test.ts" .amp/in/orb-backup/lunch
node --import tsx "$team/count.ts" .amp/in/orb-backup/lunch
node --import tsx "$team/bench.ts"
npm test && npm run test-trips
npm run test-habitats && npm run test-walks && npm run test-passages && npm run test-riders
```

1. `pavements.ts` registers lazy factories in `-2_-1`. Each group shares a seeded speed; the runner checks just six pair positions. Only IDs `walk/lunch-rush/{mall,cross,exit}/N` and `lunch-rush/{snack,shade}/N` are new. No kind allocations. Leave these IDs stable for saves.
2. `items.ts` types the optional local state. `motion.ts` dispatches tagged patrols during `Game.moveActors`, after the taken-ID guard. They read street time, pole 219, player position/size and taken IDs. They set position, yaw, velocity, stride and fade. A blocked departure lives only on the actors; eviction discards it and re-entry reconstructs the scheduled direction. No timer, listener or new save field. Normal contact and the existing rider code keep the original ID and outfit; hand props are street detail only.
3. `actors.ts` selects eight near frames or a waiting pose. `crowd.ts` caches them apart from normal strides. `people.ts` adds folded takeaway bags and matching parasols. Beyond 21 m walkers reuse the four simple poses. Pavement removal drops actors; the existing renderer reuses inactive batches.

## Replay and cost

`test.ts` uses isolated signal, size and eviction fixtures first, then `play-route` with controls only after each start. Forward completed at 20/30/60 Hz in 3.080/3.078/3.075 s without stalls. A sideways approach missed the middle walker. Coming in from the road at 6.24 m caught only `walk/lunch-rush/cross/2` at 0.478 s. The test reverses, checks the frozen walking phase and round-trips the taken ID in both save slots. The deliberate wall stall lasted 1.53 s. Twenty identical remove/reload passes went from 13 active walkers to zero on exit, with 72 pooled batches after both the first and last visit.

`count.ts` measures rendered walker centres in the frustum within 33 m, before depth occlusion, at 1 s with 4.65 m horizontal camera setback, 800 × 450 Lite. A group is two or more connected centres less than 1.6 m apart. Paragon: 32 walkers / 7 groups; estate street: 4 / 1; trail: 0 / 0. This is a framing comparison, not a count of unobstructed faces.

For the base run copy only `bench.ts` to the same relative path on the base. Linux orb, two virtual Xeon CPUs at 2.60 GHz, Node 24.24.0, disk map worker, fixed Orchard start, no input, 640 × 360, 30 Hz for 6 s. First and second loads in one process (not a cold disk); timings in ms, each row one run. Update and view exclude the first second, view excludes raster frames. Lite draws on CPU; no GPU timing or hardware FPS claim.

| Build | Load | Update p50/95 (150) | View p50/95 (144) | Lite raster p50/95 (8) |
|---|---:|---:|---:|---:|
| Base cold | 3411 | 0.636 / 1.514 | 1.398 / 4.672 | 70 / 626 |
| Patched cold | 2764 | 0.655 / 1.783 | 1.924 / 4.870 | 79 / 712 |
| Base warm | 1970 | 0.818 / 1.408 | 2.000 / 4.205 | 97 / 238 |
| Patched warm | 1919 | 0.539 / 1.059 | 1.273 / 2.766 | 73 / 142 |

Timing is noisy. At frame 180 Lite mesh submissions rose from 422 to 454 and submitted triangles from 176,736 to 191,640. Both read 13,920,884 compressed map bytes and used six visible diffuse maps (37,814,272 bytes estimated RGBA8 before mipmaps). See [sources](SOURCES.md).
