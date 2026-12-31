# River Run two-finger steering

The first finger on the stick steers. A second finger can rest or move on the stick without taking over. If the first finger lifts or loses capture, the earliest remaining finger takes over at its latest position. The thumb centers only when no finger remains. Pausing clears all tracked contacts.

## Integration

Apply [integrate.patch](integrate.patch) from the repository root (`git apply tools/swarm/river-fingers/integrate.patch`). It targets the River Run launcher at base `a58632fa6e58153f1d39d2b016a7c37ffe1a2e40`. The branch leaves the launcher unchanged until integration. Boost, camera drag, keyboard, and controller input are outside this fix.

## Verify

With Node 22 or newer, the repository's npm dependencies, and `agent-browser` with Chromium installed, run from the repository root:

```sh
node --import tsx tools/swarm/river-fingers/test.ts
```

Run this on the branch before applying the integration patch. The test serves a patched copy of the launcher through local Vite, runs the actual River Run page, and checks the stick’s rendered transform. Chromium sends trusted touch input with distinct pointer IDs. The test covers release and capture loss in both orders, release followed by cancellation of the remaining pointer, cancellation of both, and pause/resume with both fingers still down. A capture-loss test calls Chromium’s DOM `releasePointerCapture` and lets Chromium dispatch the subsequent event. It does not dispatch synthetic DOM events or call game handlers.

Add `--baseline` to serve the unchanged launcher. Both release orders reproduce the snap to center while the other finger is still down. The fixed checks use Chromium touch emulation, not a physical phone.

See [source notes](SOURCES.md) and the [runtime budget](BUDGET.md).
