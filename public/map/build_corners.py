"""Street names and pavement objects for Durian Roll. See RIDE.txt.

python public/map/build_corners.py /path/to/extracted/map
Uses Shapely 2.1, NumPy and pyproj. Read only the published data fields.
The game generates all graphics locally, including the sign lettering.
"""

from collections import Counter, defaultdict
from pathlib import Path
import gzip, json, math, struct, sys
import numpy as np
import shapely as sh
from pyproj import Transformer

root = Path(__file__).parent
src = root.parent.parent / "src"
ride = Path(sys.argv[1])
convert = Transformer.from_crs(3414, 4326, always_xy=True)


def point(e, n):
    lon, lat = convert.transform(e, n)
    return round((lon - 103.856) * 111291.6, 2), round((1.285 - lat) * 110574.6, 2)


def read(k):
    return json.loads(gzip.decompress((root / (k + ".bin")).read_bytes()))


def grid(x, z):
    return f"{math.floor(x/2048)}_{math.floor(z/2048)}"


def coords(p):
    return zip(p[::2], p[1::2])


def pol(p, holes=()):
    return sh.Polygon(list(coords(p)), [list(coords(h)) for h in holes])


def origin(f):
    i, j = map(int, f.stem.split("_"))
    return 256 * i, 256 * (j + 1)


def fields(k):
    for f in sorted((ride / "data" / k).glob("*_*.json")):
        e, n = origin(f)
        yield e, n, json.loads(f.read_bytes())


candidates = defaultdict(list)
for f in sorted((ride / "tiles/street").glob("*_*.tile")):
    with gzip.open(f) as stream:
        magic, ver, size, _ = struct.unpack("<IIII", stream.read(16))
        assert magic == 0x47534152 and ver == 1
        data = json.loads(stream.read(size))["data"]
    e, n = origin(f)
    for u, _, v, h, style, text in data.get("texts", []):
        if (
            style in ("street", "heritage", "road")
            and 1 < len(text) < 48
            and "|" not in text
        ):
            candidates["name"].append([*point(e + u, n - v), h, text, style])
    for u, _, v, h, kind in data.get("faces", []):
        if kind == "taxi":
            candidates["cab"].append([*point(e + u, n - v), h])
taxi = {}
for e, n, layer in fields("street"):
    for u, v, kind, slots in layer.get("taxis", []):
        taxi[point(e + u, n - v)] = (kind, slots)

for k in ["street", "trees"]:
    for e, n, rows in fields("map/" + k):
        for a in rows:
            kind = a["class"]
            if kind in (
                "bench",
                "bicycle_parking",
                "fire_hydrant",
                "waste_basket",
                "tree",
            ):
                for u, v in coords(a["points"]):
                    candidates[kind].append(point(e + u, n - v))
palette = {
    "angsana": (18, 10),
    "rain": (18, 13),
    "seaApple": (18, 8.5),
    "mahogany": (18, 10),
    "royalPalm": (17, 10),
    "coconut": (17, 8.5),
    "datePalm": (17, 7),
    "trumpet": (65, 7.4),
    "yellowFlame": (18, 8),
}
for f in sorted((ride / "data/trees/placed").glob("*.json")):
    for item in json.loads(f.read_text()):
        if item.get("kind") not in palette or item.get("lift", 0):
            continue
        k, size = palette[item["kind"]]
        for e, n, *_ in item.get("at", []):
            candidates["grove"].append(
                [*point(e, n), k, round(size * item.get("scale", 1), 1)]
            )

overview = read("overview")
ways = json.loads((src / "wayfinding.json").read_bytes())
life = read("life")
keys = {
    grid(x + u, z + v)
    for rows in candidates.values()
    for x, z, *_ in rows
    for u in [-25, 25]
    for v in [-25, 25]
}
keys &= set(json.loads((root / "streets/index.json").read_text()))
ground = sh.STRtree([pol(g) for g in overview["land"]])
water = sh.STRtree([pol(g) for g in overview["water"]])
avoid = []
for _, _, x, z, yaw, *_ in json.loads((src / "arrivals.json").read_bytes()):
    avoid.append(
        sh.LineString(
            [(x + math.sin(yaw) * l, z - math.cos(yaw) * l) for l in (-2.5, 8)]
        ).buffer(2.0)
    )
for x, z, *_ in life["views"].values():
    avoid.append(sh.Point(x, z).buffer(2))
for *_, tree, at in json.loads((src / "heritage.json").read_bytes()):
    if tree:
        avoid.append(sh.LineString([tree, at]).buffer(2.1))
for a in json.loads((src / "mrt.json").read_bytes())["gates"]:
    avoid.append(sh.Point(a[2] / 10, a[3] / 10).buffer(4.2))
shop_lines = []
for _, x, z, yaw, w, *_ in read("shops"):
    avoid.append(
        sh.LineString(
            [
                (x + math.cos(yaw) * u, z - math.sin(yaw) * u)
                for u in (-w * 0.5, w * 0.5)
            ]
        ).buffer(1.14)
    )
    shop_lines.append(
        sh.LineString(
            [
                (x + math.cos(yaw) * u, z - math.sin(yaw) * u)
                for u in (-w * 0.5, w * 0.5)
            ]
        )
    )
shop_windows = sh.STRtree(shop_lines)
avoid.extend([sh.box(-2672, -56, -2518, 108)])
for _, x, z, _, _, _, piers, _ in ways["bridges"]:
    avoid.extend(sh.Point(p).buffer(0.6) for p in piers)

asphalt = []
paths = []
fixtures = []
trees = []
walls = []
for k in sorted(keys):
    data = read(k)
    layer = read("streets/" + k)
    walls.extend(pol(p) for _, _, _, p, _ in data["b"])
    paths.extend(sh.LineString(list(coords(p))) for p in layer["foot"])
    asphalt.extend(pol(p[0], p[1:]) for p in layer["rd"])
    if data["r"]:
        asphalt.extend(
            sh.buffer(
                [sh.LineString(list(coords(p))) for _, _, p in data["r"]],
                np.array([w * 0.5 for w, *_ in data["r"]]),
                quad_segs=3,
            )
        )
    fixtures.extend(sh.LineString(list(coords(p))) for p in layer["rail"])
    fixtures.extend(pol(p) for p in layer["shelter"] if p)
    for points in [
        ways["lights"].get(k, []),
        data["l"],
        data.get("sign", []),
        layer["bollard"],
    ]:
        fixtures.extend(sh.Point(x, z) for x, z, *_ in points)
    trees.extend(sh.Point(x, z) for x, z, *_ in data["t"])
# Require a verge outside both the measured asphalt and the road
# corridors used by moving vehicles. Include the other carriageway.
roadlines = [sh.LineString(list(coords(p))) for _, w, _, p, *_ in life["roads"]]
widths = np.array([w for _, w, *_ in life["roads"]])
# Match Verge.allows including the 40 cm vehicle clearance for
# poles. Buffering the road lines alone softens the outside of bends.
asphalt.extend(sh.buffer(roadlines, widths * 0.5, quad_segs=12))
print(
    len(keys),
    "tiles",
    len(asphalt),
    "road surfaces",
    len(walls),
    "buildings",
    len(paths),
    "footways",
)
avoid = sh.STRtree(avoid)
trees = sh.STRtree(trees)
lanes = sh.STRtree(asphalt)
foot = sh.STRtree(paths)
street = sh.STRtree(roadlines)
max_width = widths.max() * 0.5 + 0.5
obstacles = sh.STRtree(fixtures)
structures = sh.STRtree(walls)


def near(index, p, d):
    return index.query(p, predicate="dwithin", distance=d).size > 0


def clear(p, margin, w=0):
    if (
        grid(p.x, p.y) not in keys
        or near(lanes, p, margin)
        or near(structures, p, max(w, margin))
        or near(avoid, p, margin)
        or any(
            roadlines[i].distance(p) < widths[i] * 0.5 + 0.42
            for i in street.query(p, predicate="dwithin", distance=float(max_width))
        )
    ):
        return False
    if near(obstacles, p, max(0.4, margin)) or near(water, p, margin):
        return False
    return near(ground, p, 0)


def toward(p):
    line = roadlines[street.nearest(p)]
    q = line.interpolate(line.project(p))
    return round(math.atan2(q.x - p.x, q.y - p.y), 3)


# Rows are assigned coordinate-derived IDs in the game. Keep the
# strongest survey point in crowded spots, leaving space to roll past.
out = defaultdict(list)
seen = defaultdict(list)


def put(k, x, z, yaw, size, d, label="", style=0):
    x, z = round(x, 2), round(z, 2)
    if k in (17, 18, 65) and near(shop_windows, sh.Point(x, z), 3.69):
        return False
    i, j = int(x // 6), int(z // 6)
    if any(
        math.hypot(a - x, b - z)
        < max(0.9 if other in (17, 18, 65) and size < 0.4 else gap, d)
        for m in range(i - 1, i + 2)
        for n in range(j - 1, j + 2)
        for a, b, gap, other in seen.get((m, n), ())
    ):
        return False
    row = [k, x, z, round(yaw, 3), round(size, 3)]
    if label:
        row.extend([label, style])
    # Keep snack trails outside the trunk, while leaves can shade the path.
    seen[i, j].append((x, z, d, k))
    out[grid(x, z)].append(row)
    return True


# Some taxi ranks are geocoded on the stopping lane. Snap a representative
# sign to its nearest path within 6 m, avoiding a move across the road.
mapped = {(x, z): h for x, z, h in candidates["cab"]}
for (x, z), (kind, slots) in taxi.items():
    if kind not in ("TSTAND", "TSTOP"):
        continue
    p = sh.Point(x, z)
    line = paths[foot.nearest(p)]
    q = line.interpolate(line.project(p))
    if not clear(p, 0.37) and p.distance(q) <= 6:
        p = q
    if not clear(p, 0.37) or near(trees, p, 0.62):
        continue
    h = mapped.get((x, z), toward(p) + math.pi / 2)
    put(
        64,
        p.x,
        p.y,
        h,
        2.94,
        1.12,
        "Taxi stand" if kind == "TSTAND" else "Taxi stop",
        slots,
    )
for x, z, h, text, style in candidates["name"]:
    p = sh.Point(x, z)
    if clear(p, 0.24, 0.7) and not near(trees, p, 0.62):
        put(63, x, z, h, 3.16, 0.72, text, int(style == "heritage"))
for kind, k, size, r in [
    ("fire_hydrant", 66, 0.91, 0.43),
    ("bench", 53, 1.83, 1.05),
    ("bicycle_parking", 33, 2.72, 1.4),
    ("waste_basket", 67, 1.08, 0.47),
]:
    for x, z in candidates[kind]:
        p = sh.Point(x, z)
        if clear(p, r) and not near(trees, p, r + 0.4):
            line = paths[foot.nearest(p)]
            f = line.project(p)
            a, b = line.interpolate(max(0, f - 1)), line.interpolate(
                min(line.length, f + 1)
            )
            put(k, x, z, math.atan2(a.y - b.y, b.x - a.x), size, r + 0.55)
for x, z, k, size in candidates["grove"] + [
    [x, z, 18, 8.2] for x, z in candidates["tree"]
]:
    p = sh.Point(x, z)
    if clear(p, 0.76, 1.97) and not near(trees, p, 3.4) and not near(foot, p, 0.6):
        put(k, x, z, x % 6.28, min(20, max(4, size)), 3.8)
# Illustrative planting along the wider Shenton Way footways. These
# trees and the dropped food are scenery, not surveyed points.
for idx, line in enumerate(roadlines):
    name = life["roads"][idx][0]
    if name not in {
        "Shenton Way",
        "Cecil Street",
        "Robinson Road",
        "Anson Road",
        "Cross Street",
        "Raffles Quay",
        "Collyer Quay",
        "Marina Boulevard",
    }:
        continue
    for f in np.arange(6, line.length - 2, 13):
        p = line.interpolate(f)
        q = line.interpolate(f + 1)
        h = math.atan2(q.y - p.y, q.x - p.x)
        for side in (1, -1):
            for offset in np.arange(0.72, 7.3, 0.48):
                r = side * (widths[idx] / 2 + offset)
                t = sh.Point(
                    round(p.x - r * math.sin(h), 2), round(p.y + r * math.cos(h), 2)
                )
                if (
                    not clear(t, 0.7, 1.8)
                    or near(trees, t, 5.2)
                    or near(foot, t, 0.89)
                    or not near(foot, t, 3.7)
                ):
                    continue
                kind = 17 if name in {"Shenton Way", "Collyer Quay"} else 18
                put(kind, t.x, t.y, h, round(7.3 + f % 2.8, 1), 5.65)
                break


# Only short groups of drinks or paper near a mapped waiting area. A
# few walkways through Shenton get an additional trail between shops.
def treats(x, z, idx, offset=0):
    p = sh.Point(x, z)
    line = paths[foot.nearest(p)]
    if p.distance(line) > 4.4:
        return
    f = line.project(p)
    for j, (a, s) in enumerate(
        [(-1.5, 0.14), (-0.93, 0.105), (1.29, 0.125), (2.05, 0.15)]
    ):
        if not 0 < f + a + offset < line.length:
            continue
        t = line.interpolate(f + a + offset)
        if not clear(t, 0.28, 0.48) or near(trees, t, 0.75):
            continue
        k = [2, 1, 3, 27][j]
        if j == 0 and idx % 3 == 1:
            k, s = 24, 0.145
        if j == 3 and idx % 3 == 2:
            k, s = 4, 0.13
        put(k, t.x, t.y, idx % 6 + j * 0.37, s, 0.35)


for idx, (k, x, z, *_) in enumerate([r for rows in out.values() for r in rows]):
    if k in (53, 64) or (k == 63 and idx % 3 == 0):
        treats(x, z, idx)
# Seed both footpaths either side of the Shenton link as well as the block.
for idx, (x, z) in enumerate([(-714.5, 713.1), (-693.81, 726.11)]):
    treats(x, z, idx)
for idx, line in enumerate(paths):
    if line.length < 10:
        continue
    mid = line.interpolate(0.5, normalized=True)
    if math.hypot(mid.x + 705.59, mid.y - 718.73) < 205:
        treats(mid.x, mid.y, idx)
result = [a for k in sorted(out) for a in out[k]]
print("Source", Counter({k: len(v) for k, v in candidates.items()}))
print("Output", len(result), Counter(a[0] for a in result))
# A view looks back at the name or taxi plate. Pick the clearer side.
# Keep the camera, durian and the first metre of rolling on usable land.
fixtures = sh.STRtree([sh.Point(x, z) for k, x, z, s, size, *_ in result if size > 0.4])


def vantage(x, z, yaw):
    for length in (5, 3.9, 6.2, 3.3):
        for side in (1, -1):
            for lateral in (0, 1.8, -1.8, 3.4, -3.4):
                dx = side * math.sin(yaw) * length + math.cos(yaw) * lateral
                dz = side * math.cos(yaw) * length - math.sin(yaw) * lateral
                pos = sh.Point(round(x + dx, 2), round(z + dz, 2))
                if (
                    not clear(pos, 0.42)
                    or near(fixtures, pos, 0.76)
                    or near(trees, pos, 0.8)
                ):
                    continue
                sight = sh.LineString([(x, z), (x + dx * 1.68, z + dz * 1.68)])
                if near(structures, sight, 0.25) or near(trees, sight, 0.41):
                    continue
                return [pos.x, pos.y]


for row in result:
    k, x, z, yaw, *_ = row
    if k in (63, 64):
        loc = vantage(x, z, yaw)
        if loc:
            row.extend(loc)
print("Sign views", sum(len(row) > 7 for row in result))
payload = json.dumps(
    out, ensure_ascii=False, sort_keys=True, separators=(",", ":")
).encode()
(root / "corners.bin").write_bytes(gzip.compress(payload, compresslevel=9, mtime=0))
