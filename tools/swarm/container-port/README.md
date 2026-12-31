# Container Shuffle · Pasir Panjang

![Gold locked to the spreader](../../../public/swarm/container-port/container-port.webp)

The existing `?port=1` roll starts at 196 m. You can collect cranes but cannot ride one or rearrange its cargo. This separate untimed Day trip starts at 60 cm. Select Container Shuffle from Day trips or use the direct link below. The original integration patch is archived in this directory. The shared build already includes its registration. No new pickup kinds. [Map and size sources](../../../public/swarm/container-port/SOURCES.txt).

## Play `/?trip=container-port`

Hold ↑ for about two seconds, then release when the bay buttons appear. RIDE slows the first approach briefly, including at boost. Release and push again to roll off immediately. Tap A then Ship (keys 1, 4). The lift locks after 5 s, puts Gold on the ship at 11 s for a stamp and returns at 17 s. You can roll off. Bay numbers read bottom to top. Tap the same source twice to cancel.

* Sort: A → Ship, A → B, A → Ship, B → Ship. C also works as the spare. Pick Ship first to unload. Only the top box moves. Gold first is enough to cast off; the full 1–2–3 earns 750 more points once.
* Chase: F or Cast off. Back up, steer around the wheel and boost seaward down the right lane. Catch the floating gold ring. The HUD arrows follow your camera. Both the ring and the wake swing round behind the tug as it turns for the return run. Miss it and the feeder docks again after 28 s. Sail through HOME and choose Back to my roll, or exit from pause.
* Giant return: choose it from pause or use `/?trip=container-port&return=giant`. Wait four seconds, then hold ↑ to catch the crane with Gold locked. Roll through 40-foot exports to grow from 105 m through the actual 108 m threshold. Taking the crane releases the hook. The next two berths have collectible miniature gantries too. Continue offshore to HOME, then choose Back to my roll to leave. Both exits require a click or tap.
* Arrows/WASD or stick, Shift/space or Boost, drag or Q/E to look, wheel or −/= to zoom, R to reset camera. Esc or the pause button for help, steady camera and exit. Mute at top right. Reload restarts the trip. Only the stamp and ordinary settings persist. `&lite` forces CPU rendering; `&webgl` allows software WebGL.

## Yard coordinates in metres

```text
 z       x=-17    -8      -4.7      0      +4.7     +8     +17   → NW
-119                          giant HOME
-24                               HOME
-12                               ring → tug (6,-12)
 -5                       [ feeder / Ship ] → +29 and back
  0  ====================== shoreline ============================
  2                        wheel            wheel
  4       40′    lane               C              lane    40′
  8       40′      ↑                B                ↑     40′
 12       40′      ↑          A: Red Blue Gold       ↑     40′
 17                        wheel   RIDE     wheel
 21                ← ←        WAIT    WAIT          → →
 22                               start
 54                         yard traffic
 59–92                  export rows x=±9 (giant)
148                            giant start
 ↓ inland                  y up; sea at z < 0
```

The straight shore and neighbouring crane spacing come from the pack. Only the centre crane runs a full trolley cycle. Its posts, wheels, spreader, rope corners, all marked containers, feeder, tug and the small HOME buoys have contact. For the giant, the adjacent miniature gantries share the 27 m crane threshold. The outer stacks, distant freighters, full-size background cranes and passing yard trucks are scenery. The water bed samples two wave directions, with surface glints, hull foam and a separate wake around the fruit. The feeder heaves but stays level to keep its load and deck passengers supported. The sea exit restores the originating roll, not a continuous island crossing.

## Reproduce from the repository root, Node 24

```sh
python3 tools/swarm/container-port/pack.py
git diff --exit-code -- public/swarm/container-port/quay.json
npm ci && npm run build
node --import tsx tools/swarm/container-port/test.ts
npm test && npm run test-trips
for suite in harbour water buoyancy pile mechanics; do npm run test-$suite || exit 1; done
npm run local
```

`pilot(g, 'home')` in `play.ts` drives the full sort, tug chase and HOME route from a normal spawn. `pilot(g, 'giant')` reaches the larger gate after waiting for the lift. Apply the returned movement tuple via `view.step(1 / 90, ...input)` three times per 30 Hz frame. Neither route clicks the final exit button. The tests check both spare bays, unloading, a deliberately missed departure and retry, unique ownership, the giant sweep, stacked collision and a step off the moving lift at 20/30/60 Hz. A wheel originally trapped the chase at x≈3.6: the driver now backs out before turning. Edge testing also found a second 10.9 m/s kick when the trolley recaught the rider. Convert between world and deck velocity on both transitions. A low beam blocked the return shot; compare the clear deck in `load-16.png` and `unload-34.png`.

```sh
D=.amp/port-replay
node --import tsx tools/swarm/container-port/capture.ts "$D"
node --import tsx tools/swarm/container-port/capture.ts "$D" --film
ffmpeg -framerate 10 -i "$D/film-%d.png" -pix_fmt yuv420p -c:v libx264 -crf 21 port.mp4
```

Each 5 Hz JSON trace includes support, hook, loose box, bay IDs, pickups, size and water state. The film shows the first load at 0 s, final box at 20 s, chase at 30 s, unload at 42 s, retry at 59 s, giant at 76 s and small HOME channel at 80 s. The first command measures Node Lite at 832 × 468, 30 Hz controls with three physics steps. It times scene construction, updates after the first second and selected draws separately, checking fresh state and geometry disposal over 20 scenes. Unsaved frames still advance the camera, water, cargo and contact solver without rasterisation. No browser or hardware GPU timing is implied. For the unchanged island comparison run this in both checkouts:

```sh
node --import tsx --input-type=module <<'JS'
import { play } from './tools/play-route/route.ts'
import { portStart } from './src/port-run.ts'
for (let i=0;i<2;i++) {
  const {loadMs,mapBytes,updateMs,viewMs,captures,pickups,trace} = await play({start:portStart,hz:30,seconds:8,controls:()=>({forward:1,boost:true}),capture:({frame})=>frame===60})
  console.log({loadMs,mapBytes,updateMs,viewMs,captures,pickups:pickups.length,scene:trace.at(-1).scene})
}
JS
```
