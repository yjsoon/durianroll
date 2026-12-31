# Cable ride touch controls

Open `?cable=faber` or `?cable=sentosa` on a touch device. Hold **Brake** or **Boost** and lift to coast. Tap either wire button or either side of the scenery with another finger to hop without changing pace. Brake wins if both pace buttons are held. Opening a menu, losing focus, or cancelling the touch clears the hold; resuming never reactivates it.

## Apply and test

The branch starts at `a58632fa6e58153f1d39d2b016a7c37ffe1a2e40`. The three existing-file hooks are in `integrate.patch`; apply them in a disposable checkout for playtesting. The focused test runs with or without the patch applied.

```sh
npm ci
node --import tsx tools/swarm/cable-touch/test.ts
git apply --check tools/swarm/cable-touch/integrate.patch
git apply tools/swarm/cable-touch/integrate.patch
npm run build
npm run test-cable
node --import tsx ui-test.ts faber
node --import tsx ui-test.ts sentosa
node --import tsx ui-test.ts controls
```

The focused test drives Faber through the same two wire changes from rest at each pace. After three seconds Brake covers 38.9 m, coasting covers 94.4 m, and Boost covers 138.8 m. It also checks release, a different finger's cancellation, capture loss, simultaneous holds, and pause/resume.

For a browser check, enable actual touch emulation and confirm `(any-pointer: coarse)` matches. At Faber, hold one pace control while touching each visible arrow with a second finger. Repeat while coasting. Compare the distance-to-finish counter over equal intervals. Release or cancel the hold and verify that the ride returns to coasting. Open Pause while a hold is active, then resume and check that the hold cleared. Confirm the same controls fit in landscape and that they do not appear on the street or on pointer-only desktop.

## Budget and sources

Cable mode mounts two buttons and one container. The input path reads two held pointer IDs and samples one pace value per frame. Only press, release, and cancellation change the controls' styling; they do not move the buttons. The feature adds no assets, requests, dependencies, scene draws, or physics steps. Street mode does not mount anything.

The labels and layout are original. They reuse the existing HUD palette and wire cues in `src/style.css`, the `CableRide.step` input and speed limits in `src/cable-ride.ts`, and the pause and cancellation paths in `src/hud.ts` and `src/main.ts`. No route, scenery, or bell data changed.
