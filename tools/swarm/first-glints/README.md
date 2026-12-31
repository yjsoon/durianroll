# First glints

For pickups one through five, the nearest eligible ordinary floor food in view gets one pale star that stays visible. The star pulses gently in normal motion and holds its size and position relative to the food in steady mode. The fifth pickup ends the boost immediately; every other glint keeps its existing behavior.

Apply [`integrate.patch`](integrate.patch) from the repository root to enable the change. The branch does not apply it to shared `src/gleam.ts` directly.

## Budget and provenance

- The existing pale-yellow geometry, depth test, material and 36-instance mesh are reused. There is no new draw call, runtime asset, texture, sound, HUD cue, or change to food placement or physics. While active, selection adds one pass over the items already loaded by the game and reuses the camera math objects. It never runs after pickup five.
- The peak star is capped at 3% of the viewport height (about 22 px at 720p). The 2.4 s pulse goes from 84% to 100% of peak size; it never has an off phase or changes height or rotation. Steady mode uses the existing game preference and holds the peak size.
- The starting point is `9ebfe4cbace370018b53bbab89088683469afe3c`. Food kinds come from the existing opening stock and prop catalog. The marker uses the existing ordinary glint proximity and size bounds (8.2–60 cm), the current pickup eligibility check, and the camera frustum for both food and star. Lifted and table food, moving items, the golden kopi crown and paved crumb trails are outside the boost. Selection keeps no target or blink state between frames.
- The [proof sheet](../../../public/swarm/first-glints/proof.webp) is a 35 KiB crop of local game renders. No third-party art was added.

## Proof

At the 1280 × 720 market spawn, the original Bandung glint was absent at 0.50 s and 1.25 s. The patched star measured 16–19 px tall across seven samples from 0 to 1.50 s. The same capture sequence produced pixel-identical baseline and patched frames at five and eight pickups. Chromium at 2× DPR also rendered the star with the OS reduced-motion preference emulated. A real `Gleam` matrix check verified that turning the camera moves selection to the next in-view item, collecting that item clears its marker, and the steady marker's transform matches at different times.

The dependency-free policy test (using the repository's `tsx` runner) covers rejected candidates, refresh order, pickup cutoff, full pulse, steady size and the near-camera cap. The patched checkout also passed `npm run build`, `npm test` and `npm run test-feel`.

```sh
node --import tsx tools/swarm/first-glints/test.ts
git apply --check tools/swarm/first-glints/integrate.patch
```

To reproduce the frame comparison in disposable checkouts, run the built-in capture command once before applying the patch and once after. Save the two sets to different output directories. For the reduced-motion crop, open a fresh game with `?lite=1&save=off` after enabling reduced motion in the browser, and capture the market before moving.

```sh
node --import tsx capture.ts --width 1280 --frames 0,0.25,0.5,0.75,1,1.25,1.5,3.5,4 --out .amp/in/orb-backup/first-glints-frames
```
