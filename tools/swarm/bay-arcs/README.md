# Bay arcs: Anderson Bridge at night

`anderson()` in [`src/swarm/bay-arcs/index.ts`](../../../src/swarm/bay-arcs/index.ts) returns a `THREE.Group`: white steel bowstring trusses, lattice railings and granite footway arches, traced in amber race light.

![Driving on to the bridge](night.webp)

More WebGL frames are in [night-angles.webp](night-angles.webp). [night-lite.webp](night-lite.webp) shows the same model in `LiteRenderer`.

## Placing it

The model uses local metres with ground at y=0 and the road along −Z. It is centred on the origin and spans z −35 to 35 and x −11.5 to 11.5.

Nothing stands at |x| < 7. Five arched steel ties cross over the road between z −12.6 and 12.6, and their lowest point there is 6.53 m up. A chase camera must stay below that height. The closest solid part is the pier cornice at |x| = 7.15. There is no road surface, river or underside.

No shared file needs a hook, so there is no `integrate.patch`. The circuit can import `anderson` directly. Each call builds new geometry that the caller may dispose. Materials are shared, so do not dispose those.

`LiteRenderer` has fixed daylight shading, so the steel looks brighter there than in WebGL. Set its `backdrop` for a night sky.

## Proportions and sources

| Part | Real bridge | Model |
| --- | --- | --- |
| Overall length × width | 70 × 23 m | 70 × 23 m |
| Girder span | 204 ft (62.2 m) | 62.2 m |
| Cross girders | 10 ft apart | 20 bays of 3.11 m |
| Girder height above road | over 30 ft (9.1 m) | 9.1 m |
| Footway portals | 23 ft high, 9 ft (2.7 m) | 7.0 m high, 2.7 m deep |
| Main girders | 3, one down the middle | 2, beside the road |

The real bridge has a central girder between two 9.6 m roadways. It would stand at x=0, inside the clear racing line, so the model omits it and keeps the true overall footprint. The fluted piers that end the central girder stand beside the road instead. Sources disagree on girder height (20, 26 and over 30 ft). The model uses the last.

- [Structurae](https://structurae.net/en/structures/anderson-bridge-1910) and [Wikipedia](https://en.wikipedia.org/wiki/Anderson_Bridge_(Singapore)): overall size, girder span and height, and portals.
- [Y. H. I. Tan, *Bridges to Our Heritage*](https://era.ed.ac.uk/bitstream/1842/8772/1/Yuk%20Hong%20Ian%20Tan_Bridges%20to%20Our%20Heritage.pdf): cross-girder spacing, arched ties and lamps.
- [Roots](https://www.roots.gov.sg/en/places/places-landing/Places/national-monuments/singapore-river-bridges): Pratt truss, lattice ironwork, rusticated arches and fluted piers.

These pages supplied facts only. The geometry, colours and lighting are original, and no photograph, drawing or logo was copied. The amber lines are a race dressing, not a record of the bridge's installed lighting. The bronze lions and plaque are left out.

## Phone budget

| | Limit | Actual |
| --- | --- | --- |
| Draw calls | 3 | 3 |
| Triangles | 9,000 | 8,868 |
| Geometry | 800 KiB | 748 KiB |
| Textures, lights, per-frame work | 0 | 0 |

The three draws are toon steel and granite, opaque amber lines, and one translucent glow mesh. Glow fades in flat steps so it looks the same in both renderers. These are workload counts, not timings from a physical phone.

## Checks

```sh
node --import tsx tools/swarm/bay-arcs/test.ts
node --import tsx tools/swarm/bay-arcs/lite.ts /tmp/bay-arcs
npx vite # then open /tools/swarm/bay-arcs/night.html?view=drive
```

Views are `drive`, `middle`, `bank`, `side` and `portal`. The test checks size, road clearance across every triangle edge, end-to-end rail lights, the budget above and amber pixels in each Lite view. The asphalt and river in the frames are stand-ins from `stage.ts`.
