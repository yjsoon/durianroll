# Tray-return trolley and counter

Branch `swarm/tray-art`, based on the 31 December integration checkpoint `72a340a` (chope-chain and wok-hei are both in it). The market's tray cart, prop 31, becomes a hawker tray-return trolley with stacked trays, used bowls, a tiled counter edge and a **TRAY RETURN / 归还托盘** sign. A matching fixed counter stands under the hall's existing TRAY RETURN wall sign.

![Before and after, in the hall, on the husk and at a distance](proof.webp)

## Apply and check

```sh
git apply --check tools/swarm/tray-art/integrate.patch
git apply tools/swarm/tray-art/integrate.patch
node --import tsx tools/swarm/tray-art/test.ts
node --import tsx tools/swarm/tray-art/render.ts /tmp/tray-stills
node --import tsx tools/swarm/tray-art/proof.ts /tmp/tray-play
```

The patch edits `src/props.ts` (near and far models for prop 31) and `src/hall.ts` (one part added to the back wall's mesh). It changes no IDs, names, sizes, stock positions, contacts, saves or scores. After applying it, run `npm run badges` with the rest of the integrated art so the collection thumbnail stops showing the old rack; this branch leaves that shared image alone.

## Design

- The trolley stays inside the old rack's outline and its five colours. The contact box is untouched.
- Carts stand side-on to the aisle, so a sign square to the cart is almost edge-on to a player rolling in. The board swivels 35° towards the entrance. Both sides are lettered, for the way back and for the husk.
- The lettering is flat strokes in the same mesh, with no font, canvas or texture. It takes light from above so it stays bright on the shaded side. 归还托盘 means "return trays"; the wall sign's 归还碗碟 means "return bowls and plates".
- The counter is 36 cm deep and ends before the hall's running limit, so it needs no collider.

## Cost

| | Old rack | New near | New far | Fixed counter |
|---|---:|---:|---:|---:|
| Triangles | 732 | 1,412 | 228 | 941 |
| Vertices | 1,304 | 2,726 | 456 | 1,823 |

The old rack had no far version. The far trolley starts about 27 m away. In matched frames of `proof.ts`, draw submissions are unchanged and there are no new textures or materials:

| Frame | Submissions, before and after | Triangles before | Triangles after |
|---|---:|---:|---:|
| Aisle, 960 × 540 | 418 | 172,052 | 174,772 |
| Aisle, 390 × 844 | 292 | 148,930 | 151,650 |
| Facing the counter | 205 | 94,091 | 95,032 |

These are counts from the CPU Lite renderer. No physical phone or GPU was measured.

All geometry, lettering and pictograms are original. No third-party assets or reference images.

## Known failures at the base

`npm run test-counter` (line 66, 6 against 4) and `npm run test-mechanics` (line 150) fail at the same assertions on `72a340a` without this patch.
