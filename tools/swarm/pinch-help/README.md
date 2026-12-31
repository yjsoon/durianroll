# Pinch zoom in menus

Pause, **How to play**, Collection, Day trips, and credits allow browser pinch zoom and vertical scrolling. The gameplay canvas and HUD still own their touch gestures, as do the map and Collection turntable. Start a pinch or swipe outside the turntable to move the Collection page.

## Integration and budget

`integrate.patch` is based on `9ebfe4cbace370018b53bbab89088683469afe3c`. It changes one viewport meta attribute and adds three CSS declarations. It keeps the safe-area and dialog size limits, allows long Collection names to wrap, and adds no runtime code, dependencies, assets, or requests.

- `index.html` was disabling zoom for the whole page. The patch leaves scale under browser control.
- `src/hud.ts` shows the five requested screens in `#menu`, a sibling of `#hud`. The patch gives the dialog normal pan and pinch behavior while blocking browser gestures starting on gameplay controls. It leaves the existing canvas gesture rules intact.

## Proof

```sh
git apply --check tools/swarm/pinch-help/integrate.patch
node --import tsx tools/swarm/pinch-help/test.ts
```

The test uses Node built-ins and Git with the existing `tsx` loader. It applies the real patch to temporary copies, then checks the viewport policy, scrolling and width constraints, Collection name wrapping, and the touch rules. There is no browser, server, or additional package requirement. `--working-tree` checks the shared files directly; on the base it fails at the viewport zoom restriction.

In Chromium mobile emulation at 320 × 440 CSS px, a two-finger spread left the base pause menu at 1×. After the patch, the same browser accepted two-finger spreads to 1.45× and one-finger swipes of 177 px in all five screens. None scrolled horizontally at 1×; the Collection dialog’s content width went from 314 px to its 286 px inner width. Spreads that started on the game canvas or sound button kept the page at 1×. A physical phone and iOS Safari were not tested.
