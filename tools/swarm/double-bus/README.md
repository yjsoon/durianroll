# Two buses, one berth

Apply `git apply tools/swarm/double-bus/integrate.patch` once at the branch tip, then `npm ci` (Node 24 or later). Base: `a58632fa6e58153f1d39d2b016a7c37ffe1a2e40`.

```sh
node --import tsx tools/swarm/double-bus/test.ts    # about a minute
node --import tsx tools/swarm/double-bus/bench.ts   # cost of a street step
```

The test needs the patch. On the unpatched tree it stops at the cold stream with `car5862/0 in car6116/0`. To see the scene, open `/?bus=123&stop=10141` and follow the double-decker to Lower Delta Road, stop 10379.

## What was wrong

Every bus is placed from its own clock. With 123 selected at stop 10141, the through bus `car5862/0` crawls at 3.65 m/s into Lower Delta Road, where the local `car6116/0` runs the same lane at 10.31 m/s. Nothing related the two clocks.

1. Overlap. Give-way is the only code that holds one bus behind another, and it runs only while the fruit is under 22 m, within 109 m, on a simulated step. A cold stream and a rescan place buses straight from their clocks. At (−3465, 150) and street time 341.6 s both Beach Stn buses were fully visible with centres 0.86 m apart.
2. Stuck. Below 22 m give-way set `crossGap = 0` on the rear bus. Lane cars have that cleared every step by their lane, but a bus is in no lane, so only the next give-way pass cleared it. At 22 m `game.ts` stopped calling give-way. `advance` kept braking for the stale gap, and the bus stood still while its lateness grew 10.31 m every second, with or without the leader.

The overlap was not special to Beach Station. Over half an hour from above, base buses touched on 2,888 steps at Orchard Central and 4,192 near street 7429.

## What changed

`src/swarm/double-bus/index.ts` adds one rule, `queueBuses`: a bus queues by falling behind its own timetable (`motion.wait`), the same quantity give-way and yielding to the fruit already use. It looks at pairs of course buses heading within 60° of each other whose bodies, padded to a 3.6 m lane and a 0.6 m bumper gap, intersect.

- A bus that was not on the road a step ago is not on screen yet. It is put as far back as it takes, or left unseen at its own entrance.
- Between two buses already running, the one behind stops. It gives up at most the distance it would have covered in that step, so no bus is ever seen to move backwards.
- Where lanes merge with the buses side by side, or one turns across the other, the rule checks up to 24 m ahead which bus can pull clear if the other stands, and stops the other.

`integrate.patch` makes four small edits:

1. `traffic.ts`: `around` and `rescan` call `queueBuses` on what they return, which fixes the cold stream and the rescan.
2. `game.ts`: `moveActors` calls `queueBuses` after moving the actors, at any fruit size, and calls `giveWay` at any size.
3. `lanes.ts`: `giveWay` still clears every decision, then skips making new ones when the fruit is 22 m or more. This removes the latch and leaves give-way's behaviour under 22 m as it was.
4. `package.json`: `npm run test-double-bus`.

No visual changes: no mesh, material, texture, camera, sound or interface code is touched. The only thing a player sees differently is where a queued bus stands.

## Tests

`test.ts` checks, in order:

1. `clearance` against an independent corner-and-edge polygon test: 6 fixed cases and 4,000 random pairs at both paddings.
2. Cold stream at the reviewed scene. It first asserts the two timetables still meet 0.86 m apart, so the test cannot pass by the scene having moved. Then: no touching bodies, the bus at the berth keeps its clock and its dwell, the other stands 0.70 m behind having given up 10.41 m, and streaming the same instant again moves nobody.
3. The same meeting first seen by a rescan at 10379.
4. 120 s rolled at 20 Hz from the pavement through 74 rescans: both buses call at the berth in turn, closest centres 12.78 m, and give-way still brakes the rear bus near the fruit.
5. The 22 m threshold, ticking at d = 21.99 then 22. With the leader kept the rear bus has moved 8.4 m after 3 s and 34.4 m after 10 s. With the leader removed it runs to the berth (12.7 m), dwells and is 66.1 m on after 10 s, with no extra lateness. A separate case plants a stale `crossGap` on a bus with a clear road.
6. Half an hour at each of eight place and size combinations, at 20 or 60 Hz: no touching bodies, no backward step, no forward jump, at least one bus queued, and from above no bus standing longer than one 3.6 s dwell.

These existing suites pass with the patch applied: `bus-test.ts`, `bus-turn-test.ts`, `lane-test.ts`, `junction-test.ts`, `fleet-test.ts`, `rider-test.ts`, `test.ts`, and under `tools/swarm/` `bus-bends/test.ts` (including the full chase in `follow.ts`, which asserts that 123 still brakes for a queue through give-way), `bus-bends/visibility.ts`, `taxi-ranks`, `soundwalk`, `junction-rally`, `comfort-fleet` and `hitchhikers`. `tsc --noEmit` is clean.

## Before and after

Steps on which two bus bodies heading within 60° of each other intersect, at 20 Hz. Corridor sites run 3,600 s with 123 selected at 10141; the others run 1,800 s with nothing selected. Each cell is street size (1.15 m) / from above (30 m).

| Place | Base | Patched |
| --- | ---: | ---: |
| Lower Delta, stop 10379 | 290 / 3,031 | 0 / 0 |
| Stop 10151 | 691 / 649 | 0 / 0 |
| Blk 18, stop 10141 | 560 / 1,934 | 0 / 0 |
| Bukit Merah, street 7409 | 1,273 / 3,031 | 0 / 0 |
| Delta junction | 520 / 2,430 | 0 / 0 |
| Tiong Bahru Road, street 5860 | 53 / 2,625 | 0 / 0 |
| Orchard Central | 728 / 2,888 | 0 / 0 |
| Park Street, service 400 | 695 / 4,855 | 42 / 0 |
| Street 7429 | 36,731 / 4,192 | 0 / 0 |

The same corridor runs with 33 selected are clean too. No run has a backward step or a deadlock. The 42 steps at Park Street are one event, described under Limits.

## Budget

- Code: one 188-line module, 7.8 kB of source. No data, textures, geometry, dependencies or save changes.
- Memory: one two-number record per course bus in a `WeakMap`, released with the bus. Two reused scratch arrays. Nothing is allocated per step after a bus is first seen.
- Time: the rule costs a scan of the course buses in the stream, up to 16 here, and nothing more unless two padded bodies meet. When they do it re-poses a bus with `advance` to find where it may stand. Over half an hour at 20 Hz that happened on 1.3% to 22% of steps, averaging 0.1 to 1.9 extra poses a step, at most 40 in one step.
- Measured with `bench.ts`: 7,200 warm steps of `Game.moveActors` at 30 Hz through the reviewed meeting, two runs each, in microseconds.

| Fruit | Build | Mean | p50 | p95 | p99 |
| --- | --- | ---: | ---: | ---: | ---: |
| 1.15 m | Base | 75.7 / 74.2 | 62.6 / 63.8 | 113.3 / 125.8 | 201.2 / 193.5 |
| 1.15 m | Patched | 75.6 / 74.1 | 64.5 / 63.5 | 121.7 / 107.6 | 208.6 / 193.4 |
| 30 m | Base | 72.1 / 67.5 | 62.1 / 61.3 | 112.5 / 93.8 | 161.5 / 137.8 |
| 30 m | Patched | 70.2 / 70.7 | 63.8 / 64.9 | 100.6 / 96.0 | 139.9 / 139.8 |

The difference is inside the run-to-run spread. Linux orb, Node 26.15, no browser and no GPU. This is simulation cost only, not a frame-rate claim.

## Limits

- Buses crossing at more than 60° are not paired. Give-way skips bus pairs at junctions on purpose and this change leaves that alone. Such pairs touched on 11 steps at Park Street before and after, and near street 7429 on 11 / 57 steps before and 4 / 23 after. Pairing up to 90° was tried and rejected: it holds buses inside the Delta junction and the bus-bends chase then loses the 33.
- A bus turning across one already inside its path can therefore still pass through it. The 42 steps at Park Street are one such event: service 400 turns across a 106 at about 60°, they already overlap when the rule first sees them, and it stops the 106 until the 400 has pulled clear 2.1 s later. Nothing on screen is moved back to undo it.
- A queued bus runs late for the rest of its lap. It does not speed up to recover, as with the existing give-way and yielding delays.
- At street size a bus stands for as long as the fruit stays in its lane. That is the existing courtesy rule, and the long stands it causes are the same on base.
- Checked by simulation in Node at ten places. Not played in a browser, and not audited on every street.

See [sources and constants](SOURCES.md).
