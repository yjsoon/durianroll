# Jewel and the control tower, seen from the road

Base `72a340aee4ffc42cc30f81b549a27c3d0de8803b`, Node 24 or newer. Exterior only. No new controls, HUD, saves, modes or downloads.

**Play.** Open [`/?at=1.3582447,103.9890648&heading=20&d=3`](/?at=1.3582447,103.9890648&heading=20&d=3) to roll up the boulevard with the tower ahead and Jewel behind it. Go around the tower for the gateway garden on this side. `/?changi=1` still leads from the planes to the tower at 324 m and Jewel at 832 m. Look down at about 46 m for the pool.

[Before](before.webp) and [after](after.webp) use the same four drives: boulevard, forecourt, gateway and from above at 90 m. [The pool](pool.webp) shows before and after from a 46 m durian. [Phone-width WebGL](phone.webp) is Chromium at 390 × 844.

## What changed

- **Jewel was standing on the road.** The old ellipse ignored the airport's 23° grid and covered about 300 m of mapped roads and service lanes. The new shell follows the grid, measures 210 × 156 m and clears all of it. Only the basement service ways and store remain underneath.
- **Panes taper.** They hold at 25–36 m² over the walls and roof, then shrink ring by ring from 34 to 7 m² at the 12 m oculus. Bias lines drop out on the way in, as they do on the real gridshell, and the steel narrows with them.
- **The facade has a front.** A ring beam arches over four planted gateways with canopies and doors. Floor bands and lit shops sit behind the lower glass. The Skytrain enters through framed portals on its existing line.
- **The pool** has a foam ring and two depths, visible through the glass and from above. The existing falling drops still fit the water.
- **The tower** has a 25.2 m deck on a 7.1 m shaft (was 23.4 m on 6 m), a ribbed soffit, a leaning cab and a radome at 78 m. The rod reaches 81 m.

## Integrate

```sh
D=tools/swarm/jewel-skin
git apply --check $D/integrate.patch && git apply $D/integrate.patch
npm ci && npm run build
FRAMES=.amp/in/artifacts/jewel node --import tsx $D/test.ts
node --import tsx $D/bench.ts
npm run badges
```

The patch replaces two model functions in `src/landmarks.ts`, and makes `src/contact.ts` and `walk-bounds.ts` read the same outline as the model. Names, IDs, positions, pickup sizes and thresholds are unchanged. `npm run badges` redraws the collection thumbnails in `public/finds.webp`; that shared file is left to the integrator. The walking data in `public/map` was not rebuilt. In four 12 s stops around the building, no tree, walker or vehicle was inside the new outline.

## Phone budget

At most three draws, 13,240 triangles for Jewel, 1,492 for the tower and 1,400 for the copy that rides on the durian. The first two limits are the old models' counts; `test.ts` enforces all of them. The glass draws front faces only, so it no longer blends its far side.

| | Base | Integrated |
| --- | ---: | ---: |
| Jewel draws / triangles / bytes | 2 / 13,240 / 1,072,440 | 2 / 13,184 / 1,067,904 |
| Tower draws / triangles / bytes | 1 / 1,492 / 120,852 | 1 / 1,424 / 115,344 |
| Jewel build cold / warm, ms | 47.5 / 7.7 | 38.7 / 8.9 |
| Lite raster median, ms: boulevard | 46.2 | 53.8 |
| forecourt | 62.0 | 54.9 |
| gateway | 48.2 | 42.9 |
| above | 55.9 | 55.4 |

Linux orb, Node 26, CPU Lite at 960 × 540, one run of `bench.ts` per build. Earlier pairs moved by 10 ms or more in either direction, so the timings show no clear gain or loss; draws and triangles do not vary. No phone or hardware GPU was measured.

## Checks

`test.ts` measures the published dimensions on the finished meshes, checks the glass for holes and its facing, foliage under the roof, the roads, both portals, and contact against the glass at 90 bearings. It then drives at 20, 30 and 60 Hz: boost a 3 m durian into the wall and back off, hit the tower shaft and circle under its deck, fail to take Jewel at 300 m, and take it at 900 m.

On the Lite fallback (no WebGL 2) the tower disappears when you are close to its foot. The base does this too; the rule is in `src/view.ts` and is not touched here. In WebGL it stays visible.

## Sources

Checked 31 December 2026. Facts only; no drawings, photos, logos or models were copied.

- [ENR](https://www.enr.com/articles/47117-singapores-jewel-mall-project-was-no-walk-in-the-park): about 210 × 156 m in plan, off-centre oculus, facade continuing to the ground below level 5.
- [AECbytes](https://www.aecbytes.com/profile/2019/ProjectProfile-JewelChangiAirport.html): 12 m opening and 14 internal columns.
- [STRUCTURE magazine](https://www.structuremag.org/article/engineering-an-icon): pruned bias lines, varying steel depth, the ring beam arching at each gateway garden, opaque lower levels.
- [Safdie Architects](http://www.safdiearchitects.com/projects/jewel-changi-airport): four gateway gardens on the cardinal axes. The model puts them on the ellipse's axes.
- [NLB Infopedia](https://www.nlb.gov.sg/main/article-detail?cmsuuid=8ba0a92c-262a-441a-97e2-a65cee3c1788): 16-sided, 78 m tower on a polygonal shaft. [CAAS](https://www.caas.gov.sg/industry/airspace-management-and-aerial-activities/air-traffic-services/air-traffic-management-facilities): about 81 m above sea level. [Structurae](https://structurae.net/en/structures/changi-airport-control-tower): 25.0–25.4 m platform, 7.0–7.2 m shaft.
- Roads and airport grid: map © OpenStreetMap contributors, [ODbL 1.0](https://www.openstreetmap.org/copyright), from the checked-in data. See [CHANGI.txt](../../../public/map/CHANGI.txt).

The outline's exact centre, floor heights, gateway width, planting, doors, portals, colours and pane count (1,360 against more than 9,300) are illustrative.
