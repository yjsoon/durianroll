"""Build the optional footpath, games court and car park tiles for Durian Roll.

python -B public/map/build_grounds.py FLY HDB_OUTLINES CARPARKS URA_LOTS PARKS BINS
See GROUNDS.txt for exact input names, sources and limits. Python 3.11+,
NumPy, Shapely 2.1+ and pyproj. The game does not need Python.
"""

import argparse
import csv
import gzip
import json
import math
import re
from collections import Counter, defaultdict
from pathlib import Path
from zlib import crc32

import numpy as np
import shapely as sh
from pyproj import Transformer
from shapely import ops

from stop_geometry import platform_gap, platforms

root = Path(__file__).resolve().parent
src = root.parents[1] / "src"
span = 2048
survey = set(json.loads((src / "street-files.json").read_text()))
counts = Counter()
tiles = defaultdict(lambda: defaultdict(list))
walk, patch, mark, lot, prop = "w", "p", "m", "l", "g"


def read(name):
    return json.loads(gzip.decompress((root / (name + ".bin")).read_bytes()))


def layer(name):
    return json.loads((src / (name + ".json")).read_bytes())


def raw(path):
    for f in json.loads(path.read_bytes())["features"]:
        if f.get("geometry"):
            g = f["geometry"]
            yield g["type"], g["coordinates"], f["properties"]


def pairs(p):
    return np.array(p, dtype=float).reshape(-1, 2)


def project(p):
    return (np.asarray(p)[..., :2] - [103.856, 1.285]) * [111291.6, -110574.6]


def clean(r):
    return r if r.is_valid else r.buffer(0)


def pieces(p):
    for part in sh.get_parts(p):
        if part.geom_type == "Polygon" and not part.is_empty:
            yield part


def angle(v):
    return math.atan2(-v[1], v[0])


def heading(h):
    return round(((h + math.pi) % (2 * math.pi) - math.pi) * 1000)


def frame(h):
    return np.array([[math.cos(h), -math.sin(h)], [math.sin(h), math.cos(h)]])


def unit(v):
    length = math.hypot(*v)
    return v / length if length > 1e-5 else np.array([1.0, 0.0])


def rect(center, h, l, w):
    return sh.Polygon(
        np.array([[-l, -w], [-l, w], [l, w], [l, -w]]) * 0.5 @ frame(h) + center
    )


def obb(p):
    a, b, c, _ = list(sh.get_coordinates(p.minimum_rotated_rectangle)[:4])
    u, v = b - a, c - b
    l, w = math.hypot(*u), math.hypot(*v)
    if l < w:
        l, w = w, l
        u = v
    return (a + c) / 2, angle(u), l, w


def tile(pt):
    return tuple(math.floor(x / span) for x in pt)


def name(key):
    return f"{key[0]}_{key[1]}"


def dm(key, p):
    return (
        np.rint((np.asarray(p) - np.multiply(key, span)) * 10)
        .astype(int)
        .flatten()
        .tolist()
    )


def record(group, pt, *fields):
    key = tile(pt)
    if name(key) in survey:
        tiles[key][group].append([*dm(key, pt), *fields])
        return True
    return False


def pave(p, kind, minimum=4):
    for g in pieces(p):
        if g.area < minimum:
            continue
        key = tile(g.centroid.coords[0])
        if name(key) not in survey:
            continue
        ring = dm(key, g.exterior.coords[:-1])
        if len(ring) < 6:
            continue
        tiles[key][patch].append(
            [
                kind,
                ring,
                *[
                    dm(key, t.coords[:-1])
                    for t in g.interiors
                    if sh.Polygon(t).area >= 2
                ],
            ]
        )
        counts["slab " + str(kind)] += 1


def path(line, kind, width):
    if len(line) < 2:
        return
    key = tile((line[0] + line[-1]) * 0.5)
    if name(key) not in survey:
        return
    tiles[key][walk].append([kind, round(10 * width), *dm(key, line)])
    counts["path " + str(kind)] += 1


def digest(tag):
    return crc32(str(tag).encode())


def paths(raw_dir):
    shapes = {}
    complete = set()
    roof = set()
    points = []
    for stem in sorted(json.loads((raw_dir / "estate" / "index.json").read_text())):
        i, j = map(int, stem.split("_"))
        off = np.array([i, j]) * 512
        d = json.loads((raw_dir / "estate" / (stem + ".json")).read_bytes())
        roof.update(d.get("c", ()))
        for code, *ring in d.get("a", ()):
            if code not in complete:
                complete.add(code)
                shapes[code] = [None, sh.Polygon(pairs(ring) / 10 + off), ""]
        for k, x, z, h in np.asarray(d.get("p", []), int).reshape(-1, 4):
            points.append((int(k), np.array([x, z]) / 10 + off, int(h)))
        for width, *line in d.get("w", ()):
            path(pairs(line) / 10 + off, 2, width * 0.2)
    for f in sorted((raw_dir / "t").glob("*.gz")):
        data = json.loads(gzip.decompress(f.read_bytes()))
        off = np.array([data["i"], data["j"]]) * 512
        for row in data.get("r", ()):
            k = row["k"]
            if k not in ("cycleway", "footway", "path") or any(
                row.get(c) for c in ("br", "tn", "ly", "y")
            ):
                continue
            pts = pairs(row["p"]) / 10 + off
            if len(pts) < 2:
                continue
            if len(pts) > 3:
                pts = sh.get_coordinates(sh.LineString(pts).simplify(0.14))
            path(pts, 1 if k == "cycleway" else 0, max(0.9, min(row["w"], 3)))
        for row in data.get("a", ()):
            code = row["id"]
            k = row["k"]
            if (
                k not in ("playground", "fitness_station", "pitch")
                or code in roof
                or len(row["p"]) < 6
            ):
                continue
            sport = row.get("sport", "").lower().split(";")[0]
            if code in complete:
                shapes[code][0] = k
                shapes[code][2] = sport
                continue
            p = sh.Polygon(pairs(row["p"]) / 10 + off)
            if code not in shapes or shapes[code][1].area < p.area:
                shapes[code] = [k, p, sport]
    return points, shapes


def parking_areas(geo, csvfile):
    lines = []
    for kind, p, _ in raw(geo):
        for coords in ([p] if kind == "LineString" else p):
            if len(coords) >= 2:
                lines.append(sh.LineString(project(coords)))
    ps = sh.get_parts(sh.polygonize(lines))
    ps = ps[sh.area(ps) > 60]
    with csvfile.open(encoding="utf-8-sig") as f:
        rows = [r for r in csv.DictReader(f) if r["x_coord"] and r["y_coord"]]
    tr = Transformer.from_crs(3414, 4326, always_xy=True)
    x, y = np.array([[p["x_coord"], p["y_coord"]] for p in rows], float).T
    xy = project(np.column_stack(tr.transform(x, y)))
    points = sh.points(xy)
    tree = sh.STRtree(ps)
    by_id = defaultdict(list)
    for i, pt in enumerate(points):
        best = tree.nearest(pt)
        if best is None or pt.distance(ps[best]) > 14:
            continue
        by_id[best].append(i)
    sites = []
    for ix, ids in sorted(by_id.items()):
        g = max(pieces(clean(ps[ix].simplify(0.18))), key=lambda part: part.area)
        for i in ids:
            row = rows[i]
            k = row["car_park_type"]
            if k not in ("SURFACE CAR PARK", "MULTI-STOREY CAR PARK"):
                continue
            sites.append((k == "SURFACE CAR PARK", g, row, xy[i]))
    return sites


def corridor(c, h, b, e):
    s, t = math.sin(h), -math.cos(h)
    return sh.LineString([(c[0] + s * u, c[1] + t * u) for u in (b, e)])


def reservations():
    # Actual collision sources and the approach corridors used by the travel UI.
    net = read("life")
    extra = read("junctions")
    spaces = [sh.box(-2643, -38, -2518, 84), sh.Point(-186, -5196).buffer(13)]
    for data in (read("corners"), extra["corners"]):
        for rows in data.values():
            for r in rows:
                k, x, z, h, s = r[:5]
                spaces.append(
                    sh.Point(x, z).buffer(0.72 if k == 63 else 0.56, quad_segs=3)
                )
                if k in (63, 64) and len(r) > 7:
                    spaces.append(sh.Point(r[7:9]).buffer(0.96, quad_segs=3))
    for poles in (layer("wayfinding")["lights"], extra["poles"]):
        spaces.extend(
            sh.Point(x, z) for records in poles.values() for x, z, *_ in records
        )
    for _, _, x, z, h, *_ in layer("arrivals"):
        spaces.append(corridor([x, z], h, -2.7, 8.4).buffer(1.3, quad_segs=3))
    for _, x, z, h, w, *_ in read("shops"):
        spaces.append(rect([x, z], h, w + 0.6, 2.4))
    for a in layer("mrt")["gates"]:
        spaces.append(sh.Point(a[2] / 10, a[3] / 10).buffer(4.1, quad_segs=4))
    for x, z, h, _ in net["views"].values():
        spaces.append(corridor([x, z], h, -4.6, 1.5).buffer(0.97, quad_segs=3))
    stops = {p[2]: p for p in net["stops"]}
    for h in platforms(net):
        gap = platform_gap(h, stops[h.code])
        spaces.append(h.rect(-6.4, 6.42, 1.17, gap + 1.6))
    for *_, tree, at in layer("heritage"):
        if tree:
            spaces.append(sh.LineString([tree, at]).buffer(1.82, quad_segs=3))
    for _, _, x, z, h, w, piers, _ in layer("wayfinding")["bridges"]:
        spaces.extend(sh.Point(p).buffer(0.58, quad_segs=3) for p in piers)
    for _, _, _, _, _, _, x, z, bx, bz, h, *depth in read("housing"):
        a = np.array([x, z])
        b = np.array([bx, bz])
        p = unit(b - a)
        # A short paved apron leads to the illustrated entrance. Keep clear
        # space through both mouths of an open deck and behind the camera.
        path(np.array([a - p * 0.8, b + p * 0.9]), 3, 2.26)
        spaces.append(sh.LineString([a, b + p * 2.3]).buffer(1.59, quad_segs=3))
        if depth:
            exit = a - p * depth[0]
            path(np.array([exit + p * 0.6, exit - p * 4.3]), 3, 2.14)
            spaces.append(sh.LineString([b, exit - p * 6]).buffer(2.13, quad_segs=3))
    return spaces, [
        sh.LineString(pairs(r)).buffer(0.5 * w + 0.41, quad_segs=3)
        for _, w, _, r, *_ in net["roads"]
    ]


def consider(group, geom, d):
    return bool(group.query(geom, predicate="dwithin", distance=d).size)


def index():
    # Index once, including across tile seams. The compiler can afford a
    # larger buffer than the phone. No runtime polygon clipping or snapping.
    blocks, roads = reservations()
    houses = []
    cars = []
    paths = []
    fixtures = []
    roadsides = []
    water = [clean(sh.Polygon(pairs(r))) for r in read("overview")["water"]]
    coast = [clean(sh.Polygon(pairs(r))) for r in read("overview")["land"]]
    for k in sorted(read("overview")["chunks"]):
        data = read(k)
        for h, style, _, p, i in data["b"]:
            houses.append(clean(sh.Polygon(pairs(p))))
        for w, n, p in data["r"]:
            if len(p) < 4:
                continue
            q = sh.LineString(pairs(p))
            if w >= 2.5:
                roadsides.append(q)
                cars.append(q.buffer(w * 0.48, quad_segs=2))
        for items in (data["l"], data.get("sign", ()), data.get("t", ())):
            if items:
                fixtures.extend(sh.points([[x, z] for x, z, *_ in items]))
        if k not in survey:
            continue
        detail = read("streets/" + k)
        for p, *holes in detail["rd"]:
            roads.append(clean(sh.Polygon(pairs(p), [pairs(h) for h in holes])))
        paths.extend(sh.LineString(pairs(p)) for p in detail["foot"] if len(p) >= 4)
        fixtures.extend(sh.LineString(pairs(p)) for p in detail["rail"] if len(p) >= 4)
        fixtures.extend(sh.Polygon(pairs(p)) for p in detail["shelter"] if len(p) >= 6)
        if detail["bollard"]:
            fixtures.extend(sh.points([[x, z] for x, z, *_ in detail["bollard"]]))
    for key, bag in read("greenery").items():
        a, b = map(int, key.split("_"))
        if bag:
            fixtures.extend(
                sh.points(
                    [[a * 256 + x, b * 256 + z] for x, z in zip(bag[::5], bag[1::5])]
                )
            )
    return tuple(
        sh.STRtree(g)
        for g in (blocks, roads, houses, cars, paths, fixtures, roadsides, water, coast)
    )


class Grounds:
    def __init__(self, trees):
        (
            self.booked,
            self.traffic,
            self.buildings,
            self.streets,
            self.foot,
            self.fixed,
            self.roads,
            self.water,
            self.land,
        ) = trees
        self.bins = defaultdict(list)
        self.centres = defaultdict(list)
        self.bays = defaultdict(list)
        self.fields = sh.STRtree([])
        self.tracks = sh.STRtree([])
        self.parking = sh.STRtree([])

    def safe(self, g, extra=0.25, public=True):
        return not (
            consider(self.booked, g, extra)
            or consider(self.traffic, g, extra)
            or consider(self.streets, g, 0.1)
            or consider(self.fixed, g, 0.41)
            or consider(self.buildings, g, extra)
            or consider(self.foot, g, 0.94)
            or consider(self.water, g, 0.4)
            or (public and consider(self.tracks, g, 0.93))
            or (public and consider(self.parking, g, 0.24))
            or not consider(self.land, g, 0)
        )

    def occupied(self, bins, mid, g, add=False):
        # Outer extent is at most one large car, here and for static items.
        i, j = (int(x // 12) for x in mid)
        for a in range(i - 1, i + 2):
            for b in range(j - 1, j + 2):
                if any(t.distance(g) < 0.145 for t in bins.get((a, b), ())):
                    return True
        if add:
            bins[i, j].append(g)
        return False

    def place(self, k, mid, h=0, extras=(), public=True, field=False):
        mid = np.round(mid, 1)
        l, w = footprint[k]
        g = rect(mid, h, l + 0.12, w + 0.12)
        if self.occupied(self.bins, mid, g) or not self.safe(g, 0.21, public):
            return False
        if not field and consider(self.fields, g, 0.1):
            return False
        if not record(prop, mid, k, heading(h), *extras):
            return False
        self.occupied(self.bins, mid, g, True)
        self.centres[k].append(mid)
        counts["prop " + str(k)] += 1
        return True

    def snap(self, k, x, h=0, moves=(0, 1.4, 2.8), extras=(), public=True):
        # Try the original point first. Search the two sides of a lawn or
        # forecourt in an expanding fan, never across the neighbourhood.
        for dist in moves:
            n = 1 if not dist else 10 if dist <= 4 else 16
            for i in range(n):
                d = h + i * math.tau / n
                at = x + dist * np.array([math.sin(d), math.cos(d)])
                if self.place(k, at, h, extras, public):
                    return dist
        return None


# Envelope of each normalised model, in metres, including projecting handles.
footprint = {
    9: (0.6, 0.3),
    11: (0.7, 0.52),
    13: (1.77, 0.62),
    15: (4.5, 1.84),
    16: (3.95, 1.7),
    32: (1.11, 0.86),
    33: (2.72, 0.82),
    46: (0.55, 0.55),
    49: (1.05, 1.05),
    53: (1.83, 0.62),
    54: (4.58, 1.79),
    55: (4.69, 1.8),
    56: (4.33, 1.79),
    57: (4.77, 1.83),
    67: (0.56, 0.56),
    70: (0.55, 0.59),
    71: (1.38, 0.82),
    72: (3.3, 1.13),
    73: (2.04, 1.38),
    74: (2.55, 1.7),
    75: (1.86, 1.7),
    76: (1.32, 0.38),
    77: (1.39, 0.32),
    78: (0.245, 0.245),
    79: (0.068, 0.068),
    80: (1.4, 0.78),
    81: (3.66, 3.66),
    82: (0.21, 0.21),
    83: (0.38, 0.38),
}


footprint.update({84: (7.32, 1.56), 85: (12.8, 0.18), 86: (6.12, 0.17)})
# Dimensions in metres. The long axis points along the local x coordinate.
game_size = {
    "basketball": (0, 28, 15),
    "tennis": (1, 23.77, 10.97),
    "badminton": (2, 13.4, 6.1),
    "soccer": (3, 105, 68),
    "futsal": (4, 38, 19),
    "netball": (5, 30.5, 15.25),
    "pickleball": (6, 13.4, 6.1),
    "sepak_takraw": (2, 13.4, 6.1),
    "volleyball": (7, 18, 9),
}


def play_areas(site, shapes):
    fields = []
    centroids = defaultdict(list)
    for code, (k, p, sport) in sorted(
        shapes.items(), key=lambda v: (v[1][2] == "", v[0])
    ):
        if not k:
            continue
        g = max(pieces(clean(p)), key=lambda q: q.area, default=None)
        if g is None or not 17 < g.area < 36000:
            continue
        center = g.centroid
        if name(tile(center.coords[0])) not in survey:
            continue
        if consider(site.buildings, center, 0.35) or consider(site.water, center, 0):
            continue
        if center.distance(sh.Point(-186, -5196)) < 14:
            continue
        g = g.simplify(0.127)
        overlap = site.buildings.geometries[
            site.buildings.query(g, predicate="intersects")
        ]
        if len(overlap) and sum(sh.area(sh.intersection(g, overlap))) > g.area * 0.126:
            continue
        fields.append(g)
        centroids[k].append(center)
        c, h, l, w = obb(g)
        if not g.contains(sh.Point(c)):
            c = np.array(g.representative_point().coords[0])
        seed = digest(code)

        def place(t, x, z, r=0):
            pos = c + np.array([x, z]) @ frame(h)
            if not g.contains(sh.Point(pos)):
                return False
            return site.place(t, pos, h + r, field=True)

        if k == "playground" or k == "fitness_station":
            play = k == "playground"
            pave(g, 1 if play else 2)
            if min(l, w) > 3.9:
                record(
                    mark,
                    c,
                    8 if play else 9,
                    heading(h),
                    round(10 * l),
                    round(10 * w),
                    seed % 5,
                )
            for t, x, z, a in (
                [(72, -0.14 * l, 0, 0), (80, 0.24 * l, 0.12 * w, -0.8)]
                if play
                else [(73, -0.16 * l, 0, 0), (73, 0.17 * l, 0.14 * w, math.pi)]
            ):
                if g.area > 21 and w > 2.1 and (l > 6.1 or x < 0):
                    place(t, x, z, a)
            if l > 8 and w > 5:
                place(53, l * 0.21, -w * 0.35, 0)
            if l > 8 and play:
                place(82, l * 0.06, w * 0.24)
            continue
        # Keep a plain multipurpose surface when the sport is not known.
        mode = game_size.get(sport)
        if sport == "soccer" and l < 55:
            mode = game_size["futsal"]
        grass = mode and mode[0] == 3 or sport in ("cricket", "rugby", "baseball")
        pave(g, 3 if grass else (4 if mode and mode[0] == 1 else 5))
        if not mode or g.area / (l * w) < 0.73:
            continue
        i, L, W = mode
        # Divide a bank of parallel courts rather than stretching one
        # tennis court across the entire complex.
        n = 1
        if i in (1, 2, 6):
            n = max(1, min(6, int(w / (W * 1.17))))
            if abs(l - L) / L > 1.08 and w > L * 0.9:
                h += math.pi * 0.5
                l, w = w, l
                n = max(1, min(6, int(w / (W * 1.17))))
        scale = min(1.0 if not grass else 1.07, (l - 0.49) / L, (w / n - 0.4) / W)
        if scale < (0.55 if grass or i == 4 else 0.69):
            continue
        centre = c.copy()
        for j in range(n):
            c = centre + frame(h)[1] * w * ((j + 0.5) / n - 0.5)
            field_l, field_w = round(scale * L, 1), round(scale * W, 1)
            if not g.buffer(0.18, quad_segs=1).covers(rect(c, h, field_l, field_w)):
                continue
            record(
                mark,
                c,
                i,
                heading(h),
                round(field_l * 10),
                round(field_w * 10),
                seed % 5,
            )
            counts["mark " + str(i)] += 1
            if i == 0:
                for sign in (-1, 1):
                    # Rims face the centre line. Leave the baseline playable.
                    place(75, sign * (field_l / 2 - 0.61), 0, -sign * math.pi / 2)
                place(78, -field_l * 0.2, -0.25)
                place(78, field_l * 0.33, field_w * 0.28, 0.45)
            elif i == 3 or i == 4:
                if i == 3:
                    for sign in (-1, 1):
                        place(84, sign * (field_l / 2 - 0.47), 0, -sign * math.pi / 2)
                place(82, -field_l * 0.18, 0.68)
                place(82, field_l * 0.37, -1.1)
            elif i in (1, 2, 6):
                if w / n > (12.9 if i == 1 else 6.18):
                    place(85 if i == 1 else 86, 0, 0, math.pi / 2)
                if i == 2:
                    place(79, -field_l * 0.21, 0.23)
                    place(79, field_l * 0.27, -field_w * 0.17)
                    place(83, -field_l * 0.4, field_w * 0.31, -0.62)
    site.fields = sh.STRtree(fields)
    return {k: sh.STRtree(v) for k, v in centroids.items()}


def park_items(site, points, parks, refs):
    sources = {
        "PLAYGROUND": 6,
        "FITNESS AREA": 7,
        "BBQ PIT": 5,
        "DRINKING FOUNTAIN": 9,
        "SHELTER": 3,
        "MAPBOARD": 11,
    }
    ids = {0: 53, 1: 67, 2: 33, 3: 81, 4: 74, 5: 71, 6: 72, 7: 73, 8: 32, 9: 70, 11: 77}
    official = []
    for t, coords, info in raw(parks):
        if t == "Point" and info["CLASS"] in sources:
            official.append((sources[info["CLASS"]], project(coords), -1))
    seen = defaultdict(list)
    for source, rows in [("NParks", official), ("estate", points)]:
        for k, p, a in rows:
            if k not in ids or name(tile(p)) not in survey:
                continue
            i = ids[k]
            pt = sh.Point(p)
            ref = "playground" if k == 6 else "fitness_station" if k == 7 else None
            if ref and ref in refs and consider(refs[ref], pt, 16):
                continue
            box = np.floor_divide(p, 20).astype(int)
            u, v = box
            near = any(
                math.dist(q, p) < (12 if ref else 6 if k in (3, 5, 9, 11) else 1.25)
                for x in range(u - 1, u + 2)
                for z in range(v - 1, v + 2)
                for q in seen[k, x, z]
            )
            if near:
                continue
            if a >= 0:
                h = math.pi - math.radians(a)
            else:
                tree = site.tracks if consider(site.tracks, pt, 13) else site.foot
                q = ops.nearest_points(pt, tree.geometries[tree.nearest(pt)])[1]
                h = math.atan2(q.x - pt.x, q.y - pt.y)
            d = site.snap(
                i,
                p,
                h,
                (0, 1.43, 2.48, 3.93) if source == "NParks" or ref else (0, 1.46),
            )
            if d is None:
                continue
            seen[k, u, v].append(p)
            counts[source + " " + str(i)] += 1
            if ref:
                mid = site.centres[i][-1]
                pad = rect(mid, h, 4.8, 3.45)
                if not consider(site.buildings, pad, 0.1) and not consider(
                    site.traffic, pad, 0.1
                ):
                    pave(pad, 1 if k == 6 else 2)
            if k == 5:
                site.place(74, p + frame(h)[0] * 2.62, h)
            if k == 2:
                site.place(13, p + frame(h)[1] * 1.62, h + 0.24)


def recycle(site, bins):
    # NEA often gives a postcode point at the middle of a block.
    # Prefer the original point outside, otherwise try short offsets
    # at the corresponding block wall. Do not move across a road.
    pattern = re.compile(r"<th>([^<]*)</th>\s*<td>([^<]*)")
    homes = {r[3]: r for r in read("housing") if r[3]}
    used = set()
    for t, coords, props in raw(bins):
        if t != "Point":
            continue
        p = project(coords)
        tags = dict(pattern.findall(props["Description"]))
        code = tags.get("ADDRESSPOSTALCODE")
        if not code or code not in homes or code in used:
            continue
        i, _, _, _, _, _, x, z, bx, bz, h, *_ = homes[code]
        point = sh.Point(p)
        if math.dist(p, (x, z)) > 92:
            continue
        parked = False
        if not consider(site.buildings, point, 0.51):
            d = site.snap(32, p, h, (0, 1.56))
            if d is not None:
                parked = True
                counts["bin near point"] += 1
        if not parked:
            wall = np.array([x, z])
            # The signed entrance view gives a measured wall direction.
            # Keep the two sides of the entrance distinct across runs.
            for offset in (3.87, 5.34, 7.2, 9.4):
                for sign in (-1, 1):
                    at = wall + np.array([sign * offset, 1.99]) @ frame(h)
                    if (
                        not consider(site.buildings, sh.Point(at), 3.12)
                        or math.dist(at, p) > 48
                    ):
                        continue
                    if site.place(32, at, h):
                        parked = True
                        counts["bin at matching block"] += 1
                        break
                if parked:
                    break
        if parked:
            used.add(code)
            center = site.centres[32][-1]
            path(
                np.array([center - frame(h)[0] * 0.72, center + frame(h)[0] * 0.72]),
                4,
                1.45,
            )
    print("Recycling bins", len(used), flush=True)


def park_car(site, mid, h, width, seed, style):
    if width < 2.16 or seed % 10 > 2:
        return
    # Park more sparsely in a large compound, with a lane left between
    # rows. Quieter days and occupancy are a visual choice, not live data.
    k = (54, 56, 16, 55, 54, 57, 16, 56, 15)[(seed // 10) % 9]
    yaw = h if seed % 4 else h + math.pi
    if site.place(k, mid, yaw, public=False):
        counts["occupied " + style] += 1


def authority_lots(site, ura):
    for k, r, info in raw(ura):
        vehicle = info["TYPE"]
        if k != "Polygon":
            continue
        p = sh.Polygon(project(r[0]))
        if p.area < 1:
            continue
        c, h, l, w = obb(p)
        if name(tile(c)) not in survey:
            continue
        if not (1 < l <= 21 and 0.6 < w < 5 and l * w * 0.87 < p.area):
            continue
        if (
            consider(site.booked, p, 0.04)
            or consider(site.buildings, p, 0.04)
            or consider(site.traffic, p, 0.04)
        ):
            continue
        if consider(site.streets, p.centroid, 0.32):
            continue
        if site.occupied(site.bays, c, rect(c, h, l - 0.3, w - 0.32), True):
            continue
        # Store the centre, orientation and measured dimensions. Bays can
        # then share the same asphalt and paint generator as HDB parking.
        record(lot, c, heading(h), round(l * 10), round(w * 10), 0)
        counts["URA " + vehicle] += 1
        if vehicle == "Car Lots" and l > 4.64:
            park_car(site, c, h, w, info["OBJECTID_1"], "URA")


def surface_bays(site, parking):
    seen = []
    for ground, p, info, xy in parking:
        if not ground:
            continue
        if any(t.equals_exact(p, 0.03) for t in seen[-7:]):
            continue
        seen.append(p)
        houses = site.buildings.geometries[
            site.buildings.query(p, predicate="intersects")
        ]
        if houses.size:
            p = sh.difference(p, sh.union_all(houses), grid_size=0.01)
        p = clean(p)
        if p.is_empty:
            continue
        p = clean(p.simplify(0.28))
        pave(p, 6, 17)
        # Surface bays face a local aisle. Work from the long segments
        # of the outline. Skip corners, access roads and walking paths.
        for island in pieces(p):
            if island.area < 80:
                continue
            boundary = island.simplify(0.44).exterior
            coords = sh.get_coordinates(boundary)
            sign = 1 if boundary.is_ccw else -1
            for i, (start, end) in enumerate(zip(coords, coords[1:])):
                a = end - start
                length = math.hypot(*a)
                if length < 7.95:
                    continue
                side = a / length
                normal = sign * np.array([-side[1], side[0]])
                yaw = angle(normal)
                n = int((length - 0.4) / 2.54)
                pitch = min((length - 0.4) / max(1, n), 2.79)
                seed = digest([info["car_park_no"], i])
                for j in range(n):
                    at = (start + end) / 2 + side * pitch * (j + 0.5 - n * 0.5)
                    c = at + normal * 2.63
                    # Don't cover a street, and don't give a blind strip
                    # of turf a row of cars without a driveable approach.
                    if not consider(site.roads, sh.Point(at + normal * 7.28), 4.68):
                        continue
                    zone = rect(c, yaw, 4.71, pitch - 0.3)
                    if not island.covers(zone):
                        continue
                    if not site.safe(zone, 0.02, False) or consider(
                        site.tracks, zone, 0.36
                    ):
                        continue
                    if site.occupied(site.bays, c, zone, True):
                        continue
                    count = (seed + j * 37) & 65535
                    if record(
                        lot,
                        c,
                        heading(yaw),
                        50,
                        round(10 * (pitch - 0.13)),
                        1 + int(seed % 5 == 0),
                    ):
                        counts["HDB bay"] += 1
                        park_car(site, c, yaw, pitch, count, "HDB")
    site.parking = sh.STRtree(seen)


def board(site, parking):
    for ground, p, info, c in parking:
        row = info["car_park_no"].strip()
        if not re.fullmatch(r"[A-Z\d]+", row):
            continue
        # Select an edge near the published centre or the nearest aisle.
        # A code belongs to a whole parking facility, not an entrance.
        choices = []
        for t in np.arange(0, p.exterior.length, 4):
            at = p.exterior.interpolate(t)
            cost = at.distance(sh.Point(c))
            if cost > 105:
                continue
            aid = site.roads.nearest(at)
            road = site.roads.geometries[aid]
            near = ops.nearest_points(road, at)[0]
            d = near.distance(at)
            if d < 1.54 or d > 17:
                continue
            choice = cost * 0.4 + abs(4.8 - d)
            h = math.atan2(near.x - at.x, near.y - at.y)
            choices.append((choice, t, h))
        for _, t, h in sorted(choices)[:19]:
            pos = np.array(p.exterior.interpolate(t).coords[0])
            if site.snap(76, pos, h, (0, 1.6, 3.25), (row,), False) is not None:
                counts["sign " + ("surface" if ground else "multi")] += 1
                break


def tracks(site):
    return sh.STRtree(
        [
            sh.LineString(pairs(p) / 10 + np.multiply(key, span))
            for key, t in tiles.items()
            for _, _, *p in t.get(walk, ())
            if len(p) >= 4
        ]
    )


def join_paths(site):
    """Bridge a short unmapped gap between the end of an apron and a
    surveyed footpath. Do not cross a building, canal or through road."""
    paths = []
    for _, _, _, _, _, _, x, z, bx, bz, h, *depth in read("housing"):
        a, b = np.array([x, z]), np.array([bx, bz])
        v = unit(b - a)
        ends = [(a, b + 0.9 * v)]
        if depth:
            ends.append((a - depth[0] * v, a - (depth[0] + 4.3) * v))
        for first, end in ends:
            q = sh.Point(end)
            along = unit(end - first)
            choices = []
            for tree, weight, radius in [
                (site.foot, 0, 19),
                (site.tracks, 0, 21),
                (site.roads, 4, 14),
            ]:
                for k in tree.query(q, predicate="dwithin", distance=radius):
                    g = tree.geometries[k]
                    target = ops.nearest_points(g, q)[0]
                    d = target.distance(q)
                    clip = np.array(target.coords[0])
                    front = np.dot(unit(clip - end), along)
                    if d > 1.18 and front < -0.36:
                        continue
                    cost = d + weight + 1.83 * (1 - front)
                    choices.append((cost, k, d, clip))
            for cost, k, d, clip in sorted(choices, key=lambda t: t[0])[:8]:
                if d < 1.18:
                    break
                g = sh.LineString([end, clip])
                if consider(site.buildings, g, 0.91) or consider(site.water, g, 0.9):
                    continue
                if (
                    consider(site.traffic, g, 0.28)
                    and d > 4
                    and consider(site.traffic, sh.Point((clip + end) * 0.5), 0.4)
                ):
                    continue
                paths.append(np.array([end, clip]))
                break
    for pts in paths:
        path(pts, 5, 2.02)


def infield(site, parking):
    """Fit a second set of lots beside long internal service aisles. A
    frequent pattern is a pair of back-to-back rows between parallel roads.
    Keep the aisle and the sight triangle around each turn clear."""
    seen = set()
    for ground, p, info, xy in parking:
        if not ground or id(p) in seen or p.area < 690:
            continue
        seen.add(id(p))
        sh.prepare(p)
        for ix in sorted(site.roads.query(p, predicate="intersects")):
            way = site.roads.geometries[ix]
            if way.length < 14:
                continue
            for dist in np.arange(4.7, way.length - 4, 2.62):
                head = way.interpolate(dist)
                if not p.contains(head):
                    continue
                low = np.array(way.interpolate(dist - 2.4).coords[0])
                high = np.array(way.interpolate(dist + 2.4).coords[0])
                tangent = unit(high - low)
                if math.dist(low, high) < 4.68:
                    continue
                for sign in (-1, 1):
                    n = np.array([-tangent[1], tangent[0]]) * sign
                    h = angle(-n)
                    seed = digest((info["car_park_no"], int(ix), sign))
                    for offset in (5.22, 6.27):
                        mid = np.array(head.coords[0]) + n * offset
                        zone = rect(mid, h, 4.88, 2.32)
                        if not p.covers(zone):
                            continue
                        if site.occupied(site.bays, mid, zone):
                            break
                        if not site.safe(zone, 0.07, False) or consider(
                            site.tracks, zone, 0.4
                        ):
                            continue
                        if site.occupied(site.bays, mid, zone, True):
                            break
                        if record(lot, mid, heading(h), 50, 25, 1 + int(seed % 5 == 0)):
                            counts["internal bay"] += 1
                            park_car(
                                site,
                                mid,
                                h,
                                2.62,
                                (seed + 37 * round(dist / 2.62)) & 65535,
                                "HDB",
                            )
                        break


def neighbourhood_canopy(site, raw_dir):
    # Within one block of an HDB, restore a selection of tree samples
    # including the supplementary planting in Fly Around SG's verge.py.
    # Measured or inferred canopy peaks have priority over that planting.
    homes = sh.STRtree(sh.points([t[6:8] for t in read("housing")]))
    groups = []
    for f in sorted((raw_dir / "t").glob("*.gz")):
        i, j = map(int, f.stem.split("_"))
        if not consider(
            homes, sh.box(i * 512, j * 512, i * 512 + 512, j * 512 + 512), 92
        ):
            continue
        data = json.loads(gzip.decompress(f.read_bytes()))
        rows = np.asarray(data.get("t", ()), int).reshape(-1, 5)
        if not len(rows):
            continue
        rows = rows[rows[:, 2] >= 45]
        rows[:, 0] += i * 5120
        rows[:, 1] += j * 5120
        rows[:, :3] = np.rint(rows[:, :3] / 10)
        groups.append(rows)
    rows = np.concatenate(groups)
    pts = sh.points(rows[:, :2])
    where = np.zeros(len(pts), bool)
    # Query by position instead of testing every combination of road and tree.
    where[homes.query(pts, predicate="dwithin", distance=78)[0]] = True
    rows = rows[where]
    pts = pts[where]
    taken = sh.STRtree([r for boxes in site.bins.values() for r in boxes])
    for tr, radius in [
        (site.buildings, 4.1),
        (site.streets, 1.84),
        (site.fixed, 3.72),
        (site.fields, 1.8),
        (site.traffic, 1.99),
        (taken, 1.28),
        (site.booked, 1.62),
        (site.parking, 0.35),
        (site.foot, 1.47),
        (site.tracks, 1.61),
        (site.water, 1.05),
    ]:
        mask = np.ones(len(pts), bool)
        mask[tr.query(pts, predicate="dwithin", distance=radius)[0]] = False
        rows = rows[mask]
        pts = pts[mask]
    # Keep the higher tree if several samples land on top of one another.
    cells = defaultdict(list)
    for t in np.argsort(-rows[:, 2], kind="stable"):
        x, z, h, r, k = map(int, rows[t])
        i = x // 10
        j = z // 10
        if any(
            (x - q) ** 2 + (z - w) ** 2 < 66
            for u in range(i - 1, i + 2)
            for v in range(j - 1, j + 2)
            for q, w in cells.get((u, v), ())
        ):
            continue
        if not consider(site.land, pts[t], 0):
            continue
        if record("t", [x, z], h, r, k):
            cells[i, j].append((x, z))
            counts["courtyard tree"] += 1


def residents(site):
    # Short, straight visits along a clear part of an estate footpath.
    # The game samples the animation from a clock so tile order doesn't
    # change the paths or the phase of a walker.
    avoid = sh.STRtree([r for boxes in site.bins.values() for r in boxes])
    patrols = []
    for key, t in list(tiles.items()):
        for kind, width, *p in t.get(walk, ()):
            if kind not in (0, 2, 3, 5) or width < 18:
                continue
            seed = digest(p)
            if seed % 10 > (5 if kind == 3 else 3):
                continue
            pts = pairs(p) / 10 + np.multiply(key, span)
            for a, b in zip(pts, pts[1:]):
                dist = math.dist(a, b)
                if dist < 7.52:
                    continue
                mid = (a + b) * 0.5
                v = unit(b - a)
                reach = min(10.63, dist * 0.5 - 0.74)
                n = np.array([-v[1], v[0]]) * (0.5 if seed % 2 else -0.5)
                if kind == 3:
                    mid += n * 1.64
                else:
                    mid += n * 0.46
                line = sh.LineString([mid - v * reach, mid + v * reach])
                if (
                    consider(site.buildings, line, 0.49)
                    or consider(site.streets, line, 0.31)
                    or consider(site.traffic, line, 0.42)
                    or consider(site.water, line, 0.32)
                ):
                    continue
                if (
                    consider(site.foot, line, 1.27)
                    or consider(site.fixed, line, 0.45)
                    or consider(avoid, line, 0.38)
                ):
                    continue
                if kind != 3 and consider(site.booked, line, 0.86):
                    continue
                patrols.append((mid, line, seed))
                break
    seen = defaultdict(list)
    for mid, line, seed in patrols:
        if site.occupied(seen, mid, line.buffer(1.03, quad_segs=1), True):
            continue
        key = tile(mid)
        if name(key) not in survey:
            continue
        tiles[key]["r"].append([*dm(key, line.coords), seed % 6, seed % 359])
        counts["resident"] += 1


def encode(output):
    return gzip.compress(
        json.dumps(
            output, separators=(",", ":"), sort_keys=True, ensure_ascii=False
        ).encode(),
        compresslevel=9,
        mtime=0,
    )


def build(args):
    print("Loading estates and open-air sports facilities", flush=True)
    points, shapes = paths(args.base / "public" / "island")
    parking = parking_areas(args.hdb, args.cars)
    print(
        "Loaded",
        len(points),
        "estate points,",
        len(shapes),
        "facilities,",
        len(parking),
        "car parks",
        flush=True,
    )
    site = Grounds(index())
    site.tracks = sh.STRtree(
        [
            sh.LineString(pairs(p) / 10 + np.multiply(key, span))
            for key, t in tiles.items()
            for k, _, *p in t.get(walk, ())
            if k < 3 and len(p) >= 4
        ]
    )
    join_paths(site)
    site.tracks = tracks(site)
    print("Indexed", len(site.tracks.geometries), "paths", flush=True)
    authority_lots(site, args.ura)
    print("URA", counts["URA Car Lots"], flush=True)
    surface_bays(site, parking)
    infield(site, parking)
    print("HDB", counts["HDB bay"], counts["internal bay"], flush=True)
    board(site, parking)
    print("Boards", counts["prop 76"], flush=True)
    refs = play_areas(site, shapes)
    print("Playing areas", len(site.fields.geometries), flush=True)
    park_items(site, points, args.parks, refs)
    print("Park equipment", sum(map(len, site.centres.values())), flush=True)
    recycle(site, args.bins)
    neighbourhood_canopy(site, args.base / "public" / "island")
    residents(site)
    print(dict(sorted(counts.items())), flush=True)

    def save(path, blob):
        if args.check:
            assert path.read_bytes() == blob, str(path) + " is out of date"
        else:
            path.write_bytes(blob)

    folder = root / "grounds"
    folder.mkdir(exist_ok=True)
    names = sorted(name(k) for k in tiles)
    save(
        src / "grounds.json", (json.dumps(names, separators=(",", ":")) + "\n").encode()
    )
    sizes = []
    for key, layer in sorted(tiles.items()):
        blob = encode(layer)
        save(folder / (name(key) + ".bin"), blob)
        sizes.append(len(blob))
    print(len(sizes), "files,", sum(sizes), "bytes, peak", max(sizes), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ["base", "hdb", "cars", "ura", "parks", "bins"]:
        parser.add_argument(arg, type=Path)
    parser.add_argument("--check", action="store_true")
    build(parser.parse_args())
