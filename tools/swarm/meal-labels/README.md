# Meal labels

The existing impact chip says **Too big · fits at 1.84 m** when a stool needs a larger durian and **Missed · Change angle** when it already fits. Both messages name the object. The existing indoor detour and climb hints still give their own directions.

## Budget and provenance

Based on Durian Roll `9ebfe4cbace370018b53bbab89088683469afe3c`. `integrate.patch` changes only `src/guide.ts` and `src/style.css`. It reuses the collision record, `canTake`, `requirement`, the spill timestamps, and the single HUD status chip. No new panels, assets at runtime, dependencies, timers, gameplay state, or changes to the meal quest, movement, controller or collection rules.

Ordinary bumps can show for 2.2 s. A bump near a spill can stay relevant for 3.7 s from impact, so the catch and landing cues can take the chip first and the bump can still follow. The chip keeps its compact width, uses 16 px text on desktop and 14 px on phones, and has about 11:1 text contrast on an opaque background. On narrow portrait screens, it clears the countdown control beneath the score.

## Proof

Run from the swarm branch before applying the patch. The test loads the proposed guide into memory using Node built-ins and the repository’s `tsx` loader. It needs no browser, server or extra packages. `--baseline` fails on the old `Collect at 1.84 m` label.

```sh
node --import tsx tools/swarm/meal-labels/test.ts
git apply --check tools/swarm/meal-labels/integrate.patch
```

On a disposable checkout with the patch applied, `feel-test.ts`, `drink-test.ts`, `delivery-test.ts`, and `tsc --noEmit` passed. The focused test checks both sides of the 1.84 m threshold, expiry, weak hits, already-collected items, indoor detours, and the handoff after a real in-game spill.

The screenshots use the actual market HUD in Chromium with fixture-controlled impact and spill times. Layout checks sampled 320 × 640 and 390 × 844 portrait, 844 × 390 landscape, and 1280 × 720 desktop. Phone sizes used coarse-pointer emulation; no physical phone was used.

| Size gate | Missed pickup |
| --- | --- |
| ![Too big and fit size](proof/too-big.jpg) | ![Missed with retry advice](proof/missed.jpg) |

| Catch goes first | Landing direction follows |
| --- | --- |
| ![Catch cue](proof/catch.jpg) | ![Landing cue](proof/landing.jpg) |
