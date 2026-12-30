"""Fit invented shophouse elevations to street-facing walls in the snapshot.

python -B public/map/build_rows.py conserved-building.geojson conservation-area.geojson land-use.geojson path/to/extracted/singaride
Sources include URA's Master Plan 2025 and SDCP, and the SingaRide map. See ROWS.txt. Requires
Shapely 2.1, pyproj and numpy. Build after the main map, shops and passage surveys.
"""

import gzip, json, math, sys
from pyproj import Transformer
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import shapely as sh
from shapely.geometry.polygon import orient

root = Path(__file__).resolve().parent


def load(key):
    with gzip.open(root / (key + ".bin")) as f:
        return json.load(f)


def ura(path):
    features = json.loads(Path(path).read_text(encoding="utf8"))["features"]
    raw = sh.from_geojson([json.dumps(f["geometry"]) for f in features])
    shapes = sh.make_valid(
        sh.transform(
            raw,
            lambda c: np.c_[
                (c[:, 0] - 103.856) * 111291.6, (1.285 - c[:, 1]) * 110574.6
            ],
        )
    )
    return [f["properties"].get("NAME") or "" for f in features], shapes


labels, outlines = ura(sys.argv[1])
areas, limits = ura(sys.argv[2])
stock = load("sky")["sky"]
blocks = [None] * len(stock)
roads, streets, widths = [], [], []
for k in load("overview")["chunks"]:
    tile = load(k)
    for h, kind, name, r, i in tile["b"]:
        blocks[i] = (h, kind, name, np.array(r).reshape(-1, 2))
    for width, road, p in tile["r"]:
        if road and width >= 2.9 and len(p) >= 4:
            roads.append(sh.LineString(np.array(p).reshape(-1, 2)))
            streets.append(road)
            widths.append(width)
highway = sh.STRtree(roads)
houses = np.array([sh.Polygon(b[3]) for b in blocks])
valid = sh.is_valid(houses)
houses = sh.make_valid(houses)
index = sh.STRtree(houses)
parts = sh.area(houses)
avoid = {r[0] for r in load("passages") + load("housing")}
sources = root.parent.parent / "src"
avoid.update(int(i) for i in json.loads((sources / "mall-plans.json").read_text()))
avoid.update(b[0] for b in json.loads((sources / "cbd-arcades.json").read_text()))
doors = defaultdict(list)
for i, x, z, yaw, w, *_ in load("shops"):
    doors[i].append((x, z, math.sin(yaw), math.cos(yaw), w))

# One map mass may wrap several addresses. Accept pairs by the fraction
# of the smaller outline covered, then screen on total mass coverage too.
j, b = index.query(outlines, predicate="intersects")
area = sh.area(sh.intersection(outlines[j], houses[b]))
mask = area > 0.59 * np.maximum(1, np.minimum(sh.area(outlines)[j], parts[b]))
joined = defaultdict(Counter)
outlines_count = Counter()
for i, k, a in zip(b[mask], j[mask], area[mask]):
    joined[i][labels[k]] += a
    outlines_count[i] += 1
print(
    "Overlaps",
    len(set(j[mask])),
    len(outlines),
    "outlines on",
    len(joined),
    "masses",
    flush=True,
)

# When the area encloses a replacement building, do not infer a conservation
# listing. Area membership alone informs only existing shophouse types.
in_area = {}
for i, k in zip(
    *sh.STRtree(limits).query(sh.point_on_surface(houses), predicate="within")
):
    if i not in in_area or limits[k].area < limits[in_area[i]].area:
        in_area[i] = k


# Distinguish private terraces from commercial rows by the planned uses.
# Never turn an exclusively residential plot into a public short cut.
def ground_floor():
    features = json.loads(Path(sys.argv[3]).read_text(encoding="utf8"))["features"]
    shopping = [
        f
        for f in features
        if f["properties"]["LU_DESC"]
        in {
            "COMMERCIAL",
            "RESIDENTIAL WITH COMMERCIAL AT 1ST STOREY",
            "COMMERCIAL & RESIDENTIAL",
            "HOTEL",
        }
    ]
    zone = sh.from_geojson([json.dumps(f["geometry"]) for f in shopping])
    layer = sh.STRtree(
        sh.make_valid(
            sh.transform(
                zone,
                lambda c: np.c_[
                    (c[:, 0] - 103.856) * 111291.6, (1.285 - c[:, 1]) * 110574.6
                ],
            )
        )
    )
    return set(layer.query(sh.point_on_surface(houses), predicate="within")[0])


trade = ground_floor()


def compact(ring, i):
    x, z = stock[i][:2]
    path = [round(t * 100) for p in list(ring.exterior.coords)[:-1] for t in p]
    return [v - u for u, v in zip([100 * x, 100 * z] + path, path)]


def choose(i):
    if i in avoid or not valid[i] or not 35 <= parts[i] <= 1370:
        return
    h, kind, name, points = blocks[i]
    if not 3.15 <= h <= 20.5:
        return
    historic = i in joined and sum(joined[i].values()) / parts[i] > 0.48
    district = areas[in_area[i]] if i in in_area else ""
    if historic and not district:
        district = joined[i].most_common(1)[0][0]
    if kind != "shophouse":
        if not historic or not district or h > 17.7:
            return
        # Preserve the treatment of the walk-up flats, places of worship,
        # civic buildings, and clusters of black and white bungalows.
        if kind not in (
            "landed-terrace",
            "landed-semi",
            "office",
            "hotel",
            "misc",
            "condo",
        ):
            return
        if district.startswith(("TIONG BAHRU", "SENTOSA", "FORMER ROYAL", "ONE NORTH")):
            return
        if kind not in ("landed-terrace", "landed-semi") and (
            parts[i] > 500 or (stock[i][6] > 11 and outlines_count[i] < 2)
        ):
            return
    return int(historic), district


def floor_heights():
    # A number of two-storey shophouses have a single-storey inferred
    # height in the source map. Use the separate SingaRide height estimates
    # only when the two outlines match and no measured value was recorded.
    source = Path(sys.argv[4]) / "data"
    project = Transformer.from_crs(3414, 4326, always_xy=True)
    low = [i for i in range(len(blocks)) if stock[i][4] < 6.33 and choose(i)]
    wanted = sh.STRtree(houses[low])
    estimates = {}
    for path in sorted((source / "map/buildings").glob("*_*.json")):
        col, row = map(int, path.stem.split("_"))
        x, z = project.transform(col * 256 + 128, row * 256 + 128)
        middle = sh.Point((x - 103.856) * 111291.6, (1.285 - z) * 110574.6)
        if not len(wanted.query(middle, predicate="dwithin", distance=225)):
            continue
        heights = source / "heights" / path.name
        if not heights.is_file():
            continue
        candidates = json.loads(heights.read_text())
        for item in json.loads(path.read_text()):
            if item["heightSource"] != "guess" or item["base"] != 0:
                continue
            candidate = candidates.get(item["id"][:8])
            if (
                not candidate
                or candidate["source"] != "satellite"
                or candidate["confidence"] not in ("medium", "high")
                or candidate["floors"] not in (2, 3)
                or not 6.4 <= candidate["height"] <= 12.8
            ):
                continue
            for ring in item["polygons"]:
                if len(ring[0]) < 6:
                    continue
                xy = np.array(ring[0]).reshape(-1, 2)
                x, z = project.transform(
                    xy[:, 0] + 256 * col, 256 * (row + 1) - xy[:, 1]
                )
                p = sh.Polygon(np.c_[(x - 103.856) * 111291.6, (1.285 - z) * 110574.6])
                if not p.is_valid or p.area < 20:
                    continue
                for q in wanted.query(p, predicate="intersects"):
                    i = low[q]
                    covered = p.intersection(houses[i]).area
                    fit = covered / (p.area + parts[i] - covered)
                    if fit < 0.7 or fit <= estimates.get(i, (-1,))[0]:
                        continue
                    estimates[i] = (fit, candidate["height"])
    return {i: round(h * 10) for i, (_, h) in estimates.items()}


heights = floor_heights()
print("Satellite height matches", len(heights), flush=True)


def frontages(i):
    # Probe along the actual edge normal rather than assuming a rotated
    # bounding box has its short end towards a public street.
    h, kind, name, points = blocks[i]
    sign = -1 if houses[i].exterior.is_ccw else 1
    faces = []
    for k, a in enumerate(points):
        b = points[(k + 1) % len(points)]
        delta = b - a
        width = math.hypot(*delta)
        if not 2.72 <= width <= 75:
            continue
        axis = delta / width
        n = sign * np.array([-axis[1], axis[0]])
        m = (a + b) * 0.5
        occupied = any(
            dx * n[0] + dz * n[1] > 0.998
            and abs((np.array([x, z]) - m).dot(n)) < 0.22
            and abs((np.array([x, z]) - m).dot(axis)) < width * 0.51
            for x, z, dx, dz, w in doors.get(i, ())
        )
        sample = sh.points(
            [
                m + axis * width * t + n * y
                for y in (0.57, 2.12)
                for t in (-0.34, 0, 0.34)
            ]
        )
        # A neighbour against this wall means solid party wall, not a
        # row of painted windows behind or inside someone's living room.
        if len(index.query(sample, predicate="within")[0]) >= 2 and not occupied:
            continue
        score, road, dist = 0, "", 99
        ray = sh.LineString([m + n * 0.04, m + n * 34])
        for r in sorted(highway.query(ray, predicate="intersects")):
            entry = sh.intersection(roads[r], ray)
            d = entry.distance(sh.Point(m))
            if d < 1:
                continue
            footprint = sh.LineString(
                [m + n * 0.28, m + n * max(0.4, d - 0.5 * widths[r])]
            )
            if len(index.query(footprint, predicate="intersects")):
                continue
            weight = 18 - min(14, d * 0.8) + min(5, widths[r] * 0.41)
            if weight > score:
                score, road, dist = weight, streets[r], d
        if occupied:
            score += 24
        if 3.81 < width < 9.4:
            score += 3.1
        if not road and not occupied:
            adjacent = index.query(
                sh.LineString([m + n * 0.4, m + n * 6.2]), predicate="intersects"
            )
            if len(adjacent):
                continue
        faces.append((score, k, occupied, dist, road, n, axis, m, width))
    return sorted(faces, key=lambda v: (-v[0], v[1]))


# Some rows have room for a proper five-foot way under the upper floor.
# Cut the lower floor back and keep the supports INSIDE the surveyed ring.
# Shave a single plane so shared walls don't seal off the route at a seam.
def arcade(i, f, bays):
    _, k, occupied, dist, road, n, axis, m, width = f
    h = heights[i] / 10 if i in heights else blocks[i][0]
    if (
        i not in trade
        or h < 6.33
        or not 3.95 < width < 27
        or not road
        or dist > 21
        or dist < 2.47
        or doors.get(i)
    ):
        return
    floor = houses[i]
    if max((blocks[i][3] - m) @ n) > 0.17:
        return
    depth = 2.28
    spans = [-width / 2 + 0.34 + j * (width - 0.68) / bays for j in range(bays + 1)]

    def quad(lo, hi, out, back):
        return sh.Polygon(
            [
                m + axis * u - n * v
                for u, v in [(lo, out), (hi, out), (hi, back), (lo, back)]
            ]
        )

    if not sh.contains(
        floor, quad(-width / 2 + 0.37, width / 2 - 0.37, 0.11, depth + 1.14)
    ):
        return
    trimmed = floor.difference(quad(-100, 100, -5, depth))
    if (
        trimmed.geom_type != "Polygon"
        or len(trimmed.interiors)
        or trimmed.area < 0.46 * parts[i]
    ):
        return
    inside = quad(-width / 2 + 0.18, width / 2 - 0.18, 0.59, depth - 0.06)
    if any(v != i for v in index.query(inside, predicate="intersects")):
        return
    pillars = [quad(t - 0.168, t + 0.168, 0.08, 0.43) for t in spans]
    if any(not floor.covers(p) for p in pillars):
        return
    return [compact(orient(p, sign=-1), i) for p in [trimmed, *pillars]]


def roof(i, f):
    _, _, _, _, _, n, axis, m, width = f
    # The small eave overhang is visual. The pitched part has to fit inside
    # the footprint even on a splayed or stepped party wall.
    if width < 3.48:
        return 0
    for depth in (11, 8, 6, 4.4):
        t = width / 2 - min(0.38, width * 0.065)
        mask = sh.Polygon(
            [
                m + axis * a - n * b
                for a, b in [(-t, 0.1), (t, 0.1), (t, depth), (-t, depth)]
            ]
        )
        if houses[i].covers(mask):
            return round(depth * 10)
    return 0


matches = Counter()
rows = []
names = [""]


def intern(s):
    if s not in names:
        names.append(s)
    return names.index(s)


for i, b in enumerate(blocks):
    select = choose(i)
    if not select:
        continue
    flag, district = select
    faces = frontages(i)
    if not faces:
        continue
    main = faces[0]
    street = main[4] or next((f[4] for f in faces if f[4]), "")
    # Tourist Board photos show the pair of 1920s rows either side of
    # this stretch of Koon Seng Road. One row was inferred as a single
    # storey. Allow two floors, with no change to the footprint.
    if (
        flag
        and street == "Koon Seng Road"
        and 5130 < stock[i][0] < 5190
        and -2840 < stock[i][1] < -2790
        and stock[i][4] < 6.33
    ):
        heights.setdefault(i, 83)
    chosen = []
    for j, f in enumerate(faces):
        score, k, tenant, d, road, n, axis, m, w = f
        if j and not tenant and (len(chosen) >= 4 or w < 3.2):
            continue
        bays = max(1, round(w / 6.2))
        chosen.append([int(k), bays, int(tenant)])
    cut = arcade(i, main, chosen[0][1])
    matches[(flag, bool(district))] += 1
    row = [
        i,
        intern(district),
        intern(street),
        flag + 2 * int(i in trade),
        roof(i, main),
        chosen,
    ]
    if cut:
        row.append(cut)
    rows.append(row)
out = root / "rows.bin"
out.write_bytes(
    gzip.compress(
        json.dumps(
            [names, rows, [[r[0], heights[r[0]]] for r in rows if r[0] in heights]],
            separators=(",", ":"),
            ensure_ascii=False,
        ).encode(),
        compresslevel=9,
        mtime=0,
    )
)
print(
    "Rows",
    len(rows),
    "faces",
    sum(len(r[5]) for r in rows),
    "pitched",
    sum(bool(r[4]) for r in rows),
    "streets",
    len(set(r[2] for r in rows if r[2])),
    "arcades",
    sum(len(r) > 6 for r in rows),
    "bytes",
    out.stat().st_size,
)
print("Outlines, districts", matches)
print("Top districts", Counter(names[r[1]] for r in rows).most_common(10))
print(
    "Five-foot ways", Counter(names[r[2]] for r in rows if len(r) > 6).most_common(10)
)
