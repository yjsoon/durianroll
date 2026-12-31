# Sources and constants

No new data, map export, art or dependency. The fix reads only the bus poses, courses and clocks the game already computes from `life.bin` and `turns.bin`. Their credits are unchanged: see `public/map/{BUS_TURNS,TRANSPORT,CREDITS}.txt` and `tools/swarm/bus-bends/README.md`.

Every number in `src/swarm/double-bus/index.ts` comes from this repository or from a measurement made on it for this change.

| Constant | Value | Where it comes from |
| --- | ---: | --- |
| Body length | `it.s` (12 m) | The prop scale already used for drawing, contact and give-way. |
| `width` | 2.54 m | `vehicleDimensions` in `src/fleet.ts`, which `src/contact.ts` uses for bus collisions. Battery buses are 2.55 m there; the 10 mm is ignored. |
| `space` | 0.6 m | Chosen to sit inside the 0.74 m gap at which `advance` in `src/motion.ts` brings a giving-way bus to rest, so the two rules agree on where a queue stands. |
| `lane` | 3.6 m | Tuned on the audited runs, not a surveyed lane width. The through 123 and the local 33 on street 7409 ran 2.8 to 3.0 m apart side by side on converging paths and had to queue. Past stop 10379 the through and local 123 ran 3.9 to 4.4 m apart and pass alongside each other. |
| Heading limit | within 60° (cos 0.5) | Measured: two buses one queue length (12.6 m) apart on the 123 course between stops 10161 and 10379 differ by up to 30.2° at the Lower Delta turn, so 60° keeps a queue together through it. 90° was tried and rejected: it holds crossing buses inside the Delta junction, and in `tools/swarm/bus-bends/follow.ts` the fruit then stalls against one and falls 55.5 m behind the 33, past that test's 35 m limit. |
| Continuity | 0.11 s | The tolerance `Lane.update` in `src/lanes.ts` uses to tell a step from a jump in street time. |
| Look-ahead | 24 m in 1 m steps | Two body lengths, enough for one 12 m bus to pull clear of another. |
| `visible` | 0.01 | The fade below which `giveWay` already ignores a course bus. |
| `reach` | 16 m | A per-axis cut-off. Two padded bodies can only touch with centres within 13.1 m: 12.6 m along and 3.6 m across. |

The reviewed scene is the one in the task: service 123 selected at stop 10141, stream at (−3465, 150), street time 341.6 s, buses `car6116/0` and `car5862/0`.
