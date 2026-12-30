"""Restore covered roads, arcade piers and raised links on the game's local ground plane.

python -B public/map/build_passages.py /path/to/fly-around-sg
Shapely 2.1+. Run after building the base map and selecting void decks.
The Fly Around SG snapshot records road passages and building heights.
See PASSAGES.txt for the source, licence and inferred geometry.
"""

import gzip, json, math, sys
from pathlib import Path
from collections import Counter, defaultdict
import shapely as sh
from shapely.geometry.polygon import orient
import numpy as np
from build_map import CUSTOM

root = Path(__file__).parent
raw = Path(sys.argv[1]) / "public/island"


def read(name):
    return json.loads(gzip.decompress((root / (name + ".bin")).read_bytes()))


# Use the upper floor height relative to the street, not the source
# renderer’s height above sea level. Decks have an allowance for trim.
# On Victoria Street the glass link is 8 m tall above 14 m ground.
# Keep room under the trim for vehicles under the signed limits.
heights = {
    "w351305507": 5.1,
    "w49967805": 4.8,
    "w49967806": 2.95,
    "w54619697": 5.3,
    "w167472305": 4.8,
    "w44348658": 4.8,
    "w965287552": 4.8,
    "w54583929": 3.8,
    "w628774809": 3.8,
    "w104661172": 3.15,
    "w140087728": 4.8,
    "r9964358": 3.8,
}


# The ordering follows build_map.py. Check that every feature still
# agrees with the corresponding original footprint before exporting.
def source():
    for x, z, *_ in json.load((raw / "index.json").open())["tiles"]:
        for b in json.load(gzip.open(raw / "t" / f"{x}_{z}.gz")).get("b", []):
            if b.get("pr") or b["id"] in CUSTOM:
                continue
            yield x * 512, z * 512, b


def pieces(g):
    for p in sh.get_parts(g):
        if p.geom_type != "Polygon" or p.area < 0.09:
            continue
        if not p.interiors:
            yield p
            continue
        # Split a shell around enclosed service courts. Each resulting part
        # has a simple perimeter usable by the same signed distance routine
        # as all other street walls.
        hole = sh.Polygon(p.interiors[0]).representative_point()
        x, z, u, v = p.bounds
        if u - x > v - z:
            a = sh.box(x - 1, z - 1, hole.x, v + 1)
            b = sh.box(hole.x, z - 1, u + 1, v + 1)
        else:
            a = sh.box(x - 1, z - 1, u + 1, hole.y)
            b = sh.box(x - 1, hole.y, u + 1, v + 1)
        yield from pieces(p & a)
        yield from pieces(p & b)


def line(p):
    return sh.LineString(list(zip(p[::2], p[1::2])))


def ring(p):
    return sh.Polygon(list(zip(p[::2], p[1::2])))


def encode(p):
    return [
        int(round(n * 100))
        for point in orient(p, sign=-1).exterior.coords[:-1]
        for n in point
    ]


def roadmask(row):
    width, name, p = row
    # Keep the full carriageway and a narrow kerb margin. Extend an
    # approach to clear an oblique door even if its final node is inside.
    w = max(1.53, width * 0.5 + 0.32)
    return line(p).buffer(w, cap_style="square", join_style="mitre", mitre_limit=1.45)


def column(x, z, r):
    return sh.box(x - r, z - r, x + r, z + r)


def posts(shape, mask, shops):
    out = []
    outline = shape.exterior
    if shape.area < 5:
        return out
    # Posts at the outside edge keep the canopy above its mapped footprint.
    # Avoid the full road width, shop windows and closely spaced pairs.
    coords = list(outline.simplify(0.5).coords)
    pitch = max(8.5, outline.length / 26)
    r = 0.13 if shape.area < 105 else 0.21
    for (a, b), (c, d) in zip(coords, coords[1:]):
        steps = max(1, math.ceil(math.hypot(c - a, d - b) / pitch))
        for step in range(steps):
            x, z = a + (c - a) * step / steps, b + (d - b) * step / steps
            col = column(x, z, r)
            if mask is not None and col.distance(mask) < 0.44:
                continue
            if any(col.distance(o) < 3 for o in out):
                continue
            if any(col.distance(s) < 0.5 for s in shops):
                continue
            out.append(col)
    return out


def build():
    sky = read("sky")["sky"]
    game = [None] * len(sky)
    roads = []
    for key in sorted(read("overview")["chunks"]):
        t = read(key)
        for h, f, n, r, i in t["b"]:
            game[i] = ring(r)
        roads.extend(t["r"])
    plans = np.asarray(game)
    assert sh.is_valid(plans).all()
    lanes = np.asarray([line(row[2]) for row in roads])
    tree = sh.STRtree(lanes)
    b, r = tree.query(plans, predicate="intersects")
    lengths = sh.length(sh.intersection(lanes[r], plans[b]))
    hits = defaultdict(list)
    for i, j, d in zip(b, r, lengths):
        if d > 0.025:
            hits[int(i)].append((int(j), d))
    # Do not infer an entrance through an existing custom HDB floor.
    decks = {p[0] for p in read("housing") if len(p) > 11 and p[11]}
    shops = defaultdict(list)
    for i, x, z, yaw, width, *_ in read("shops"):
        u = math.cos(yaw) * width / 2
        v = -math.sin(yaw) * width / 2
        shops[i].append(sh.LineString([(x - u, z - v), (x + u, z + v)]))
    result = []
    for i, ((x, z, b), shape) in enumerate(zip(source(), plans, strict=True)):
        h = sky[i][4]
        assert abs(h - max(1, round(b["h"], 1))) < 0.051, b["id"]
        if i in decks:
            continue
        features = hits.get(i, [])
        minimum = b.get("m", 0)
        exact = b.get("passage")
        canopy = b.get("k") in ("roof", "shelter", "gazebo", "pavilion")
        if (
            not exact
            and minimum < 2.2
            and not canopy
            and sum(d for _, d in features) < 0.32
        ):
            continue
        if h < 2.5:
            continue
        p = sh.Point(x + b["p"][0] * 0.1, z + b["p"][1] * 0.1)
        assert (
            p.distance(shape) < 1
            or not sh.Polygon(
                [(x + a * 0.1, z + c * 0.1) for a, c in zip(b["p"][::2], b["p"][1::2])]
            ).is_valid
        ), b["id"]
        mouths = []
        if exact:
            # Keep the original sequence and the angle of each portal edge.
            for a, c in exact["mouths"]:
                mouths.append(
                    [
                        round((x + a[0] - sky[i][0]) * 100),
                        round((z + a[1] - sky[i][1]) * 100),
                        round((x + c[0] - sky[i][0]) * 100),
                        round((z + c[1] - sky[i][1]) * 100),
                    ]
                )
            kind = "glass" if "glassTop" in exact else "link"
            lower = heights[b["id"]]
            solids = [
                sh.Polygon([(x + a, z + c) for a, c in wall["poly"]])
                for wall in exact["lower"]
            ]
        else:
            # Nearby centre lines matter too, including both directions beside
            # load-bearing columns. A service lane can curve inside a building.
            indices = sorted(
                tree.query(shape, predicate="dwithin", distance=12).tolist()
            )
            if canopy or minimum >= 2.2:
                lower = min(minimum or min(h - 0.33, 4.7), h - 0.24)
                kind = "shelter" if canopy else "raised"
                if canopy:
                    mask = (
                        sh.union_all([roadmask(roads[j]) for j in indices])
                        if indices
                        else None
                    )
                    solids = posts(shape, mask, shops.get(i, []))
                else:
                    solids = []
            else:
                # Unknown heights are gameplay estimates. Open only where the
                # mapped road actually enters the footprint.
                through = any(roads[j][1] and roads[j][0] >= 5.4 for j, _ in features)
                tall = b["k"] in ("train_station", "construction")
                kind = "station" if tall and through else "arcade"
                lower = min(h - 0.4, 6.08 if tall else 5.05 if through else 3.88)
                indices = [j for j in indices if lanes[j].distance(shape) < 0.7]
                mask = sh.union_all([roadmask(roads[j]) for j in indices])
                foot = shape - mask
                # Keep courtyards open at street level. Tiny slivers from almost
                # coincident driveways yield zero-area triangles when quantised.
                for hole in b.get("H", []):
                    court = sh.Polygon(
                        [
                            (x + a * 0.1, z + c * 0.1)
                            for a, c in zip(hole[::2], hole[1::2])
                        ]
                    )
                    if court.is_valid and foot.intersects(court):
                        foot = foot - court
                solids = list(pieces(foot.simplify(0.057)))
                if not solids:
                    kind = "canopy"
                    solids = posts(shape, mask, shops.get(i, []))
        rows = []
        for poly in solids:
            data = encode(poly)
            if len(data) < 6:
                continue
            test = ring(data)
            if not test.is_valid:
                test = max(pieces(test.buffer(0)), key=lambda a: a.area, default=None)
                if not test:
                    continue
                data = [round(n) for q in test.exterior.coords[:-1] for n in q]
                if not ring(data).is_valid:
                    continue
            # Delta code in centimetres relative to the centre in sky.bin.
            # A 4-corner square post only needs its origin and side length.
            if kind in ("canopy", "shelter"):
                x0, z0, x1, z1 = test.bounds
                assert abs((x1 - x0) - (z1 - z0)) <= 2
                edge = round(((x1 - x0) + (z1 - z0)) / 2)
                rows.append(
                    [
                        round(x0) - sky[i][0] * 100,
                        round(z0) - sky[i][1] * 100,
                        edge,
                    ]
                )
            else:
                origin = [sky[i][0] * 100, sky[i][1] * 100]
                rows.append([a - b for a, b in zip(data, origin + data)])
        row = [i, round(lower * 100), kind, b["id"], rows]
        if mouths:
            row.append(mouths)
        result.append(row)
    assert sum(r[2] in ("link", "glass") for r in result) == len(heights)
    print(Counter(r[2] for r in result))
    raw_data = json.dumps(result, separators=(",", ":")).encode()
    bits = gzip.compress(raw_data, mtime=0)
    print(
        len(result),
        "buildings",
        sum(len(r[4]) for r in result),
        "parts",
        len(bits),
        "bytes",
    )
    (root / "passages.bin").write_bytes(bits)


if __name__ == "__main__":
    build()
