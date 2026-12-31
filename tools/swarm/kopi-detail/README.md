# Kopi detail: ceiling fans

The food centre already had six turning ceiling fans. This keeps their five teal blades and fixes what broke the illusion: they now hang from the ceiling, clear the exit signs, turn out of step, and stop in steady mode.

![Left: base commit. Right: with the patch](proof.webp)

From the top: the opening view, the middle of the aisle, and the approach to the last exit sign. All are Lite renders of the real game.

## Before and after

Lengths are game units (metres).

| | Base `393f45c` | With the patch |
| --- | ---: | ---: |
| Fans whose rod stops 0.47 short of the ceiling | 5 of 6 | 0 |
| Last fan's blades, sideways to the exit sign | overlap by 0.53 | 0.10 clear |
| Lowest moving part above the highest lens that draws the roof | overlapping heights | 0.29 |
| Speed | 35 and 39 rpm | unchanged |
| Steady mode | keeps turning | still |
| Draws, all six in view | 6 | 2 |
| Triangles | 1,584 | 2,232 |

## Implementation

`CeilingFans` in `src/swarm/kopi-detail/index.ts` has one merged mesh for the clamps, rods and collars, and one instanced mesh for the rotors. The clamps grip the service rail that `canopy()` already models. Hub height rises from 3.55 to 4.0. The third fan moves 0.29 along the aisle to miss a cross beam, and the last moves 0.63 back from the exit sign.

The fans belong to the hall's roof group, so they disappear with it. That happens before the lens reaches blade height, so no extra cutaway is needed. They cast no shadow: the canopy already shades the floor below. They are not items, actors or obstacles.

Speeds stay the same because the Soundwalk times its whirr to them. It keeps its own copy of the old fan positions. The clue fan is one of the second and third, so its sound is at most 0.29 off, against a catch radius of 2.6. In steady mode the Soundwalk still plays the whirr, so that clue stays solvable.

## Integrate

```sh
git apply tools/swarm/kopi-detail/integrate.patch
```

The patch touches `src/hall.ts` only. It replaces the inline fan model with this class and passes `g.steady` to its update. Any other branch that edits the end of `Hall`'s constructor may need a small merge.

## Performance

One update of all six costs about 1 µs in Node on a shared Linux orb. Steady mode uploads nothing. No textures, lights, shadow passes or downloads.

## Check

```sh
node --import tsx tools/swarm/kopi-detail/test.ts
```

It builds the real hall in Node, with no browser, network or server, and passes with or without the patch. Without it, the test first measures the faults above on the original fans. It checks that every rod is held, blade clearance over a full turn, lens height, speed, steady mode, and that the game state does not change.

`proof.ts <directory>` renders the stills and rolls down the aisle for ten seconds with a turn. Position, size, heading and all 54 pickups matched the base commit exactly.

With the patch applied, type checking, the production build and the market, Soundwalk, market lights, close focus, wok hei and chope chain tests passed.

**WebGL was not rendered**, and no phone or GPU was tested. Lite does not draw the same shadows as WebGL.

## Provenance

The blades and motor are the game's own model, moved from `hall.ts`. Clamps, rods and collars are original geometry in the hall's palette. The positions are illustrative, not surveyed. No imported art, logos, fonts or audio.
