# Keep a Day Trip stamp when storage is full

A trip writes its completion stamp once. If the browser refuses that write because its store is full, the current tab still shows the stamp. Replacing the page would lose it. The shared departure check retries the write and asks the player what to do if it still cannot save.

![The question over Mandai’s pause menu](prompt.webp)

**Stay**, Escape and controller B or Start keep progress in this tab. **Leave anyway** continues the original action once. A second exit or shortcut cannot overwrite a pending decision. Once the browser has space again the next save or departure retries pending writes.

## Using the guard

- For an exit, use `leaveTrip`. Use `restartTrip` for a full reload and `changeSize(wasGiant)` to switch between the small and giant routes. The latter preserves the return slot and all other parameters.
- For a different navigation, pass a zero-argument callback to `depart`. Avoid changing the URL, trial or saves before that callback runs. An in-place action that keeps the current document does not require a warning.
- A standalone trip asks above its pause dialog. Pause first if a control is also available during live gameplay. A live HUD can use `hudDesk(hud)`, as Junction Rally does.
- A menu that already owns the decision can call `holdDeparture(menu, stay, leave)`. Only the confirmed continuation should pass the explicit third argument `true` to `leaveTrip`.
- On controller-enabled pages, call `routeQuota(pad, dt)` after polling. When it returns true, schedule the next frame and skip the underlying controls. Call it on neutral samples too, so a release cannot become a confirmation.

The original team patch in `integrate.patch` only records the first three integration points. It is already accounted for in this tree.

## Checks

Run from the project root.

```sh
node --import tsx tools/swarm/trip-quota/test.ts
node --import tsx tools/swarm/trip-quota/test.ts --scenes
node --import tsx ui-test.ts river --trip-quota
```

The quick test uses a storage budget and the real controller. It covers closed and replaced dialogs, duplicate and stale clicks, older saves, disabled storage, multiple stamps, Escape, both size directions and restored space.

The optional scene run launches ten real trip UIs separately with the existing LinkeDOM and Lite harness. It refuses a trip stamp through the normal write path, exercises pause, exit, restart, size and dashboard buttons where available, and checks both saved rolls. It also drives focus and B on the seven standalone trips with controller input. The last command runs just River Run. These are local event and storage checks. They simulate the completed stamp and browser APIs, so they do not test native dialog presentation or physical devices.
