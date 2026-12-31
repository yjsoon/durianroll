# Kallang Wave paused rotation

Kallang Wave now redraws its frozen scene when the viewport resizes. The pause dialog stays open and the resize does not step the game.

This branch delivers the source edit as `integrate.patch` against `a58632fa6e58153f1d39d2b016a7c37ffe1a2e40`. To integrate and verify from the repository root, use Node 24 or later, the locked npm dependencies, and `agent-browser` with Chromium on `PATH`:

```sh
npm ci
git apply tools/swarm/spin-stadium/integrate.patch
node --import tsx tools/swarm/spin-stadium/test.ts
```

The regression starts a local Vite server, opens `/?trip=kallang-wave&lite`, pauses at 390 × 844, then switches to 844 × 390 at DPR 2. The test checks the canvas itself, not the dialog or a page screenshot. On the base it measured 440,176 → 0 → 440,176 opaque pixels (portrait paused → landscape paused → landscape resumed). With the patch, all three counts were 440,176. This was Chromium viewport emulation, not a physical phone.

## Rendering budget

- At most one additional arena draw per resize event, and only while paused with a working graphics context. No simulation step, new animation loop, or additional draw during active play or an idle pause.
- The redraw reuses the existing scene and canvas. No new runtime dependency, asset, or network request. The resize listener uses the trip's existing cleanup signal.

[Source notes](../../../public/swarm/spin-stadium/SOURCES.txt)
