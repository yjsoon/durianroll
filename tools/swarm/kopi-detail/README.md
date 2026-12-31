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

Soundwalk uses the same six positions and motor speeds as the drawn blades. The clue follows the second or third fan. In steady mode the blades hold still while the hum remains audible.

## Integration

The hall mounts `CeilingFans` on its roof group and passes `g.steady` to the animation. The original proposal remains in `integrate.patch`.

## Performance

One update of all six costs about 1 µs in Node on a shared Linux orb. Steady mode uploads nothing. No textures, lights, shadow passes or downloads.

## Check

```sh
node --import tsx tools/swarm/kopi-detail/test.ts
```

The test builds the hall in Node and checks every attachment, blade clearance over a full turn, lens height, speed, steady mode and the game state.

`proof.ts <directory>` renders the stills and rolls down the aisle for ten seconds with a turn. Position, size, heading and all 54 pickups matched the base commit exactly.

With the patch applied, type checking, the production build and the market, Soundwalk, market lights, close focus, wok hei and chope chain tests passed.

**WebGL was not rendered**, and no phone or GPU was tested. Lite does not draw the same shadows as WebGL.

## Provenance

The blades and motor are the game's own model, moved from `hall.ts`. Clamps, rods and collars are original geometry in the hall's palette. The positions are illustrative, not surveyed. No imported art, logos, fonts or audio.
