"""Recover elevated pedestrian crossings missing from the street survey.

Run after build_expressways.py, build_wayfinding.py and the rail conversion.
python -B public/map/build_footbridges.py Singapore.osm.pbf
Requires Shapely 2.1+ and osmium. Data and assumptions in FOOTBRIDGES.txt.
"""

import gzip
import json
import math
import sys
from collections import Counter, defaultdict
from pathlib import Path

import osmium
import shapely as sh
from shapely.ops import substring

root = Path(__file__).resolve().parent
src = root.parents[1] / "src"


def read(key):
    return json.load(gzip.open(root / (key + ".bin")))


def pairs(flat, by=1):
    return [(x / by, z / by) for x, z in zip(flat[::2], flat[1::2])]


def xy(n):
    return round((n.lon - 103.856) * 111291.6, 2), round((1.285 - n.lat) * 110574.6, 2)


class Walks(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.paths = {}

    def way(self, w):
        if w.tags.get("bridge", "no") == "no" or len(w.nodes) < 2:
            return
        if w.tags.get("highway") not in ("footway", "cycleway", "pedestrian", "path"):
            return
        if not all(n.location.valid() for n in w.nodes):
            return
        line = sh.remove_repeated_points(sh.LineString([xy(n) for n in w.nodes]))
        if line.is_simple and line.length > 1.5:
            self.paths[w.id] = (line, dict(w.tags))


def roads():
    # The game stores major surface streets in metres, but expressway,
    # connector and viaduct lines in decimetres. Ignore tunnel sections.
    net = read("expressways")
    axes = []
    for name, tunnel, flat in net["arteries"]:
        if not tunnel:
            axes.append((name, sh.LineString(pairs(flat))))
    guard = []
    for route in (
        net["routes"]
        + net["elevated"]
        + [{"line": c[6], "spans": c[7]} for c in net["connectors"] if c[6]]
    ):
        path = pairs(route["line"], 10)
        steps = route["spans"]
        for i, (start, layer, lanes, *_) in enumerate(steps):
            if layer < 0:
                continue
            end = steps[i + 1][0] + 1 if i + 1 < len(steps) else len(path)
            if end - start < 2:
                continue
            axis = sh.LineString(path[start:end])
            if "code" in route and not route.get("heading"):
                axes.append((route["code"], axis))
            guard.append(axis.buffer(1.7 * (lanes or 3) + 2.73, quad_segs=4))
    for _, width, _, flat, *_ in read("life")["roads"]:
        guard.append(sh.LineString(pairs(flat)).buffer(width / 2 + 1, quad_segs=4))
    return axes, sh.STRtree(guard)


def rail():
    data = json.loads((src / "mrt.json").read_text())
    boxes = []
    for route in data["lines"]:
        a = route["points"]
        pts = [(x / 10, z / 10) for x, z in zip(a[::4], a[1::4])]
        if len(pts) > 1:
            boxes.append(sh.LineString(pts).buffer(3))
    for _, x, z, yaw, width in data["platforms"]:
        u, v = 74 * math.cos(yaw / 10000), -74 * math.sin(yaw / 10000)
        boxes.append(
            sh.LineString([(x / 10 - u, z / 10 - v), (x / 10 + u, z / 10 + v)]).buffer(
                width / 2 + 1, cap_style="flat"
            )
        )
    return sh.STRtree(boxes)


def obstacles(lines):
    # Only unpack survey tiles that could contain one of the spans.
    keys = set()
    for p in lines:
        a, b, c, d = p.bounds
        keys.update(
            f"{i}_{j}"
            for i in range(
                math.floor((a - 250) / 2048), math.floor((c + 250) / 2048) + 1
            )
            for j in range(
                math.floor((b - 250) / 2048), math.floor((d + 250) / 2048) + 1
            )
        )
    walls, kerbs = [], []
    for key in sorted(keys & set(read("overview")["chunks"])):
        for _, _, _, flat, _ in read(key)["b"]:
            p = sh.Polygon(pairs(flat))
            if p.is_valid:
                walls.append(p)
    for key in sorted(
        keys & set(json.loads((root / "streets/index.json").read_text()))
    ):
        for flat, *holes in read("streets/" + key)["rd"]:
            p = sh.Polygon(pairs(flat), [pairs(h) for h in holes])
            if p.is_valid:
                kerbs.append(p)
    return sh.STRtree(walls), sh.STRtree(kerbs)


# The key is the way carrying the main span. Join mapped approaches and
# avoid counting scenic bays, ramps or stairs as extra collectibles.
featured = {
    474288924: ("orchard", 5.8, 8.2, [474288924]),
    41664963: ("alexandra", 4.4, 7, [41664963]),
    41665003: ("waves", 8, 35.5, [41665003]),
    692643000: ("rail", 4.8, 5.65, [692643000]),
    169382414: ("rail", 4.8, 5.65, [169382414]),
    164881537: (
        "helix",
        7,
        5.7,
        [395120469, 164881537, 687965213, 687965212, 687965211],
    ),
    315739150: ("jubilee", 6, 4.9, [315739150, 688879268, 688879267]),
    534684103: ("cavenagh", 9.45, 3.9, [534684103]),
    41524384: ("bedok", 4, 6.4, [41524384]),
    329103217: ("jwalk", 4.1, 6, [329103217]),
    351310946: ("jwalk", 4.1, 6, [351310946]),
    320763064: ("jwalk", 4.1, 6, [320763064]),
    351310945: ("jwalk", 4.1, 6, [351310945]),
    368005349: ("jwalk", 4.1, 6, [368005349]),
    429038695: ("jwalk", 4.1, 6, [429038695]),
}
river = {"helix", "jubilee", "cavenagh"}


def trim(line, key):
    # Keep the bridge clear of enclosed shopping concourses. The short
    # western return on Alexandra Arch belongs to the pedestrian approach.
    if key == 41664963:
        return sh.LineString(list(line.coords)[4:])
    if key == 474288924:
        return substring(line, 0, 33.6)
    return line


def hits(tree, feature, d=0):
    return len(tree.query(feature, predicate="dwithin", distance=d)) > 0


def projects(paths, streets):
    major = sh.STRtree([i[1] for i in streets])
    retained = []
    existing = json.loads((src / "wayfinding.json").read_text())
    survey = sh.STRtree([sh.Polygon(p[-1]) for p in existing["bridges"]])
    used = set()
    for key, (style, width, below, ids) in featured.items():
        p = sh.line_merge(sh.MultiLineString([paths[i][0] for i in ids]))
        assert p.geom_type == "LineString", key
        retained.append((key, ids, trim(p, key), style, width, below))
        used.update(ids)
    # Collapse artificial OSM splits within one deck, except at junctions.
    candidates, ends = {}, defaultdict(list)
    for key, (p, t) in paths.items():
        if key in used or t.get("indoor") == "yes" or t.get("tunnel", "no") != "no":
            continue
        if t.get("name") in {"The Helix", "J-Walk", "Jubilee Bridge"}:
            continue
        if p.length > 300 or p.is_ring or hits(survey, p, 4):
            continue
        if not len(major.query(p, predicate="crosses")):
            continue
        candidates[key] = p
        for pt in (p.coords[0], p.coords[-1]):
            ends[pt].append(key)
    for key, p in sorted(candidates.items()):
        if key in used:
            continue
        used.add(key)
        ids = [key]
        for _ in range(6):
            changed = False
            for pt in (p.coords[0], p.coords[-1]):
                if len(ends[pt]) != 2:
                    continue
                for other in ends[pt]:
                    if other in used:
                        continue
                    merge = sh.line_merge(sh.MultiLineString([p, candidates[other]]))
                    if merge.is_simple and merge.length < 210:
                        ids.append(other)
                        used.add(other)
                        p, changed = merge, True
            if not changed:
                break
        if (
            not 12 <= p.length <= 210
            or math.dist(p.coords[0], p.coords[-1]) < p.length * 0.71
        ):
            continue
        t = paths[key][1]
        covered = t.get("covered") == "yes"
        cycle = t["highway"] == "cycleway"
        width = float(t.get("width", 3.6 if cycle else 2.65))
        retained.append((key, ids, p, "shelter" if covered else "walk", width, 5.5))
    return [
        (
            key,
            ids,
            p,
            kind,
            w,
            h,
            sorted({streets[i][0] for i in major.query(p, predicate="crosses")}),
        )
        for key, ids, p, kind, w, h in retained
    ]


def xy2(p):
    return [round(p.x, 2), round(p.y, 2)]


def coords(line):
    return [[round(x, 2), round(z, 2)] for x, z in line.coords]


def build(paths):
    streets, vehicles = roads()
    candidates = projects(paths, streets)
    walls, asphalt = obstacles([p for _, _, p, *_ in candidates])
    tracks = rail()
    toll = sh.STRtree(
        [
            sh.LineString([(x, z), (u, v)])
            for x, z, u, v, _ in json.loads((src / "erp.json").read_text())
        ]
    )
    reasons = Counter()
    output = []
    used = []
    for key, ids, source, style, width, clearance, crossed in candidates:
        custom = key in featured
        line = source.simplify(0.15)
        extent = line.buffer(width / 2, cap_style="flat", join_style="bevel")
        if not (
            line.is_simple and extent.geom_type == "Polygon" and not extent.interiors
        ):
            reasons["outline"] += 1
            continue
        if hits(tracks, extent, 1.25):
            if custom:
                print(key, style, "near MRT")
            reasons["rail"] += 1
            continue
        if hits(toll, extent, 3):
            reasons["toll"] += 1
            continue
        if any(p.distance(extent) < 1.2 for p in used):
            reasons["overlap"] += 1
            continue
        if not custom and hits(
            walls, substring(line, 4, line.length - 4), width * 0.44
        ):
            reasons["building"] += 1
            continue

        def solid(pt):
            return hits(walls, pt, 0.93)

        def valid(pt):
            return (
                not hits(vehicles, pt) and not solid(pt) and not hits(asphalt, pt, 1.04)
            )

        piers = []
        extension = [0, 0]

        # Prefer the mapped endpoints. For roads which occupy the last
        # metre of a centreline, test a short inset and the footway
        # margins. Never add a solid column in a traffic lane.
        def pier_at(end, line=line, width=width):
            for d in range(min(28, int(0.4 * line.length))):
                s = 1.04 + d * 0.5
                q = line.length - s if end else s
                pt = line.interpolate(q)
                if valid(pt):
                    return pt
                if width > 2.45:
                    a, b = line.interpolate(q - 0.35), line.interpolate(q + 0.35)
                    r = (width / 2 - 0.89) / 0.7
                    for sign in (-1, 1):
                        edge = sh.Point(
                            pt.x + (a.y - b.y) * r * sign, pt.y + (b.x - a.x) * r * sign
                        )
                        if valid(edge):
                            return edge

        if style == "orchard":
            pass  # suspended between two buildings
        elif style in river:
            # Mark the two abutments as well as the intermediate columns.
            # Cavenagh is suspended between both quays over open water.
            if style != "cavenagh":
                count = round(line.length / 46)
                piers = [
                    line.interpolate(i / count, normalized=True)
                    for i in range(1, count)
                ]
            for u in [1.08, line.length - 1.08]:
                pt, a, b = (line.interpolate(u + d) for d in [0, -0.5, 0.5])
                for sign in (-1, 1):
                    k = sign * (width * 0.5 - 0.94)
                    end = sh.Point(pt.x + (a.y - b.y) * k, pt.y + (b.x - a.x) * k)
                    if valid(end):
                        piers.append(end)
        elif style == "jwalk":
            piers = [v for side in [0, 1] if (v := pier_at(side)) is not None]
        else:
            piers = [pier_at(side) for side in [0, 1]]
            # Source lines often finish at the kerb, not on the stair landing.
            # Extend the stair landing by up to six metres along the recorded
            # end tangent. Do not shift any road-crossing part of the bridge.
            for end in [0, 1]:
                if piers[end] is not None or custom:
                    continue
                pos = list(line.coords)
                a, b = pos[-2:] if end else pos[:2][::-1]

                def forward(d, a=a, b=b):
                    return [
                        round(x + (x - y) * d / math.dist(a, b), 2)
                        for x, y in zip(b, a)
                    ]

                for step in range(3, 13):
                    foot = sh.Point(forward(step * 0.5 - 1))
                    if not valid(foot):
                        continue
                    tip = forward(step * 0.5)
                    addition = sh.LineString([b, tip]).buffer(
                        width / 2, cap_style="flat"
                    )
                    if (
                        hits(walls, addition, 0.2)
                        or hits(tracks, addition, 1.25)
                        or hits(toll, addition, 3)
                        or any(p.distance(addition) < 1.2 for p in used)
                    ):
                        continue
                    next_line = sh.LineString(
                        [*pos, tip] if end else [tip, *pos]
                    ).simplify(0.05)
                    shape = next_line.buffer(
                        width / 2, cap_style="flat", join_style="bevel"
                    )
                    if (
                        next_line.is_simple
                        and shape.geom_type == "Polygon"
                        and not shape.interiors
                    ):
                        line, extent = next_line, shape
                        piers[end] = foot
                        extension[end] = step * 0.5
                        break
            if None in piers:
                if custom:
                    print(key, style, "no support", piers)
                reasons["pier"] += 1
                continue
        if line.length > 82 and style not in river:
            for u in range(1, round(line.length / 51)):
                s = line.length * u / round(line.length / 51)
                for step in range(32):
                    d = s + math.ceil(step / 2) * (-1 if step % 2 else 1)
                    pt = line.interpolate(d)
                    if valid(pt) and all(pt.distance(q) > 15 for q in piers):
                        piers.append(pt)
                        break
        center = extent.centroid
        hull = list(extent.convex_hull.exterior.coords)
        size = math.ceil(max(math.dist(a, b) for a in hull for b in hull) * 10) * 0.1
        size = {164881537: 280, 41665003: 274, 41664963: 80, 534684103: 79.25}.get(
            key, round(size, 1)
        )
        output.append(
            [
                key,
                xy2(center),
                size,
                clearance,
                style,
                width,
                [xy2(p) for p in piers],
                coords(extent.exterior)[:-1],
                coords(line),
                ids,
                crossed,
                extension,
            ]
        )
        used.append(extent)
    print(len(candidates), "candidates,", len(output), "kept", reasons)
    print(Counter(row[4] for row in output))
    print(sum(max(row[-1]) > 0 for row in output), "extended stair landings")
    return output


if __name__ == "__main__":
    w = Walks()
    w.apply_file(sys.argv[1], locations=True, idx="flex_mem")
    output = build(w.paths)
    # Two gravel paths on a single planted bridge were previously
    # emitted as walkways. Replace those slots, then append the third
    # crossing. The remaining numerical indices in saves stay stable.
    green = json.loads((src / "ecolinks.json").read_bytes())["decks"]
    assert [d["way"] for d in green] == [502258427, 937011211, 1023095823]
    for deck, old in zip(green, (481532589, 481532592, None)):
        way = deck["way"]
        next_piece = [
            way,
            deck["centre"],
            deck["size"],
            deck["clearance"],
            "reserve",
            deck["width"],
            deck["piers"],
            deck["points"],
            deck["axis"],
            [way],
            [deck["street"]],
            [0, 0],
        ]
        if old:
            index = next(i for i, row in enumerate(output) if row[0] == old)
            output[index] = next_piece
        else:
            output.append(next_piece)
    print(len(output), "decks including", len(green), "planted crossings")
    target = src / "footbridges.json"
    target.write_text(json.dumps(output, separators=(",", ":")) + "\n")
