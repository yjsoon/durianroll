# Buses take turns at junctions

Two buses whose courses cross now give way to each other, so one no longer drives through the other. Apply `git apply tools/swarm/junction-priority/integrate.patch` at the branch tip, then `npm ci` (Node 24 or later).

```sh
node --import tsx tools/swarm/junction-priority/test.ts    # about 40 s
node --import tsx tools/swarm/junction-priority/bench.ts   # cost of a street step
```

Part 1 of the test runs on any tree. Part 2 needs the patch and stops with `the game does not call the rule yet` without it.

## Provenance

- Base: `origin/main` at `393f45c672927f6fa18b41a82d8a9c506a6693f1`. `swarm/double-bus` (`da71a44`) is already on main and wired into `game.ts` and `traffic.ts`. This branch builds on it: `orderBuses` runs the junction rule and then calls double-bus's `queueBuses` unchanged.
- No new data, art, map export or dependency. It reads the poses, courses and clocks the game already has, and `clearance`, `space`, `lane` and `width` from `src/swarm/double-bus`.
- Constants: courses are sampled every 1 m for 24 m ahead, two bus lengths, the same look-ahead double-bus uses. A bus brakes over its last 6 m, close to give-way's 5.25 m. Headings 45° to 140° apart count as crossing: a queue on the sharpest bend double-bus measured differs by 30°, and wider than 140° is the oncoming lane. These were set on the audited runs, not surveyed.

## What was wrong

`queueBuses` pairs buses heading within 60° of each other, once their padded bodies already touch. Give-way skips bus pairs. So nothing kept crossing buses apart. At Park Street a service 400 turning into the road a 106 was running down overlapped it for 2.65 s (53 steps at 20 Hz: 11 while crossing and the 42 double-bus reported once inside 60°). The Delta junction was worse than Park Street: 286 overlapping steps an hour from above.

## What changed

`src/swarm/junction-priority/index.ts` adds one rule, run after the vehicles move and before `queueBuses`:

1. Each bus samples its own course ahead. Two buses meet when those samples touch at a crossing angle, with the same padding a queue uses (0.6 m bumper gap, 3.6 m lane).
2. One of the two goes first. A bus already in the other's path clears it. Otherwise the bus that will be clear first at the pace it is running goes first, and it keeps that place while it waits, so two queues take turns one bus each.
3. The other bus slows over 6 m and stands just outside the first bus's path, by falling behind its own timetable (`motion.wait`), as a queue does. It never gives back more than the step it just took, so it is never seen to move back or jump.
4. A bus at a berth, or stopped by the fruit or a queue, reserves only its own body, and nothing is reserved beyond a standing bus. Others whose way is clear go round the wait.
5. A bus that would be stopped by a standing bus while still across another bus's path does not enter it.
6. A pair stays with this rule while one bus is still turning into the other's lane, then goes back to `queueBuses`.

`integrate.patch` swaps the three `queueBuses` calls (cold stream, rescan, every step) for `orderBuses` and changes the two imports. No mesh, sound, camera, interface, save or `package.json` change.

## Before and after

Steps on which two bus bodies overlap at any angle, per pair, at 20 Hz with the fruit standing at the place named. Corridor sites run 3,600 s with 123 selected at stop 10141, the others 1,800 s with nothing selected. Each cell is street size (1.15 m) / from above (30 m). Base is main, which already has double-bus.

| Place | Base | Patched |
| --- | ---: | ---: |
| Park Street, 400 and 106 | 53 / 0 | 0 / 0 |
| Delta junction | 72,663 / 286 | 0 / 0 |
| Lower Delta, stop 10379 | 0 / 301 | 0 / 0 |
| Tiong Bahru Road, street 5860 | 0 / 438 | 0 / 0 |
| Street 7429 | 4 / 23 | 0 / 0 |
| Stops 10151 and 10141, street 7409, Orchard Central | 0 / 0 | 0 / 0 |

No patched run has a backward step or a forward jump. From above the longest any bus stands without boarding went from 3.6 s to 4.3 s (Tiong Bahru Road). The street-size Delta figure is one pair of buses interlocked for 3,565 s while the fruit holds them; see the caveats for what replaced it.

Drawn streets, 45 s each, overlapping steps without the rule and with it:

| Scene | Buses | Without | With | Longest stand | Latest bus |
| --- | ---: | ---: | ---: | ---: | ---: |
| Two queues of four crossing | 8 | 138 | 0 | 1.4 s | 8.5 s |
| Berth one length past the box | 6 | 87 | 0 | 7.9 s | 10.4 s |
| Four arms, three buses each | 12 | 348 | 0 | 6.5 s | 12.5 s |
| Four one-way streets round a 30 m block | 12 | 76 | 0 | 4.1 s | 4.9 s |
| Two buses turning across a queue | 7 | 129 | 0 | 4.9 s | 6.4 s |

## Verification

`test.ts` checks, with a corner-projection overlap test that shares nothing with the rule:

1. The five drawn scenes. Each must collide without the rule. With it: no overlap, no backward step or jump, every bus through and clear, no stand over 8.5 s. The two queues cross strictly in turn. At the berth the call still lasts 12 s, the bus behind stays out of the crossing lane until the last crossing bus is through, and no crossing bus is delayed.
2. Park Street at street size for 845 s: the two buses still meet (centres 9.1 m apart), never overlap, the 106 keeps its timetable and makes its call, the 400 waits and follows.
3. Half an hour at Park Street, the Delta junction, Tiong Bahru Road and street 7429 from above, at 10, 20 and 60 Hz, with 123, 33 or no service: no overlap at any angle, no backward step, no jump, no stand over 6 s, and at least three buses run more than 2 km.
4. The fruit parked in the Delta junction for 5 minutes, then no longer stopping buses: no overlap, and every jammed bus runs at least 100 m in the next minute.

These existing suites pass with the patch applied: `test.ts`, `bus-test.ts`, `bus-turn-test.ts`, `lane-test.ts`, `junction-test.ts`, `fleet-test.ts`, `rider-test.ts`, and under `tools/swarm/` `double-bus`, `bus-bends/test.ts` (with the full chase in `follow.ts`: gap 21.4 m as on base, 141 give-way stops), `bus-bends/visibility.ts`, `taxi-ranks`, `soundwalk`, `junction-rally`, `comfort-fleet` and `hitchhikers`. `tsc --noEmit` is clean with and without the patch.

## Performance

- Code: one 289-line module, 10 kB. No data.
- Memory: one record per course bus in a `WeakMap`, with 25 poses once it has come within 32 m of another bus, and one reused pair record (two 25-byte arrays) for each pair of buses within 32 m at once.
- Time: nothing but a distance check unless two buses are within 32 m. Then 25 course samples for a bus that moved and up to 625 distance checks a pair. Standing buses are not measured again.
- `bench.ts`: 14,400 warm steps of `Game.moveActors` at 30 Hz, one run each, in microseconds.

| Place | Build | Mean | p50 | p95 | p99 |
| --- | --- | ---: | ---: | ---: | ---: |
| Delta junction, 1.15 m | Base | 76.3 | 70.0 | 110.1 | 160.8 |
| Delta junction, 1.15 m | Patched | 91.5 | 83.5 | 154.7 | 214.1 |
| Delta junction, 30 m | Base | 55.4 | 51.5 | 80.8 | 123.6 |
| Delta junction, 30 m | Patched | 59.9 | 52.9 | 97.9 | 135.8 |
| Park Street, 1.15 m | Base | 123.7 | 108.8 | 191.0 | 270.2 |
| Park Street, 1.15 m | Patched | 115.4 | 106.6 | 172.0 | 241.5 |
| Park Street, 30 m | Base | 139.6 | 122.9 | 209.0 | 285.1 |
| Park Street, 30 m | Patched | 119.9 | 113.7 | 165.7 | 243.1 |

The Delta junction with the fruit in it is the worst case found: 15 µs a step more, with seven buses in reach of each other. The Park Street rows differ by less than their own run-to-run spread. Linux orb, Node 26.15, no browser and no GPU: simulation cost only, not a frame rate.

## Caveats

- **No proof that the rule cannot deadlock.** The ordering, the cut-off at standing buses and the box rule are meant to prevent it, and the five drawn scenes, the 18 audit runs above and the test's street runs show none. That is evidence, not proof. There is no timeout that releases a bus that has waited too long, so if a cycle of waits exists it would stand until the buses are streamed again.
- **Cold-stream back-off.** This is the one place a bus is moved back. A bus that streams in, or fades in at its own entrance, already inside a running bus's path or on another body is put back along its timetable 1 m at a time, up to 48 m, until it is clear or out of sight. It is not on screen yet, the same reasoning double-bus uses. An entrance inside a busy junction can hold a bus out for as long as others keep crossing it.
- **The fruit can now jam the Delta junction.** With the fruit parked in the junction at street size, seven buses stand for as long as it stays: up to 277 s in the five-minute test and the whole run in the hour audit. On base four stood for the fruit and three kept running by driving through them (8.2, 7.0 and 5.1 km in half an hour, against 0.5, 0.6 and 0.3 km now). All seven leave within a second of the fruit letting go. Whether a parked fruit should be able to hold a whole junction is a design call for YJ.
- **Park Street does not play out as the brief described.** Double-bus stopped the 106 for the turning 400. Now the 106 keeps its timetable. The 400 slows and stands at its corner, about 2.1 s late, then follows the 106 to its stop and queues there: 5.7 s late in all over those 12 s. I first wrote the test to expect the 106 to wait, which an earlier version of the rule did, and revised it when the priority became "clear first at its current pace". The lead I assert at the end was also loosened from 12.6 m to 10 m, because the 400 is still at an angle behind the 106 there.
- **Double-bus's 3.7 s stand limit passes, by a thin margin and not by design.** Its test asserts that from above no bus stands longer than one 3.6 s call. Earlier versions of this rule failed it at Tiong Bahru Road with 33 selected, at 6.0 s and then 3.75 s. The final priority rule brought that run to 2.4 s and the test passes unchanged. A turn at a junction can still outlast a call: the hour audit at Tiong Bahru Road with 123 selected, which that test does not run, shows 4.3 s. My test allows 6 s.

## Limits

- The box is kept clear only against buses in view, within 24 m of the crossing. A bus can still stop across an empty junction, and a bus arriving later waits for it.
- Courses 45° to 140° apart are handled. Closer is still `queueBuses`. The oncoming lane is ignored.
- Only course buses take part. Cars and taxis are unchanged.
- A bus that waits runs late for the rest of its lap, as with a queue.
- Checked by simulation in Node at nine places. Not played in a browser and not audited on every street.
