# Shenton Way at street level

[The SingaRide reference](https://singaride.com/?swing&at=1.27850,103.84966&heading=30) by Rajiv Cheriyan

[![Shenton Way in Durian Roll](images/shenton.webp)](https://durianroll.tk.sg/?at=1.27850,103.84966&heading=30&d=2)

[Open the matching view in Durian Roll](https://durianroll.tk.sg/?at=1.27850,103.84966&heading=30&d=2) or append `?at=1.27850,103.84966&heading=30&d=2` to a [local build](../README.md#run-locally). It matches the reference point at 1.27850° N, 103.84966° E and a bearing of 30° clockwise from north. Try these checks in Durian Roll.

Try a guided pass on [Shenton Way](https://durianroll.tk.sg/?watch=shenton), [Victoria Street](https://durianroll.tk.sg/?watch=bugis) or [through a void deck in Tampines](https://durianroll.tk.sg/?watch=deck). All three run the ordinary game at 60 physics steps per second. Select **Take over** during playback or at the end. The durian stops at that position in Free Play, with its cargo, bearing and size intact. Choose **Back to my roll** in the pause menu to leave your outing. Playback alone never writes discoveries to the field guide.

1. Turn around to see the pedestrian bridge. Look up to see which towers rise above their podiums. Press R to return to the direction you arrived from.
2. Approach a wall obliquely. You should keep the movement parallel to it. The camera moves closer when a building comes between the lens and the durian.
3. Find a small pickup on the pavement. Open the map and search for a named street or shop to try another block.
4. Hold Shift on a clear section, then release. Try again after choosing **Use steady camera** in the pause menu. The speed stays the same in both tests.

| Turning back towards the bridge | Waiting at stop 10149 on Tiong Bahru Road |
| --- | --- |
| [![A green double-decker and through traffic at the pedestrian bridge](images/bridge.webp)](https://durianroll.tk.sg/?at=1.2784868,103.8495844&heading=210.00&d=2) | [![Service 33 to Bedok at Blk 1](images/bus.webp)](https://durianroll.tk.sg/?bus=33&stop=10149) |

## What the movement test measured

On 30 December 2026, the live swing page reported that the test browser lacked WebGL 2. For a local movement study, we ran the MIT [SwingPhysics, SwingCamera and Solid modules](https://github.com/rajivjc/singaride/tree/main/src/modules/swing) against ground tiles and building outlines from the [downloadable map](https://singaride.com/map-data/). The start point was a road with a ground elevation of 3 m in tile 116_113. The local harness extruded the building outlines for collision and used a 16∶9 camera. It did not run the complete live scene or measure browser frame rate.

Each run began at the same place with 720 updates at 60 Hz. The swing runs held the action after 0.33 s and released for the final 0.42 s of each 3.2 s cycle. The look run moved the camera manually and released forward after 6 s. The turn run changed heading by 1.1 radians between 2 and 3 s.

| Input over 12 seconds | Path length | Peak speed | Field of view |
| --- | ---: | ---: | ---: |
| Travel straight on foot | 100.4 m | 8.5 m/s | 55–58.8° |
| Swing straight | 353.2 m | 42.0 m/s | 55–70° |
| Look around during a swing | 329.2 m | 39.9 m/s | 55–70° |
| Turn during a swing | 330.5 m | 39.6 m/s | 55–70° |

The straight swing stayed tethered on 584 of the 720 updates. Releasing and catching again made changes in speed easier to read. None of those four routes triggered the reference camera's cramped flag. We tested confined spaces separately at the SGX Centre frontage. In the reference code, the idle camera can turn to find space after a manual look. This game's view keeps the selected compass heading. We checked twelve headings beside Tanamera Coffee and corrected a case where an awning could block the street after its host building had cleared the view.

## Decisions for the rolling game

**Show acceleration without hiding the pickup.** A wide swing needs a long view. A durian also needs to frame a cup just ahead of it. The boost lens widens with actual speed by up to 4° and eases back. The effect switches off at sea and in steady mode. See [view.ts](../src/view.ts) and [boom.ts](../src/boom.ts).

**Make a corner recognisable from either direction.** Street blades have two readable faces. At Shenton Way, service 106 has its own approach to the stop at UIC Building. Cars occupy three additional lanes traced between road markings. A bridge has an underside and solid supports. The durian can roll underneath while small and pick up the span later. Markings, signals, taxi signs and shop displays give a sense of speed close to the pavement. Signals are phased locally, and bus dwell times are simulated. The downloadable [adapted data and credits](../public/map/RIDE.txt) describe which parts are surveyed.

**Give the player a way back.** [Location links](../src/location.ts) share latitude, longitude, bearing and a start diameter. No inventory, identity or timer is embedded. Blocked starts are nudged out of walls. A separate session lets someone compare the two maps without overwriting a long roll.

At Tanamera Coffee the source paint axis ran along the kerb. The double yellow zigzag now sits 69 cm closer to the road centre. Turn towards the opposite block to see both zigzags. The turn should leave the cycle and pavement visible even under the awning.

[![The striped awning at Tanamera Coffee with the double yellow zigzag beside the kerb](images/tanamera.webp)](https://durianroll.tk.sg/?at=1.2785584,103.8496142&heading=293.81&d=1.15)

**Keep the supporting object visible.** The camera tests the sightline against oriented vehicle bodies, bicycle frames and short railings. A taxi can obscure the durian from one side while remaining visible under it when you ride over the roof. For cafés the canopy, lettering and shopfront clear independently. Check both directions on Shenton Way, including the turn from the coffee shop to the footbridge.

Run `npm run test-lanes`, `npm run test-location`, `npm run test-streets`, `npm run test-corners`, `npm run test-shops` and `npm run test-angles` for the checks on this game's implementation. The SingaRide application is an external reference. Its game code and audio are not runtime dependencies.
