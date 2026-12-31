# Early errands

Keyboard QA for the optional Tiong Bahru Market meal on `72a340aee4ffc42cc30f81b549a27c3d0de8803b`. Start a fresh default Countdown at 60 cm with hints on. Keep the starting camera heading. Hold both listed keys together; keep `W` down when moving between `W` and `W+A`.

| Replay | Holds from spawn, in seconds | Result at 30 / 60 Hz |
| --- | --- | --- |
| Puff + bandung, early left | `W 3.50 → W+A 0.55 → W 1.20` | +150 at 4.20 / 4.17 s |
| Puff + bandung, late left | `W 4.40 → W+A 0.55 → W 1.20` | Missed both times |
| Puff + bandung, reverse recovery | `W 5.50 → S+A 1.00 → S 1.30` | +150 at 6.70 / 6.67 s |
| Kaya toast + sugarcane | `W 0.20 → W+A 0.55 → W 2.75 → W+A 0.55 → W 1.20` | +150 at 3.90 / 3.83 s |

All six successful runs displayed **+150 Tray returned!** and saved the return flag. Neither late-left run paid or saved a return. The [raw trace](proof.jsonl) records frame numbers from the first input and whether the order arrow is visible. The image shows the two forward puff runs at 60 Hz: early steer above, late steer below.

![Early steer pays 150; late steer still asks for a tray return](proof.webp)

## What gets in the way

- The first meal cue in these starts is **Choped**, after picking up tissues. The HUD gives no meal objective at spawn. After the dish, it names the matching drink but gives no direction until a mismatched drink is picked up. On the straight opening, **Extra drink** appears briefly before the route finds bandung on its own. The mistake doesn't cancel the order.
- The tray arrow marks an offset trolley, so staying in the middle doesn't finish the quest. Starting the same left steer 0.90 s later also misses. On a straight miss, braking and steering back left recovers the meal without restarting. The HUD still says **Roll by TRAYS**; it gives no distinct overshoot cue.

## Replay in Chromium

With Node 22+, project dependencies, and `agent-browser` with Chromium installed, start `npm run local -- --port 4188 --strictPort` in one terminal. In another:

```sh
node --import tsx tools/swarm/early-errands/test.ts
```

Optionally pass the local server URL, a screenshot directory, and a route ID (`early-left`, `late-left`, `reverse`, `toast`). The test isolates each run in a clean browser context, uses the game's Lite renderer, and sends trusted Chromium key events. It controls animation callback cadence at 30 and 60 Hz so a slow test machine doesn't stretch the holds. It reads the HUD and the game's normal save on leaving the page; it never writes player state. These are game-time measurements for rehearsed keyboard inputs. Free Play, touch, and blind first attempts weren't benchmarked.
