# Green deck

Roll up to a bus and look in. Singapore's single- and double-deckers now have open glass with seats, stairs, poles, riders and a driver behind it, open doorways that lead somewhere, and a raked upper deck. Base: `72a340aee4ffc42cc30f81b549a27c3d0de8803b`.

![Service 123 in play. Base above, green-deck below.](play.webp)

## Play

```sh
git apply tools/swarm/green-deck/integrate.patch
npm ci && npm run local   # Node 24
```

Open `/?bus=123&stop=10141` for a double-decker, `/?bus=33&stop=10141` for a single-decker or `/?bus=107` for a three-door electric bus. Hold W to roll up the kerb while the doors are open, then drag to look along the windows. On touch, push the left stick and look with the right thumb. Nothing to switch on: every bus in the ordinary roll uses these bodies.

## What changed

![Close views. Base above, green-deck below.](close.webp)

- `src/swarm/green-deck/coach.ts` builds the hull with real openings, window frames, glints, doorways and the glazed door leaf. There is no transparency, so no sorting and no second material.
- `src/swarm/green-deck/cabin.ts` fills it: 2+2 seating, red priority seats, a wheelchair bay opposite the exit, a fare reader and the driver. Double-deckers get a straight staircase behind the cab, its triangular window and a front-row view.
- `integrate.patch` touches only `src/bus-body.ts`. It calls the module, deletes the painted windows and doorways it replaces, rakes the upper windscreen and drops two hidden faces per wheel.
- Beyond 69 m the double-decker used to lose the lime band between its decks. It now keeps the band and shows pale glass over blue seats, closer to the near model.

Destination boards, door travel, axles, extents and collision sizes are unchanged. Door leaves are still one instanced draw. No physics, HUD, textures, downloads or saved data.

## Check

```sh
node --import tsx tools/swarm/green-deck/test.ts
node --import tsx tools/swarm/green-deck/sheet.ts /tmp/sheet
node --import tsx tools/swarm/green-deck/play.ts 123 /tmp/play door   # or wide, phone
```

`test.ts` compares boards, door poses and extents with values recorded on the base, looks through doors and windows with rays, and builds all 691 service and destination pairs. It fails on the base at the first doorway. Copy `sheet.ts` and `play.ts` to a base checkout for matching "before" frames.

Also passing with the patch applied: `npm run build`, `test-fleet`, `test-buses`, `test-turns`, `test-render`, `test-angles`, `test-load`, `test-pile`, `test-visibility` and `tools/swarm/bus-bends/test.ts`.

## Phone budget

At most 5,000 triangles for the longest destination name, under 4,800 for 95% of double-deckers, under 3,800 for single-deckers and under 280 far away. One draw per livery and 16-bit indices, as before.

| Triangles per bus | Base | Green deck |
| --- | ---: | ---: |
| Single-decker, median / most | 3,256 / 3,640 | 3,364 / 3,764 |
| Double-decker, median / most | 4,288 / 4,808 | 4,449 / 4,993 |
| Far double-decker | 278 | 276 |

Service 123 at Blk 18, 30 Hz for 14 s, ten captured frames. CPU Lite renderer in a Linux orb. Times are ms, p50 / p95.

| Run | Draw calls | Peak triangles | Update | View without raster |
| --- | ---: | ---: | ---: | ---: |
| Wide, base | 417 | 175,977 | 1.01 / 5.52 | 1.01 / 6.68 |
| Wide, green deck | 417 | 176,116 | 0.97 / 4.91 | 0.96 / 7.28 |
| 390 × 844, base | 346 | 135,781 | 1.03 / 5.15 | 1.01 / 6.67 |
| 390 × 844, green deck | 346 | 135,920 | 1.03 / 6.18 | 0.97 / 6.78 |

The timing differences are within run-to-run noise. The player ends in the same place on both builds. WebGL 2 was checked in Chromium with software rendering, on the street at desktop and phone sizes and in a close-up scene with shadows. **No physical phone or hardware GPU was measured.**

![390 × 844. Base, then green-deck, twice.](phone.webp)

## Sources and approximations

Read on 31 December 2026 for facts only. No photographs, drawings or text were copied, and the models are original.

- [MAN A95](https://landtransportguru.net/man-a95-euro-5): inward-gliding front leaves, outward plug exit, blue and purple seats with red priority seats, four-abreast upper deck, straight stairs with a small triangular window.
- [Volvo B9TL Wright](https://landtransportguru.net/volvo-b9tl-wright): staircase behind the driver's cab.
- [Enviro500](https://landtransportguru.net/alexander-dennis-enviro500-batch-2): wheelchair bay behind the stairs, opposite the exit.
- [Enviro500, three-door](https://landtransportguru.net/alexander-dennis-enviro500-3-door): 2.03 m lower and 1.81 m upper headroom.
- [BYD BC12A04](https://landtransportguru.net/byd-bc12a04): three doors, 11.995 × 2.55 × 3.25 m.

The cabin is a composite, not one operator's bus. Seat counts are reduced, upper headroom is about 1.6 m to fit the game's existing 4.38 m body, and the stair position, its rearward climb and the upper windscreen's angle are judged by eye.
