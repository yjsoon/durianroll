# Jalan lamps

Lights the tall lamps on named road bridges and flyovers in central Singapore, such as Esplanade Drive, Nicoll Highway and Bukit Timah Road. The game already lit its surveyed street lamps. These lamps are part of the road deck mesh, so that code never saw them and they stayed dark.

Before is on the left, after on the right.

![Esplanade Drive](esplanade.webp)
![Nicoll Highway](nicoll.webp)
![Bukit Timah Road](bukit-timah.webp)

## Integrate

Apply [integrate.patch](integrate.patch). It makes two changes:

- `src/express-art.ts` records each lamp as the deck builder draws it, in `root.userData.lamps`.
- `src/view.ts` creates `JalanLamps` on the first night frame, updates it after the decks have chosen what to show, and disposes it when night ends.

Without the patch nothing changes.

## What is lit

- 343 of the 347 deck lamps on named roads whose midpoint is within 6.5 km of the map origin.
- Four lamps stay dark because their light would touch a surveyed street lamp's. They are in `src/swarm/jalan-lamps/skipped.json`. If the map changes, the test fails until `survey.ts` rewrites the list.
- Expressways and their slip roads stay as they were. Vehicles are not involved.

## How it works

- Each bulb covers the lens already painted on the lamp. Each pool follows the slope of its deck and stops at the kerbs.
- A lamp within 4.25 m of the end of a road has its pool moved onto the deck, so it is not directly below the bulb.
- A deck that is hidden, unloaded or behind a tunnel takes its lights with it. Lights are also off indoors, at sea, on the cable car and from 70 m diameter, like the street lamps.
- Deck lamps cannot be collected, so there is no pickup state to follow.
- Both materials go through `Sightline` in WebGL. Halos shrink within 24 m of the camera.
- Nothing moves or flickers, so steady mode needs no separate path.
- The light uses normal blending, so it fades into the haze with its lamp and suits LiteRenderer, which has no additive mode.

## Cost

| | |
| --- | --- |
| Draws | 2 at night near these roads, 0 by day or with none in view |
| Busiest place | 69 lamps, 4,140 triangles |
| CPU, in Node | about 0.002 ms a frame, 0.2 to 0.7 ms when the set of decks changes |
| Lights, shadows, textures | none |

## Check

```sh
node --import tsx tools/swarm/jalan-lamps/test.ts     # about 20 s
node --import tsx tools/swarm/jalan-lamps/survey.ts   # rewrites skipped.json
node --import tsx tools/swarm/jalan-lamps/render.ts   # rewrites the pictures
```

The test applies the patch to a temporary copy, type-checks it and builds every central deck. It found:

- every bulb within 0.23 mm of a painted lens, and no lens missed;
- all 12,348 pool faces 27 to 166 mm above the built asphalt, sampled at each face's centre;
- the nearest Marina Bay light 33 m from any of these lamps' pools, in plan;
- identical LiteRenderer pixels by day.

Not checked: **WebGL has not been run**, because the brief ruled out a browser. The pictures are LiteRenderer, which draws each face in one flat tone, so pools and halos look harder-edged than the smooth fade WebGL should give. There are no phone or GPU timings. The skip list covers surveyed street lamps and the bay lights, not moving light such as trains.

## Provenance

The code, shapes and colours are original. Lamp positions come from this repository's own deck builder, which spaces lamps every 36 m along mapped OpenStreetMap roads. They are not individually surveyed lamps. There are no new assets, packages or audio, and `public/swarm/jalan-lamps/` is not needed.
