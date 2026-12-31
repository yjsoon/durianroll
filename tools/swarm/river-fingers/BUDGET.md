# Runtime budget

- One existing runtime module changes: 23 lines added, 7 removed. No new dependencies, assets, network requests, listeners outside the stick, or work in the animation loop.
- The stick retains one latest event per captured contact. Down, move, and end update the map by ID. Handoff reads the first remaining entry without scanning or sorting. Pause and resume clear the map through the existing reset path.
- No frame-rate claim. Chromium exercises the input path with two emulated contacts; the regression harness ships no game code.
