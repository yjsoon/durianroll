# Jewel after landing

Open `/?trip=jewel-interior` on a running build, or choose **Pause → Day trips → Jewel after landing**. The 60 cm durian starts in Changi T3. Roll up tarts and bag tags in the aisle, then press against a carousel as its gold suitcase goes past. You need four times its span (1.24 m). The matching bag is on the other belt.

![Looking up from the Skytrain circle in the Lite renderer](valley.webp)

Take the dark moving walkway to Jewel. Go right around the high rim for three orchids or straight down to the falls. Stop on the blue circle and face the approaching train (R resets your view). Each of the three stamps is optional and pays 500 points once. Splash in the shallows, roll back to T3 on the turquoise lane or follow the yellow exit across the rim to Changi. Pause also offers an exit from anywhere. Surplus growth above 4.4 m stays banked until the next outdoor roll.

- Keyboard: WASD/arrows, Shift or Space to boost, hold B then release to flick. Drag or use Q/E to turn, T to reverse view, R to reset, wheel or +/− to zoom, Esc to pause.
- Touch: drag on the left, farther for boost. Drag on the right to look, double-tap to turn, hold and release to flick. The music button toggles sound. Pause includes steady camera and return to saved play.
- Standard pad: sticks to move and look, A/RT boost, X flick, B turn, R3 reset, D-pad left/right zoom, Menu pause. The pad uses the shared controller mapping; physical pad and phone testing remain outstanding.

## Integration keeps saves separate

Base `c160550367f817788d02df6f09e82b80e377e7fc`, branch `swarm/jewel-interior`. Main includes the integration. The archived patch documents the original proposal. Only the patch touches `src/main.ts` and `src/hud.ts`. When combining trips, merge the menu and launch checks into the common dispatcher. Only this slug imports this chunk; do not import the scene into the normal render loop.

`play(view)` owns the input and animation loop until departure. It runs the real Game before the outdoor map starts, reuses the View, disposes its interior, releases the audio context and listeners, then hands back control to the shared launcher, which updates the trip URL using `rollLink`. The existing `readLocation` → `map.jump` → `clearViewpoint` → `view.arrive` path takes over with the same game, points, diameter, book, taken IDs and shell cargo. Reloading the new link starts a fresh outing; it does not serialize the collection. No changes to trials, save formats, the airport model or the flight simulation.

Registration: `kinds` in `trip.ts` is the entire local table. Tag −101, tart −102, gold case −103, cabin bag −104, orchid −105 and cart −106 are private, never sent to the normal prop generator or persisted. The myna reuses `mynah` (111) and the existing animated rider system. Every ID starts with `jewel-interior/`.

## What the maps establish

- Map © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The offline source is the existing `src/changi.json` survey at `12406b8da1e09c2bd590a5c3ec3f59e0e0fff8e5` (2026-12-30), not a new extract. Preserve [CHANGI.txt](../../../public/map/CHANGI.txt), its attribution, the database and [converter](../../../public/map/build_changi.py) when redistributing. This feature references that database directly and creates no separate derived database, map tile or runtime data request.
- In the game's east/south metre grid (origin 1.285° N, 103.856° E), Jewel is (14893, −8314). T3's north outline vertex (−96.3, 342.1) in runway coordinates gives a 15.72° bearing toward Jewel plus the airport's 23° rotation. Local forward is therefore about 38.72° east of north. The existing `shuttleRoutes[0]` follows v = −14 across Jewel; the guideway underside is 8.93 m and the cars run at 10.6 m in this model. The two handoffs use the existing T3 curb (−39, 574) and a clear verge facing Jewel (84, 82), transformed via `changi()`.
- Official visitor pages, checked 2026-12-31: [Jewel directions](https://www.jewelchangiairport.com/en/getting-to-jewel.html), [FAQ](https://www.jewelchangiairport.com/en/faqs.html) and [Changi transfers](https://www.changiairport.com/en/at-changi/transport-and-directions/transferring-between-terminals-jewel.html). T3's **departure** hall L2 near Row 11/Crowne Plaza and **Jewel** L3 describe opposite ends. The T2–T3 train passes through without stopping. The [Rain Vortex](https://www.jewelchangiairport.com/en/attractions/rain-vortex.html) drops about 40 m; [Forest Valley](https://www.jewelchangiairport.com/en/attractions/forest-valley.html) spans levels 1–4 with two trails. These are factual references only; the operators retain rights to their plans, text and imagery. No third-party assets were traced or imported.
- The belts are an illustrative prologue, not a restricted floor plan. The 5–10 minute walk becomes a ramp and a short bridge. Two playable elevations stand in for the public tiers. The canopy profile, path widths, shop fronts, people, belt numbers, train interval (14 s), signs, spotting pad and wadeable apron are invented. The cutout extends below the pool to a simulated basement; it is not a third playable floor. Water uses a translucent sheet, instanced drops with surface interception, local splash rings and stylized reflections. The airliner outside the link is scenery. This is not a navigation guide.

## Reproduce the checks

From a clean checkout with Node 24 or newer, run these from the root. The deterministic driver steers with input axes, boost and camera only. It never moves the player directly or grants items.

```sh
J=tools/swarm/jewel-interior
node --version
npm ci
npm run build && npm test && npm run test-airport && npm run test-ui
node --import tsx "$J/test.ts"
node --import tsx "$J/render.ts" .amp/in/orb-backup/stills
node --import tsx "$J/render.ts" .amp/in/orb-backup/take --movie
ffmpeg -framerate 15 -i .amp/in/orb-backup/take/%04d.jpg -vf "select='between(t,0,4.2)+between(t,8,11.3)+between(t,16,31.5)+between(t,33,35.8)+between(t,39,49.95)',setpts=N/25/TB,fps=25,format=yuv420p" -c:v libx264 -crf 17 -preset veryfast -movflags +faststart jewel.mp4
```

For the optional WebGL check serve `dist` with `npx vite preview --port 5177`. Set `CHROME` to the Chrome executable and `PLAYWRIGHT` to an absolute external `playwright-core/index.mjs` (tested with 1.66.1). Run `node tools/swarm/jewel-interior/browser.mjs http://localhost:5177 .amp/in/orb-backup/web`. It uses an isolated browser context. No game dependencies change.

## Original branch measurements on a two-vCPU Xeon host

- 12/30/60 Hz: three stamps, 64 finds in 50.7–51.0 simulated seconds. Direct descent skipped all goals, missed the train and recovered on the next pass. The oversized return brought 75 finds to T3 at 4.4 m. Checked the 60 cm rejection across two laps, duplicate rewards, glass, pillars, overhead clearance, void edge, water impacts, surface joins and pause on the moving walkway.
- Lite, 800 × 450, Node 26.15.1: 30 Hz simulation p50/p95 0.037/0.180 ms per input update, sampled Lite draws 41.52/55.31 ms. Scene build 142.6 ms cold, 63.0/111.4 ms warm. At the pool, median raster time across 20 alternating samples each: 40.77 ms full, 35.69 without the canopy, 36.35 without the water. These are CPU measurements, not GPU timings.
- Canopy: one mesh, 7,200 triangles. Wet effects: five visible meshes, 4,744 triangles. Interior including fruit: 168 nodes, 6,968,898 bytes of attached geometry buffers and 5,621,616 bytes of RGBA label pixels, excluding mipmaps, detached poses and driver overhead. Outdoor scene: 42 visible nodes before, 72 after (15 cargo groups and meshes); zero children left in the interior. Twenty further create/draw/dispose cycles kept the same outdoor node count and inventory.
- Chromium 159 on Linux, WebGL 2 via ANGLE SwiftShader (software, **not** a hardware GPU): cold/warm navigation to first submitted frame 743/754 ms. At 800 × 450 CSS pixels adapting to 512 × 288, 131 frame intervals p50/p95 250/300 ms, 59/74 draw calls and 85,252/93,776 submitted triangles. This software path is slow. No device frame-rate claim. The optional JS and CSS total about 16.3 kB gzip, no new static data pack. Plane spotting fetched neither chunk.
- Integrated browser: pause, mute, steady camera, drag, 37 pickups retained outside, clean re-entry through Pause, portrait 390 × 844 with coarse pointer and two simultaneous touch inputs, T3 exit and unchanged main save slots. The clip is a silent edited Lite replay at 25 fps from 15 samples per simulated second; it skips waits and is not a performance trace.
