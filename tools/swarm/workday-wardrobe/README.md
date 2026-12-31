# Workday wardrobe

The people on Durian Roll's streets now dress for the job they are doing. There is nothing to switch on. Base `72a340aee4ffc42cc30f81b549a27c3d0de8803b`.

| Walker | Outfit 1 | Outfit 3 |
| --- | --- | --- |
| Market auntie | Rice stall helper, cream bib apron with a check hem | Wet market seller, long yellow waterproof apron |
| Parasol walker | Lunch run, cotton tote | Kueh stall owner, half apron and enamel tingkat |
| Kopi uncle | Kopitiam uncle, green half apron and shoulder towel | Zi char cook, navy bib apron and red takeaway bag |
| Commuter | Estate upkeep crew, high-visibility vest | Office takeaway, kraft bag with an iced drink |

Outfits 0 and 2 stay everyday wear, and joggers keep their kit. About 36% of the 140,609 mapped walkers wear workday clothes.

![Before on the left, after on the right](before-after.webp)

## Play

- `/` The zi char cook walks towards you and the stall helper walks away in the first two seconds.
- `/?at=1.2860798,103.8047167&heading=32.49&d=0.8` Follow the kueh stall owner. The cook comes the other way.
- `/?at=1.3033897,103.8351935&heading=297.548&d=1.35` Orchard at lunchtime, with upkeep crew among the shoppers.
- `/?walk=orchard` Roll up eight people and watch them ride in the same clothes. Hand-held takeaways move to a cross-body strap, because riders wave.

## Integrate

```sh
git apply tools/swarm/workday-wardrobe/integrate.patch
npm ci && npm run build
node --import tsx tools/swarm/workday-wardrobe/test.ts
node --import tsx tools/swarm/workday-wardrobe/replay.ts out        # played frames and timings
node --import tsx tools/swarm/workday-wardrobe/sheet.ts sheet.png ride   # walk, ride, wait or far
```

The patch touches two shared files.

- `people.ts` records where the hips, knees and hand ended up, on `geometry.userData.fit`. It changes no vertex.
- `crowd.ts` picks the outfit's colours and passes the recoloured mesh to `dressForWork`, which adds the clothes after the body's own vertices. `wardrobe` also deals outfits in turn to the numbered `patron` and `stroll` walkers around the opening market. They all wore outfit 0 before.

Everyone else keeps the outfit number their ID already gave them, so there are no new IDs, kinds, save fields, textures or instance batches. The clothes follow a person onto the husk and through a reload.

## Phone budget

| | Budget | Measured |
| --- | ---: | ---: |
| Extra triangles, walker within 21 m | 330 | 328 at most |
| Extra triangles, distant walker | 36 | 36 at most |
| Extra geometry, every street pose of all eight outfits | 8 MB | 6.4 MB |
| Extra geometry, plus every lunch, rider and gesture pose | 24 MB | 23.9 MB |
| Extra draw calls | 0 | 0 |
| New downloads (textures, models) | 0 | 0 |

Poses are built on first use and then cached, so the last geometry row is a ceiling that a normal roll stays under.

Median of three alternating runs per build, base / patched. Linux orb, two Xeon 2.60 GHz vCPUs, Node 26.15, CPU Lite renderer at 800 × 450 and 30 Hz. This is not phone or GPU timing.

| Route | Update p95, ms | View p95, ms | Draw calls, busiest frame | Triangles, busiest frame |
| --- | ---: | ---: | ---: | ---: |
| Opening aisle | 0.74 / 0.75 | 9.33 / 8.54 | 486 / 486 | 204,538 / 204,906 |
| Street by a hawker centre | 2.52 / 2.26 | 2.08 / 1.85 | 465 / 465 | 105,726 / 106,962 |
| Same street, collecting | 1.79 / 2.35 | 3.26 / 4.60 | 514 / 514 | 132,342 / 134,514 |
| Orchard, collecting | 2.28 / 2.03 | 5.17 / 4.76 | 553 / 553 | 218,604 / 219,572 |

Draw calls match in every captured frame. Final position, size, score and the list of people collected are identical in all four routes. Triangles rise by at most 1.9%.

View p95 on the collecting route was higher in that set, so it was run three more times per build. First visits gave 3.3 to 4.9 ms on the base and 3.6 to 4.0 ms patched. Revisits, with poses cached, gave 1.6 to 2.4 ms and 2.2 to 2.4 ms. Any difference is within this machine's noise. Dressing one new pose takes about 0.4 ms, once.

## What the test checks

- All 502 outfit and pose pairs keep the walker's original positions, normals and triangle order exactly.
- 65,814 rays look for knees, buttons or stripes showing through the aprons and vest. Early renders showed a rider's raised knee through the apron, so the cloth now drapes over the thigh.
- Real controls at 20, 30 and 60 Hz cover the opening aisle and a street pickup with no stalls. Five workers ride in the right clothes, and both save slots return the same outfits.
- Twenty returns to Orchard keep 72 batches throughout.

## Limits

- Outfits come from a walker's ID, so a cook can turn up on a park path.
- Bus queues and seated diners use other code and look as before.
- No physical phone or hardware GPU was measured. WebGL was viewed in Chromium at 390 × 844 and 844 × 390.
- `npm run test-mechanics` fails on the untouched base at the same assertion (`mechanics-test.ts:150`).

## Sources

All shapes and colours are original and made in code. No images, text or logos were copied. These pages supplied facts only, read on 31 December 2026.

- [NEA Food Handler's Handbook](https://www.nea.gov.sg/docs/default-source/resource/food-handler's-handbook-(english).pdf): clean aprons and tidy clothes for food handlers.
- National Heritage Board, Roots: [enamel tiffin carrier](https://www.roots.gov.sg/Collection-Landing/listing/1239091), a tiered tingkat used to carry food. Ours has three tiers and no inscription.

The towel, tote, vest and bag designs are general local types drawn from common knowledge, with no maker's marks. Which walker does which job is invented. Walking routes come from the game's existing layers and keep their credits in `public/map/HABITATS.txt`.
