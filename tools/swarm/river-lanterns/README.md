# River lanterns

At ordinary night, lantern strings hang along the Singapore River shophouses at Boat Quay and Clarke Quay, and the shop awnings below them are lit.

![Before on the left, after on the right: along Boat Quay, under its awnings, Clarke Quay, and from the river](proof.webp)

## Placement

- **Boat Quay:** the 58 mapped conservation rows with a wall open to the river. Circular Road and the lanes behind stay as they were.
- **Clarke Quay:** the river-facing walls of mapped blocks 67351 to 67355. The map has no conservation rows here, so the game draws them as plain blocks, not shophouses. This branch does not remodel them.
- **Strings:** one swag per bay of about 5.4 m, tied at the party walls at 4.8 m and hung 0.72 m out. They clear the shop signs and shutters. A soft wash lights the plaster behind.
- **Awnings:** 49 mapped riverside shops with the game's striped awning. Bulbs follow its front edge and a glow fills its underside. The red lanterns and small fixtures already modelled there light up, with no second set beside them.

## Integrate

```sh
git apply tools/swarm/river-lanterns/integrate.patch
```

The patch adds one call in `View.draw()`, straight after `map.cover()`, because that is where shopfronts decide which awnings to fold away from the lens. Moving it earlier would leave bulbs floating for a frame. It reads `(g as Game & { night?: boolean }).night`. By day the layer is never created, and an existing one is disposed. `main.ts` keeps `night` off in day trips, and nothing here touches them or `src/night-lap`.

The layer reads `Shopfronts.screens`, a private field, to follow the folding. A rename there would fail type checking.

## Behaviour

- Lights belong to a detailed block. They go when it is hidden for the camera, picked up, or replaced by its distant box. Carried keepsakes and distant boxes have no lights.
- Awning lights also go when that awning folds, and once the durian is too large for shopfronts to be drawn (17 m). Strings go at 40 m.
- On WebGL both materials take the durian's sightline cutaway.
- Nothing moves or flickers, so steady mode looks the same. Collisions, cargo and saves are untouched.

## Budget

| | Limit | Measured |
| --- | ---: | ---: |
| Draws at night near the river | 2 | 2 |
| Draws by day, or away from the river | 0 | 0 |
| Triangles at the densest of ten stops | 20,000 | 18,872 |
| Lights, textures, downloads, shadow passes | 0 | 0 |
| Update while the same blocks are in view | | 11 to 18 µs |
| First build of a whole frontage | | 16 to 24 ms |

Three alternated 12-second rolls along Boat Quay, layer off and on, had view medians within 0.04 ms of each other. The portable renderer's raster median rose by 1.4 to 11.4 ms on a base of 82 to 86 ms (12 frames per run). Poses and pickups were identical. These are Node timings on a Linux orb.

## Verification

```sh
node --import tsx tools/swarm/river-lanterns/test.ts
```

It builds the real map in Node, with no browser, network or server. It surveys the open frontage separately and compares, then ray-traces every string against its built facade and every awning light against the built cloth and lanterns. The nearest street lamp is 5.6 m from a string. It then hides, folds, picks up and outgrows blocks and checks what is left.

With the patch applied, `render.ts <directory>` repeats the eight stills above. They are real game frames from the portable renderer, with the existing night on in both columns.

**Not verified:** WebGL output, any phone or any hardware GPU. The instructions ruled out a browser. On WebGL, look first at the glow blending, thin cables at a distance and the sightline cutaway.

Known limit: lights appear with their detailed block, at roughly 80 to 120 m, without a fade.

## Provenance

Original geometry and colours written for this branch. No copied art, logos, fonts or audio. Positions come from the game's existing OpenStreetMap and URA data, under the licences in [ROWS.txt](../../../public/map/ROWS.txt) and [SHOPS.txt](../../../public/map/SHOPS.txt). The lanterns are invented decoration and do not record a real installation.
