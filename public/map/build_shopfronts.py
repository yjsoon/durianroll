"""Match ground-floor public businesses to the nearest plausible outdoor wall.

python public/map/build_shopfronts.py Singapore.osm.pbf
Run against the map snapshot. Requires osmium and Shapely 2. See SHOPS.txt.
"""

import collections, gzip, json, math, re, sys
from pathlib import Path
from functools import lru_cache
import osmium
import shapely as sh

base = Path(__file__).parent


def read(path):
    with gzip.open(path) as f:
        return json.load(f)


cbd = json.loads((base / "cbd.json").read_text())
merged = set(cbd["merged"])
building = {}
walls = []
owners = []
# Subcategories are purely for visual treatments on shutters and awnings.
categories = {
    "cafe": "coffee",
    "ice_cream": "sweets",
    "bar": "drinks",
    "pub": "drinks",
    "restaurant": "food",
    "fast_food": "food",
    "food_court": "food",
    "hawker_centre": "food",
    "bank": "bank",
    "pharmacy": "health",
    "doctors": "health",
    "dentist": "health",
    "clinic": "health",
    "convenience": "market",
    "supermarket": "market",
    "greengrocer": "produce",
    "florist": "flowers",
    "bakery": "bakery",
    "confectionery": "sweets",
    "tea": "tea",
    "coffee": "coffee",
    "beverages": "drinks",
    "optician": "health",
    "bicycle": "bikes",
    "hairdresser": "hair",
    "beauty": "hair",
    "books": "books",
    "laundry": "laundry",
    "clothes": "fashion",
    "shoes": "fashion",
    "tailor": "fashion",
    "electronics": "tech",
    "mobile_phone": "tech",
}


class Shops(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.nodes = []

    def node(self, n):
        if not len(n.tags) or not n.location.valid():
            return
        tag = n.tags
        k = tag.get("shop") or tag.get("amenity")
        if not k or k not in categories:
            return
        label = " ".join((tag.get("name:en") or tag.get("name") or "").split())
        if (
            not 2 <= len(label) <= 40
            or not re.search(r"[A-Za-z]", label)
            or re.search(r"[:<>@]|https?\b|\d{7,}", label)
            or label.lower().startswith(("private ", "unknown"))
            or re.search(
                r"(floor|rooftop|\d+(?:th|nd|rd|st) level|basement)", label, re.I
            )
        ):
            return
        level = tag.get("level", "")
        if level not in ("", "0", "1", "G") or (
            level == "1"
            and not (
                tag.get("addr:unit", "").startswith(("#01-", "01-"))
                or n.id
                == 11668402658  # The café at the street entrance of SGX Centre 2
            )
        ):
            return
        unit = tag.get("addr:unit", "")
        if unit and re.match(r"^#?(?:B\d+|0[2-9]|[1-9]\d)-", unit):
            return
        category = categories[k]
        if "tea" in label.lower() and k == "cafe":
            category = "tea"
        self.nodes.append(
            (
                n.id,
                round((n.location.lon - 103.856) * 111291.6, 2),
                round((1.285 - n.location.lat) * 110574.6, 2),
                category,
                label,
                level,
            )
        )


shops = Shops()
shops.apply_file(sys.argv[1])
print("Public points", len(shops.nodes))
for path in sorted(base.glob("*_*.bin")):
    if not re.fullmatch(r"-?\d+_-?\d+.bin", path.name):
        continue
    for h, f, name, r, i in read(path)["b"]:
        if (
            i in merged
            or h < 3.65
            or f
            in (
                "landed-semi",
                "bungalow",
                "carpark",
                "transport",
                "hospital",
                "worship",
                "school",
                "factory",
            )
        ):
            continue
        p = list(zip(r[::2], r[1::2]))
        if len(p) < 3:
            continue
        shape = sh.Polygon(p)
        if not shape.is_valid:
            shape = sh.make_valid(shape)
        building[i] = (shape, f)
        for j, a in enumerate(p):
            b = p[(j + 1) % len(p)]
            if math.dist(a, b) < 4.45:
                continue
            walls.append(sh.LineString([a, b]))
            owners.append((i, j))
print("Buildings", len(building), "walls", len(walls))
idx = sh.STRtree(walls)
keys = list(building)
polys = sh.STRtree([building[k][0] for k in keys])
candidates = []
for osmid, x, z, style, title, level in shops.nodes:
    p = sh.Point(x, z)
    choices = []
    inside = {keys[k] for k in polys.query(p, predicate="within")}
    for k in idx.query(p, predicate="dwithin", distance=13.5):
        i, j = owners[k]
        geom, kind = building[i]
        if (inside and i not in inside) or (not inside and geom.distance(p) > 3.85):
            continue
        if (
            kind == "mall"
            and osmid != 11668402658
            and (level != "0" or p.distance(walls[k]) > 5)
        ):
            continue
        a, b = walls[k].coords
        length = math.dist(a, b)
        width = min(6.8 if kind == "shophouse" else 5.94, length - 0.28)
        offset = max(
            width / 2 + 0.08, min(length - width / 2 - 0.08, walls[k].project(p))
        )
        anchor = walls[k].interpolate(offset)
        side = 1 if geom.geom_type == "Polygon" and not geom.exterior.is_ccw else -1
        nx = side * (a[1] - b[1]) / length
        nz = side * (b[0] - a[0]) / length
        if any(
            len(
                polys.query(
                    sh.Point(anchor.x + nx * u, anchor.y + nz * u), predicate="within"
                )
            )
            for u in (0.38, 1.57, 2.29)
        ):
            continue
        score = p.distance(anchor) + (0.7 if i not in inside else 0)
        if i in (71394, 71488, 71484, 71404) and abs(length * 0.5 - offset) < 14:
            continue  # building lobby
        if score <= 13.5:
            choices.append(
                (
                    score,
                    i,
                    j,
                    round(offset, 2),
                    round(width, 2),
                    round(anchor.x, 2),
                    round(anchor.y, 2),
                    round(math.atan2(nx, nz), 5),
                )
            )
    if choices:
        candidates.append((*min(choices), osmid, title, style))
fronts = collections.defaultdict(list)
for dist, i, j, offset, width, x, z, yaw, num, title, style in sorted(candidates):
    if len(fronts[i]) >= 9:
        continue
    if any(
        title == r[3]
        or (r[0] == j and abs(offset - r[1]) < (width + r[2]) * 0.5 + 0.12)
        for r in fronts[i]
    ):
        continue
    fronts[i].append([j, offset, width, title, style, num, x, z, yaw])
print("Shops", sum(map(len, fronts.values())), "buildings", len(fronts))
for k in (71394, 71488, 71404, 71484):
    print(k, fronts.get(k))
# World coordinates let the street renderer use shared geometry batches.
# Include the node ID for attribution and reproducible audits.
rows = sorted(
    [i, x, z, yaw, width, title, style, num]
    for i, points in fronts.items()
    for j, offset, width, title, style, num, x, z, yaw in points
)


# Do not extrude a solid shop beyond the mapped pavement or over a road.
@lru_cache(12)
def streets(i, j):
    key = f"{i}_{j}.bin"
    path = base / "streets" / key
    roads = []
    if path.exists():
        for outer, *holes in read(path)["rd"]:
            geom = sh.Polygon(
                list(zip(outer[::2], outer[1::2])),
                [list(zip(h[::2], h[1::2])) for h in holes],
            )
            if not geom.is_valid:
                geom = sh.make_valid(geom)
            roads.append(geom)
    elif (base / key).exists():
        for w, _, p in read(base / key)["r"]:
            if w >= 2.9 and len(p) >= 4:
                roads.append(
                    sh.LineString(list(zip(p[::2], p[1::2]))).buffer(
                        w * 0.5, quad_segs=2
                    )
                )
    return sh.STRtree(roads)


def street_dist(x, z, yaw, w):
    c = math.cos(yaw)
    s = math.sin(yaw)
    near = 12
    for end in [-0.5, 0, 0.5]:
        ax = x + c * end * w
        az = z - s * end * w
        p = sh.Point(ax, az)
        segment = sh.LineString([(ax, az), (ax + s * 12, az + c * 12)])
        for i in range(math.floor((ax - 12) / 2048), math.floor((ax + 12) / 2048) + 1):
            for j in range(
                math.floor((az - 12) / 2048), math.floor((az + 12) / 2048) + 1
            ):
                rd = streets(i, j)
                for n in rd.query(segment, predicate="intersects"):
                    near = min(
                        near, sh.distance(p, segment.intersection(rd.geometries[n]))
                    )
    return max(0, round(near - 0.1, 2))


for t in rows:
    t.append(street_dist(*t[1:5]))
print("With room for a step", sum(t[-1] >= 1.64 for t in rows))
if not any(t[-2] == 11668402658 for t in rows):
    raise Exception("Check node id at 4 Shenton Way")
with (base / "shops.bin").open("wb") as f:
    f.write(
        gzip.compress(
            json.dumps(rows, separators=(",", ":"), ensure_ascii=False).encode(),
            mtime=0,
        )
    )
