# Trip insets

Swarm #88 follows the #78 night-mobile review. Base: `6573e745b65608715e59be828a6e17ba9488f1fe`. Apply `git apply tools/swarm/trip-insets/integrate.patch` to connect the stylesheet to the five lazy trip entries.

Kopi Lab and Soundwalk put status and controls in separate grid cells. Jewel stacks the notice and route without moving the art. Ferry and Port inset their overlays on all four sides; their landscape layouts keep status clear of the thumb controls. Pause dialogs stay within the safe rectangle and scroll vertically. The canvas, gameplay and shared CSS are unchanged. The stylesheet is 6.6 kB raw (1.7 kB gzip), with no new script, asset or dependency. Frame time was not measured.

`node --import tsx tools/swarm/trip-insets/test.ts` checks patch scope and responsive CSS declarations without a browser, network or server. It does not compute browser layout.

Separate offline Chromium fixture inspection used existing trip markup and CSS with simulated insets at 320×568, 390×844, 568×320, 844×390 and 1024×768. Across 25 gameplay fixtures, measured overlapping HUD pairs fell from 3 to 0, out-of-safe-area overlay rectangles from 18 to 0, and horizontal status clipping from 1 to 0. At both landscape sizes, Ferry and Port Pause gained 47 px of right clearance. All 25 patched dialog fixtures fit without horizontal overflow; all five short-landscape dialogs scrolled. The fixtures did not reproduce the original Soundwalk overlap. They did not run the live game or test native Safari, real touch input or dynamic safe-area changes.
