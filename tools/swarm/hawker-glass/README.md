# Hawker glass

Four of the detailed Tiong Bahru stalls now show what they sell. The three drinks stalls have stacks of ribbed plastic cups, and the chwee kueh stall has a case of racked rice cakes.

![Left: base commit. Right: with the patch. Four stalls by day, then by night](proof.webp)

From the top, by day and then by night: Chwee Kueh, Kopi & Teh, Fresh Juice, Bandung. These are crops from Lite renders of the real game at 1100 × 620, enlarged twice. The camera follows a 60 cm durian in the aisle.

## What is there

| Stall | Added |
| --- | --- |
| Chwee Kueh | Two leaf-lined trays of 28 kueh, one topped with chai poh and one plain; nested empty moulds; reflections on the case's front pane |
| Kopi & Teh | Three stacks of cups on the counter and three above; 15 milk tins on the case; one closed tin and one open tin with a spoon on the counter |
| Fresh Juice | Four stacks of cups on the counter and seven above; a tub of straws |
| Bandung | Three stacks of cups on the counter and three above; three bottles of rose syrup; 11 milk tins |

Cups are 75 mm across and 105 mm tall. Tins are 75 × 82 mm, and kueh cups are 70 mm. The kueh trays are racked at 40° because the chase camera sits close to counter height and would see flat trays edge-on. The glass is suggested by five pale reflections. There is no transparent pane.

## Integration

The current game includes both changes. Keep `integrate.patch` for historical reference.

- `stall()` in `src/hall.ts` adds the geometry to the stall's existing `fine` batch.
- `counter()` in `src/swarm/wok-hei/stalls.ts` leaves room for the trays where eight 135 mm rice moulds once stood.

Because the pieces belong to that batch, they follow the stall's own rules. They disappear beyond 12 m, when the simple model takes over, and whenever the stall is cut away for the camera. Nothing runs per frame. No sign, pickup, floor, collision or save changes.

## Performance

| | Measured |
| --- | ---: |
| Extra draws, materials, textures, downloads | 0 |
| Triangles added: Chwee Kueh / Kopi / Juice / Bandung | 1,036 / 2,423 / 2,330 / 2,530 |
| Most added at any point in the aisle | 5,789, about 3% of the frame |
| Buffers | 625 KB |
| Build, once with the hall | about 5 ms |
| Lite raster p50, 80 draws: base / patched, two runs | 86.4 / 87.8 and 87.4 ms |

Timings are from Node on a shared Linux orb. The raster difference is about 1 ms and within the noise of that machine.

## Check

```sh
npm run test-hawker-glass
```

Run the check from the repository root with Node.js 24 and the installed dependencies. Both halls use the current game. For the control hall only, [the fixture](patched.ts) substitutes the original eight rice moulds and omits the new drinks displays. A temporary module hook isolates this change in memory. The check needs no Git checkout, browser, network or server.

The test verifies that

- every piece stands on a surface, at life size, without overlapping its neighbours or the stall's existing small fixtures;
- cooks keep 2 cm clear through their animation, pickups keep 5 cm clear, and the served dish and rolling lime miss everything;
- only four meshes in the hall change, and none grows beyond the stall it belongs to;
- the 12 m switch and camera cutaway take the pieces with them.

With the patch applied, 13 existing suites passed, including `market-test.ts`, which found no obstruction in 3,456 camera views. `market-lights`, `wok-hei`, `tray-art`, `chope-chain`, `shop-chope` and `kaya-set` were among them.

`shoot.ts <directory>` renders the stills and rolls down the aisle for ten seconds. The roll had the same draws, end position, size and 55 pickups as the base commit.

**WebGL was not rendered**, and no phone or hardware GPU was tested. Three things to look at on a GPU:

- Layers on the kueh trays are 3 mm apart, so check them for shimmer at 8 to 12 m.
- The detail appears at 12 m with the rest of the fine stall. The simple far model is unchanged.
- Parked tray carts hide part of the Kopi and Bandung stalls from straight ahead, as they did before.

## Provenance

Original geometry and colours, written for this branch. Tin labels are plain cream and blue panels with no lettering or logo. `proof.webp` is rendered from the game. No imported art, fonts or audio.
