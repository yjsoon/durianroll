"""Build Durian Roll's expressways, interchange exits and arterial map.

python public/map/build_expressways.py Singapore.osm.pbf [MAP_DIR]
Needs osmium and Shapely 2. See EXPRESSWAYS.txt for data attribution.
"""

import gzip
import json
import math
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

import osmium
import shapely as sh

CODES = "PIE AYE CTE ECP KPE MCE BKE KJE SLE TPE".split()
out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("public/map")
overview = json.loads(gzip.decompress((out / "overview.bin").read_bytes()))
coast = sh.union_all(
    [sh.Polygon(list(zip(r[::2], r[1::2]))).buffer(0) for r in overview["land"]]
).buffer(30)
sh.prepare(coast)


def xy(n):
    return round((n.lon - 103.856) * 1112916), round((1.285 - n.lat) * 1105746)


def road_length(p):
    return sum(math.dist(a[1:], b[1:]) for a, b in zip(p, p[1:])) * 0.1


class Highways(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.outbound = defaultdict(list)
        self.secondary_bridges = defaultdict(list)
        self.inbound = defaultdict(list)
        self.directed = set()
        self.services = defaultdict(list)
        self.numbers = {
            r[0]
            for r in json.loads(gzip.decompress((out / "life.bin").read_bytes()))[
                "panels"
            ]
        }
        self.junctions = {}
        self.ramps = defaultdict(list)
        self.roads = defaultdict(list)
        self.arteries = defaultdict(list)

    def node(self, n):
        if n.tags.get("highway") == "motorway_junction":
            self.junctions[n.id] = dict(n.tags)

    def way(self, w):
        k = w.tags.get("highway")
        extra = k == "secondary" and w.tags.get("bridge")
        if not extra and k not in {
            "trunk_link",
            "motorway",
            "motorway_link",
            "trunk",
            "primary",
        }:
            return
        t = dict(w.tags)
        if len(w.nodes) < 2 or any(not n.location.valid() for n in w.nodes):
            return
        nodes = [(n.ref, *xy(n)) for n in w.nodes]
        if t.get("oneway") == "-1":
            nodes.reverse()
        if extra:
            if t.get("oneway") in {"yes", "1", "true"}:
                self.secondary_bridges[nodes[0][0]].append((w.id, t, nodes))
                self.directed.add(w.id)
            return
        self.outbound[nodes[0][0]].append((w.id, t, nodes))
        self.inbound[nodes[-1][0]].append((w.id, t, nodes))
        if k in {"motorway", "motorway_link"} or t.get("oneway") in {
            "yes",
            "1",
            "true",
        }:
            self.directed.add(w.id)
        if k == "motorway_link":
            self.ramps[nodes[0][0]].append(t)
        if k == "motorway" and t.get("ref") in CODES:
            self.roads[t["ref"]].append((w.id, t, nodes))
        if k in {"trunk", "primary"} and t.get("name"):
            x, z = nodes[len(nodes) // 2][1:]
            if sh.contains_xy(coast, x / 10, z / 10):
                self.arteries[t["name"], t.get("tunnel") == "yes"].append(
                    sh.LineString([(x / 10, z / 10) for _, x, z in nodes])
                )

    def relation(self, r):
        # Route members are directed OSM ways. Do not place a service on
        # the opposite carriageway or extend it past its mapped junction.
        if r.tags.get("route") != "bus":
            return
        ref = r.tags.get("ref", "").upper()
        to = r.tags.get("to", "").strip()
        if ref not in self.numbers or not to:
            return
        to = re.sub(r"(?i) (bus )?(interchange|terminal)$", "", to)
        to = to.replace("Changi Airport Terminal ", "Changi Airport T")
        to = re.sub(r"^AFTER\s*TAI SENG", "AFT TAI SENG", to.upper())
        for m in r.members:
            if m.type == "w" and m.ref in self.directed and m.role != "backward":
                self.services[m.ref].append((ref, to.upper(), r.id))


data = Highways()
data.apply_file(sys.argv[1], locations=True)


def split(s):
    return [x.strip() for x in s.split(";") if x.strip()]


def exit_at(n):
    j = data.junctions.get(n, {})
    ramps = data.ramps.get(n, [])
    # Northbound CTE between 2 and 7A. An isolated junction tag on
    # the through way has neither a branch nor a destination sign.
    # The actual Bukit Timah Rd turn is southbound Exit 6.
    if n == 5726594740 and not ramps:
        return None
    if not j and not ramps:
        return None
    directions = {}
    for t in ramps + [j]:
        for key in (
            "destination:ref",
            "destination",
            "destination:ref:to",
            "destination:to",
        ):
            for word in split(t.get(key, "")):
                directions[word] = True
    ref = j.get("ref", "")
    name = j.get("name", "")
    if not (ref or directions or name):
        return None
    return [ref, name, list(directions), n]


def chains(ways):
    # Use actual endpoint IDs, never distance to another lane. In this
    # snapshot one short joining way on the PIE overlaps the westbound
    # through road. Visiting longer chains first preserves the mainline.
    first = defaultdict(list)
    last = set()
    for w in ways:
        first[w[2][0][0]].append(w)
        last.add(w[2][-1][0])
    starts = sorted(first.keys() - last)

    def follow(n):
        path = []
        seen = set()
        while n in first and n not in seen:
            if len(first[n]) != 1:
                raise ValueError(f"Check new motorway split at {n}")
            seen.add(n)
            w = first[n][0]
            path.append(w)
            n = w[2][-1][0]
        return path

    used = set()
    for path in sorted(
        map(follow, starts), key=lambda p: -sum(road_length(w[2]) for w in p)
    ):
        part = []
        for w in path:
            if w[0] in used:
                break
            part.append(w)
            used.add(w[0])
        if part:
            yield part
    if len(used) != len(ways):
        raise ValueError("Disconnected motorway cycle")


vertices = {}


def bus_sections(ways):
    runs = defaultdict(list)
    start = 0
    for way, _, p in ways:
        for key in sorted(set(data.services[way])):
            if runs[key] and runs[key][-1][1] == start:
                runs[key][-1][1] += len(p) - 1
            else:
                runs[key].append([start, start + len(p) - 1])
        start += len(p) - 1
    return [[a, b, *key] for key, pieces in sorted(runs.items()) for a, b in pieces]


def stretch(code, ways):
    vertices[ways[0][0]] = [n for _, _, p in ways for n, _, _ in p[:-1]] + [
        ways[-1][2][-1][0]
    ]
    line, spans, exits = [], [], []
    for way, t, p in ways:
        grade = (
            -1
            if t.get("tunnel") == "yes"
            else int(t.get("layer", 1)) if t.get("bridge") else 0
        )
        label = t.get("tunnel:name", "") if grade < 0 else t.get("bridge:name", "")
        lanes = int(t.get("lanes", 0))
        speed = int(t.get("maxspeed", 0))
        info = [grade, lanes, speed, label]
        if not spans or spans[-1][1:] != info:
            spans.append([len(line) // 2, *info])
        for n, x, z in p[:-1]:
            j = exit_at(n)
            if j is not None:
                exits.append([len(line) // 2, *j])
            line.extend((x, z))
    line.extend(ways[-1][2][-1][1:])
    if any(line[i : i + 2] == line[i + 2 : i + 4] for i in range(0, len(line) - 2, 2)):
        raise ValueError(f"Repeated vertex in {code}")
    return dict(
        code=code,
        source=ways[0][0],
        start=ways[0][2][0][0],
        end=ways[-1][2][-1][0],
        line=line,
        spans=spans,
        exits=exits,
        buses=bus_sections(ways),
    )


names = {}
routes = []
for code in CODES:
    ways = data.roads[code]
    names[code] = Counter(t["name"] for _, t, _ in ways if t.get("name")).most_common(
        1
    )[0][0]
    through = []
    for chain in chains(ways):
        length = sum(road_length(w[2]) for w in chain)
        if length < 1000:
            print(code, "feeder", [w[0] for w in chain], round(length))
            continue
        through.append(stretch(code, chain))
    if len(through) != 2:
        raise ValueError(f"Check {code} mainlines")
    # Width is missing on most ways. Measure the space to the opposite
    # carriageway, including the midpoint of long straight chords, so a
    # four-lane estimate does not place the cars in the opposing lanes.
    for road, other in (through, through[::-1]):
        line, opposite = road["line"], other["line"]
        opposite = sh.LineString(list(zip(opposite[::2], opposite[1::2])))
        axis = list(zip(line[::2], line[1::2]))
        limits = []
        for a, b in zip(axis, axis[1:]):
            span = sh.LineString([a, b]).distance(opposite)
            limits.append(min(255, round(span / 2)))
        road["divider"] = limits
    routes.extend(through)

# One exit node can be both the divergence from the mainline and the
# first vertex on the new motorway. Give it to the approach road once.
attached = {}
for route in routes:
    for entry in route["exits"]:
        attached.setdefault(entry[-1], []).append((route, entry))
for entries in attached.values():
    if len(entries) == 2:
        (approach, exit_), (branch, skip) = sorted(entries, key=lambda e: -e[1][0])
        if skip[0] == 0 and exit_[0] > 0:
            branch["exits"].remove(skip)
            if branch["code"] not in exit_[3]:
                exit_[3].insert(0, branch["code"])


# Merge same-name pieces and simplify only the low zoom arterial overlay.
arteries = []
for (name, tunnel), lines in sorted(data.arteries.items()):
    merged = sh.line_merge(sh.MultiLineString(lines))
    for piece in sh.get_parts(merged):
        if piece.length < 4:
            continue
        line = [round(v) for p in piece.simplify(1.7).coords for v in p]
        arteries.append([name, int(tunnel), line])
# Follow an actual directed exit. A junction may serve multiple destinations.
# Prefer the posted connecting route, then a public through street. Choose
# one complete path at the fork, never bridge a gap using nearest distance.
index = defaultdict(list)
for rid, r in enumerate(routes):
    for j, nid in enumerate(vertices[r["source"]]):
        index[nid].append((rid, j))


def grade(t):
    if t.get("tunnel") == "yes":
        return -1
    return max(1, int(t.get("layer", 1))) if t.get("bridge") else 0


def walk(n, past=(), length=0):
    if len(past) >= 18 or length > 4300:
        return
    for way, t, p in data.outbound[n]:
        kind = t["highway"]
        if (
            kind not in ("motorway_link", "trunk_link", "primary", "trunk")
            or way in past
        ):
            continue
        end = p[-1][0]
        if kind in ("primary", "trunk"):
            if not past and road_length(p) > 30:
                yield [(way, t, p)]
            continue
        if (
            end in index
            or not data.outbound[end]
            or any(v[1]["highway"] in ("trunk", "primary") for v in data.outbound[end])
        ):
            yield [(way, t, p)]
        else:
            for rest in walk(end, past + (way,), length + road_length(p)):
                yield [(way, t, p)] + rest


connectors = []


def add(rid, j, label, waylist, other=(-1, 0), ref="", mode="exit"):
    line = []
    spans = []
    for wid, t, p in waylist:
        lanes = int(t.get("lanes") or 1)
        speed = int(t.get("maxspeed") or 50)
        gi = grade(t)
        info = [gi, lanes, speed]
        if not spans or spans[-1][1:] != info:
            spans.append([len(line) // 2, *info])
        for n, x, z in p[:-1]:
            line.extend([x, z])
    if waylist:
        line.extend(waylist[-1][-1][-1][1:])
        start = vertices[routes[rid]["source"]][j]
        assert start == (
            waylist[0][2][0][0] if mode != "approach" else waylist[-1][2][-1][0]
        )
        assert not any(
            line[i : i + 2] == line[i + 2 : i + 4] for i in range(0, len(line) - 2, 2)
        )
        if other[0] != -1:
            assert (
                waylist[-1][2][-1][0] == vertices[routes[other[0]]["source"]][other[1]]
            )
    connectors.append(
        [
            rid,
            j,
            label,
            *other,
            [w[0] for w in waylist],
            line,
            spans,
            ref,
            mode,
            bus_sections(waylist),
        ]
    )


for rid, r in enumerate(routes):
    for at, ref, name, targets, n in r["exits"]:
        direct = [q for q in index[n] if q[0] != rid and q[1] == 0]
        if direct:
            q = direct[0]
            add(rid, at, routes[q[0]]["code"], [], q, ref)
            continue
        choices = []
        for route in walk(n):
            end = route[-1][2][-1][0]
            to = next(
                (q for q in index[end] if q[1] < len(routes[q[0]]["line"]) // 2 - 1),
                (-1, 0),
            )
            label = routes[to[0]]["code"] if to[0] >= 0 else ""
            if not label:
                words = [a for a in targets if a not in CODES]
                outgoing = [
                    tag["name"]
                    for _, tag, p in data.outbound[end]
                    if tag.get("name") and tag["highway"] != "motorway_link"
                ]
                label = (
                    next((w for w in words if w in outgoing), None)
                    or next(iter(words), None)
                    or name
                    or next(iter(outgoing), "Exit " + ref)
                )
            cost = (
                0 if label in targets[:1] else 1 if label in targets else 2,
                1 if to[0] == rid else 0,
                0 if to[0] >= 0 else 1,
                0 if data.outbound[end] else 1,
                sum(road_length(p) for _, _, p in route),
                route[0][0],
            )
            choices.append((cost, label, to, route))
        if choices:
            _, label, to, route = min(choices, key=lambda c: c[0])
            # TPE 11 ends on top of a crossing over both through roads.
            # Complete the same directed structure to the Seletar Link
            # street join, where the highway class changes to secondary.
            if to[0] < 0 and grade(route[-1][1]) > 0:
                seen = {w for w, t, p in route}
                while True:
                    links = [
                        a
                        for a in data.secondary_bridges[route[-1][2][-1][0]]
                        if a[0] not in seen and a[1].get("name") in targets
                    ]
                    if len(links) != 1:
                        break
                    route.append(links[0])
                    seen.add(links[0][0])
                    label = links[0][1]["name"]
            add(rid, at, label, route, to, ref)
        else:
            raise ValueError(f"Unconnected exit {r['code']} {ref} at node {n}")
    # Some expressways merge directly with a continuing expressway
    # partway along it. Don't move the starting point of the receiving one.
    for other in index[r["end"]]:
        if other[0] != rid and other[1] > 0:
            add(
                rid,
                len(r["line"]) // 2 - 1,
                routes[other[0]]["code"],
                [],
                other,
                mode="through",
            )
            break
    if r["code"] == "ECP":
        for reverse in [False, True]:
            source = data.inbound if reverse else data.outbound
            n = r["start" if reverse else "end"]
            j = 0 if reverse else len(r["line"]) // 2 - 1
            paths = []
            length = 0
            while length < 950:
                seen = {w[0] for w in paths}
                options = [
                    o
                    for o in source[n]
                    if o[1].get("name") in ["Sheares Avenue", "Airport Boulevard"]
                    and o[1]["highway"] in ["trunk", "primary"]
                    and o[0] not in seen
                ]
                if len(options) != 1:
                    break
                way, t, p = options[0]
                paths.append((way, t, p))
                length += road_length(p)
                n = p[0 if reverse else -1][0]
            if paths:
                label = paths[0][1]["name"]
                add(
                    rid,
                    j,
                    label,
                    paths[::-1] if reverse else paths,
                    mode="approach" if reverse else "through",
                )
print(
    "Connectors",
    Counter(c[9] for c in connectors),
    "direct",
    sum(not c[5] for c in connectors),
)


# Separate grade crossings on named primary and trunk roads. An OSM
# underpass or viaduct may share the same name and x/z as the local street.
# Keep directed chains until a change of road, level type or a branch.
def arterial_structures():
    used = {way for c in connectors for way in c[5]}
    above = {}
    near_coast = coast.buffer(230)
    sh.prepare(near_coast)
    for ways in data.outbound.values():
        for w, t, path in ways:
            if w in used or t["highway"] not in ("trunk", "primary") or not grade(t):
                continue
            name = t.get("name", "")
            if (
                not name
                or w not in data.directed
                or re.search(
                    "checkpoint|CIQ|Laluan Tambak|Malaysia|Causeway|Woodlands Crossing",
                    name,
                    re.I,
                )
            ):
                continue
            _, x, z = path[len(path) // 2]
            if not sh.contains_xy(near_coast, x / 10, z / 10):
                continue
            above[w] = (w, t, path)

    def follow(way, reverse):
        paths = data.inbound if reverse else data.outbound
        n = way[2][0 if reverse else -1][0]
        return [
            above[w]
            for w, t, p in paths[n]
            if w in above
            and t["name"] == way[1]["name"]
            and (grade(t) < 0) == (grade(way[1]) < 0)
        ]

    def next_way(w, reverse):
        options = follow(w, reverse)
        if len(options) == 1 and len(follow(options[0], not reverse)) == 1:
            return options[0]

    def head(path):
        x, z = path[0][1:]
        dx, dz = path[-1][1] - x, path[-1][2] - z
        return math.atan2(dx, -dz)

    # In OSM, a bridge way often begins just inside the guard rails of
    # the road below. A drivable ramp needs room outside that outline.
    # Match the other road using its true centreline (decimetres).
    offramps = defaultdict(list)
    endpoints = {w: p[-1][0] for result in data.outbound.values() for w, _, p in result}
    for result in data.secondary_bridges.values():
        for w, _, p in result:
            endpoints[w] = p[-1][0]
    for c in connectors:
        if c[5] and c[3] < 0 and c[9] == "exit":
            offramps[endpoints[c[5][-1]]].append(c[5][0])
    crossing_paths = []
    for r in routes:
        crossing_paths.append(sh.LineString(zip(r["line"][::2], r["line"][1::2])))
    for c in connectors:
        if c[6]:
            crossing_paths.append(sh.LineString(zip(c[6][::2], c[6][1::2])))
    highways = sh.STRtree(crossing_paths)

    def approach(node, backwards, need):
        # Use only directionally connected primary/trunk ways. Keep a
        # clipped endpoint on the actual polyline. No straight extensions.
        result = []
        source = data.inbound if backwards else data.outbound
        seen = set()
        while need > 0.05:
            options = [
                w
                for w in source[node]
                if w[0] not in seen
                and w[0] not in used
                and w[1]["highway"] in ("trunk", "primary")
                and not grade(w[1])
                and w[0] in data.directed
            ]
            if len(options) != 1:
                break
            k, t, p = options[0]
            seen.add(k)
            ps = p[::-1] if backwards else p
            pts = [ps[0]]
            for v in ps[1:]:
                _, x, z = pts[-1]
                gap = math.hypot(v[1] - x, v[2] - z) * 0.1
                if gap <= 0.01:
                    continue
                if need >= gap:
                    pts.append(v)
                    need -= gap
                else:
                    u = x + round((v[1] - x) * need / gap)
                    w = z + round((v[2] - z) * need / gap)
                    if (u, w) != (x, z):
                        pts.append((-1, u, w))
                    need = 0
                    break
            if len(pts) < 2:
                break
            result.append((k, t, pts[::-1] if backwards else pts))
            node = pts[-1][0]
        return result[::-1] if backwards else result

    groups = []
    for first in sorted(above.values()):
        if next_way(first, True):
            continue
        parts = []
        piece = first
        while piece and piece[0] not in used:
            parts.append(piece)
            used.add(piece[0])
            piece = next_way(piece, False)
        if not parts:
            continue
        city = first[1]["name"]
        below = grade(first[1]) < 0
        length = sum(road_length(p) for _, _, p in parts)
        if length < 90 and not any(
            t.get("bridge:name") or t.get("tunnel:name") for _, t, _ in parts
        ):
            continue
        if length < 31:
            continue
        title = next(
            (
                t.get("bridge:name") or t.get("tunnel:name")
                for _, t, _ in parts
                if t.get("bridge:name") or t.get("tunnel:name")
            ),
            "",
        )
        title = title.replace("GIllman", "Gillman")
        if city == "West Coast Highway" and length > 1000:
            title = "West Coast Highway Viaduct"
        if not title and re.search(
            "Viaduct|Flyover|Bridge|Underpass|Tunnel", city, re.I
        ):
            title = city
        # Arterial crossings have no expressway code or numbered junctions.
        # Keep their original way ids and posted speeds. Avoid treating a
        # canal bridge or short pedestrian underpass as a multi-storey flyover.
        prefix = first[2][0]
        suffix = parts[-1][2][-1]
        theta = head([prefix, suffix])
        compass = [
            "North",
            "North-east",
            "East",
            "South-east",
            "South",
            "South-west",
            "West",
            "North-west",
        ]
        destination = compass[round(theta * 4 / math.pi) % 8]
        path = sh.LineString(
            [(x, z) for _, _, p in parts for _, x, z in p[:-1]] + [suffix[1:]]
        )
        cover = []
        if not below:
            for i in highways.query(path, predicate="crosses"):
                for point in sh.get_parts(path.intersection(crossing_paths[i])):
                    if point.geom_type == "Point":
                        cover.append(sh.line_locate_point(path, point) * 0.1)
        # The ramps occupy up to 84 m either side of the crown. Preserve
        # enough level deck for even an oblique crossing of a wide road.
        before, after = [], []
        if cover:
            before = approach(prefix[0], True, 115 - min(cover))
            after = approach(suffix[0], False, 115 - length + max(cover))
        full = before + parts + after
        run = stretch(city, full)
        if cover:
            offset = sum(road_length(p) for _, _, p in before)
            run["crown"] = [
                round((min(cover) + offset) * 10),
                round((max(cover) + offset) * 10),
            ]
            run["access"] = [w for w, t, p in before + after]
            # Match only exact OSM node IDs at the end of an exit.
            # Nearby lanes may cross in plan at entirely different levels.
            joins = [
                [i, ramp]
                for i, node in enumerate(vertices[run["source"]])
                for ramp in offramps.get(node, [])
            ]
            if joins:
                run["joins"] = joins
            run["source"] = first[0]
        run.update(
            exits=[], ways=[i for i, _, _ in parts], crossing=title, heading=destination
        )
        for span in run["spans"]:
            span[1] = -1 if below else min(3, max(1, span[1]))
            span[2] = span[2] or 2
            span[3] = span[3] or 50
            span[4] = title
        groups.append(run)
    # Protect narrow medians. Only compare parallel through carriageways
    # of the same crossing. The source geometry is in decimetres.
    axes = [sh.LineString(list(zip(a["line"][::2], a["line"][1::2]))) for a in groups]
    for a, axis in zip(groups, axes):
        peers = [
            line
            for b, line in zip(groups, axes)
            if a is not b
            and a["code"] == b["code"]
            and a["heading"] != b["heading"]
            and a["spans"][0][1] * b["spans"][0][1] > 0
            and axis.distance(line) < 240
        ]
        others = sh.MultiLineString(peers)
        coords = list(axis.coords)
        a["divider"] = [
            (
                min(255, max(24, round(sh.LineString([p, q]).distance(others) / 2)))
                if peers
                else 255
            )
            for p, q in zip(coords, coords[1:])
        ]
    return groups


elevated = arterial_structures()
print(len(elevated), "arterial crossings")

database = dict(
    names=names,
    routes=routes,
    arteries=arteries,
    connectors=connectors,
    elevated=elevated,
)
payload = json.dumps(database, ensure_ascii=False, separators=(",", ":")).encode()
blob = gzip.compress(payload, compresslevel=9, mtime=0)
(out / "expressways.bin").write_bytes(blob)
print(
    len(routes),
    "mainlines,",
    sum(len(r["spans"]) for r in routes),
    "spans,",
    sum(len(r["exits"]) for r in routes),
    "exits,",
    len({r[0] for r in arteries}),
    "named arterials,",
    len(blob),
    "bytes",
)
