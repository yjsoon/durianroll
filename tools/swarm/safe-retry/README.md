# Safe retry

**Try another 4 minutes** now opens a confirmation before replacing a normal roll. **Back to results** is the default and keeps the option to continue the same roll in Free Play. From pause, **Start over** still opens the existing confirmation; the warning now names what **Restart roll** deletes and what it keeps.

## Test the integrated HUD

The focused test imports the current HUD and controller directly. The original branch patch is already integrated.

```sh
npm run test-safe-retry
npm run test-held-pad
```

On a controller, press Down, release it, then press A. A press in the same frame as releasing Down is ignored, even when held. Release A before pressing it again. The test exercises these inputs on both dialogs and checks that cancelling still allows the original run to continue in Free Play.

The browser and gamepad use the safe primary action when the confirmation opens. Escape, the close button, the backdrop, and controller back close the prompt without restarting. The result prompt returns to the result screen; the pause prompt resumes the roll. A rapid second pointer click can hit the new button at the same coordinates, so the destructive button rejects multi-clicks and pointer clicks in the first 500 ms. This does not delay keyboard or controller activation of a deliberately selected action.

## Save audit and source notes

The original audit used Durian Roll at `a58632fa6e58153f1d39d2b016a7c37ffe1a2e40`. No third-party assets, code or data were added.

| Surface | What the base does | Decision |
| --- | --- | --- |
| Timeout retry (`src/hud.ts`, `src/main.ts:361–410`) | Deletes the active market or street slot and starts a new countdown | Ask before writing the pace or requesting restart |
| Pause restart (`src/hud.ts`, `src/main.ts:361–410`) | Opens a confirmation, then deletes the active slot | Keep the existing step; make deletion explicit and focus Keep rolling |
| Trial, spotting, cable and outing retries (`src/main.ts:303–315`, `src/main.ts:361–410`) | Use throwaway session progress; do not delete the normal roll | No new prompt |
| Mode and travel changes (`src/main.ts:416–480`, `src/hud.ts` travel actions) | Save the normal roll when leaving, or move the same roll in place | No new prompt |
| Won roll (`src/main.ts:303–311`) | Win already retires the saved roll during the save lifecycle | Keep Roll again one tap |

The field guide and keepsakes still flush through the existing restart code. The other normal save slot stays untouched. The patch does not edit storage or controller code.

## Budget

One existing HUD dialog and one extra state, with two actions. No added CSS, assets, dependencies, save keys, background timers, or per-frame work. Pointer protection uses the clock when the dialog is drawn and when the destructive action is clicked.
