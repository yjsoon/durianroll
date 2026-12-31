# Fresh momentum

**On main**, run `npm run test-fresh-momentum`. All hooks are integrated. The results and patch instructions below refer to the original proposal. Its 22 historical laps stay in [laps.json](evidence/laps.json). The current [six pairs](evidence/integrated.json) include the market exit guidance, bus turns and rooftop reach rules.

After an intentional route change, review the impact on pickup sizes, time gates, surge and traffic. Only then use `npm run test-fresh-momentum -- --record` and review the new times. The script checks both modes, controls and trials before writing. Use the recorded Node version for exact comparison. Other versions run a same-process repeat and an independent external surge check.

## Original experiment

The design review is right: from 22 m the street bank is nearly always full, so the cap in `Game.take` discards **85.9%** of the growth a Quick replay is offered, and size runs on a clock. This branch adds an optional response that is safe to switch on: a big bite whose growth the cap discards lends the roll a short push of speed. Size, the bank, thresholds and every game clock are left alone, and the pace never passes what a full momentum meter already gives.

The option is off unless the URL carries `?momentum=fresh`. It changes little for a player who already holds the stick fully forward, because that player's meter is full most of the time. The numbers below say how little, and what it would take to do more.

## What the cap discards today

Measured on base `a58632fa` with the stock replay `Driver` and the shipping `Game.step`, market spawn to the Marina Bay Sands pickup, 60 Hz:

| | Quick replay | Relaxed replay |
|---|---:|---:|
| Pickups from 22 m to 1,360 m | 4,108 | 4,383 |
| Growth offered | 11,905 m | 11,075 m |
| Discarded by the bank cap | 10,227 m, **85.9%** | 9,398 m, **84.9%** |
| Seconds with an empty bank from 22 m | 0 | 0 |
| 22 m to 1,360 m | 85.95 s | 164.97 s |
| The same by formula, ln(1360 ÷ 22) ÷ rate | 85.93 s | 164.99 s |
| Discarded from 1.65 m to 22 m | 32.7% | 53.2% |
| Seconds with an empty bank below 22 m | 5.8 | 5.6 |

Across all 22 laps in the evidence file the discard from 22 m is 82.7% to 87.5%. Below 22 m the bank still runs empty, so pickups there change size. The surge therefore starts at 22 m and stays out of the range where speed would buy growth.

## What the option does

[`surge.ts`](../../../src/swarm/fresh-momentum/surge.ts) holds one number, the momentum on loan.

1. **A good bite starts a surge.** A pickup counts when the growth the cap discarded is at least half of the best bite at that size: a solid object of the largest span the durian can take. A whole such object lends 0.5 of a meter. Smaller spans, hollow things and growth the bank kept lend less, in proportion, and nothing under the line. Riders, at 10% fill, never count.
2. **It fades by itself.** Half is gone after 0.46 s. The next surge can start only when the last has faded to 0.04, which takes 1.2 to 1.7 s. Surges do not stack.
3. **It is read through the stock meter.** Each step asks the stock `Traction.pace` for the pace at `min(1, meter + loan)`. Stick force and Boost scale it the way they scale real momentum. A full meter is the ceiling, so the top pace stays 1.49, or 1.2352 with Boost.
4. **It ends when momentum does.** A solid hit takes the same share from the loan as from the meter. Reversing, a Flick, Cruise control and map jumps zero the meter, and the loan with it.
5. **It is closed** below 22 m, at sea and in time trials. The market stops counting as indoors at 9 m, so no surge can start or run inside.

One perfect bite at 40 m on an empty road, with the meter at 0.4. Speed over the same roll without it:

| After | 0.2 s | 0.4 s | 0.6 s | 0.8 s | 1.0 s | 1.4 s | 2.0 s |
|---|---:|---:|---:|---:|---:|---:|---:|
| Speed gain | +13.8% | +12.7% | +9.8% | +7.2% | +5.2% | +2.8% | +1.1% |

## Before and after

Twenty-two laps: 11 play styles at Quick and Relaxed pace, each rolled without and with the surge. "Mean pace" is the time-weighted pace added on the street. Brackets give the range across laps.

| Play style | Laps | Mean pace | 1,360 m gate | Sands pickup | Distance | Pickups | Points | Top pace | Jams |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Stock replay, part stick | 4 | +1.8% (+1.6 to +1.9) | 0.00 s | +0.8 s (+0.3 to +1.1) | +5.5% (+3.3 to +7.4) | +2.8% (+1.5 to +3.9) | +3.5% (+1.2 to +5.9) | 1.490 | 0 |
| Wobbly thumbs, part stick | 8 | +2.0% (+1.6 to +2.4) | 0.00 s | −1.0 s (−1.8 to −0.5) | +1.3% (+0.6 to +1.9) | −2.0% (−5.7 to −0.1) | +0.2% (−6.5 to +6.4) | 1.490 | 0 |
| Full stick | 6 | +1.0% (+0.3 to +1.5) | 0.00 s | +0.3 s (−0.2 to +1.0) | +2.1% (0.0 to +6.2) | +0.5% (−0.3 to +1.3) | −1.0% (−2.9 to +0.3) | 1.490 | 0 |
| Boost held | 4 | +1.1% (+1.0 to +1.2) | +0.05 s (0.00 to +0.17) | +0.2 s (−0.5 to +1.1) | +1.8% (+0.4 to +3.9) | −0.2% (−2.3 to +1.1) | +0.4% (−2.5 to +5.0) | 1.235 | 0 |
| All laps | 22 | +1.5% (+0.3 to +2.4) | +0.01 s (0.00 to +0.17) | −0.1 s (−1.8 to +1.1) | +2.4% (0.0 to +7.4) | −0.1% (−5.7 to +3.9) | +0.5% (−6.5 to +6.4) | 1.490 | 0 |

Each lap has 32 to 57 surges, one every two to three seconds. The largest single gain is +23.3% of the pace at that moment.

- **Sizes are exact where the clock holds.** In 20 of 22 laps the durian reaches 1,360 m on the same frame, and every per-second size up to that gate is identical. Marina Bay Sands cannot be taken before that gate, so the earliest possible finish does not move.
- **Everything before 22 m is identical** in all 22 laps: pose, size, bank, both clocks, score and pickup count, frame for frame. That covers the whole market.
- **The three time trials are identical** frame for frame with the surge attached.
- **The two exceptions are Quick laps with Boost held.** A boosted roll outruns its food, so its bank runs dry for about 1.8 s with or without the surge. The different route moved the gate 0.05 s and 0.17 s later, never earlier.
- **Score does not inflate.** Points move −6.5% to +6.4% with a mean of +0.5%. A faster roll takes a different route, and the route decides the score.
- **A full-stick player on a clean line gains +0.3% to +0.4%.** The meter is already full for two thirds of that lap. The surge is a recovery aid: it is felt after a hit, a turn or a part-pushed stick.

The Sands pickup moves by up to 1.8 s in either direction because the durian is somewhere else when the gate opens. The gate does not move.

## Why the ceiling stays at a full meter

A surge that passes a full meter would reach the full-stick player. `measure.ts --over` prices one allowed to 1.5 meters. It is not in the patch.

| | Capped (shipped) | To 1.5 meters |
|---|---:|---:|
| Mean pace, all laps | +1.5% (+0.3 to +2.4) | +2.1% (+1.2 to +2.7) |
| Mean pace, full stick | +1.0% (+0.3 to +1.5) | +2.3% (+2.0 to +2.6) |
| Top pace, no Boost | 1.490 | 1.735 |
| Top pace with Boost | 1.235 | 1.353 |
| Jams in 22 laps | 0 | 0 |

It rolled clean, and 1.735 is under the 1.8 that Boost alone gives. Two things keep it out. With Boost held it reaches 1.353, about 9.5% past any speed the stock game produces. Without Boost it rolls 16% faster than an unboosted durian ever has while climbing at the unboosted step rate, a ratio no stock roll or test has exercised. Twenty-two clean scripted laps do not settle either. If the cap is ever lifted, close the surge while Boost is held and run the wall, deck and climb tests at the new pace first.

## Try it and integrate

From branch `swarm/fresh-momentum` on base `a58632fa6e58153f1d39d2b016a7c37ffe1a2e40`. Everything here ran on Node 26.15.1; the repo's other tools ask for 24 or newer.

```sh
npm ci
node --import tsx tools/swarm/fresh-momentum/test.ts
git apply --check tools/swarm/fresh-momentum/integrate.patch
git apply tools/swarm/fresh-momentum/integrate.patch
node --import tsx tools/swarm/fresh-momentum/test.ts
npm run build && npm test && npm run test-feel && npm run test-mechanics && npm run stress
npm run local
```

Open `/?momentum=fresh`, roll past 22 m and take the largest things the durian can swallow. Without the parameter the game is the stock game.

The patch touches two files. `src/game.ts` gets an optional `fresh` field and three calls: where the bank cap discards growth, where the pace is read and where a solid hit drains the meter. The cap line computes the same value in the same order, so the bank is bit-identical. `src/main.ts` loads the module only when the URL asks for it. To make the surge the default, drop the URL condition there.

The test runs on the bare branch and again with the patch. Without the patch it attaches the surge from outside at the same three places. With the patch it also proves that both routes give identical laps, and that its laps match the digests in [`evidence/laps.json`](evidence/laps.json), which were recorded on the unpatched base. That is the proof that the option left off is the stock game. The digest check runs on the Node version that recorded it, v26.15.1, and is skipped with a note on any other.

To rebuild the tables, about four minutes:

```sh
node --import tsx tools/swarm/fresh-momentum/measure.ts tools/swarm/fresh-momentum/evidence/laps.json --over
node --import tsx tools/swarm/fresh-momentum/measure.ts --read
```

## Budget

| | Limit | Measured |
|---|---:|---:|
| Added work per physics step | 0.001 ms | about 0.00002 ms: one call, 8 to 21 ns |
| Added work per capped pickup | 0.001 ms | about 0.00008 ms, near 50 pickups a second |
| Allocations per frame | 0 | 0 |
| State | 3 numbers | 3 numbers, never saved |
| Draw calls, triangles, textures, sounds | 0 | 0 |
| Download with the option off | 0 | 0; the existing bundles gain a few short statements |
| Download with the option on | 2 kB | one 1.16 kB chunk, 0.66 kB gzipped |
| Test run time | 60 s | 31 s |

Timings are 5,000,000-call loops on a Linux orb with Node 26.15.1. They show the cost is too small to matter, not a phone frame rate.

## Sources

No art, sound, map data or outside code was added. The laps read the shipped tiles in `public/map`, credited in [Map sources](../../../public/map/CREDITS.txt): © OpenStreetMap contributors, ODbL 1.0. The growth, cap and rate figures come from `Game.take` and `Game.grow` in `src/game.ts`, the meter from `src/traction.ts`, and the routes from the replay `Driver` in `src/drive.ts`. The world setup copies the one in the root `test.ts`. The review's 86% figure was measured again here, not taken on trust.

## Limits

- These are scripted laps, not people. The seeded styles wobble the stick, lift off and hold Boost; none of them explores.
- Nothing was run on a phone. The browser check only confirmed that the built game loads the chunk with the parameter, skips it without, and rolls in the market with no page errors. A durian does not reach 22 m in that check.
- The lens, streaks and the rush face follow the real meter, so they do not show a surge. The player sees only the speed. Wiring them up is a view change and was left out.
- Past 1,360 m the surge still runs on the approach to Marina Bay Sands. It cannot open the gate sooner.
