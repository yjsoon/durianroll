# Durian Roll • What the ten teams shipped

All ten branches from the [December assignments](ten-teams.md) are ancestors of [the integration checkpoint](https://github.com/yjsoon/durianroll/commit/33b7f80). Nine added playable outings. One changed when the main roll prepares the city. The [next twenty briefs](twenty-teams.md) use fresh branch names.

## Try an outing

Open **Pause → Day trips** or **Time trials → Day trips**. Choose a card or filter the outings by stamp. **Back to my roll** returns to the slot you left. These are separate outings. A stamp survives a restart, but leaving a trip abandons that outing. For local play append `?trip=<slug>` to the game URL. The slug is the last part of each branch name.

| Project and guide | Branch and incoming tip | What to try | Check from main |
| --- | --- | --- | --- |
| [SkyVille at Dawson](../tools/swarm/skyville/README.md) | [`swarm/skyville`](https://github.com/yjsoon/durianroll/commit/d7cfd4c6554942b6bf5f69c6c74153537f0984d7) · `d7cfd4c6` | Ride two lifts, collect ixora and frangipani, and bring a miniature block home. The outer path has a reusable kite detour. | `npm run test-skyville` |
| [Last orders at Tekka](../tools/swarm/little-india/README.md) | [`swarm/little-india`](https://github.com/yjsoon/durianroll/commit/b4d2023555fdfb9d11d51449d3b68b7b11333de8) · `b4d20235` | Serve three tables in different orders, then come back through the closing stalls for an optional 17-second tray return. | `npm run test-tekka` |
| [Supertree Grove](../tools/swarm/supertrees/README.md) | [`swarm/supertrees`](https://github.com/yjsoon/durianroll/commit/11dc326d5c9449b2fc813613f09e15cdb0f70245) · `11dc326d` | Reach the three orchid colours below or above. The Skyway route can end in a fictional splash ride. | `npm run test-supertrees` |
| [Container Shuffle](../tools/swarm/container-port/README.md) | [`swarm/container-port`](https://github.com/yjsoon/durianroll/commit/462a8eb85192a5bb2a97d3a0857730e12d3b693c) · `462a8eb8` | Load the feeder using either spare bay. Ride the crane, catch a tug and try a giant return to the sea gate. | `npm run test-container-port` |
| [Junction Rally](../tools/swarm/junction-rally/README.md) | [`swarm/junction-rally`](https://github.com/yjsoon/durianroll/commit/a91efad060ea187041be36a2a86e18dedd72bdbe) · `a91efad0` | Follow ECP 14 and KPE 2B for a stamp. Continue via PIE 15A or recover from a missed exit. | `npm run test-junction-rally` |
| [Seletar flypast](../tools/swarm/seletar/README.md) | [`swarm/seletar`](https://github.com/yjsoon/durianroll/commit/1be1734cee9848c6c1836a1452cbc7c85e0703dc) · `1be1734c` | Use three public viewing spots to catch the twin prop, trainer and jet. Another circuit comes around if you miss. | `npm run test-seletar` |
| [Kopi Lab](../tools/swarm/kopi-lab/README.md) | [`swarm/kopi-lab`](https://github.com/yjsoon/durianroll/commit/0bce6f823f89ce32d77aef4502d96582151ebc2b) · `0bce6f82` | Finish three cold orders for a stamp. Stay for hot kopi with a less-sugar or no-added-sugar finish. | `npm run test-kopi-lab` |
| [Trick lines](../tools/swarm/trick-lines/README.md) | [`swarm/trick-lines`](https://github.com/yjsoon/durianroll/commit/f0a5cc2df936f24584c8e282d0d10a607f0d86d3) · `f0a5cc2d` | Hit the Padang kerb, choose a bank and land in Jade or Coral. Reverse to retry. | `npm run test-trick-lines` |
| [Soundwalk](../tools/swarm/soundwalk/README.md) | [`swarm/soundwalk`](https://github.com/yjsoon/durianroll/commit/525e74bde30c40789af5498ada8816ac500c2de5) · `525e74bd` | Follow five sound or visual cues from the food centre to service 33. On a return visit the last two events swap. | `npm run test-soundwalk` |
| [Frame pacing](../tools/swarm/frame-pacing/README.md) | [`swarm/frame-pacing`](https://github.com/yjsoon/durianroll/commit/40db943fee4b16e5654fdbc02ac41d308e00ce5c) · `40db943f` | Prepare the street, civic skyline and sea-view rooftops before first exposure. | `npm run profile-roll -- /tmp/dr-full full 20` |

The branch guides preserve their original instructions and measurements. Run the tests in this table directly on main. Applying the historical `integrate.patch` files again would duplicate edits. Route scripts use a test pose and real steering. See [attribution and sources](../public/trips/SOURCES.txt) for the map layers, fictional details and playable interpretations.

## Changes during integration

- The tray challenge follows the first three deliveries. The timed return can be retried without restarting the outing. The ordinary island clock remains separate.
- The sky gardens use levels 1, 36 and 47, two flower stops and an optional kite bonus. Door sensors estimate the space needed for cargo. An illustrated three-landing layout looks out over 101 mapped building records, 201 road segments and 142 sampled trees.
- Pasir Panjang’s feeder moves vertically while its deck stays level. The large route uses the ship as a collectible. Applying a cabin-sized obstacle to the giant fruit could previously push it sideways by about 55 m.
- The regular `?orders=kopi` and `?kopi=lab` options retain their three recipes. In the day trip, the iced round still earns the stamp. The bonus hot recipes, the bell and the pot use local trip state. Cup orientation and missing-cargo cases have independent tests.
- The old Orchard, Jewel and Singapore River trips share the same stamp book, save-slot rules and production launch checks. Each image and controller loads on demand. Interior geometry, timetables and shortcuts are illustrative. The game is unsuitable for journey planning.

## Reproduce a main roll comparison

Run the command below in the game checkout with Node 24 and installed dependencies. Keep the results outside the source tree. On a clean checkout of the earlier revision, copy in the same profile script at the same relative path first.

```sh
# Earlier revision 801ddae
node --import tsx tools/swarm/frame-pacing/test.ts /tmp/dr-earlier full 20 --baseline
# Integrated game
npm run profile-roll -- /tmp/dr-integrated full 20
```

A paired replay with identical input produced 4,227 simulated frames and 212 matching position and progress checkpoints per run. Both runs ended with 111,712 pickups, 256,400 points and eight contacts. The ordered pickup digest, the contact sequence, the sea state, and the twelve PNGs from the Lite renderer matched.

| Remaining work at first exposure | Earlier game | Integrated game |
| --- | ---: | ---: |
| New street cells at the ramp | 42 | 0 |
| Civic builds at the ramp | 6 | 0 |
| Rooftops at the sea transition | 16,554 | 0 |

The work moved earlier. This measures building work left on specific frames. It cannot establish a frame rate on a phone. See the [measurement notes](../tools/swarm/frame-pacing/README.md) for paired timing methods. The [playtest checklist](playtest-checklist.md) separates local checks from real-device work.
