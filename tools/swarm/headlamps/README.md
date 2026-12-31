# Headlamps

Lamps for the moving street traffic at night: warm dipped headlight pairs with a pool on the road, red tail pairs, and a small glow round taxi signs and bus route displays. By day nothing is created and nothing changes.

![Oncoming traffic](oncoming.webp)
![A bus and a taxi rank](bus.webp)
![Departing traffic](departing.webp)

Each sheet is one instant in the real game, with WebGL 2 in Chromium above and LiteRenderer below. The left column holds the lamps off and the right has them on. The night around them is a stand-in using the brief's haze and light levels, because the parent's night work is not pushed.

## Integrate

Apply [integrate.patch](integrate.patch). It changes `src/actors.ts` only, in seven added lines and one edited line.

- `Actors` creates the lamps on the first frame with `g.night === true`. When the flag goes off again they are hidden.
- Each street body passes its finished matrix to `place()`. The lamps therefore follow the same steering, lane changes, bus kneel, culling and collection as the body, and keep no state.
- At night the cull sphere of a street vehicle grows by 4.4 m, so a pool can enter the frame before its car. This can draw a few bodies just outside the frame. Express vehicles keep their original cull.

Once `Game` declares `night`, `isNight()` can become a plain read.

## What is lit

| Vehicle | Lamps |
| --- | --- |
| Cars, vans, street taxis, buses in service | On, including at red lights and bus stops |
| Taxis standing in a rank | Off. They come up with the cab's own speed as it moves |
| Express traffic, bikes, parked and collected vehicles | Never |

Vans are included because a dark van in a lit queue looked like a fault.

## Fading and clipping

- Heads and tails use the body's own fade. LiteRenderer drops both at the same 0.47 opacity.
- Signs carry their tint in the instance colour, so they shrink away by that same point.
- Lamps ease in over the last 20 m of the vehicle draw distance.
- The materials go through `Sightline`, so the opening around the fruit cuts lamps and body together. WebGL also fades them close to the lens.
- Nothing pulses or flickers, so reduced motion needs no separate path.

## Budget

| | |
| --- | --- |
| Extra draws | 3 at most, 0 by day |
| Shapes | 248 triangles and 8,768 bytes for all three |
| Measured frames | +3 draws and +3,702 to +4,888 triangles |
| Lights, shadows, textures | None |
| CPU | About 0.05 ms per update for 51 lit vehicles, in Node on the build machine |

There are no phone or GPU timings. The pools are blended, so their cost is mostly overlapping pixels near the camera.

## Check

```sh
node --import tsx tools/swarm/headlamps/test.ts
node --import tsx tools/swarm/headlamps/render.ts   # rewrites the sheets; needs agent-browser
```

The test needs the repository's installed packages but no browser or server. It applies the patch to a temporary copy of `src`, then checks:

- lamp positions against 23 real bodies, near and far;
- 180 frames of real street traffic, where day matches the untouched `Actors` exactly and night moves no body or item;
- fading, rank parking, collection, the pool's cull margin, and Lite pixels.

## Provenance

All geometry and colours are original and written in `src/swarm/headlamps/index.ts`. Lamp and sign positions were read from this repository's own vehicle sources: `vehicles.ts`, `bus-body.ts`, `comfort-fleet` and `taxi-ranks`. There are no external assets, logos, audio, media or new dependencies, and `public/swarm/headlamps/` is not needed.

The beam reaches further on the left because Singapore drives on the left.
