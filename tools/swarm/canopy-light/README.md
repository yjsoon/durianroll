# Canopy light

An after-dark light garden on the mapped Supertree Grove in ordinary play. 320 pinpricks drift inside the twelve open crowns, and slow trails of light climb the ribs. Base `6573e745b65608715e59be828a6e17ba9488f1fe`, branch `swarm/canopy-light`.

![Before on the left, after on the right: from the lawn at 117 m, then across the water at 243 m](night.webp)

These are Lite renderer frames of the real game at night, without the patch on the left and with it on the right.

## Integrate

```sh
git apply --check tools/swarm/canopy-light/integrate.patch && git apply tools/swarm/canopy-light/integrate.patch
node --import tsx tools/swarm/canopy-light/test.ts
```

The patch adds four lines and edits one in `src/night/lights.ts`. `AfterDark` owns one `CanopyLight` and updates it after the landmarks and camera are final. The night race builds its own city and never creates it.

## Behaviour

- `src/night/bay-lights.ts` already lights the crown rims, one branch of each pair, the even ribs and the Skyway. The new lights use only the parts it leaves dark: the gaps between branches, the odd ribs and the second branches. One rib that passes the Skyway rail lights is left out.
- Pinpricks drift up to about 0.35 m a second and breathe in size. A trail takes about 8 to 16 seconds to climb a tree and brightens over about two seconds.
- Steady camera holds the pinpricks at home and the trails at one even level.
- The garden goes dark in the same frame that the grove is collected, unloaded or hidden from the camera. It is also off in island play, indoors, on the cable ride and at the finale. The small grove carried on the durian has no lights.
- Everything fades between 520 and 700 m from the grove. The existing rims carry on beyond that.
- Both meshes go through the player's `Sightline`, so the opening around the fruit cuts them like the existing lamps.

## Budget

| | Measured | Limit in test |
| --- | ---: | ---: |
| Draw calls, close at night | 2 | 2 |
| Draw calls by day | 0 | 0 |
| Triangles | 4,966 | 5,200 |
| Buffers, built on the first lit frame | 69 KB | 110 KB |
| Upload per frame | 29 KB | 32 KB |
| CPU per frame, Node on a Linux orb | 0.06 ms | none |
| CPU per frame, steady camera | 0.02 ms | none |

There are no lights, shaders, textures, downloads or post-processing. By day the update reads one flag and returns. If the session has had no night, `AfterDark` does not exist and nothing runs.

## Verified

`test.ts` applies the patch to a temporary copy of the game. It needs no browser, network or server. It checks:

- every pinprick stays inside its mapped crown, at least 0.7 m from the existing lamps (0.77 m measured), and trails keep 0.4 m (0.45 m measured);
- trails sit close to the drawn ribs (0.23 m at most measured, 0.45 m allowed);
- over 60 seconds at 30 Hz, trail opacity changes by at most 0.47 a second and no point reverses brightness more than 8 times a minute;
- steady camera, collection, hiding, distance fade, sightline and disposal;
- no pinprick drops in and out of the Lite renderer, which skips very small instances;
- the patched game through day, night, day, night and collection, counting draws on each frame.

Breaking the collection check, steady mode, trail speed, the Lite bounds or the Skyway gap each makes the test fail. One daytime frame was byte-identical with and without the patch.

`shoot.ts OUT_DIR` redraws the frames above and a few others.

## Not verified

- **WebGL has not been run.** The brief ruled out a browser. The materials use the same features as the existing street lamp glow and bay lights, but edges, blending and haze need a look on a GPU.
- No phone was timed.
- Existing map buildings overlap several trunks as green or grey drums, in the before frames too. They hide some of the trails there.

## Provenance

All code, shapes, colours and motion are original to this branch. Tree positions, heights and widths come from `supertrees` in `src/landmarks.ts`, and rib positions follow `grove()` in the same file. That survey is credited in-game to OpenStreetMap. The real grove has an evening light show. This is not a copy of it, and the colours and timing are invented. No logos, images, audio or outside assets are used.
