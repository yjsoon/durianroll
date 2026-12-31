"""Place a short, clear approach to each walking destination.

Reads destinations from arrivals.ts. Priority goes to a surveyed footpath.
Otherwise choose a dry verge close to the destination. Reject traffic lanes,
buildings, trees, poles and reservoirs. This controls where small durians land
and where grouped picnic or takeaway props go. Coordinates are world metres.
"""

from pathlib import Path
import math, json, gzip, sys
from functools import lru_cache
from shapely import LineString, Point, Polygon, box, STRtree, prepare, make_valid

root = Path(__file__).parent
source = json.load(sys.stdin)


def read(name):
    p = root / (name + ".bin")
    return json.loads(gzip.decompress(p.read_bytes())) if p.exists() else {}


def pts(p):
    return list(zip(p[::2], p[1::2]))


def poly(p, holes=()):
    a = Polygon(pts(p), [pts(h) for h in holes])
    return a if a.is_valid else make_valid(a)


base = read("overview")
land = [poly(p) for p in base["land"]]
for g in land:
    prepare(g)
fixed = [poly(p) for p in base["water"] + source["fixed"]]
for name, x, z, r in source["landmarks"]:
    if r > 0:
        fixed.append(Point(x, z).buffer(r + 1))
for name, w, ow, line, _ in read("life")["roads"]:
    fixed.append(LineString(pts(line)).buffer(w * 0.5 + 0.12, quad_segs=2))
hard = STRtree(fixed)


@lru_cache(10)
def tile(i, j):
    key = str(i) + "_" + str(j)
    raw = read(key)
    survey = read("streets/" + key)
    shapes = [poly(p) for _, _, _, p, _ in raw.get("b", ())]
    shapes.extend(poly(d[0], d[1:]) for d in survey.get("rd", ()))
    for width, _, p in raw.get("r", ()):
        if width >= 2.9:
            shapes.append(LineString(pts(p)).buffer(width * 0.5, quad_segs=2))
    for p in (*raw.get("l", ()), *raw.get("t", ()), *survey.get("bollard", ())):
        shapes.append(Point(p[0], p[1]))
    for p in survey.get("rail", ()):
        shapes.append(LineString(pts(p)))
    for p in survey.get("shelter", ()):
        if p:
            shapes.append(poly(p))
    return STRtree(shapes), [LineString(pts(p)) for p in survey.get("foot", ())]


out = []


def choose(name, x, z, kind):
    target = Point(x, z)
    reach = 340 if kind != 2 else 220
    where = box(x - reach, z - reach, x + reach, z + reach)
    paths = []
    local = [hard.geometries[i] for i in hard.query(where)]
    for i in range(math.floor((x - reach) / 2048), math.floor((x + reach) / 2048) + 1):
        for j in range(
            math.floor((z - reach) / 2048), math.floor((z + reach) / 2048) + 1
        ):
            nearby, walk = tile(i, j)
            local.extend(nearby.geometries[n] for n in nearby.query(where))
            paths.extend(p for p in walk if p.intersects(where))
    index = STRtree(local)
    if kind == 3:
        # Inside the reserve there are no streets. Use the same NParks
        # centreline and precision as the playable path in forest.ts.
        paths = []
        i, j = math.floor(x / 2048), math.floor(z / 2048)
        for trail, _, _, *flat in read(f"forest/{i}_{j}")["paths"]:
            if trail == "Sime Track":
                paths.append(
                    LineString(
                        (i * 2048 + u * 0.1, j * 2048 + v * 0.1)
                        for u, v in pts(flat)
                    )
                )
    grounds = [p for p in land if p.intersects(where)]
    maybe = []

    def candidate(px, pz, dx, dz, bias):
        # Leave room behind the starting position for the camera.
        for sign in (-1, 1):
            a, b = dx * sign, dz * sign
            u, v = px - a * 3, pz - b * 3
            distance = math.hypot(x - u, z - v)
            if distance > reach - 12:
                continue
            angle = math.atan2(a, -b)
            score = distance + bias
            if kind in (1, 2, 3):
                aim = sights.get(name, (x, z))
                # Looking towards the attraction beats looking away from it.
                vx, vz = aim[0] - u, aim[1] - v
                score += (1 - (a * vx + b * vz) / max(0.1, math.hypot(vx, vz))) * (
                    24 if kind != 2 else 6
                )
            maybe.append((score, u, v, a, b, angle, bias))

    for path in paths:
        length = path.length
        if length < 8.2:
            continue
        for j in range(1 + int((length - 8.2) / 4)):
            f = 4.1 + 4 * j
            a, b = path.interpolate(f - 4.1), path.interpolate(f + 4.1)
            w = a.distance(b)
            if w < 7.9:
                continue
            candidate(
                (a.x + b.x) * 0.5,
                (a.y + b.y) * 0.5,
                (b.x - a.x) / w,
                (b.y - a.y) / w,
                0,
            )

    def best():
        for score, u, v, a, b, angle, bias in sorted(maybe):
            line = LineString([(u - a * 1.9, v - b * 1.9), (u + a * 7.5, v + b * 7.5)])
            if len(index.query(line, predicate="dwithin", distance=0.93)):
                continue
            if not any(p.contains(line) for p in grounds):
                continue
            if any(math.hypot(u - e[2], v - e[3]) < 16 for e in out):
                continue
            return [
                x,
                z,
                round(u, 3),
                round(v, 3),
                round(angle, 6),
                kind,
                int(bias == 0),
            ]

    result = best()
    if kind == 3:
        assert result and math.hypot(x - result[2], z - result[3]) < 45, name
    if not result or math.hypot(x - result[2], z - result[3]) > 110:
        # Parks, islands and pedestrian precincts with no nearby surveyed path.
        for r in range(0, 171, 4):
            n = max(5, round(r * 1.51))
            for j in range(n):
                t = j * math.tau / n
                candidate(
                    x + math.cos(t) * r,
                    z + math.sin(t) * r,
                    math.cos(t),
                    math.sin(t),
                    110,
                )
                candidate(
                    x + math.cos(t) * r,
                    z + math.sin(t) * r,
                    -math.sin(t),
                    math.cos(t),
                    110,
                )
        result = best()
    assert result, name
    print(
        name,
        "footpath" if result[-1] else "open",
        round(math.hypot(x - result[2], z - result[3])),
        flush=True,
    )
    out.append(result)


sights = {s: (lx, lz) for s, lx, lz, _ in source["landmarks"]}
for dest in source["destinations"]:
    choose(*dest)
print("Destinations", len(out), "surveyed footpaths", sum(p[-1] for p in out))
Path("src/arrivals.json").write_text(json.dumps(out, separators=(",", ":")) + "\n")
