# Lofted

Below 100 m, the durian now takes only what stands within half its width under the rind. An 83 m durian perched 91.5 m up leaves the 8 m lamp on the street and takes it a third of a second into the fall, when it gets there. On the ground nothing changes. From 100 m up nothing changes either, because gating the skyline crossing wedges the replays, as measured below.

## Provenance

Review #76 "city-ride" (read-only, on `9ebfe4c`) reported: "at 83 m I collected an 8 m lamp with the ball's base 91.5 m up. Gate ordinary pickups on vertical overlap too." This branch starts at `6573e745`. The code is original and uses no outside sources, assets or packages. Two modes already gate their own pickups by height in the same way: `river-run` (0.52 d) and `container-port` (0.45 d).

## The rule

`Game.contact` and `Game.blockHit` tested the plan only: a reach disc of 0.535 to 0.65 d, at any height. `src/swarm/lofted/index.ts` adds the missing dimension.

* **Skirt.** A block, landmark, loose prop or walker is out of reach when its top is more than 0.5 d below the underside of the durian, which is a full radius of air. Blocks use their roof, landmark parts their own tops, and props the tallest part of their collision body, so a 4.5 m taxi counts as 1.5 m tall. Something out of reach is neither taken nor solid, as before, so the durian falls to it at the usual 1.48 d a second.
* **Relief.** A durian pushed out by solid walls for one second without sliding a quarter of its width is pinned. Until it moves on, the original reach returns, so a durian wedged on a roof can still grow out. Resting on a roof with the stick centred is not pinned.
* **Skyline.** The rule stops at 100 m. Larger durians cross the CBD on its roofs and grow on what is under them.

Trains, planes, cable cabins, tossed drinks and islands keep the height tests they already had. Pickups made outside `contact`, such as bus queues and the day-trip modes, are untouched.

## Integration

`integrate.patch` changes `src/game.ts` only, 12 lines added and 6 removed: the import, `pressed(this)` beside `squeeze.push` in `resolve`, and five pickup conditions (walkers, loose props, structure parts, and the two block tests). No new field, save data, render or movement code. `Lofted.enabled = false` restores the original conditions exactly, and the tests use it for the before runs.

One existing check fails once the patch is applied. `tools/swarm/fresh-momentum/test.ts` compares the stock lap with a digest "recorded on the unpatched base" in `evidence/laps.json`, and any change to a pickup on that lap moves it. Everything before that line passes. That file belongs to the fresh-momentum team, so this branch leaves it alone and I have not run the command its README gives to record it again:

```sh
node --import tsx tools/swarm/fresh-momentum/measure.ts tools/swarm/fresh-momentum/evidence/laps.json --over
```

## Tests

Node 24 or later (run on 26.15.1), `npm ci`, from the repository root.

```sh
node --import tsx tools/swarm/lofted/test.ts          # 20 s
node --import tsx tools/swarm/lofted/test.ts --full   # 3 min, adds the tables below
git apply tools/swarm/lofted/integrate.patch
node --import tsx tools/swarm/lofted/roam.ts 2 90 bare   # 7 min, needs the patch
```

`test.ts` runs with or without the patch. Without it, it copies `src` to a temporary folder, applies the patch there and rolls that copy. It checks:

* the rule at its edges, and that it is silent for 20,000 durians no higher than their skirt;
* the reported pickup on the real `Game.contact`: taken by the original rule, left by the new one, still taken on the street, at the skirt, and at 100 m and above;
* the fall: the original takes the lamp on the first step, the new rule after 21 steps with the underside 48.5 m up;
* relief on a built wedge (a 60 m slab, a 400 m wall, a lamp below): never taken without relief, taken after 1.07 s of pushing, never while idle;
* both stock routes to the last island under each rule: a win, 22 islands, no jam, no ordinary pickup below 100 m from deeper than the skirt unless pinned, no more than 3% slower, and the same pickups in the same order until the original rule first takes from the air;
* with `--full`, the same at 20, 30, 60 and 120 Hz, and a win at each rate with Shift held on every street.

## Before and after

Stock `Driver`, 60 Hz Countdown and 30 Hz Relaxed, Linux x64 orb, 2 vCPUs. "From the air" counts ordinary pickups below 100 m whose top was more than 0.5 d under the rind.

| | Countdown before | after | Relaxed before | after |
| --- | ---: | ---: | ---: | ---: |
| Win | 212.7 s | 212.9 s | 370.6 s | 370.9 s |
| Marina Bay Sands | 121.8 s | 122.1 s | 219.1 s | 219.4 s |
| 150 m | 74.7 s | 74.9 s | 130.1 s | 130.4 s |
| Pickups | 104,978 | 104,967 | 104,964 | 104,952 |
| From the air | 101 | 0 | 47 | 0 |
| Deepest | 0.93 d | 0.5 d | 0.95 d | 0.5 d |
| Longest wait for a pickup on land | 1.4 s | 4.0 s | 2.7 s | 3.2 s |

The deepest original pickup on Countdown was a 2.7 m bicycle rack with its top 74.5 m under an 80.3 m durian. The first 295 pickups (275 on Relaxed) are identical under both rules. At 20, 30, 60 and 120 Hz Countdown wins 0.2 to 0.3 s later and Relaxed 0.3 to 0.5 s later, with no jam. The 4.0 s wait is at 77 to 94 m, crossing the roofs of four 59 to 80 m tower blocks by Chinatown, where the original took 52 pickups from 50 to 77 m up.

Why the rule is this size (Countdown, 60 Hz unless given):

| Variant | Result |
| --- | --- |
| Shipped: 0.5 d, up to 100 m | Wins at 212.9 s. With Shift held on every street it wins at 20, 30, 60 and 120 Hz in 179.8 to 180.2 s (original 179.7 to 179.9 s). |
| 0.5 d up to 150 m | Wins at 212.9 s. With Shift held it stops growing at Shenton Way at 20 and 30 Hz: a 183 m durian 158 m up, with nothing it can take in reach under either rule. |
| 0.5 d at every size | Wins at 219.8 s, 7.1 s later, with an 11.5 s wait on the CBD roofs. |
| 0.25 d up to 100 m | Wins at 213.4 s and denies 226 pickups instead of 101. Three existing tests then fail: `street-stalls` (no growth while escaping the Kim Tian pocket), `scale-bridge` (one extra clump at the canopy handover) and `fresh-momentum` (the bank runs dry for four frames). |
| 0.25 d at every size, no relief | Lost. A 174 m durian sits 141 m up between Republic Plaza and CapitaGreen and never grows. |

`roam.ts` places a 30, 60 or 100 m durian in ten districts and wanders to 150 m at Countdown rates, 60 starts per rule. The original took 1,599 pickups from the air. The new rule took none, and 348 while pinned, all but two at Shenton Way, Raffles Place, Orchard and Chinatown. Total time to 150 m rose 4%, from 1,595 to 1,661 s: 31 s of it at Raffles Place, 20 s at Shenton Way and 6 s at Bedok, with the other seven districts within 3 s. Five starts fell short of 150 m in 90 s where four did before, the fifth at Raffles Place. Without relief the total was 1,670 s and the longest wait at Shenton Way 28 s instead of 6 s.

In the market hall (`npm run stress`, 512 rolls) the smallest exit diameter moved from 1.89 to 1.87 m and the slowest exit from 34.9 to 37.9 s, with the median at 4.25 m and no stall or problem under either rule. A durian on a table top no longer takes crumbs from the floor beside it.

With the patch applied and these constants I ran the 170 headless `npm run test*`, `stress` and `audit-*` scripts, the root `npm test` among them. 168 pass. `test-worker` needs a `dist` build this orb does not have. `test-fresh-momentum` fails only at its recorded digest of the stock lap, as described under Integration.

## Performance

`lofted()` is three comparisons for a durian within its skirt, which is every call on the ground. It measured 14 to 24 ns a call on the loaded orb. A candidate deeper than the skirt costs one `WeakMap` read, and a loose prop one `surfaces()` call for its height. `pressed()` runs only on a solid push-out and keeps four numbers per game. Nothing allocates per step, and nothing is drawn, saved or loaded.

## Limits

* The 0.5 d skirt is my choice, not something the report asked for. I built the rule at 0.25 d first and moved to 0.5 d when three other teams' tests failed. Nothing between the two was tried.
* Half a diameter is still air. An 80 m durian with its underside 40 m above a lamp takes it. The stricter 0.25 d is one constant, `Lofted.skirt`, at the cost in the table.
* From 100 m the original rule stands. On Countdown 308 pickups there are deeper than 0.5 d, the worst a 7 m building 237 m under a 254 m durian. Fixing that needs the durian to come down off the CBD roofs, which is movement, not the pickup rule.
* Relief is the original reach by another name. Pushing at a wall on a roof for a second takes what is below.
* The rule switches off at exactly 100 m rather than fading.
* Bus-queue passengers, kicked balls and the day-trip modes take through their own code and are not gated.
* The Shift-held replay is a stress run of mine, not a shipped route, and it is chaotic. The shipped rule wins at the four rates in `--full`, and won at eleven more between 24 and 144 Hz in a scratch run.
* No browser or phone run. The rule draws nothing, so the only visible change is when a pickup happens.
