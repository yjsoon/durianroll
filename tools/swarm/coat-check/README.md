# Coat check

Swarm #101 follows up on the #96 review of street-stalls, based on `393f45c672927f6fa18b41a82d8a9c506a6693f1`. A wade that had begun between the Kim Tian towers went with the durian across a map jump and carried it through the first wall it met there. `integrate.patch` ends the wade when the durian is put down somewhere else. A wade that stays where it began does not change.

## What the review found

`IslandMap.jump` resets rolling, traction, the slide and the dash, but not `Game.squeeze`. `Squeeze` keeps four things between steps: whether it is wading, whether it is easing the first pushes after a wade, how long the durian has been pinned, and how long the walls have been quiet. None is tied to a place. While wading, `settle` drops every wall push of the step and moves the durian along the stick, and it carries on for as long as any wall pushes back against the stick. At the pocket that wall is one of the three that pinned it. After a jump it is whichever wall stands in front.

Reproduced with the disk loader of `travel-test.ts`: the Kim Tian fixture of `tools/swarm/street-stalls/pocket.ts`, forward at 90 Hz until it wades (7.02 s, at −2914.71, 281.68 and 64.35 m), then `jump(-2828, 305, true)`, yaw π and forward for 3 s.

| After the jump | Base `393f45c` | Patched | Fresh `Squeeze` on either build |
| --- | --- | --- | --- |
| Wading on arrival | yes | no | no |
| Position after 3 s | −2828.00, 339.43 | −2824.28, 303.02 | −2824.28, 303.02 |
| Seconds wading | 3.00 | 0 | 0 |
| Against the outline of b57284, 106.5 m tall | 32.2 m of its 34.0 m radius inside | 3.7 m clear | 3.7 m clear |
| Seconds overlapping that outline | 2.71 | 0.10 | 0.10 |

On the base the centre ends 2.5 m inside the tower's contact box and would keep going. Patched, the position matches the fresh control to the last bit.

## The fix

`src/swarm/coat-check/index.ts` and 15 lines in two shared files.

- `Squeeze.reset()` clears the wade, the easing and both timers. `IslandMap.jump` calls it beside its other resets, so every travel, address, bus stop and street-start jump lands with none of them, however short the hop.
- `Ticket` notes the play clock and position each time `Squeeze.settle` finishes. The next `settle` asks whether its step began there, one `dt` later. If not, it resets first. That covers what never passes through `jump`: a cable ride, an outing, a play clock set back, and steps the street does not settle, such as the market hall, an expressway carriage, the Orchard underpass or a grove. A later teleport needs no hook to be safe.
- The position test allows half a diameter. In 12 minutes of seeded play the durian never began a step anywhere but where the last one settled, so the allowance is only there for a gantry or road edge that nudges it after the walls.

`push` is untouched, and `settle` runs the same code as before under the name `decide`. Nothing is added to `src/game.ts`.

## Walls a wade should not ignore

| Case | Ignored on the base | Now |
| --- | --- | --- |
| Any wall at the far end of a jump, while the stick is held into it | Yes, for as long as it is held: b57284 above | Fixed |
| The same after a cable ride or an outing | In principle: nothing clears it. Whether a wading durian can start one was not checked | Fixed by the ticket, tested on the model |
| A wade that survives steps in the hall or on an expressway and resumes after | Yes on the model. Unlikely in play: nothing waded below 40 m in street-stalls' surveys, and both need a small durian | Fixed by the ticket |
| Easing carried to a landing inside a wall | The wall lets go at 1.5 diameters a second instead of at once | Fixed |
| Lost-turn's wall cue, which is off while wading | Stays off after the jump until the wade ends. Read from `Game.step`, not run | Fixed with the wade |
| Neighbours of the pinning towers during a wade that stays put | Yes, by design. See below | Unchanged |
| The world edge, clamped before `settle` and overwritten by a wade | In theory. The nearest of 129,861 blocks is 1,184 m inside the edge, so nothing can pin there | Unchanged |
| Cars, soft props and climbable kerbs during a wade | Their nudges are dropped with the walls'. They are not walls | Unchanged |

`headings.ts` pins the durian at Kim Tian and then holds each of 16 headings for 20 s. Every wade ended: 0.57 s to 9.34 s, 4.2 s on average. The three walls that pin it are b57261, b57224 and b57285. In five headings the wade also met b57263, b57264 or b57284, and in four of them the centre went up to 10.9 m inside b57263 or b57264, both 121.5 m. Those belong to the same cluster and pushed together with the pinning walls. Walls outside the pin pushed alone for at most 0.16 s in any heading, which is the 0.15 s release window. So where a wade stays put, it is bounded by the pocket. Narrowing it to the pinning walls alone would change how every wade ends, and I left it.

One thing the reproduction turned up that is not Squeeze: a 64 m durian landed at −2828, 305 with `roof` reset to 0 sits over low blocks it can climb, and on its first step their climb shifts (`src/game.ts:895`) throw it 34.4 m north, 2.5 m inside b57284's box. The tower pushes it out again on the next step and it settles in nine. This is the 0.10 s in the table, on both builds and with a fresh `Squeeze`. Left alone as unrelated movement.

## Verification

`node --import tsx tools/swarm/coat-check/test.ts` runs on the branch as it is and again with the patch applied, as street-stalls' test does. It uses disk tiles and no browser, server or network, and takes 9 s.

- Ticket alone: an hour of steps in a row at mixed frame rates never lapses. A move past half a diameter, a skipped step and a reset clock do.
- Model of `Game.resolve`, three towers and a lone wall. Unpatched it asserts the faults: a wade carried to the lone wall goes through it, a wade resumes after three steps elsewhere, and stale easing leaves the durian 9 m inside a wall. Patched it asserts the opposite, and that a wade on each of 16 headings at mixed frame rates matches, step for step, a `Squeeze` whose ticket never lapses.
- Travel on the real map: the table above. Unpatched it must reach z = 339.43 with over 30 m inside the tower. Patched it must not be wading when `jump` returns and must end exactly where the fresh control does.
- No jump: on both builds the Kim Tian wade lasts 4.44 s once and the durian rolls 178.4 m on in 8 s.

With the patch applied, `tsc --noEmit`, `npm test`, `travel-test.ts`, `location-test.ts`, `feel-test.ts` and the lost-turn test pass. `tools/swarm/street-stalls/test.ts` prints the same lines as on the base apart from its own timings: both pockets free after 4.44 s and 4.99 s of wading. `wander.ts` rolled 17 seeded runs from both pockets and five districts at 0.6 m, 3 m and 12 m, 64,800 steps in all. The ticket lapsed once in each, on the first step, and no step began away from where the last settled.

Not done: no browser or phone, no cable ride, outing or save restore played end to end, and no jump taken mid-wade through the HUD. Those rest on the model and on reading `Game.step`.

```sh
D=tools/swarm/coat-check
node --import tsx $D/test.ts                      # base: the wade must follow the jump
git apply --check $D/integrate.patch && git apply $D/integrate.patch
node --import tsx $D/test.ts                      # patched: it must not
node --import tsx $D/headings.ts                  # what a wade passes when it stays put
node --import tsx $D/wander.ts                    # lapses in ordinary play
```

## Phone budget

No phone was used. Numbers are from a 4-core Linux orb.

- Time: 0.016 µs to 0.020 µs a street step for the check and the note together, two comparisons and three stores. `test.ts` fails above 1 µs.
- Memory: one object of three numbers per game. Nothing is allocated in a step.
- Script: 234 bytes minified, 194 gzipped, plus the 15 patched lines.
- Drawing, textures, map data and network: none.

## Risks

- A false lapse in the middle of a real wade would hand the step back to the walls, which can move a pinned durian over 10 m at once. None occurred in the two pockets, the 16 headings or the wander, and the model matches step for step. A step that moves the durian more than half a diameter between two `settle` calls without a jump would cause one.
- The patch edits `src/swarm/street-stalls/squeeze.ts`, which now imports from `src/swarm/coat-check`. Apply both together.
- `Game.squeeze` is cleared by `jump` only. Other code that moves the durian relies on the ticket, which acts on the next street step, so `squeeze.wading` can read true for the steps in between.
