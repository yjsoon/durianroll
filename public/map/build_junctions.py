"""Add mapped signs and signal heads without moving existing collectibles.

python -B public/map/build_junctions.py TRAFFIC_SIGN SIGNAL_ASPECT TAXI_STOP SCHOOL_ZONE [--check]

Inputs are the GeoJSON downloads listed in JUNCTIONS.txt. Run after
build_corners.py, build_platforms.py and build_stops.py. Requires NumPy,
Shapely >=2.1 and Python 3.11+. Outputs gzip JSON under ODbL.
"""

from __future__ import annotations
import gzip, json, sys, math, re
from collections import Counter, defaultdict
from pathlib import Path
from functools import lru_cache
from shapely import ops

import numpy as np
import shapely as sh
from stop_geometry import platforms, platform_gap

root = Path(__file__).parent
src = root.parent.parent / "src"


def read(k):
    return json.loads(gzip.decompress((root / (k + ".bin")).read_bytes()))


def project(pt):
    return round((pt[0] - 103.856) * 111291.6, 2), round((1.285 - pt[1]) * 110574.6, 2)


def pairs(p):
    return list(zip(p[::2], p[1::2]))


def surface(p, holes=()):
    return sh.Polygon(pairs(p), [pairs(h) for h in holes])


def tile(x, z):
    return f"{int(x//2048)}_{int(z//2048)}"


def load(n):
    return json.loads(Path(sys.argv[n]).read_bytes())["features"]


def nodes(n):
    for f in load(n):
        if f.get("geometry") and f["geometry"]["type"] == "Point":
            yield project(f["geometry"]["coordinates"]), f["properties"]


def near(tree, p, d):
    return bool(tree.query(p, predicate="dwithin", distance=d).size)


def norm(angle):
    return round((angle + math.pi) % (2 * math.pi) - math.pi, 4)


def brief(text):
    return re.sub(r"[^a-z0-9]", "", text.lower())


head_types = {
    "Ground Signal": 0,
    "Ground Signal (with Green Man +)": 0,
    "Pedestrian Signal": 1,
    "Pedestrian Signal with Intergrated Count Down Timer": 2,
    "Count Down Timer for Pedestrian": 2,
    "Beacon": 3,
}
sites = defaultdict(list)
measured = defaultdict(list)
stats = Counter()
known = read("corners")
network = read("life")
overview = read("overview")
ways = json.loads((src / "wayfinding.json").read_bytes())
survey = set(json.loads((root / "streets/index.json").read_bytes()))
by_kind = defaultdict(list)
for xy, p in nodes(1):
    kind = p["TYP_NAM"]
    if kind not in (
        "6001",
        "6002",
        "6003",
        "6004",
        "3035",
        "3110",
        "3179",
        "3225",
        "3224",
        "2090",
        "3064",
        "3134",
    ):
        continue
    x, z = xy
    if p["BEARG_NUM"] is None:
        continue
    if kind in ("2090", "3064", "3134"):
        by_kind["school"].append(xy)
        continue
    # A positive azimuth runs clockwise from north. A road name panel
    # follows the road. A confirmation panel faces an approaching car.
    yaw = norm(-math.radians(p["BEARG_NUM"]))
    if int(kind) >= 6000:
        sites[tile(x, z)].append((3, x, z, yaw, int(kind), p["UNIQUE_ID"]))
    else:
        sites[tile(x, z)].append((4, x, z, yaw, int(kind), p["UNIQUE_ID"]))
for (x, z), p in nodes(2):
    kind = head_types.get(p["TYP_NAM"])
    if kind is None or p["BEARG_NUM"] is None:
        continue
    direction = round(float(p["BEARG_NUM"]), 2)
    measured[tile(x, z)].append((x, z, direction, kind, p["UNIQUE_ID"]))
for (x, z), p in nodes(3):
    code = p["TYPE_CD"]
    if code in ("TSTAND", "TSTOP", "TPD"):
        sites[tile(x, z)].append((2, x, z, 0, code, p["OBJECTID"]))

# School boundaries predate the sign layer. Do not name a school or
# infer a current speed limit from its old outline. Only keep crossing
# context backed by a nearby school-zone sign from the newer snapshot.
tagged = sh.STRtree([sh.Point(p) for p in by_kind["school"]])
zones = []
for f in load(4):
    if f["geometry"]["type"] != "Polygon":
        continue
    border = sh.Polygon(list(map(project, f["geometry"]["coordinates"][0]))).buffer(0)
    if near(tagged, border, 48):
        zones.append(border)
schools = sh.STRtree(zones)
print("School areas corroborated", len(zones), flush=True)

# Retain pre-existing IDs and positions, including every SingaRide
# label. Hold the camera and boarding space open.
blockers = []
for row in (a for v in known.values() for a in v):
    k, x, z, _, size = row[:5]
    blockers.append(sh.Point(x, z).buffer(0.72 if k == 63 else 0.56, quad_segs=4))
    if k in (63, 64) and len(row) > 7:
        blockers.append(sh.Point(row[7:9]).buffer(0.83, quad_segs=4))
for _, _, x, z, yaw, *_ in json.loads((src / "arrivals.json").read_bytes()):
    blockers.append(
        sh.LineString(
            [(x + math.sin(yaw) * u, z - math.cos(yaw) * u) for u in (-2.5, 8)]
        ).buffer(1.25, quad_segs=3)
    )
for _, x, z, yaw, w, *_ in read("shops"):
    blockers.append(
        sh.LineString(
            [
                (x + math.cos(yaw) * u, z - math.sin(yaw) * u)
                for u in (-w * 0.5, w * 0.5)
            ]
        ).buffer(1.08, quad_segs=3)
    )
for a in json.loads((src / "mrt.json").read_bytes())["gates"]:
    blockers.append(sh.Point(a[2] / 10, a[3] / 10).buffer(4.12, quad_segs=4))
for x, z, yaw, _ in network["views"].values():
    blockers.append(
        sh.LineString(
            [(x + u * math.sin(yaw), z - u * math.cos(yaw)) for u in (-4.43, 1.26)]
        ).buffer(0.84, quad_segs=3)
    )
stops = {p[2]: p for p in network["stops"]}
for h in platforms(network):
    gap = platform_gap(h, stops[h.code])
    blockers.append(h.rect(-6.39, 6.42, 1.18, gap + 1.51))
for _, x, z, _, _, _, piers, _ in ways["bridges"]:
    blockers.extend(sh.Point(p).buffer(0.57, quad_segs=3) for p in piers)
for *_, tree, at in json.loads((src / "heritage.json").read_bytes()):
    if tree:
        blockers.append(sh.LineString([tree, at]).buffer(1.82, quad_segs=3))
# The immediate market has its own covered walkway and signs.
blockers.append(sh.box(-2643, -37, -2518, 84))
avoid = sh.STRtree(blockers)
land = sh.STRtree([surface(r) for r in overview["land"]])
water = sh.STRtree([surface(r) for r in overview["water"]])
traffic = sh.STRtree(
    [
        sh.LineString(pairs(p)).buffer(w * 0.5 + 0.461, quad_segs=9)
        for _, w, _, p, *_ in network["roads"]
    ]
)
gr = read("greenery")
old_lights = sh.STRtree(
    [sh.Point(x, z) for arr in ways["lights"].values() for x, z, *_ in arr]
)
old_names = sh.STRtree(
    [sh.Point(x, z) for row in known.values() for k, x, z, *_ in row if k == 63]
)
old_taxis = sh.STRtree(
    [sh.Point(x, z) for row in known.values() for k, x, z, *_ in row if k == 64]
)
heads = defaultdict(list)
# A shifted survey point can occur again in a newer release or as a
# second panel on the same corner. Keep the existing named board.
boards = defaultdict(list)
checks = defaultdict(list)
for records in known.values():
    for row in records:
        if row[0] == 63:
            _, x, z, yaw, _, label = row[:6]
            boards[brief(label)].append((x, z))
            if label[0].isalpha():
                checks[tile(x, z)].append((x, z, yaw, label))
calibration = Counter()
points = defaultdict(list)
used = defaultdict(list)
counts = Counter()


def too_close(x, z, r):
    i, j = int(x // 8), int(z // 8)
    return any(
        math.hypot(x - u, z - v) < max(d, r)
        for m in range(i - 1, i + 2)
        for n in range(j - 1, j + 2)
        for u, v, d in used.get((m, n), ())
    )


def place(x, z, r):
    used[int(x // 8), int(z // 8)].append((x, z, r))


def axis(line, p):
    k = line.project(p)
    a, b = line.interpolate(max(0, k - 4)), line.interpolate(k + 4)
    if a.distance(b) < 0.3:
        return None
    return math.atan2(a.y - b.y, b.x - a.x)


def match(names, roads, p, yaw):
    # A pole beside a junction is often closer to the cross street.
    # Rank by gap and difference from the panel axis, comparing the
    # nearest section of each road and collapsing parallel lanes.
    ranked = {}
    for i in roads.query(p, predicate="dwithin", distance=36):
        label = names[i]
        line = roads.geometries[i]
        dist = line.distance(p)
        if ranked.get(label, (100,))[0] <= dist:
            continue
        tangent = axis(line, p)
        if tangent is None:
            continue
        err = math.degrees(math.acos(min(1, abs(math.cos(tangent - yaw)))))
        ranked[label] = (dist, err)
    order = sorted((d + 0.18 * err, n, d, err) for n, (d, err) in ranked.items())
    if not order:
        return
    score, label, dist, err = order[0]
    gap = order[1][0] - score if len(order) > 1 else 37
    if err > 26 or dist > 19.5 or score > 21 or gap < 4:
        return
    return label


def direction(names, roads, p, yaw, kind):
    # LTA supplies the turn type but no destination. Follow a short
    # approach to a mapped junction and use the actual cross street.
    # No town, exit number or expressway destination is guessed.
    normal = np.array([math.sin(yaw), math.cos(yaw)])
    along = -normal
    right = np.array([math.cos(yaw), -math.sin(yaw)])
    approaches = []
    for i in roads.query(p, predicate="dwithin", distance=17):
        line = roads.geometries[i]
        angle = axis(line, p)
        if angle is None:
            continue
        error = 1 - abs(math.sin(yaw - angle))
        if error > 0.06:
            continue
        f = line.project(p)
        via = line.interpolate(f)
        approaches.append((p.distance(via) + error * 45, names[i], int(i), via))
    if not approaches:
        return
    _, here, i, via = min(approaches, key=lambda e: e[0])
    if "Expressway" in here:
        return
    exit = kind in (3110, 3179)
    start = -4 if exit else 6
    end = 36 if exit else 118
    origin = np.array([via.x, via.y])
    trace = sh.LineString([origin + along * start, origin + along * end])
    turns = defaultdict(list)
    for j in roads.query(trace, predicate="dwithin", distance=4):
        road = names[j]
        if road == here or "Expressway" in road:
            continue
        line = roads.geometries[j]
        a, b = ops.nearest_points(line, trace)
        angle = axis(line, a)
        if angle is None or abs(math.cos(yaw - angle)) < 0.67:
            continue
        # Retain a turning direction only if the named line continues
        # into that arm. Project far enough to reject lane dividers.
        distance = line.project(a)
        v = np.array(a.coords[0])
        nearest = roads.geometries[i].distance(a)
        if nearest > 6:
            continue
        length = float(np.dot(v - origin, along))
        for t in (max(0, distance - 26), min(line.length, distance + 26)):
            w = np.array(line.interpolate(t).coords[0])
            test = float(np.dot(w - origin, right))
            if abs(test) < 10:
                continue
            if kind in (3110, 3224) and test > 0 or kind in (3179, 3225) and test < 0:
                continue
            arrow = "←" if test < 0 else "→"
            turns[arrow].append((length, road))
    if not turns:
        return
    best = min(length for arr in turns.values() for length, _ in arr)
    result = []
    for arrow in ("←", "→"):
        opts = sorted(
            set(road for length, road in turns[arrow] if abs(length - best) < 8)
        )
        if len(opts) == 1:
            result.append(arrow + " " + opts[0])
    if not result:
        return
    if len(result) == 2 and result[0][2:] == result[1][2:]:
        return "↔ " + result[0][2:]
    if len(result) == 1:
        return result[0]


@lru_cache(12)
def local(key):
    data = read(key)
    detail = read("streets/" + key)
    i, j = map(int, key.split("_"))
    walls = [surface(p) for _, _, _, p, _ in data["b"]]
    asphalt = [surface(p[0], p[1:]) for p in detail["rd"]]
    paths = [sh.LineString(pairs(p)) for p in detail["foot"]]
    crossings = [sh.LineString(pairs(p)) for p in detail["cross"]]
    names, lines = [], []
    for w, n, p in data["r"]:
        line = sh.LineString(pairs(p))
        if w >= 2.8:
            asphalt.append(line.buffer(w * 0.5, quad_segs=4))
        if not n or len(n) > 50:
            continue
        lines.append(line)
        names.append(n)
    fixtures = [sh.LineString(pairs(p)) for p in detail["rail"]]
    fixtures.extend(surface(p) for p in detail["shelter"] if p)
    for items in (data["l"], data.get("sign", ()), detail["bollard"]):
        fixtures.extend(sh.Point(x, z) for x, z, *_ in items)
    trees = [sh.Point(x, z) for x, z, *_ in data.get("t", ())]
    for a in range(8 * i, 8 * i + 8):
        for b in range(8 * j, 8 * j + 8):
            group = gr.get(f"{a}_{b}", ())
            trees.extend(
                sh.Point(a * 256 + c, b * 256 + d)
                for c, d in zip(group[::5], group[1::5])
            )
    material = [walls, asphalt, paths, crossings, fixtures, trees, lines]
    return [sh.STRtree(items) for items in material], names


def local_indices(key):
    # Share the same margin on either side of a stream boundary.
    i, j = map(int, key.split("_"))
    view = sh.box(
        i * 2048 - 65, j * 2048 - 65, (i + 1) * 2048 + 65, (j + 1) * 2048 + 65
    )
    stores = [[] for _ in range(7)]
    street = []
    for u in range(i - 1, i + 2):
        for v in range(j - 1, j + 2):
            k = f"{u}_{v}"
            if k not in survey:
                continue
            indices, labels = local(k)
            for n, (store, tree) in enumerate(zip(stores, indices)):
                matches = sorted(tree.query(view))
                store.extend(tree.geometries[matches])
                if n == 6:
                    street.extend(labels[m] for m in matches)
    return [sh.STRtree(items) for items in stores], street


def samples(p, foot, limit):
    # Only move when the published pole is inside a road or an obstacle.
    yield p
    dist = {}
    for j in foot.query(p, predicate="dwithin", distance=limit):
        line = foot.geometries[j]
        a = line.project(p)
        for shift in (0, 1, -1, 1.8, -1.8):
            q = line.interpolate(max(0, a + shift))
            x, z = round(q.x, 2), round(q.y, 2)
            d = math.hypot(p.x - x, p.y - z)
            if 0.12 < d <= limit:
                dist[(x, z)] = d
    for xy in sorted(dist, key=lambda t: (dist[t], t))[:12]:
        yield sh.Point(xy)


def run(key):
    (walls, asphalt, foot, cross, fixtures, trees, roads), names = local_indices(key)

    # Check the geometric inference against the previously named panels.
    # Include their misses, even where no matching road is in this tile.
    for x, z, angle, name in checks.get(key, ()):
        guessed = match(names, roads, sh.Point(x, z), angle)
        calibration["all"] += 1
        if guessed:
            calibration["accepted"] += 1
            if brief(guessed) == brief(name):
                calibration["same"] += 1

    def clear(p, margin, radius):
        if (
            near(traffic, p, 0)
            or near(asphalt, p, margin)
            or near(walls, p, radius)
            or near(water, p, margin)
            or near(trees, p, 0.666)
            or near(fixtures, p, 0.39)
            or near(avoid, p, margin)
            or not near(land, p, 0)
            or near(old_lights, p, 0.91)
            or too_close(p.x, p.y, 0.81)
        ):
            return False
        return True

    def sight(x, z, yaw):
        for length in (4.7, 5.8, 3.8, 3.1):
            for side in (1, -1):
                for lateral in (0, 0.98, -0.98, 1.87, -1.87, 3.44, -3.44):
                    u = math.sin(yaw) * length * side + math.cos(yaw) * lateral
                    v = math.cos(yaw) * length * side - math.sin(yaw) * lateral
                    point = sh.Point(round(x + u, 2), round(z + v, 2))
                    if not clear(point, 0.39, 0.66):
                        continue
                    far = (x + u * 1.62, z + v * 1.62)
                    ray = sh.LineString([(x, z), far])
                    if (
                        near(walls, ray, 0.39)
                        or near(trees, ray, 0.857)
                        or near(fixtures, ray, 0.18)
                    ):
                        continue
                    if near(water, ray, 0):
                        continue
                    place(point.x, point.y, 0.83)
                    return [point.x, point.y]
        return []

    # Heads sharing hardware become one object. Give the crossing timer
    # priority over a plain pedestrian lamp. Omit arms above the road.
    for x, z, heading, kind, no in sorted(
        measured[key], key=lambda q: ([1, 2, 0, 3][q[3]], q[-1])
    ):
        p = sh.Point(x, z)
        if near(old_lights, p, 1.38) or too_close(x, z, 1.32):
            continue
        if kind == 3 and not near(cross, p, 9):
            continue
        if not near(asphalt, p, 8.9):
            continue
        for pos in samples(p, foot, 1.42):
            if not clear(pos, 0.03, 0.34) or too_close(pos.x, pos.y, 1.22):
                continue
            u, v = pos.x, pos.y
            # Light measurements use azimuth from north. Retain the
            # survey identifier even if a pole shifts to the dry verge.
            if not near(asphalt, pos, 8.95):
                continue
            school = int(near(schools, pos, 2))
            if school:
                stats["by school"] += 1
            if pos != p:
                stats["signal shifted"] += 1
            heads[tile(u, v)].append([u, v, heading, kind, no, school])
            counts[("signal", "ped", "timer", "beacon")[kind]] += 1
            place(u, v, 1.28)
            break

    # Fill gaps in verified Ride street, taxi and directional lettering.
    for group, x, z, yaw, code, no in sorted(
        sites[key], key=lambda row: (row[0], row[-1])
    ):
        p = sh.Point(x, z)
        if group == 2:
            if near(old_taxis, p, 7):
                continue
            k, size, desc, style = (
                64,
                2.94,
                {"TSTAND": "Taxi stand", "TSTOP": "Taxi stop", "TPD": "Taxi pick-up"}[
                    code
                ],
                0,
            )
        else:
            if near(old_names, p, 2.28) or too_close(x, z, 1.92):
                continue
            letter = (
                match(names, roads, p, yaw)
                if group == 3
                else direction(names, roads, p, yaw, code)
            )
            if not letter:
                continue
            neighbours = boards[brief(letter)]
            if any(math.hypot(x - a, z - b) < 7.4 for a, b in neighbours):
                continue
            k, size, desc, style = 63, 3.16, letter, int(code in (6003, 6004))
        for q in samples(p, foot, 4.36 if group == 2 else 2.12):
            if not clear(q, 0.18, 0.72) or too_close(q.x, q.y, 1.38):
                continue
            if group == 2:
                if not len(roads):
                    continue
                line = roads.geometries[roads.nearest(q)]
                tangent = axis(line, q)
                if tangent is None:
                    continue
                yaw = norm(tangent + math.pi * 0.5)
            else:
                if any(math.hypot(q.x - a, q.y - b) < 7.4 for a, b in neighbours):
                    continue
                axisx, axisz = math.cos(yaw) * 1.47, -math.sin(yaw) * 1.47
                span = sh.LineString(
                    [(q.x - axisx, q.y - axisz), (q.x + axisx, q.y + axisz)]
                )
                if near(walls, span, 0.14) or near(trees, span, 0.21):
                    continue
                neighbours.append((q.x, q.y))
            if q != p:
                stats["sign shifted"] += 1
            row = [k, q.x, q.y, round(yaw, 3), size, desc, style]
            place(q.x, q.y, 1.38)
            spot = sight(q.x, q.y, yaw)
            if spot:
                row.extend(spot)
                stats["usable view"] += 1
            points[tile(q.x, q.y)].append(row)
            counts["taxi" if k == 64 else "direction" if group == 4 else "street"] += 1
            if style:
                stats["heritage"] += 1
            break


def compress(body):
    return gzip.compress(
        json.dumps(
            body, ensure_ascii=False, sort_keys=True, separators=(",", ":")
        ).encode(),
        compresslevel=9,
        mtime=0,
    )


def export():
    p = root / "junctions.bin"
    body = dict(poles=heads, corners=points)
    if "--check" in sys.argv:
        assert json.loads(gzip.decompress(p.read_bytes())) == body
    elif "--dry" not in sys.argv:
        p.write_bytes(compress(body))
    print("Known street names", calibration)
    print("New records", counts, stats, len(compress(body)), "bytes")


only = next(
    (arg.split("=", 1)[1].split(",") for arg in sys.argv if arg.startswith("--only=")),
    [],
)
for j, key in enumerate(sorted(survey, key=lambda k: tuple(map(int, k.split("_"))))):
    if only and key not in only:
        continue
    if not (sites.get(key) or measured.get(key) or checks.get(key)):
        continue
    run(key)
    if j % 20 == 0:
        print(j, key, counts, stats, flush=True)
if only:
    print("Sample only", counts, stats, flush=True)
else:
    export()
