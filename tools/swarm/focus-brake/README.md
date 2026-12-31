# Focus Brake

Losing window or tab focus during an active Countdown opens the normal pause menu. The clock and durian stay where they were until you choose **Resume**. The fix keeps the existing gamepad behavior and leaves other modes' blur handling unchanged.

## Apply and check

From the repository root, with the locked dependencies installed (Node 22.15+ or 24+):

```sh
git apply --check tools/swarm/focus-brake/integrate.patch
git apply tools/swarm/focus-brake/integrate.patch
node --import tsx tools/swarm/focus-brake/test.ts
```

The regression runs the real entry point and physics with a local DOM, simulated inputs and an advancing 30 Hz frame clock. It sends only a window blur event while the document stays visible, with no keyup, touch release, or controller neutral before blur. For each input, the roll must be moving before blur, and elapsed time and both position coordinates must stay fixed through 45 blurred frames and 12 refocused frames. Resume must restart the clock, discard stale input, and allow fresh movement. The test then switches to Free Play and checks that blur still pauses only for gamepad. It does not require or emulate a physical device or GPU.

On the unpatched base `a58632fa6e58153f1d39d2b016a7c37ffe1a2e40`, keyboard and touch each advance from 1.00 s to 2.50 s and drift after blur; gamepad already passes. The same three checks must pass after applying the patch.

## Source notes

- `src/main.ts`: the window blur listener already releases the gamepad and clears inputs. It now also calls the existing `pause()` for a started Countdown. The frame loop already skips simulation while the pause menu is open.
- `src/game.ts`: after `moving` latches, clearing input alone cannot stop elapsed time or inertia. The patch does not change physics, visibility handling, WebGL recovery, mode transitions, or controller code.
- `ui-test.ts`: the regression follows the existing local DOM and frame-clock approach. It uses only repository code, map data, and dependencies already in the lockfile.

## Budget

One changed condition in the window blur handler. No new listeners, frame work, assets, network requests, dependencies, or persistent state. Opening the existing menu costs the same as a manual pause.
