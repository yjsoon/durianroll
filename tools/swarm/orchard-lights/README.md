# Orchard Lights

Twelve mapped Orchard Road malls get illustrated displays and warm canopy lenses at street level. Shaw has little cinema scenes, Tangs has ceramics, and the two sides of Gateway have headphones and flowers. Each frontage alternates two compositions with darker doors. The light is painted into the fixtures and windows, so the game does not add light sources, bloom or shadows.

## Play

Apply the patch, run `npm run local` and roll onto Orchard Road as usual. For a quick start use `/?mall=313`, `/?mall=Tangs` or `/?mall=ION`. Roll towards the frontage with WASD, arrow keys or the left-side touch drag. Follow the pavement and turn the camera with Q/E or the right-side touch drag. From the ION landing, cross Orchard Road to see the displays set back under the cantilever. There is no new mode, pickup, prompt or HUD.

## Integration and evidence

Base: `72a340aee4ffc42cc30f81b549a27c3d0de8803b`. The branch keeps shared files untouched. The patch attaches the mesh only to detailed street facades and ION's live map model. It leaves geometry used for collision, skyline and souvenirs alone. Street facade eviction disposes the new geometry with the building; the material and canvas are shared and initialized when first needed.

Run from the repository root after `npm ci`. To reproduce both sides, start with the patch unapplied:

```sh
dir=tools/swarm/orchard-lights
proof=.amp/in/orb-backup/orchard-proof
node --import tsx "$dir/play.ts" "$proof/before"
git apply --check "$dir/integrate.patch"
git apply "$dir/integrate.patch"
node --import tsx "$dir/play.ts" "$proof/after"
node --import tsx "$dir/test.ts" "$proof/before" "$proof/after"
npm run test-malls && npm test && npm run build
```

The replay uses the actual map, rolling physics, camera and Lite renderer at 640 × 360 and 30 simulated Hz. It holds the same sideways input at 12 street stops and includes a Bugis+ roll and a distant ION control. Across 14 paired runs the sampled poses, pickups and stalls matched. The six control frames matched byte for byte. All street frames changed. Chromium WebGL 2 also loaded the existing 313 mall outing at an 844 × 390 viewport.

Before/after frames, 1.5 seconds into the same roll:

- [ION, Shaw, Tangs, Lucky Plaza](orchard-west.webp)
- [Wisma Atria, Ngee Ann City, Paragon, 313@Somerset](orchard-mid.webp)
- [Orchard Gateway, Gateway Emerald, Orchard Central, Plaza Singapura](orchard-east.webp)

## Phone budget

Design target: preserve the game's 30 fps budget (33.3 ms/frame) on phones that already meet it. Keep one opaque, shadow-free submission per in-view frontage, at most 250 triangles/site, 1,800 triangles in the whole district, 128 KiB of geometry and one 512 × 512 RGBA atlas. No new asset requests, animation work, per-window objects or lighting passes. On the paired Lite frames, each Orchard view added one mesh submission and 90–190 triangles (less than 0.22% of baseline triangles in each capture). Across all 12 meshes the test counted 1,618 triangles and 113,260 bytes of geometry. The atlas costs 1 MiB uncompressed, or up to 1.34 MiB including GPU mipmaps. These are workload counts and memory estimates, not physical-phone frame timings.

## Sources

Placement uses the game's existing [mall survey and ION outlines](../../../public/map/MALLS.txt), derived from OpenStreetMap contributors and the credited Fly Around SG snapshot under ODbL 1.0, plus the existing [passage survey](../../../public/map/PASSAGES.txt). Window compositions, objects, colours and canopy fixtures are original illustrations. They are fictional and use no tenant artwork, photographs, brand marks or third-party assets.
