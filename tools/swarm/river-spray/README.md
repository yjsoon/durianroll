# River spray

Swimming durians now flick a small curl of water off a fast turn, a hard brake, a bumboat's hull or a bumboat's wave. The original wake and splashes are unchanged.

![Before above, after below: a boosted turn on the Singapore River, a hard reverse in Marina Bay, a bumboat contact and a bumboat wave in River Run](proof.webp)

## Integration

Main includes this change. Run `npm run test-river-spray` to verify it.

Base `393f45c672927f6fa18b41a82d8a9c506a6693f1`. The patch adds one layer to `View` and one to `RiverView`, each updated after the existing wake.

## What triggers a flick

| | Where | Trigger |
| --- | --- | --- |
| Turn | Main game, River Run | Fast swimming with a hard change of course. Water leaves the outside. |
| Brake | Main game, River Run | A hard reverse. Water leaves both shoulders, where the durian does not hide it. |
| Boat | River Run | A bumboat contact that already counts as a hit. |
| Wave | River Run | A bumboat wave rising under a moving durian. |

- River Run had no splash for its boats or waves. Ship hits in the main bay already have a full splash, so they get no flick.
- A flick waits 0.35 s after an original splash, and 0.7 s after a hit unless it is the boat flick itself. Flicks are at least 0.2 s apart. A sustained turn or brake repeats at most every 0.6 s.
- Cruising straight, letting go of the stick and turning the camera while swimming cause none.
- Steady mode has no flicks, and switching it on clears any in the air. The original wake stays.
- The layer reads the game after a tick and writes nothing back. Physics, saves, scoring and sound are untouched.
- The main game's trigger covers any water the durian swims in, including beaches and ponds. It is off in island play, Port Run and the ferry tour.

Beach toys do not trigger flicks. The game records no hit for them, and they are outside the river and bay.

## Cost

| | |
| --- | ---: |
| Draws | 1 while a flick is in the air, otherwise 0 |
| Pool | 48 beads, 384 triangles at most |
| Beads per flick | 12, or 8 on the portable renderer |
| Most seen in a minute of hard weaving | 33 beads, 264 triangles |
| Update, straight / weaving | about 1 / 5 µs a frame |
| Textures, lights, downloads | 0 |

Timings are Node 26 on a 2.6 GHz Xeon orb and exclude drawing.

## Verification

```sh
node --import tsx tools/swarm/river-spray/test.ts
```

The test runs in Node with no browser, network or server, with or without the patch. It drives the real map and River Run using only game inputs, then draws the same live frame with and without the flick. At 640 × 360, 0.2 s after the trigger, the visible change was 129 pixels for the turn, 179 for the brake, 130 for the boat and 198 for the wave. The flicks are deliberately small.

In a scripted 126 s River Run, the water route gave 21 turn flicks and 6 or 7 wave flicks, at 15, 30 and 60 frames a second. The promenade route gave none.

With the patch applied, the production build, `npm test` and the water, buoyancy, river, river-art, floats, harbour, wet-wheels, wet-footprints, bay and visibility tests passed. `render.ts <directory>` then repeats the frames in the picture. They are crops of real game frames from the portable renderer.

**Not verified:** WebGL output, any phone, any hardware GPU, or how it feels in the hand. The instructions ruled out a browser. On WebGL, check first that 12 beads per flick still looks light.

## Provenance

Original code and geometry written for this branch. No copied art, logos or audio.
