# Source notes

- [`src/swarm/river-run/index.ts`](../../../src/swarm/river-run/index.ts) owns stick input. The stick updates the thumb and the same `side` and `forward` values the frame loop passes to River Run movement. The existing dead zone, clamping, and scaling are unchanged.
- [Pointer Events: implicit release of pointer capture](https://www.w3.org/TR/pointerevents3/#implicit-release-of-pointer-capture). A release or cancel may be followed by capture loss for the same ID. The fix removes a tracked contact once, so the follow-up event cannot clear the successor.
- [Chrome DevTools Protocol: touch input](https://chromedevtools.github.io/devtools-protocol/tot/Input/#method-dispatchTouchEvent). The browser harness uses this endpoint for native touch dispatch. No maps, media, data, or third-party code were added.
