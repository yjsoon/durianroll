# Soundwalk · Tiong Bahru

Open [Soundwalk](/?trip=soundwalk) on the patched game, or pause and choose **Day trips → Soundwalk**. Follow the pulsing arrow from the upstairs food centre to bus 33. The trip has no clock limit. Your ordinary roll stays in its own save slot.

![Starting among the stalls](../../../public/swarm/soundwalk/soundwalk.webp)

Roll with WASD or arrows, boost with Space, turn with Q/E or drag. On a phone, drag left of centre to steer, farther to boost, and on the right to look. Tap the speaker to mute. Esc or pause offers steady camera, restart and **Back to my roll**. `?trip=soundwalk&save=street` returns to the earlier street slot.

1. Listen for a loose ceiling fan above the aisle. Turn in place to hear it change sides. With sound off, read the rhythm and watch the yellow dial brighten on each beat. Metres point to the next approach or source.
2. Come down the ramp and swing left to the clattering gate at Block 58. Follow Seng Poh Road to the ticking signal. Either phase counts. Listen for faster ticks on green.
3. Roll **under** the roof, then round the end of the stop and wait off the road by Blk 1, stop 10149. Watch the distance to bus 33 drop. The bus yields if you block the lane. Miss it and the next boarding counts.
4. Five pictures earn one Day trips stamp. Keep rolling to spend the banked growth. Next visit, find a different fan and catch the bus **before** the roof. Approach the roof from the east to miss the railing.

## Integration and replay

Base `3e3f56aa45cc2d679c3250e54584e0625a5a3c44`, Node 24. In a clean checkout of `swarm/soundwalk`:

```sh
git apply --check tools/swarm/soundwalk/integrate.patch
git apply tools/swarm/soundwalk/integrate.patch
npm ci
npm run build
node --import tsx tools/swarm/soundwalk/test.ts
npm test
npm run test-trips
npm run test-audio
npm run test-buses
npm run test-habitats
npm run test-walks
npm run local
```

The patch registers one trip, copies the card into `public/trips`, loads the module on entry and routes the mix through the existing master. No new kinds, map pack, saves for positions or external audio requests. Entry uses the game's `start`, `heading`, level 2, 60 cm and street time 68 s. The normal roll's beds and centred brake had no sound-finding cues. Only here, lower the beds, replace that brake and keep growth above 2.1 m in the existing bank. Without that cap, the boosted route reached 4.74 m at 16 s and could never enter the 2.55 m walkway. The cap releases after the fifth find.

`TRACE=1` logs positions and arrivals. Set `FRAMES` to a directory for four Lite PNGs. The driver uses steering, camera and boost only after entry. It tests 20/30/60 Hz, going back from the bus, missing one boarding, two sightlines at the flats, pickup removal, and an independent 80 m entry. The first return hit the north barrier at (−2554.19, −90.32) and stalled at 4/5. Both the guide and driver now approach via (−2546, −86).

For the optional movies, use a fresh Vite dev server, Chromium, FFmpeg with libx264 and drawtext, and an external `playwright-core` (tested with 1.66.1). Set `CHROME` to the browser executable, `PLAYWRIGHT` to the absolute `playwright-core/index.mjs` path, and `ORIGIN` to the dev server origin if its port differs from 5173. Run `node tools/swarm/soundwalk/capture.mjs .amp/in/orb-backup/film`. The browser runs the real gamepad loop at 20 Hz, skipping Lite raster only between shots. `muted.mp4` shows the whole muted lap at 10×. `stereo.mp4` plays five captioned sections at 1× with the isolated trip sounds rendered from those same frames via Chromium OfflineAudioContext, without base beds or pickup effects. The script also reloads, enables live audio, pauses during boarding and checks the reverse finish. Card crop: `magick silent0.jpg -crop 1228x464+202+230 +repage -resize 768x290! -quality 86 soundwalk.webp`.

## What to check on replay

- A boosted first lap finished at 72.6 s, the harder return at 80.1 s and a deliberate miss at 165.7 s. The 20 Hz lap exposed all ten sound types. Peak source gains before ducking ranged from 0.084 (footsteps) to 0.323 (roof). Tray `h25` fell silent on collection. The six pooled strips share a delay and wet gain: at most 20 fixed nodes, six concurrent clip sources and 460,800 bytes of sample data, apart from base game audio.
- Chrome 159 Lite, 375 × 735 touch emulation, 2×: no audio context on load, one after a gesture. Denying creation still allowed a find. Mute, pause and a simulated hidden tab faded the master below 0.001. Steady camera followed reduced motion and toggled back. In a stationary keyboard turn of 3.1 radians, isolated fan RMS left/right changed from 0.0132/0.0224 to 0.0251/0.0139 (two 0.5 s windows). No physical phone or listening-room test.
- Twenty keyboard exits alternating two seeded slots restored the original diameter and save data. At entry: 722 scene objects, 31 actors, one strip, zero finds. After return: 728–733 objects depending on cargo, 31 actors, no strip, trip requests or audio context. These are counts in the live document, not a browser heap measurement. WebGL context loss while rolling opened recovery and pause; restoration and Resume drew the market again.

## Costs on the Linux orb

Intel Xeon 2.60 GHz, 3.8 GiB, Node 24.24.0. On one clean run the first 60 Hz lap took 0.027/0.090 ms p50/p95 for `Walk.update` alone (4,356 samples, excludes DOM and Web Audio). Simulation took 0.541/0.741 ms and View excluding raster 1.137/1.873 ms (4,296 each). The 60 Hz driver slowed against the crossing for 1.1 s and recovered without intervention. At 640 × 360, four Node Lite captures cost 95–349 ms each, 403–472 mesh calls and 176,741–380,031 triangles. Entry had 718 objects, 170 visible meshes and 17 textures. The lap read 10,253,544 bytes of existing map files. Added map and GPU texture bytes: zero. Vite emitted 11,045 B JS and 2,070 B CSS for the trip (6.29 kB combined gzip). The menu WebP is 50,958 bytes.

Chrome 159, ANGLE Vulkan SwiftShader, 800 × 450 CSS at 2×. Same market entry, camera and zero input, one uncached and one repeat navigation to each dev server. The base used the matching `at`, `heading` and `deck=2` link. Trip street time differs, so visible actors vary. Measured first game frame request, then ten 50 ms steps after one warm-up on each load. Times below are milliseconds, p50/p95 over 20 frames per version. Readback includes synchronous `readPixels`, not hardware GPU timing or expected phone performance.

| Version | Cold / warm | JS submission | Including software readback | Draws | Triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Base | 3902 / 2752 | 10.7 / 56.9 | 1460 / 1816 | 188 | 245,940–245,980 |
| Soundwalk | 2906 / 2905 | 11.9 / 25.0 | 1503 / 2656 | 184–186 | 241,460–243,708 |

## Source and sound notes

Checked the pinned game's offline layers on 31 December 2026. X east = (longitude − 103.856) × 111291.6, Z south = (1.285 − latitude) × 110574.6, Y up, metres. No new survey or derived database. Map © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), Geofabrik 21 Dec 2026, ODbL 1.0. See the [source downloads and converters](../../../public/map/CREDITS.txt) and [SingaRide by Rajiv Cheriyan](../../../public/map/RIDE.txt) for existing adapted databases. Government layers below use the [Singapore Open Data Licence 1.0](https://data.gov.sg/open-data-licence) unless noted. No agency endorsement.

- [NEA markets](https://data.gov.sg/datasets/d_68a42f09f350881996d83f9cd73ab02f/view), 30 Dec, gives 30 Seng Poh Road, not fan positions. Use `aisle()` and the six `Hall` spindle positions and blade speeds. The stair location uses `world(57.7,12.1)` against the [Block 58 game footprint and HDB/URA references](../../../docs/tiong-bahru.md). The gate is an imagined neighbour, not a recorded resident or a surveyed door.
- Use `light/-2_-1/219` in `wayfinding.json` and `edge5862/303/0` in the footway pack, generated by `build_wayfinding.py` and `build_footways.py` from [SingaRide](https://singaride.com/map-data/), 30 Dec, including LTA crossing and covered linkway data. The [LTA junction survey](../../../public/map/JUNCTIONS.txt) describes signal aspects, not timings or confirmed sounders. Follow the game lamp phase and the rendered roof footprint rather than a road centreline.
- [LTA October 2026 Bus Stop](https://data.gov.sg/datasets/d_3f172c6feb3f4f92a2f47d93eed2908a/view), accessed 30 Dec, and [SG Bus Data by Chee Aun](https://github.com/cheeaun/sgbusdata) under [DataMall terms](https://datamall.lta.gov.sg/content/datamall/en/term-of-use.html). The [existing platform join](../../../public/map/TRANSPORT.txt) checks codes within 4 m. Keep service coordinates for moving buses, shelter geometry for cover and simulated boarding, never a real timetable. Mynas follow the game's [habitat actors](../../../public/map/HABITATS.txt), not individual sightings.
- All ten new clips are original deterministic 24 kHz mono synthesis in `mix.ts`, seeded noise, envelopes and resonances. No sampled voices, music, provider, conversion or download. Tray taps, passing parked bikes, gate, footsteps, birds and roof reflections are illustrations. Walls use short horizontal footprint tests refreshed every 150 ms, not acoustic ray tracing. A 48 ms reflection and darker tone mark cover. Equal-power stereo keeps both sides audible in mono. Pickup sounds duck the mix. Small sounds fade by 14 m diameter, buses by 60 m. After completion the mix stops beyond 350 m from the market.
