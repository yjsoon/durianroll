# Copy guide

Swarm #109, first-seconds review items 3 and 7. Based on `393f45c672927f6fa18b41a82d8a9c506a6693f1`. The code and copy are original; the test reuses the repository’s novice-lap inputs. The original [integration patch](integrate.patch) is archived here. The game already includes it.

Both indoor exit guides point to the centre of the travelator’s street lip (aisle 49.48 m). The Countdown compass and minimap no longer switch between indoor waypoints. Relaxed mode still points to eligible pickups. The first three distinct readable market bumps get one compact “Too big now · fits at …” chip at 17 px (15 px on compact screens). The chip spends its 2.5 s reading budget only while selected; catch, landing, ready, climb and bonus cues keep priority. The hint expires at six seconds, on exit, or as soon as the item fits. Subsequent bumps use the old chip.

The HUD stores one pending item and up to three IDs. It does not scan the stock, add a DOM node, or increase the HUD refresh rate. The indoor route now uses one precomputed point and one minimap segment. No runtime frame-time benchmark was run.

## Before and after

The test replays real `Game.step` inputs at 60 Hz and observes `Hud.update`’s DOM (about 12 updates per game second) and `Directions.read`’s raw target distance. Times below are measured cue-selection windows in game seconds, without CSS layout. The baseline column records the original branch’s observations at the revision above. That revision already said “fits at”.

| Replay observation | Base | With patch |
| --- | --- | --- |
| Straight aisle target | Two jumps: 0.98 → 11.98 m at 7.73 s; 1.96 → 18.96 m at 10.13 s | No destination jumps; one name throughout the hall |
| Stool threshold, straight and second helping | 1.10–3.35 s (2.25 s) | 1.10–3.68 s (2.58 s with HUD sampling) |
| Seats overshoot, catch and landing | 1.52–2.52 s and 2.52–4.02 s | Same windows |
| Seats overshoot, table threshold | 4.02–5.27 s (1.25 s) | 4.02–6.52 s (2.50 s) |

All three replays matched their base pickup order, exit time, lateral exit position and size. The second-helping ready cue and +250 reward kept their timing.

Run `npm run test-copy-guide`. The three novice replays isolate the exit and bump cues. A separate check opens the Countdown meal in the integrated HUD, verifies the tissue marker takes priority, hides hints and checks that the exit takes over beyond the ordering area. It also checks the pickup limit and next size on the ordinary roll and their visibility in other modes.

The test runs without a browser, server or network. Narrow-screen wrapping, sign overlap and how players follow the direct arrow from the sides of the hall need separate visual and play checks.
