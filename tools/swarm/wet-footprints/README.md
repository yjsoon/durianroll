# Shore prints

Open `/?walk=siloso` and hold ↑ or W to cross the lagoon toward the sandcastle. On touch, drag up on the left side. Watch the sand behind the durian as it clears the far bank. The warm, scattered rind marks fade as you roll away; on paving they read as damp marks instead. A collected Shared bike adds a narrower tread when a tyre passes close to the ground. The same effect works in ordinary free play; there is nothing to equip or turn on.

## Apply and check

The branch starts at `72a340aee4ffc42cc30f81b549a27c3d0de8803b`. The only shared hook is supplied in `integrate.patch`. Use Node 24 or newer. Run the route before and after applying the hook, with different output directories.

```sh
npm ci
feature=tools/swarm/wet-footprints
node --import tsx "$feature/route.ts" .amp/in/orb-backup/prints-before
git apply --check "$feature/integrate.patch"
git apply "$feature/integrate.patch"
node --import tsx "$feature/route.ts" .amp/in/orb-backup/prints-after
node --import tsx "$feature/test.ts"
npm run build
```

Add `--bike` to the route command for the bike case. The fixture puts one loose Shared bike on the approach before movement. The game picks it up and poses it normally. The replay changes no positions or velocities after entry. The route prints its controls, water crossings, pickups, mark counts and timings as JSON.

## Real play

[Siloso comparison](siloso.webp), left to right: stock and patched at frame 352, then patched after the marks fade at frame 420. The round splash blotches are present in both builds. [Bike comparison](bike.webp) is stock and patched at frame 220 with the same bike. The narrow tread starts at frame 212, repeats with identical geometry and color on the same input, and fades after the roll re-enters water. Sampled positions, pickup records and water transitions matched the stock run on both routes.

## Phone budget

One lazy, depth-tested draw while marks are visible and zero draws when they are gone. The 16-slot ring holds at most **256 triangles**, using 10,496 bytes of typed arrays in total and at most 5 KiB of dynamic geometry uploads per drawn frame. It adds no textures, requests, lights, shadows, or physics work. It paints at most three rind stamps and one tread stamp per frame, rejecting any whose bank probes touch water. The exit can paint for at most 1.12 s and 7.5 m; sand fades within 2.25 s, paving within 1.8 s. Pausing freezes the street clock. Arrivals clear the pool. The effect skips giant, elevated, indoor and vehicle routes.

The ordinary 30 Hz Siloso replay peaked at one draw and 64 triangles. Both passes had the same 35 pickups, no stalls, and water contact at frames 64–323. The first rind print was at frame 332; the draw was gone by 411. On the Linux orb, non-raster View time was 1.34 / 3.94 ms p50 / p95 before and 1.60 / 3.36 ms after in one matched pair. These are whole-View CPU timings, not isolated effect or GPU timings. I did not profile a physical phone.

## Sources

Original procedural shapes and colors, with no new art, data or dependency. The renderer consumes the existing wake contact, shoreline, beach polygons and terrain relief. The tyre centres and radius come from the repository's Shared bike model in `src/vehicles.ts`. The existing game and map at the pinned base supply the scenery in the captures.
