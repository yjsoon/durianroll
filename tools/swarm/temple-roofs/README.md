# Temple roofs

The Buddha Tooth Relic Temple on South Bridge Road gets ribbed grey tiles, gilt eave ends, rafters and bracket sets, upturned corners with wind bells, gilt ridge dragons, a nine-ring spire and four corner pearls. The plain red gate becomes three studded doors. It stays on the original model's plan and height.

**Play.** Open `/?at=1.2812288,103.8447323&heading=298.5&d=1.5` and hold forward to roll up to the gate. Drag to look up under the eaves. For the roofs from above, change `d=1.5` to `d=40`. At 272 m across (4 × its 68 m span) you can roll the temple up. There are no new controls, modes or HUD.

**Apply and test**, from base `72a340aee4ffc42cc30f81b549a27c3d0de8803b`:

```sh
npm ci
git apply tools/swarm/temple-roofs/integrate.patch
npm run build
node --import tsx tools/swarm/temple-roofs/test.ts
node --import tsx tools/swarm/temple-roofs/play.ts .amp/in/artifacts/after
```

Without the patch, `test.ts` checks shape, contact and budget, and says the rolls were not run. `play.ts` runs with or without it, for matching frames.

**Before and after:** [before](before.webp), [after](after.webp). Left, the WebGL build at 390 × 844. Right, a 3 m and a 45 m durian from `play.ts` in the Lite renderer. [Street and distant models](levels.webp), magnified about eight times at the switch, then posed on a husk.

## Phone budget

| One temple | Before | Street | Distant | Limit (street / distant) |
| --- | ---: | ---: | ---: | ---: |
| Triangles | 5,704 | 13,894 | 510 | 14,000 / 520 |
| Draw calls | 1 | 1 | 1 | 1 |
| Vertex data | 0.46 MB | 1.13 MB | 0.04 MB | 1.2 MB / – |
| Textures, downloads | 0 | 0 | 0 | 0 |

The street model shows within 620 m while the durian is under 280 m, the same rule as the other civic sites. It adds 8,190 triangles, about 6% of what the Lite renderer submits in the gate view. Everywhere else, including on the husk, the temple now costs 5,194 fewer than before. It builds once, in about 45–90 ms on this 2-core orb. No physical phone or hardware GPU was measured.

## Contact

Contact is unchanged: a 41.48 m circle, 45 m tall. All geometry stays within 38.2 m of the centre. All five test rolls end on identical coordinates, sizes and pickup counts before and after.

The contact is taller than the building. OpenStreetMap gives 30 m and the model is 30.8 m, so a durian of about 40 m that climbs over rides some 14 m above the roof. That was already so. I kept the true height rather than stretch the temple. Changing 45 to 31 in `landmarkHeights` (`src/contact.ts`) would close the gap, but it changes play, so it is left to the integrator.

## Integration

`integrate.patch` edits five files. `landmarks.ts` swaps its `temple` recipe for this one. `districts.ts` adds the temple to a `standIns` map with the civic sites. `central.ts`, `map.ts` and `view.ts` read that map, so existing code handles the switch and the copy on the husk. The base and `main` at `a58632f` both accept the patch.

## Sources

- [Bronze Roof Ornaments](https://www.buddhatoothrelictemple.org.sg/bronze-roof-ornaments), [Mountain Gate](https://www.buddhatoothrelictemple.org.sg/mountain-gate), [Architecture Design](https://www.buddhatoothrelictemple.org.sg/architecture-design) and [Temple Directory](https://www.buddhatoothrelictemple.org.sg/temple-directory), from the temple: grey Nara tiles with lotus ends, paired dragons, spire parts, four pearls, bells, red lacquer, green windows and gold edges.
- [OpenStreetMap way 47298635](https://www.openstreetmap.org/way/47298635), © OpenStreetMap contributors, ODbL: outline and 30 m height, read 31 December 2026 as a check. No new map data ships.
- [Street photograph by Dominik Gehl](https://dominikgehl.com/singapore/buddha-tooth-relic-temple): viewed for proportion only. Nothing is copied from it.

**Simplified:** tiles are about twice real width so they read on a phone, and bay counts, roof pitches and the terrace layout are approximate. The bell and drum towers keep the original model's positions. The model is original geometry.
