# Paired focus

Gamepad A confirms the action that has DOM focus in the current menu. Switching to keyboard or touch clears the gamepad outline and repeat state without moving focus. If A finds no eligible action focused, it can establish a default focus without clicking it. WebGL recovery discards the old highlight and requires the pad to return to neutral before accepting another press.

`integrate.patch` is the entire code change against `a58632fa6e58153f1d39d2b016a7c37ffe1a2e40`. It does not change restart, save, or trip-return behavior.

## Replay

Use Node 24+ with the repo's `npm ci` dependencies and `agent-browser` with WebGL-capable Chromium on `PATH`. The test serves the checkout locally, drives native keyboard and emulated touch input, supplies a standard gamepad through `navigator.getGamepads`, and triggers real context loss and restore with `WEBGL_lose_context`. It seeds only the disposable browser profile's save slot. No physical controller or handset was used.

```sh
git apply --check tools/swarm/paired-focus/integrate.patch
git apply tools/swarm/paired-focus/integrate.patch
node --import tsx tools/swarm/paired-focus/test.ts
node --import tsx ui-test.ts controller
node --import tsx ui-test.ts interrupted
node --import tsx ui-test.ts reset
npm run build
```

The browser checks cover Shift+Tab from **Restart roll** to **Keep rolling** and save preservation; touch focus on **How to play**; and a held then fresh A across graphics restore while **Resume** has focus on a trip. Run the browser check before applying the patch to see the failures on the base.

On the base, the keyboard sequence deleted the seeded slot, A missed the touched summary, and held A activated an action immediately after GL restore. With the patch, **Keep rolling** preserved the slot, **How to play** collapsed without leaving Pause, and only a fresh A resumed the trip without navigating away.

## Budget

No new assets, dependencies, save keys, or production listeners. No extra work in the unpaused frame loop. Menu handling uses the existing dialog query on navigation, confirmation, or when the outline and focus disagree; steady focus requires only the active-element read. The controller retains one element reference for styling, as before.

## Source notes

The repo's `Controller.menu`, `main` input handlers, and HUD dialog markup define the behavior. The test uses Chromium's [CDP touch events](https://chromedevtools.github.io/devtools-protocol/tot/Input/#method-dispatchTouchEvent) and [WebGL context-loss extension](https://developer.mozilla.org/en-US/docs/Web/API/WEBGL_lose_context) to exercise those paths. No third-party code or media was copied.
