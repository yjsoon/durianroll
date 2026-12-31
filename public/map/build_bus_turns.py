"""Join the LTA direction at each stop to the local path of the matching OSM bus.

Usage: python public/map/build_bus_turns.py Singapore.osm.pbf [public/map]
Run after build_bays and build_stops. The bus graph can also be rebuilt
independently. See BUS_TURNS.txt for credits and storage conventions.
"""

import gzip, json, math, sys
from collections import Counter, defaultdict
from pathlib import Path
import osmium
from shapely import LineString

root = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("public/map")
network = json.loads(gzip.decompress((root / "life.bin").read_bytes()))
numbers = {x[0] for x in network["panels"]}


class Routes(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.rows = []
        self.ids = set()

    def relation(self, r):
        if r.tags.get("route") == "bus" and r.tags.get("ref") in numbers:
            ids = [
                m.ref
                for m in r.members
                if m.type == "w" and not m.role.startswith(("stop", "platform"))
            ]
            self.ids.update(ids)
            self.rows.append([r.tags["ref"], r.id, ids])


class Ways(osmium.SimpleHandler):
    def __init__(self, ids):
        super().__init__()
        self.ids = ids
        self.ways = {}

    def way(self, w):
        if w.id not in self.ids:
            return
        coords = [
            (
                n.ref,
                round((n.lon - 103.856) * 1112916),
                round((1.285 - n.lat) * 1105746),
            )
            for n in w.nodes
            if n.location.valid()
        ]
        if len(coords) < 2:
            return
        kind = w.tags.get("highway")
        div = w.tags.get("oneway") in ("yes", "1", "true") or kind in (
            "motorway",
            "motorway_link",
        )
        try:
            lanes = max(1, min(6, int(w.tags.get("lanes", ""))))
        except ValueError:
            lanes = 2 if not div or kind in ("trunk", "primary", "secondary") else 1
        # Keep centre lines through bends. Estimate a left lane for portions
        # beyond the reach of the measured bus bays.
        left = round(max(0 if div else 9.8, (lanes - 1) * 16.6))
        skip = (
            kind in ("construction", "motorway", "motorway_link")
            or w.tags.get("tunnel") == "yes"
            or w.tags.get("bridge") == "yes"
            and w.tags.get("layer", "0") != "0"
        )
        self.ways[w.id] = (coords, left, skip)


routes = Routes()
routes.apply_file(sys.argv[1])
roads = Ways(routes.ids)
roads.apply_file(sys.argv[1], locations=True, idx="flex_mem")


def parts(ids):
    # Most ways follow the direction of travel. On a two-way street,
    # consecutive shared nodes disambiguate both directions.
    points = []
    for j, key in enumerate(ids):
        row = roads.ways.get(key)
        if row is None or row[2]:
            if len(points) > 1:
                yield points
            points = []
            continue
        line, left, _ = row
        if points and points[-1][0] not in (line[0][0], line[-1][0]):
            if len(points) > 1:
                yield points
            points = []
        rev = points and points[-1][0] == line[-1][0]
        if not points and j + 1 < len(ids):
            n = roads.ways.get(ids[j + 1])
            rev = (
                n
                and line[-1][0] not in (n[0][0][0], n[0][-1][0])
                and line[0][0] in (n[0][0][0], n[0][-1][0])
            )
        if rev:
            line = line[::-1]
        for i, (key, x, z) in enumerate(line):
            if points and points[-1][1:3] == (x, z):
                if i == 0:
                    points[-1] = (key, x, z, left)
            else:
                points.append((key, x, z, left))
    if len(points) > 1:
        yield points


# Look up by service, then by map cell. Repeated membership of the
# same road in very long loops is intentional.
index = defaultdict(lambda: defaultdict(list))
chains = []
for service, rid, sequence in routes.rows:
    for pts in parts(sequence):
        spans = [0.0]
        cells = defaultdict(list)
        for i, (a, b) in enumerate(zip(pts, pts[1:])):
            x, z = a[1:3]
            u, v = b[1:3]
            spans.append(spans[-1] + math.hypot(x - u, z - v))
            for cx in range((min(x, u) - 187) // 1024, (max(x, u) + 187) // 1024 + 1):
                for cz in range(
                    (min(z, v) - 187) // 1024, (max(z, v) + 187) // 1024 + 1
                ):
                    cells[cx, cz].append(i)
        if spans[-1] < 100:
            continue
        n = len(chains)
        chains.append((rid, pts, spans))
        for k, v in cells.items():
            index[service][k].append((n, v))

# Only retain needed chain intervals. Many services share an identical
# sequence of road edges. Intern adjacent vertices as directed edges.
edges = []
edgeids = {}
runs = []
runids = {}
matches = {}
stats = Counter()
relids = set()


def window(n, i, at, radius):
    rid, pts, spans = chains[n]
    lo = hi = i
    while lo > 0 and spans[lo] > at - radius:
        lo -= 1
    while hi < len(pts) - 2 and spans[hi + 1] < at + radius:
        hi += 1
    key = (n, lo, hi)
    if key not in runids:
        seq = []
        for a, b in zip(pts[lo : hi + 1], pts[lo + 1 : hi + 2]):
            edge = (a[1], a[2], b[1] - a[1], b[2] - a[2], a[3])
            eid = edgeids.get(edge)
            if eid is None:
                eid = edgeids[edge] = len(edges)
                edges.append(edge)
            seq.append(eid)
        relids.add(rid)
        runids[key] = len(runs)
        runs.append([rid, seq])
    return [runids[key], round(at - spans[lo])]


def match(service, x, z, tx, tz):
    best = 180
    result = None
    for n, indices in index[service][x // 1024, z // 1024]:
        rid, pts, spans = chains[n]
        for j in indices:
            _, u, v, left = pts[j]
            _, s, t, _ = pts[j + 1]
            width = spans[j + 1] - spans[j]
            if width <= 0:
                continue
            dx, dz = (s - u) / width, (t - v) / width
            heading = dx * tx + dz * tz
            if heading < 0.69:
                continue
            depth = min(max(0, (x - u) * dx + (z - v) * dz), width)
            at = spans[j] + depth
            error = math.hypot(u + depth * dx - x, v + depth * dz - z)
            score = (
                error
                + (1 - heading) * 110
                + min(18, 6000 / max(1, min(at, spans[-1] - at)))
            )
            if score < best:
                best = score
                result = n, j, at
    return result


for name, width, ow, flat, stops in network["roads"]:
    if not stops:
        continue
    axis = LineString(zip(flat[::2], flat[1::2]))
    for at, code, base, to in stops:
        a = axis.interpolate(max(0, at - 0.4))
        b = axis.interpolate(at + 0.4)
        length = math.dist(a.coords[0], b.coords[0])
        if not length:
            continue
        tx, tz = (b.x - a.x) / length, (b.y - a.y) / length
        point = axis.interpolate(at)
        variants = {}
        for choice in network["calls"].get(code, []):
            service = network["panels"][choice][0]
            matched = match(service, round(point.x * 10), round(point.y * 10), tx, tz)
            stats["choices"] += 1
            if matched:
                variants[service] = window(*matched, 3900)
                stats["linked"] += 1
        if base in variants:
            stats["default"] += 1
        if variants:
            matches[code] = variants
        stats["stops"] += 1
print(dict(stats), "relations", len(relids), "edges", len(edges), "runs", len(runs))
out = {"edges": edges, "runs": runs, "matches": matches}
payload = json.dumps(out, separators=(",", ":")).encode()
raw = gzip.compress(payload, compresslevel=9, mtime=0)
print("turns bytes", len(payload), len(raw))
(root / "turns.bin").write_bytes(raw)
