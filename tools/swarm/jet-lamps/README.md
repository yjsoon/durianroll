# Jet lamps

Night lights for the passenger jets that already move at Changi: a red port wingtip, a green starboard wingtip, warm cabin windows and white landing lamps. Every lamp on every jet shares one draw call.

![WebGL on the left, Lite on the right](night.webp)

From the top: spotting at the stand, take-off, approach, then an ordinary roll with a departure climbing at the left. **The dark scenery is a preview mock.** The real night is not in this branch, so sky, ground and hull brightness will differ.

## Integrate

Base `9ebfe4cbace370018b53bbab89088683469afe3c`.

```sh
git apply --check tools/swarm/jet-lamps/integrate.patch && git apply tools/swarm/jet-lamps/integrate.patch
node --import tsx tools/swarm/jet-lamps/test.ts
```

The patch adds three lines. `Aerodrome` owns a `JetLamps`, and `View.draw` updates it once the camera is final, after the spotting camera has moved. The flag is read as `(g as Game & { night?: boolean }).night`, so the patch also typechecks before the night system lands.

## Behaviour

- Lamps read the transform of each visible hull in `Aerodrome`. No actor is copied, moved or saved.
- Only jets in `air.moving` are lit. That includes the A-pier jet while it stands at its gate. The other parked jets, the Skytrain and the tugs stay dark.
- A collected jet goes dark in the same frame. Lamps also hide indoors, at the finale and whenever `Aerodrome` hides the hull. Cargo on the durian has no lamps.
- Landing lamps come on for the runway and the air, shine forwards, and fade between 900 and 1,700 m. Taxiing uses the nose lamp alone. Pushback uses none.
- Beyond about 260 m, two in three windows fade out and the rest grow to stay visible. Cabin light is gone by 2,400 m. Lamp size is capped against wingspan, so a distant jet never becomes a blob.
- Climbing jets ignore fog, as their hulls do, and fade before the hull is dropped. Jets on the ground fade with the haze.
- Wingtips breathe slowly between 72% and 100%. Steady camera, which follows reduced motion by default, holds them still. Nothing flashes.

## Budget

`test.ts` samples 760 seconds of the timetable and enforces the limits.

| | Measured | Limit |
| --- | ---: | ---: |
| Draw calls, WebGL, four scenes | +1 each | 2 |
| Peak triangles | 1,278 | 1,800 |
| Peak upload per frame | 22.6 KB | 32 KB |
| Buffers, built on the first lit frame | 95.6 KB | 110 KB |

The update averaged 0.05 ms per frame in Node on a Linux orb. No phone has been tested. By day each frame reads the flag and returns, with no mesh, buffer or draw. There are no textures, downloads, lights or shaders.

## Proof

`test.ts` needs only the repository's `three` and `tsx`, and passes with or without the patch. It uses the real timetable, hulls and `Aerodrome` with a mocked flag. It checks colours and sides, lamp positions against the hull, facing, pushback and taxi, steady mode, collection, fades, buffer limits, and Lite pixels with depth testing.

To redraw the image, apply the patch, run `npx vite`, then run `node --import tsx tools/swarm/jet-lamps/render.ts`. It needs `agent-browser`, drives the real map and `View` in both renderers, and prints WebGL draw calls with the lamps off and on.

## Provenance

All geometry and colours are original and generated in code. No images, logos, audio or outside assets are used. Hull dimensions come from `src/aviation.ts`, and the window grid follows `src/jets.ts`. Red to port and green to starboard is the standard aviation convention. Window patterns, lamp sizes and switching speeds are illustrative.
