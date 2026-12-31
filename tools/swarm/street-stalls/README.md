# Street stalls

A durian between tall blocks can swell until no input moves it again. `integrate.patch` lets it wade out. Nothing else in ordinary play changes.

![Top: the two pockets from above, base in red and patched in green. Bottom: the same moment in the game, base on the left and patched on the right.](proof.webp)

## What the play showed

Seeded drivers played the real game through `tools/play-route` around Tiong Bahru. A stall is one second of held stick with under 20 cm of travel. After each stall the driver tries eight escape inputs for 1.2 s each: back, left, right, the four diagonals and a boosted reverse. A stall none of them leaves by 60 cm is a lock.

| Play on base `72a340a` | Runs | Minutes | Stalls | Left by reversing | Runs locked for good |
| --- | ---: | ---: | ---: | ---: | ---: |
| Wander from 0.6 m to 6.5 m | 120 | 240 | 359 | 352 | 0 |
| Wander from 10 m to 40 m | 80 | 160 | 95 | 71 | 3 |
| Follow mapped lanes, 0.6 m to 4 m | 40 | 80 | 157 | 157 | 0 |
| Wander from 0.6 m to 6.5 m with windfalls | 48 | 96 | 124 | 123 | 0 |

Below 10 m every stall is the driver holding the stick into a wall or corner, street furniture such as a railing, post or tree, or a vehicle, and the first reverse leaves it. The seven and the one not counted as left were cut off by the end of their run. On the mapped lanes all 157 stalls were against moving cars, which is traffic and not touched here. No scenery stopped a durian that kept to a lane. A windfall banks 40% of the diameter whenever the durian is cornered, to force the swelling that locks the big ones. It locked nothing at these sizes.

Three of the 80 larger runs end pinned for the rest of the run, in two places:

| Seed and start | Pinned at | Size | Between |
| --- | --- | ---: | --- |
| 7 from 10 m | −3358, −43 after 50 s | 50.93 m | Blk 19, 20 and 21 off Lower Delta Road, 91.5 m tall |
| 1 from 25 m | −3307, −27 after 33 s | 55.87 m | Blk 19, 21 and 22 in the same cluster |
| 3 from 40 m | −2915, 279 after 23 s | 68.58 m | Blk 126A and 126C Kim Tian Road and The Regency, 106.5 m to 121.5 m |

## Why it locks

`Game.resolve` pushes the durian out of one wall at a time. A wall is solid until the durian is tall enough to climb it (0.81 of the diameter) or big enough to take it (four times its size). That is enough wherever a spot that fits exists. It also lets a durian a little wider than a street slide along it, which mid-sized play relies on.

The durian rolls between the blocks with growth still banked. At Lower Delta Road it goes in at 41.6 m with 9.3 m banked and keeps growing at 2.5% a second. Once it is wider than every gap around it, each push lands it inside the next wall. In one physics step the three blocks push it 11.8 m, 13.2 m back and 3.3 m aside, and with the stick's 0.2 m the step nets zero. Velocity stays at 17 m/s and position does not change, so the fixed point holds whatever the player presses. The bank runs out at 50.93 m, far short of the 113 m needed to climb a 91.5 m block or the 366 m needed to take one. The 24 stalls not left by reversing are the driver trying those three spots again until the run ends. Once, a boosted reverse shifted it 2 m, and it stalled again 3 m away.

## The fix

`src/swarm/street-stalls/squeeze.ts` and a five-line hook in `src/game.ts`.

- `Squeeze.push` notes the direction of each solid push in a step. Climbable, soft and moving contacts are left out.
- The durian is surrounded when three or more pushes leave no direction that leads away from all of them: the widest gap between their normals is under a half turn, less a 7° margin so that a street still counts as a street.
- Surrounded for 0.2 s, it wades. The step's wall pushes are dropped and the durian moves where the stick points at 29% of rolling speed. A centred stick holds it still.
- Wading ends when the walls have stopped pushing against the stick for 0.15 s. The first pushes after that are spread out at up to three times rolling speed, so the durian slides clear over a few frames instead of jumping.

It does not change growth, climbing, pickups, the camera, traffic or props. Outdoors only: the market hall has its own bounds.

## Before and after

`pocket.ts` starts each pocket a few seconds before the surveyed run went in, with the same size, heading and bank, and holds the stick forward.

| Pocket | Base | Patched |
| --- | --- | --- |
| Kim Tian Road, 12 s forward | Pinned at 68.56 m. Eight escapes move it 0.05 m | Wades 4.4 s, rolls on to 78.3 m |
| Lower Delta Road, 16 s forward | Pinned at 50.56 m. Eight escapes move it 0.42 m | Wades 5.0 s, rolls on to 73.2 m |

| Wander from 10 m to 40 m, same 80 seeds | Runs locked for good | Stalls | Seconds wading |
| --- | ---: | ---: | ---: |
| Base | 3 | 95 | 0 |
| Patched | 0 | 71 | 21.1 |

All 71 patched stalls were left by the first reverse. Four runs waded, between 42 m and 128 m across: the three that lock on the base, and one near Tanjong Pagar that waded for 3.7 s through a squeeze the base crawled out of in 2 s. The 21.1 s of wading is 0.2% of the 160 minutes.

Ordinary play is the same play. `npm test` prints the same 29 lines on both builds, including the guided roll to Marina Bay Sands at 5, 12, 30 and 60 frames a second. `test.ts` compares the cats walk and three street runs position for position between the builds. The lane runs match stall for stall. The 48 windfall runs match too, except one that grew from 2.5 m to 70 m, reached the Kim Tian pocket and waded for 4.3 s where the base moved 1.2 m in eight escapes. Nothing waded below 40 m. The summaries are in `evidence/`.

## Reproduce

Node 24 or later, `npm ci`. Run from the repository root.

```sh
D=tools/swarm/street-stalls
OUT=$PWD/.amp/in/orb-backup/street-stalls
node --import tsx $D/test.ts $OUT                 # base: both pockets must lock
node --import tsx $D/pocket.ts kim-tian $OUT/base
node --import tsx $D/pocket.ts lower-delta $OUT/base
git apply --check $D/integrate.patch && git apply $D/integrate.patch
node --import tsx $D/test.ts $OUT                 # patched: both roll free, street play matches base
node --import tsx $D/pocket.ts kim-tian $OUT/patched
node --import tsx $D/pocket.ts lower-delta $OUT/patched
node --import tsx $D/plot.ts kim-tian $OUT/base $OUT/patched $OUT/kim-tian.png
npm test && npm run build
```

The surveys take about ten seconds a run. One process per run, since the route player shares its globals.

```sh
for d in 10 16 25 40; do for seed in $(seq 1 20); do
  node --import tsx $D/survey.ts $OUT/wander/d$d-s$seed.json seed=$seed d=$d seconds=120
done; done
node --import tsx $D/report.ts $OUT/wander
node --import tsx $D/follow.ts $OUT/lanes/s1.json seed=1 d=0.6 seconds=120
node --import tsx $D/survey.ts $OUT/windfall/s1.json seed=1 d=1.6 windfall=0.4
```

To play it, run `npm run local` and open `/?at=1.2825328,103.8298705&heading=224.6&d=60`. Hold forward. On the base the durian is pinned between the Kim Tian blocks within four seconds and stays there at 66.4 m when reversed. With the patch it slows, squeezes through and rolls on.

## Phone budget

No phone was used. Numbers are from a 4-core Linux orb.

- Time: the rule costs under 0.05 µs a physics step against two walls and under 0.5 µs when pinned by six. `test.ts` fails above 2 µs, which is 0.29 ms in each second at 144 steps a second.
- Memory: one 96-byte array per game. Nothing is allocated in a step.
- Drawing, textures, map data and network: none. 1,227 bytes of minified script, 615 gzipped.
- Whole step: the median update with pickups stayed at 1.5 ms to 1.9 ms in both pockets on both builds. `test.ts` fails above 8 ms.

## Limits

- Wading passes through whatever pinned the durian, including a block if the player holds the stick into it. That is the price of always having a way out. It needs three surrounding pushes for 0.2 s to begin, which no feasible position produces.
- Every run starts within 350 m of Tiong Bahru Market at 0.6 m to 40 m, in Free Play. The CBD, the sea and Countdown growth were not surveyed. Three two-minute runs in the market hall found no lock.
- `npm test` and the 25 other shared tests I ran pass with the patch, including the bay, void deck, passage, mall, CBD, motorway, trick lines and frame pacing tests. `mechanics-test.ts` and `counter-test.ts` fail on `72a340a` in this orb (Node 26) and fail the same way with the patch.
- A car in a 3.4 m lane stops a small durian until it goes round. Left for the traffic work.
