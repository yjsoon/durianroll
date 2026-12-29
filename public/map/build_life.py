"""Prepare directed street paths, bus service facts and selected centres.
python public/map/build_life.py /path/to/fly-around-sg /path/to/sources
The second path holds NEA hawker.json and stops.json and services.json from
the SG Bus Data snapshot. See CREDITS.txt for sources. No route shapes used.
"""

import gzip, json, math, sys
from pathlib import Path
from collections import defaultdict
from shapely import LineString, Point, STRtree, Polygon, box
from shapely.ops import substring

base = Path(sys.argv[1]) / "public/island"
src = Path(sys.argv[2])
out = Path(sys.argv[3]) if len(sys.argv) > 3 else Path("public/map")
out.mkdir(exist_ok=True, parents=True)


def coord(a, b):
    return (round((a - 103.856) * 111291.6, 1), round((1.285 - b) * 110574.6, 1))


def dump(file, data):
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()
    (out / (file + ".bin")).write_bytes(
        gzip.compress(payload, compresslevel=9, mtime=0)
    )


def read(name):
    return json.loads((src / (name + ".json")).read_text())


centres = []
for feature in read("hawker")["features"]:
    p = feature["properties"]
    if not p["STATUS"].startswith("Existing"):
        continue
    x, z = coord(*feature["geometry"]["coordinates"])
    centres.append([x, z, p["NAME"], p["NUMBER_OF_COOKED_FOOD_STALLS"] or 0])
print("Hawker centres", len(centres), flush=True)
# Clip overscan away before joining individual ways. Retain OSM one-way
# direction. Supply the reverse lane only for roads with two-way traffic.
roads = defaultdict(list)
for i, j, *_ in json.load(open(base / "index.json"))["tiles"]:
    x, z = i * 512, j * 512
    tile = json.load(gzip.open(base / "t" / f"{i}_{j}.gz"))
    clip = box(x, z, x + 512, z + 512)
    for r in tile.get("r", []):
        if (
            not r.get("n")
            or r.get("tn")
            or r.get("br")
            or r.get("lv", 0)
            or r.get("k")
            not in (
                "trunk",
                "primary",
                "secondary",
                "tertiary",
                "residential",
                "unclassified",
                "road",
                "living_street",
                "busway",
            )
        ):
            continue
        if len(r["p"]) < 4 or r["w"] < 3:
            continue
        line = LineString(
            [(x + a / 10, z + b / 10) for a, b in zip(r["p"][::2], r["p"][1::2])]
        )
        raw = line.intersection(clip)
        for seg in getattr(raw, "geoms", [raw]):
            if seg.geom_type != "LineString" or seg.length < 0.1:
                continue
            pts = [(round(u, 1), round(v, 1)) for u, v in seg.coords]
            ow = r.get("ow", 0)
            if ow == -1:
                pts.reverse()
            roads[r["n"]].append((pts, r["w"], bool(ow)))
            if not ow and r["w"] > 4.8:
                roads[r["n"]].append((list(reversed(pts)), r["w"], False))
print("Road names", len(roads), flush=True)
trails = []


def key(p):
    return (round(p[0] * 2), round(p[1] * 2))


def vec(a, b):
    x, z = b[0] - a[0], b[1] - a[1]
    d = math.hypot(x, z) or 1
    return x / d, z / d


for name, segs in roads.items():
    origins = defaultdict(list)
    for i, (q, w, o) in enumerate(segs):
        origins[key(q[0])].append(i)
    links = {}
    prev = set()
    for i, (q, w, o) in enumerate(segs):
        dx, dz = vec(q[-2], q[-1])
        score = 0.27
        for j in origins[key(q[-1])]:
            if j == i or j in prev:
                continue
            p, b, one = segs[j]
            if o != one:
                continue
            tx, tz = vec(p[0], p[1])
            val = dx * tx + dz * tz - 0.04 * abs(b - w)
            if val > score:
                links[i] = j
                score = val
        if i in links:
            prev.add(links[i])
    used = set()
    for i in sorted(range(len(segs)), key=lambda k: k in prev):
        if i in used:
            continue
        path = []
        widths = []
        while i is not None and i not in used:
            q, w, o = segs[i]
            path.extend(q[1:] if path else q)
            widths.append((w, o))
            used.add(i)
            i = links.get(i)
        line = LineString(path).simplify(0.10)
        if line.length < 33:
            continue
        w, o = sorted(widths)[len(widths) // 2]
        n = math.ceil(line.length / 930)
        for part in range(n):
            sub = (
                substring(line, part * line.length / n, (part + 1) * line.length / n)
                if n > 1
                else line
            )
            trails.append((name, w, o, sub, []))
tree = STRtree([q[3] for q in trails])
stops = read("stops")
services = read("services")
# The directory includes terminals and limited workings. Animate only a
# through stop with an unambiguous destination on that service. A loop
# displays its returning terminal and LOOP.
all_at = defaultdict(set)
vectors = defaultdict(list)
spatial = {code: coord(*p[:2]) for code, p in stops.items()}
for no, entry in services.items():
    for route in entry["routes"]:
        for st in route:
            all_at[st].add(no)
        for i, code in enumerate(route[1:-1], 1):
            a, b, c = spatial[route[i - 1]], spatial[code], spatial[route[i + 1]]
            vectors[code].extend((vec(a, b), vec(b, c)))


def number(no):
    return (int("".join(c for c in no if c.isdigit()) or 9999), no)


routes = defaultdict(list)
featured = "33 851 123 16 5 106 133 97 2 7 10 12 14 30 51 61 65 80 100 124 130 131 143 166 174 196 961 970".split()
pairs = [
    no
    for no, entry in services.items()
    if no not in featured
    and no.isdecimal()
    and len(no) <= 3
    and len(entry["routes"]) == 2
    and not 600 <= int(no) < 700
]


def destination(route):
    name = stops[route[-1]][2]
    if "Airport Ter " in name:
        name = name.replace("Airport Ter ", "Airport T")
    for suffix in (" Int", " Ter", " Temp"):
        name = name.removesuffix(suffix)
    name = name.replace("Promenade Stn/Pan Pacific", "Promenade").upper().strip()
    return name + (" LOOP" if route[0] == route[-1] else "")


first = featured + sorted(pairs, key=number)


def priority(no):
    # Favour regular services over short workings for the ambient traffic.
    return (not no.isdecimal(), no.isdecimal() and 600 <= int(no) < 700, number(no))


order = first + sorted(set(services) - set(first), key=priority)
for no in order:
    ends = defaultdict(set)
    for route in services[no]["routes"]:
        dest = destination(route)
        if not dest:
            continue
        for st in route[1:-1]:
            ends[st].add(dest)
    for st, options in ends.items():
        if len(options) == 1:
            routes[st].append((no, next(iter(options))))


def clean(r):
    abbr = dict(
        ave="avenue",
        rd="road",
        st="street",
        bt="bukit",
        jln="jalan",
        ctr="centre",
        nth="north",
        sth="south",
        upp="upper",
        lor="lorong",
        mt="mount",
        dr="drive",
        blvd="boulevard",
        ctrl="central",
        cir="circle",
        cres="crescent",
        ter="terrace",
        cl="close",
        w="west",
        e="east",
        pl="place",
        pde="parade",
        hwy="highway",
        hts="heights",
        pk="park",
        sg="sungei",
        gdns="gardens",
        gdn="garden",
        mkt="market",
        kg="kampong",
    )
    abbr.update(
        {
            "s'goon": "serangoon",
            "c'wealth": "commonwealth",
            "tg": "tanjong",
            "intl": "international",
            "svc": "service",
            "ind": "industrial",
            "ave.": "avenue",
            "walk": "walk",
            "lk": "link",
            "pte": "private",
            "ave": "avenue",
            "ht": "height",
            "terr": "terrace",
            "nth": "north",
            "s'wang": "sembawang",
            "w'lands": "woodlands",
            "kg": "kampong",
            "tg.": "tanjong",
            "tanjung": "tanjong",
            "dist": "district",
            "expwy": "expressway",
            "bt.": "bukit",
            "nth.": "north",
            "s'pore": "singapore",
            "n": "north",
            "s": "south",
            "link": "link",
        }
    )
    return " ".join(abbr.get(word, word) for word in r.lower().split())


# Keep entries inside the Singapore play area, including covered terminals
# and interchanges without a suitable surface lane in the map.
overview = json.loads(gzip.decompress((out / "overview.bin").read_bytes()))
land = STRtree([Polygon(zip(p[::2], p[1::2])) for p in overview["land"]])
matched = []
listings = []
for id, stop in stops.items():
    pos = coord(*stop[:2])
    if len(land.query(Point(pos), predicate="dwithin", distance=45)) == 0:
        continue
    listings.append(
        [*pos, id, stop[2], " ".join(sorted(all_at[id], key=number)), stop[3]]
    )
for id, sv in routes.items():
    lon, lat, label, road = stops[id][:4]
    x, z = coord(lon, lat)
    p = Point(x, z)
    best = 15
    candidate = None
    for j in tree.query(p.buffer(28)):
        name, w, ow, line, serv = trails[j]
        if clean(name) != clean(road) or line.length < 80:
            continue
        t = line.project(p)
        b = line.interpolate(t)
        pt = line.interpolate(max(0, t - 4))
        end = line.interpolate(min(line.length, t + 4))
        dx, dz = vec(pt.coords[0], end.coords[0])
        # Stop poles on a dual carriageway can be closer to the wrong
        # road line. Vote using incoming and outgoing bearings from the
        # actual service patterns. A turn at the stop gets a weaker vote.
        direction = sum(dx * hx + dz * hz for hx, hz in vectors[id]) / len(vectors[id])
        if direction < -0.23:
            continue
        side = dx * (z - b.y) - dz * (x - b.x)
        if side > -0.3 and (direction < 0.67 or side > 1.35):
            continue
        # A name match can be on a parallel carriageway. Suppress moving
        # service there. The transport directory still lists the actual stop.
        along = abs(dx * (x - b.x) + dz * (z - b.y))
        lane = min(0, -w / 2 + 1.79) if ow else -max(0.98, w / 2 - 1.68)
        if math.hypot(side - lane, along) > 14 or along > 4.5:
            continue
        dist = (
            abs(side + w * 0.5 + 1.4)
            + along
            + max(0, 13 - min(t, line.length - t)) * 0.15
            + max(0, 0.78 - direction) * 4.75
        )
        if dist < best:
            best = dist
            candidate = (j, t)
    if candidate is None:
        continue
    j, t = candidate
    shown = sv[0]
    if id in ("03509", "03501"):
        shown = next(v for v in sv if v[0] == "106")
    trails[j][4].append([round(t, 1), id, shown[0], shown[1]])
    matched.append(id)
    if id in ("03509", "03501", "10141", "10149", "06051"):
        print(id, label, shown, trails[j][0], round(t), round(trails[j][3].length))
rows = []
for name, w, ow, line, st in trails:
    if line.length < 55 and not st:
        continue
    rows.append([name, w, int(ow), [round(c, 1) for p in line.coords for c in p], st])
print(
    "Paths",
    len(rows),
    "stops",
    len(matched),
    "lines shown",
    len(set(k for stop in listings for k in stop[4].split())),
    "listed stops",
    len(listings),
    "assigned routes",
    len(set(st[2] for row in rows for st in row[4])),
)
# Index by stop with a compact integer key into shared destination panels.
# This is a stop/service association, not a copy of route geometry.
panels = {}
calls = {}
for code in matched:
    calls[code] = [panels.setdefault(pair, len(panels)) for pair in routes[code]]
print(
    "Direction panels",
    len(panels),
    "services",
    len(set(p[0] for p in panels)),
    "choices",
    sum(map(len, calls.values())),
)
dump(
    "life",
    dict(roads=rows, centres=centres, stops=listings, panels=list(panels), calls=calls),
)
