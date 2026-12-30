"""Match HDB residential buildings and select playable, street-level views.

node --import tsx arrivals.ts | python public/map/build_housing.py DATADIR Singapore.osm.pbf
node --import tsx deck-approach-test.ts --apply
See HDB.txt. Needs NumPy, Shapely 2.1+ and osmium.
"""

import json, csv, gzip, math, re, sys
from pathlib import Path
from collections import Counter, defaultdict

import numpy as np
import osmium
import shapely as sh

root = Path(__file__).parent
source = Path(sys.argv[1])
output = root.parent.parent / "src"
reference = json.load(sys.stdin)


def read(k):
    return json.loads(gzip.decompress((root / (k + ".bin")).read_bytes()))


def line(r):
    return list(zip(r[::2], r[1::2]))


def shape(r, holes=()):
    return sh.Polygon(line(r), [line(h) for h in holes])


def world(geometry):
    return sh.transform(
        sh.from_geojson(json.dumps(geometry)),
        lambda c: np.c_[(c[:, 0] - 103.856) * 111291.6, (1.285 - c[:, 1]) * 110574.6],
    )


abbr = dict(
    RD="ROAD",
    ST="STREET",
    AVE="AVENUE",
    DR="DRIVE",
    CRES="CRESCENT",
    NTH="NORTH",
    STH="SOUTH",
    CTRL="CENTRAL",
    LOR="LORONG",
    JLN="JALAN",
    BT="BUKIT",
    CL="CLOSE",
    UPP="UPPER",
    PL="PLACE",
    TER="TERRACE",
    GDNS="GARDENS",
    GDN="GARDEN",
    HTS="HEIGHTS",
    PK="PARK",
    KG="KAMPONG",
    TG="TANJONG",
    MKT="MARKET",
    SQ="SQUARE",
    CTR="CENTRE",
    PT="POINT",
    EST="ESTATE",
    BLVD="BOULEVARD",
    GR="GROVE",
    CIR="CIRCLE",
    CCT="CIRCUIT",
    TPY="TOA PAYOH",
) | {"C'WEALTH": "COMMONWEALTH"}


def street(s):
    words = re.sub(r"[.,]", "", s.upper()).split()
    return (
        " ".join(
            ("SAINT" if q == "ST" and i == 0 else abbr.get(q, q))
            for i, q in enumerate(words)
        )
        .title()
        .replace("'S", "'s")
    )


def address_keys():
    with (source / "hdb.csv").open(encoding="utf-8-sig") as f:
        table = {
            (r["blk_no"].upper(), street(r["street"])): r for r in csv.DictReader(f)
        }
    postcodes = defaultdict(set)

    # Store only public building-level address matches. A unit, shop or
    # individual's name never enters either the matching key or the output.
    class Addresses(osmium.SimpleHandler):
        def address(self, a):
            code = a.tags.get("addr:postcode")
            if not code or len(code) != 6 or not code.isdigit():
                return
            key = (
                a.tags.get("addr:housenumber", "").upper().removeprefix("BLK "),
                street(a.tags.get("addr:street", "")),
            )
            if key in table:
                postcodes[code].add(key)

        node = way = relation = address

    Addresses().apply_file(sys.argv[2])
    return table, postcodes


def match_records():
    table, postcodes = address_keys()
    records = json.loads((source / "hdb-buildings.geojson").read_bytes())["features"]
    # HDB's outlines have postal codes and opaque street codes. Property
    # Information has street names. Resolve a code only with consistent
    # evidence from at least two separate block numbers on the same street.
    codes = defaultdict(lambda: defaultdict(set))
    keys = {}
    for f in records:
        p = f["properties"]
        pc, b, c = p["POSTAL_COD"], p["BLK_NO"], p["ST_COD"]
        matches = [s for n, s in postcodes[pc] if n == b]
        if len(matches) == 1:
            codes[c][matches[0]].add(b)
            keys[pc] = (b, matches[0])
    direct = set(keys)
    for f in records:
        p = f["properties"]
        pc, b, c = p["POSTAL_COD"], p["BLK_NO"], p["ST_COD"]
        if postcodes[pc] or len(codes[c]) != 1:
            continue
        s = next(iter(codes[c]))
        if len(codes[c][s]) >= 2 and (b, s) in table:
            keys[pc] = (b, s)
    counts = Counter(keys.values())
    result = []
    for f in records:
        pc = f["properties"]["POSTAL_COD"]
        key = keys.get(pc)
        if not key or counts[key] > 1 or table[key]["residential"] != "Y":
            continue
        r = table[key]
        result.append(
            (
                pc,
                key,
                int(r["max_floor_lvl"]),
                int(r["year_completed"]),
                pc in direct,
                sh.make_valid(world(f["geometry"])),
            )
        )
    print(
        "Residential property records",
        len(result),
        "from",
        len(table),
        "HDB rows and",
        len(records),
        "footprints",
        flush=True,
    )
    return result


def buildings():
    elements = {}
    for k in read("overview")["chunks"]:
        for h, kind, name, ring, i in read(k)["b"]:
            if len(ring) >= 6:
                elements[i] = (h, kind, name, ring)
    ids = list(elements)
    polygons = sh.make_valid(
        [shape(r) for _, _, _, r in elements.values()],
        method="structure",
        keep_collapsed=False,
    )
    return elements, ids, polygons, sh.STRtree(polygons)


def associate(records):
    pieces, ids, polys, tree = buildings()
    out = []
    for pc, key, f, y, direct, p in records:
        hits = tree.query(p)
        if not len(hits):
            continue
        areas = sh.area(sh.intersection(polys[hits], p))
        k = areas.argmax()
        i = ids[hits[k]]
        poly = polys[hits[k]]
        h, kind, label, r = pieces[i]
        if not kind.startswith("hdb") or poly.geom_type != "Polygon":
            continue
        # A simple centre match can select a neighbouring tower, car park
        # or another wing. Both outlines must agree on a majority of area.
        if areas[k] <= 0.54 * max(p.area, poly.area):
            continue
        out.append((i, pc, key, f, y, h, direct, poly))
    assert len(set(a[0] for a in out)) == len(out)
    print("Matched", len(out), "direct", sum(int(a[6]) for a in out), flush=True)
    return sorted(out), tree


def obstruction():
    # The same obstacles are shared by many candidate viewpoints. A local
    # street index is much cheaper than testing each point against the island.
    obs = [shape(a) for a in reference["fixed"] if len(a) >= 6]
    obs.extend(
        sh.Point(x, z).buffer(r * 0.72, quad_segs=5)
        for name, x, z, r in reference["landmarks"]
        if r
    )
    obs.extend(shape(a) for a in read("overview")["water"] if len(a) >= 6)
    for x, z in [
        (q[1], q[2])
        for a in read("corners").values()
        for q in a
        if q[0] in (6, 9, 33, 63, 64, 65, 66, 67)
    ]:
        obs.append(sh.Point(x, z))
    for x, z in [q[:2] for q in read("life")["stops"]]:
        obs.append(sh.Point(x, z).buffer(4.8, quad_segs=3))
    return sh.STRtree(obs)


def local_objects(key):
    kx, kz = map(int, key.split("_"))
    obs = []
    roads = []
    foot = []
    for i in range(kx - 1, kx + 2):
        for j in range(kz - 1, kz + 2):
            k = f"{i}_{j}"
            if not (root / (k + ".bin")).exists():
                continue

            # Include objects in the neighbouring tile along seams.
            def nearby(x, z):
                return (
                    2048 * kx - 192 <= x < 2048 * (kx + 1) + 192
                    and 2048 * kz - 192 <= z < 2048 * (kz + 1) + 192
                )

            a = read(k)
            for name in ("l", "t"):
                obs.extend(sh.Point(x, z) for x, z, *_ in a[name] if nearby(x, z))
            for w, n, r in a["r"]:
                if len(r) < 4 or w < 2.8 or not nearby(*r[:2]):
                    continue
                roads.append(sh.LineString(line(r)).buffer(0.5 * w, quad_segs=3))
            if not (root / "streets" / (k + ".bin")).exists():
                continue
            a = read("streets/" + k)
            roads.extend(
                shape(p[0], p[1:])
                for p in a["rd"]
                if p
                and len(p[0]) >= 6
                and (i == kx and j == kz or any(nearby(x, z) for x, z in line(p[0])))
            )
            obs.extend(sh.Point(x, z) for x, z, *_ in a["bollard"] if nearby(x, z))
            for s in ("rail", "shelter", "foot"):
                for p in a[s]:
                    if len(p) < 4 or not nearby(*p[:2]):
                        continue
                    if s == "foot":
                        foot.append(sh.LineString(line(p)))
                    else:
                        obs.append(
                            shape(p)
                            if s == "shelter" and len(p) >= 6
                            else sh.LineString(line(p))
                        )
    return sh.STRtree(obs), sh.STRtree(roads), sh.STRtree(foot)


# A numbered end wall must have enough room for a plate and a view from
# outside the building. Try the largest surfaces first. Orient the camera
# towards the plate while keeping the player's starting position clear.
def viewpoints(poly):
    p = sh.orient_polygons(poly)
    edges = sorted(
        [
            (math.dist(a, b), a, b)
            for a, b in zip(p.exterior.coords, p.exterior.coords[1:])
            if math.dist(a, b) > 5.4
        ],
        reverse=True,
    )
    samples = []
    for length, a, b in edges[:8]:
        dx, dz = (b[0] - a[0]) / length, (b[1] - a[1]) / length
        # With CCW world coordinates, the outside edge is on the right.
        nx, nz = dz, -dx
        for part in ([0.5, 0.23, 0.77] if length > 16 else [0.5]):
            x, z = (1 - part) * a[0] + part * b[0], (1 - part) * a[1] + part * b[1]
            for r in (10, 14.5, 7, 18, 5.4):
                gx, gz = x + nx * r, z + nz * r
                score = (
                    abs(r - 11.6) * 0.21
                    + (0 if part == 0.5 else 0.6)
                    - min(length, 28) * 0.037
                )
                samples.append(
                    [
                        round(x, 1),
                        round(z, 1),
                        round(gx, 1),
                        round(gz, 1),
                        round(math.atan2(nx, nz), 4),
                        score,
                    ]
                )
    return samples


def choose(records, world_index):
    masks = obstruction()
    tiles = defaultdict(list)
    for row in records:
        p = row[-1].centroid
        tiles[(math.floor(p.x / 2048), math.floor(p.y / 2048))].append(row)
    chosen = {}
    for xz, entries in sorted(tiles.items()):
        obs, roads, path = local_objects("%d_%d" % xz)
        candidates = []
        ids = []
        for i, *_, poly in entries:
            pts = viewpoints(poly)
            candidates.extend(pts)
            ids.extend([i] * len(pts))
        if not candidates:
            continue
        q = np.array(candidates)
        px, pz, x, z, a, score = q.T
        sites = sh.points(x, z)

        def near(target, radius, shape=sites):
            out = np.zeros(len(sites), dtype=bool)
            out[target.query(shape, predicate="dwithin", distance=radius)[0]] = True
            return out

        # A clear starting position, the ray to the plate and the first
        # four metres behind the player should all be clear of structures.
        u, v = np.sin(a), np.cos(a)
        sight = sh.linestrings(
            np.stack(
                [np.c_[px + 0.47 * u, pz + 0.47 * v], np.c_[x + 3.7 * u, z + 3.7 * v]],
                axis=1,
            )
        )
        valid = ~(
            near(world_index, 1.85)
            | near(world_index, 0.16, sight)
            | near(masks, 1.25)
            | near(roads, 0.48)
            | near(obs, 1.08)
        )
        score += (
            near(obs, 2.2) * 0.7 + near(obs, 0.24, sight) * 1.8 - near(path, 1.25) * 1.2
        )
        for j in np.argsort(score, kind="stable"):
            if valid[j] and ids[j] not in chosen:
                chosen[ids[j]] = q[j, :5].tolist()
    return chosen


# Height is a proxy, as the HDB property table lists maximum storeys,
# not a survey of the parapet. Preserve plausible measurements and
# custom landmarks. Only replace outliers with strong footprint matches.
def run():
    homes, structures = associate(match_records())
    views = choose(homes, structures)
    # Two conserved blocks use the hand-built market street. Place the
    # signs on that model and the views on the opposite pedestrian apron.
    c, s = math.cos(0.662), math.sin(0.662)

    def market(f, r):
        return [round(-2643 + c * f + s * r, 1), round(74 - s * f + c * r, 1)]

    for index, f in ((57247, 18.99), (57235, 81.5)):
        views[index] = [*market(f, 11.54), *market(f, -4.95), round(0.662 - math.pi, 4)]

    sky = read("sky")["sky"]
    table = []
    fixes = []
    for i, pc, (number, name), storeys, built, height, _, _ in homes:
        if i in views:
            table.append([i, number, name, pc, storeys, built, *views[i]])
        if storeys >= 4 and (height / storeys < 2.4 or height / storeys > 4.85):
            assert sky[i][4] == height
            fixes.append([i, *sky[i][:2], height, storeys * 3 + 1.5])
    assert len(set(row[3] for row in table)) == len(table)
    add_decks(table, {i: poly for i, *_, poly in homes}, structures)
    payload = json.dumps(table, ensure_ascii=False, separators=(",", ":")).encode()
    (root / "housing.bin").write_bytes(gzip.compress(payload, compresslevel=9, mtime=0))
    (output / "flat-heights.json").write_text(
        json.dumps(fixes, separators=(",", ":")) + "\n"
    )
    print(
        "Safe frontages",
        len(table),
        "outlier heights updated",
        len(fixes),
        "to a higher estimate",
        sum(u < v for *_, u, v in fixes),
    )
    for entry in table:
        if entry[3] in ("160058", "160071", "521619", "163018", "160055", "160072"):
            print(*entry)


def add_decks(table, outlines, index):
    # An open ground floor is an illustration. Retain the mapped perimeter
    # above it. Avoid blocks where real ground-floor uses are documented.
    with (source / "hdb.csv").open(encoding="utf-8-sig") as f:
        allowed = {
            (r["blk_no"].upper(), street(r["street"]))
            for r in csv.DictReader(f)
            if r["residential"] == "Y"
            and all(
                r[k] == "N"
                for k in [
                    "commercial",
                    "market_hawker",
                    "multistorey_carpark",
                    "precinct_pavilion",
                ]
            )
        }
    shops = {r[0] for r in read("shops")}
    mask = obstruction()
    candidates = []
    for row in table:
        i, no, name, code, floors, year, x, z, bx, bz, a = row
        if i in shops or year < 1971 or floors < 6 or (no, name) not in allowed:
            continue
        # In local coordinates +v runs from the plate to the rear exit.
        c, s = math.cos(a), math.sin(a)

        def world_pt(u, v):
            return x + c * u - s * v, z - s * u - c * v

        p = outlines[i]
        if p.geom_type != "Polygon" or len(p.interiors):
            continue
        cross = p.intersection(sh.LineString([world_pt(0, -0.6), world_pt(0, 125)]))
        lines = (
            [cross]
            if cross.geom_type == "LineString"
            else [l for l in getattr(cross, "geoms", []) if l.geom_type == "LineString"]
        )
        if not lines or not 9.6 < lines[0].length < 92:
            continue
        d = round(lines[0].length, 1)
        # Need space for a through aisle, two banks of pillars, a lift,
        # and enough distance beyond the exit for the camera to follow.
        body = sh.Polygon(
            [
                world_pt(u, v)
                for u, v in [
                    (-3.65, 0.52),
                    (3.65, 0.52),
                    (3.65, d - 0.52),
                    (-3.65, d - 0.52),
                ]
            ]
        )
        if not p.contains(body):
            continue
        far = sh.LineString([world_pt(0, d + 0.9), world_pt(0, d + 4.8)])
        route = sh.LineString([world_pt(0, -0.7), world_pt(0, d + 2.2)])
        if len(index.query(far, predicate="dwithin", distance=0.62)):
            continue
        if len(mask.query(route, predicate="dwithin", distance=1.05)):
            continue
        if len(index.query(route, predicate="dwithin", distance=1.05)) > 1:
            continue
        candidates.append((row, d, route))
    # Keep roads clear even when their OSM line runs under a structure.
    # Include tiny estate service roads, cart paths are fine to walk along.
    roads = []
    obstacles = []
    for key in read("overview")["chunks"]:
        tile = read(key)
        roads.extend(
            sh.LineString(line(r)).buffer(w * 0.5, quad_segs=2)
            for w, n, r in tile["r"]
            if len(r) >= 4 and w >= 2.8
        )
        for f in ("l", "t"):
            obstacles.extend(sh.Point(x, z) for x, z, *_ in tile[f])
        if (root / "streets" / (key + ".bin")).exists():
            survey = read("streets/" + key)
            roads.extend(
                shape(r[0], r[1:]) for r in survey["rd"] if r and len(r[0]) >= 6
            )
            obstacles.extend(sh.Point(x, z) for x, z, *_ in survey["bollard"])
            obstacles.extend(
                sh.LineString(line(r)) for r in survey["rail"] if len(r) >= 4
            )
    paths = [r[-1] for r in candidates]
    reject = set(sh.STRtree(roads).query(paths, predicate="dwithin", distance=1.35)[0])
    reject.update(
        sh.STRtree(obstacles).query(paths, predicate="dwithin", distance=1.0)[0]
    )
    for j, (row, d, route) in enumerate(candidates):
        if j not in reject:
            row.append(d)
    print(
        "Decks", len(candidates) - len(reject), "of", len(candidates), "clear outlines"
    )


if __name__ == "__main__":
    run()
