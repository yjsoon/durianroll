# Flush: catchable birds still startle

Review #98 found that pigeons, mynas and junglefowl stopped reacting the moment the durian grew big enough to collect them. They now give one wingbeat and a short hop as it closes in, then carry on foraging. The full flush below catch size is unchanged, and every pickup happens where and when it did before.

![Pigeon before and after](evidence/hop.webp)

Top row is main at `393f45c`, bottom row is patched. Both show the same five frames, 0.6 s in all, of a 1.36 m durian rolling past the review's pigeon `walk/-64069/-7026/a0` behind Bukit Ho Swee.

## Apply and test

Built on `393f45c672927f6fa18b41a82d8a9c506a6693f1`.

```sh
git apply tools/swarm/flush/integrate.patch
node --import tsx tools/swarm/flush/test.ts
```

The patch adds six lines to `src/motion.ts` and removes four. Without it the test prints the same roll and timing as a baseline and then fails, which is how the "before" column below was measured.

## How it works

`flutter()` in `src/swarm/flush/index.ts` is called from the bird branch of `advance()`. For a bird the durian can collect it starts a hop by setting `motion.flight`, the field a full flush uses, so the actor code draws the existing flapping poses with no other change.

* The hop adds height only: 0.36 s and 26 to 32% of body length for pigeons and mynas, 0.3 s and 13 to 19% for junglefowl. The bird's ground track is bit-identical with and without it.
* It starts when the durian's ordinary pickup reach is 0.3 to 0.5 s away, counted at the durian's present speed plus a bird's walking pace, so the bird lands first. A bird already closer than that stays down.
* If the durian speeds up mid-hop, the bird drops as soon as the reach is two physics steps away. It is therefore on the ground whenever the ordinary pickup applies. Should it ever be reached in the air, the game's existing vertical-overlap pickup in `Game.contact` decides, as for any flushed bird.
* A hop can repeat after 3 s. After a full flush the bird keeps its usual 7 s at the landing spot.
* Nothing is random. Height varies between flockmates from each bird's seeded `motion.offset`, and the test replaces `Math.random` with a function that throws.

Market birds opposite Tiong Bahru Market and the Buangkok chickens have their own motion in `wild-encounters` and `kampong-flock` and are not touched.

## Before and after

Review pigeon, real `Game.step` at 90 steps a second, rolled at head on:

| | Before | After |
| --- | ---: | ---: |
| d = 1.35 m, peak lift and airtime | 0.79 m, 0.88 s | 0.79 m, 0.88 s |
| d = 1.36 m, peak lift and airtime | 0 | 0.095 m, 0.36 s |
| d = 1.39 m, peak lift and airtime | 0 | 0.095 m, 0.36 s |
| d = 1.36 m, collected after | 2.378 s | 2.378 s |
| d = 1.39 m, collected after | 2.344 s | 2.344 s |

Hop peaks at catch size: pigeon 0.10 m, myna 0.075 m, rooster 0.10 m, hen 0.06 m. Fliers beat 1.08 times, fowl 0.88.

The test also replays each pass with the motion fed a distant player, which reproduces the unpatched walk exactly:

* 4,896 straight passes over four kinds, three sizes, three speeds, four headings and 17 offsets: 4,815 hop, 3,827 are collected, and none changes outcome, catch instant or ground track.
* 160 collected passes where a full flick dash (3.7 times rolling pace) fires on the step the bird takes off: every one is collected on the ground at the unchanged instant, with the hop cut short.
* The Birdwatching walk in `tools/swarm/birdwatch/test.ts` finishes in 8.34 s with 6 birds at 20, 30 and 60 Hz, patched or not.

## Performance

`advance()` for one bird costs 149 to 161 ns per physics step patched against 127 to 148 ns before, on a Linux orb with about 20 ns of run-to-run noise. The game only ticks birds near the durian. There are no new meshes, textures or draw calls: the hop reuses the 12 wing poses per kind that a flush already bakes. Memory is one three-number record per bird that has hopped, held in a `WeakMap`.

## Verification

Run on a Linux orb with Node only:

* `tools/swarm/flush/test.ts`, `habitat-test.ts`, `tools/swarm/birdwatch/test.ts` and `tsc --noEmit` pass with the patch applied.
* Three deliberate breaks each fail the test: no drop when the durian speeds up, a 3 s rest after a full flush, and a call to `Math.random`.
* The picture comes from the offline Lite renderer in `tools/play-route`, on both checkouts.

Not verified: a browser, WebGL, a phone, or how the hop reads at 20 frames a second on a small screen. Swarm #80 lofted was not on origin at `393f45c`, so nothing was tested against it. This branch leaves `Game.contact` alone, and the test only requires that a mid-air catch has the bodies overlapping within 5 cm, so rerun it after lofted lands.

## Provenance

Original code written for this task. No assets, data or third-party code were added.
