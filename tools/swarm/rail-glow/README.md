# Rail glow

At night the surface MRT trains carry warm windows, white headlights, red tail lamps and a thin line in the colour of their route: green on the East West Line and Changi branch, red on the North South Line. Carriages stuck to the durian keep the same lights.

![Night renders](night.webp)

Columns: WebGL 2 with night off, WebGL 2 with night on, LiteRenderer with night on. Rows: headlights, tail lamps, a distant train, caught carriages. The sky, ground and moonlight belong to the preview. The Lite column darkens the shared paint by hand, because LiteRenderer on this base has a fixed sun.

## Integrate

```sh
git apply tools/swarm/rail-glow/integrate.patch
```

The patch touches `src/mrt.ts`, `src/map.ts` and `src/view.ts`. It reads `(g as Game & { night?: boolean }).night` and nothing else about the night system.

- `MRTView.update` takes a last argument, `night`, and lights each carriage from the matrix it has just given the body. Tunnel clipping, relief, pickups and terminal turnbacks therefore follow the body. `cover` hides the lights with a carriage that blocks the camera.
- `View.draw` lights the carriages on the shell from their seats just before it renders, and hides that mesh straight after. Trips and postcards that borrow the shell never show it.
- The haul mesh goes through the shell's `Waterline`, so it is tinted and depth-shifted with the cargo in water.
- Lights use scene fog. LiteRenderer on this base mixes a fixed day mist into fogged colours; the parent's night Lite needs its own haze colour there, for these lights as for everything else.
- Panes stop below the destination boards on both cabs, so the text stays readable.
- Lamps swap ends with `reversed`, in the same frame as the boards. A caught carriage keeps the end its model shows, including after a save drops `reversed`.
- Nothing flickers or animates, so steady camera needs no special case.

## Budget

| | Passing trains | On the durian |
| --- | --- | --- |
| Draws, at most | 1 | 1 |
| Quads per carriage | 20 middle, 25 cab (4 and 6 when far) | 20 or 25 |
| Capacity | 1,536 quads | 128 quads |
| Buffers | 166 KB | 14 KB |

- Night off costs one flag check a frame. The meshes are first built when night begins.
- A scan of 120 timetable moments at five player sizes needed 404 quads at most. A full buffer leaves further carriages dark rather than throwing.
- Writing 48 near carriages took about 0.06 ms in Node on the build machine. That is not a phone timing.
- No textures, lights, shadows, transparency or extra shader on the trains. One unlit `MeshBasicMaterial` with vertex colours.
- Lights reach `max(655, 4 × diameter)` metres, up to 2,400, and dim over the last quarter.

## Check

After `npm ci`, from the repository root:

```sh
node --import tsx tools/swarm/rail-glow/test.ts     # no browser or server
node --import tsx tools/swarm/rail-glow/render.ts   # rewrites night.webp; needs agent-browser
```

The test applies the patch to a temporary copy of the source, or uses the checkout if it is already applied. It checks that:

- every pane sits just outside its body, clear of the boards, with the right lamp at each end;
- bodies, boards and joints match with night on and off across 260 timetable samples;
- caught carriages keep their lights through rolls, and cut or collected ones leave none behind;
- a four-second roll in the full game gives the same player, camera, cargo, pickups and train positions day and night, with at most two more draws in Lite.

## Attribution and provenance

All geometry and colours are original and written in code for this module. There are no logos, photographs, audio or external files. Lamp and window positions come from the game's own carriage model in `src/mrt-art.ts`, and route colours from `src/mrt-data.ts`. The track data the preview draws is credited in [MRT.txt](../../../public/map/MRT.txt). Built by Amp on base `9ebfe4cbace370018b53bbab89088683469afe3c`.
