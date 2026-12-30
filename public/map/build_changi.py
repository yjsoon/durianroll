"""Build compact, oriented Changi geometry from a BBBike Singapore OSM extract.
Usage: python3 public/map/build_changi.py Singapore.osm.pbf
Requires osmium and Shapely 2. See CHANGI.txt for attribution.
"""

import collections, json, math, re, sys
from pathlib import Path
from shapely import Polygon, Point, LineString, make_valid, get_parts, unary_union
import osmium


class Airport(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.air = []

    def node(self, n):
        if (
            n.tags.get("aeroway") == "gate"
            and 103.965 < n.location.lon < 104.018
            and 1.31 < n.location.lat < 1.41
        ):
            self.air.append((n.id, dict(n.tags), [(n.location.lon, n.location.lat)]))

    def way(self, w):
        if "aeroway" not in w.tags and w.tags.get("railway") != "monorail":
            return
        n = w.nodes[0]
        if n.location.valid() and 103.965 < n.lon < 104.018 and 1.31 < n.lat < 1.41:
            self.air.append(
                (
                    w.id,
                    dict(w.tags),
                    [(n.lon, n.lat) for n in w.nodes if n.location.valid()],
                )
            )


def project(p):
    x = (p[0] - 103.856) * 111291.6 - 14893
    z = (1.285 - p[1]) * 110574.6 + 8314
    c, s = math.cos(math.radians(23)), math.sin(math.radians(23))
    return (round(x * c + z * s, 1), round(z * c - x * s, 1))


def pairs(p, short=True):
    return [[round(x), round(z)] if short else [round(x, 1), round(z, 1)] for x, z in p]


def process(raw):
    features = collections.defaultdict(list)
    for n, t, p in raw:
        points = list(map(project, p))
        if not points or points[0][0] > 3150 or points[0][1] > 3650:
            continue
        features[t.get("aeroway", "")].append(
            (t.get("ref", t.get("name", "")), points, t)
        )
    outlines = {}
    works = []
    for name, ps, _ in features["terminal"]:
        if not re.fullmatch("Changi Airport Terminal [1-5]", name):
            continue
        poly = make_valid(Polygon(ps))
        if name.endswith("5"):
            works.append(pairs(poly.exterior.coords[:-1]))
        else:
            outlines[int(name[-1])] = max(
                (g for g in get_parts(poly) if g.geom_type == "Polygon"),
                key=lambda g: g.area,
            )
    assert sorted(outlines.keys()) == [1, 2, 3, 4]
    terminals = []
    for n, q in sorted(outlines.items()):
        p = q.simplify(2.65, preserve_topology=True)
        l, t, r, b = q.bounds
        hull = list(q.convex_hull.exterior.coords)
        size = math.ceil(max(math.dist(a, b) for a in hull for b in hull))
        terminals.append(
            dict(
                number=n,
                center=[round((l + r) / 2), round((t + b) / 2)],
                size=size,
                outline=pairs(p.exterior.coords[:-1], False),
                bridges=[],
                gates=[],
            )
        )

    def terminal(ps):
        k = min(
            outlines, key=lambda k: min(outlines[k].distance(Point(pt)) for pt in ps)
        )
        return terminals[k - 1], outlines[k]

    for ref, ps, _ in features["gate"]:
        a, _ = terminal(ps)
        a["gates"].append(dict(ref=ref, at=pairs(ps)[0]))
    for ref, ps, _ in features["jet_bridge"]:
        a, q = terminal(ps)
        if q.distance(Point(ps[-1])) < q.distance(Point(ps[0])):
            ps = ps[::-1]
        a["bridges"].append(pairs(ps))
    # A stand centreline may consist of several ways. Start at the end
    # nearest the concourse. Any parked aircraft must clear all facades.
    stands = []
    parking = []
    faces = unary_union(list(outlines.values()))
    for ref, ps, _ in features["parking_position"]:
        if len(ps) < 2:
            continue
        parking.append(pairs(ps))
        if not re.fullmatch("[A-G][0-9]{1,2}", ref):
            continue
        if faces.distance(Point(ps[-1])) < faces.distance(Point(ps[0])):
            ps = ps[::-1]
        d = faces.distance(Point(ps[0]))
        if d > 76 or math.dist(ps[0], ps[1]) < 30:
            continue
        a, b = ps[:2]
        v = (b[0] - a[0], b[1] - a[1])
        norm = math.hypot(*v)
        u, w = v[0] / norm, v[1] / norm
        nose = (a[0] + u * max(0, 19 - d), a[1] + w * max(0, 19 - d))
        if faces.distance(Point(nose)) < 15:
            continue
        stands.append(
            dict(ref=ref, nose=pairs([nose])[0], yaw=round(math.atan2(w, -u), 5))
        )
    stands.sort(key=lambda s: s["ref"])
    taxi = []
    for ref, ps, _ in features["taxiway"]:
        if len(ps) < 2 or max(x for x, y in ps) > 3300:
            continue
        path = pairs(LineString(ps).simplify(2.1).coords)
        if path[0] != path[-1] or len(path) > 3:
            taxi.append(path)
    aprons = []
    for ref, ps, _ in features["apron"]:
        if len(ps) < 4 or max(x for x, y in ps) > 3300:
            continue
        for q in get_parts(make_valid(Polygon(ps))):
            if q.geom_type == "Polygon" and q.area > 40:
                aprons.append(pairs(q.simplify(2.2).exterior.coords[:-1]))
    strips = []
    for ref, ps, t in features["runway"]:
        if not ref.startswith("02"):
            continue
        strips.append(
            dict(
                ref=ref,
                u=round(sum(p[0] for p in ps) / len(ps)),
                v0=round(min(y for x, y in ps)),
                v1=round(max(y for x, y in ps)),
                w=int(t["width"]),
            )
        )
    strips.sort(key=lambda s: s["u"])
    assert len(strips) == 3
    return dict(
        terminals=terminals,
        works=works,
        stands=stands,
        parking=parking,
        aprons=aprons,
        taxi=taxi,
        strips=strips,
    )


if __name__ == "__main__":
    src = Airport()
    src.apply_file(sys.argv[1], locations=True, idx="flex_mem")
    data = process(src.air)
    print({k: len(a) for k, a in data.items()})
    print([(t["size"], len(t["bridges"]), len(t["gates"])) for t in data["terminals"]])
    path = Path(__file__).resolve().parents[2] / "src" / "changi.json"
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
