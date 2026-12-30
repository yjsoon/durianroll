"""Map tree-covered crossings and reconnect the four covered road sections.

Run after build_life and build_expressways, using the same BBBike PBF.
All coordinates are in the game's local east/south metre grid.
"""

import gzip
import json
import math
import sys
from pathlib import Path

import osmium
import shapely as sh

root = Path(__file__).resolve().parent
src = root.parents[1] / "src"
# The two gravel paths on the BKE bridge share one footprint. Only the
# outline represents a separate structure. BKE and Mandai lengths from
# the design references in ECOLINKS.txt. Bidadari uses its mapped axis.
spans = {
    502258427: ("BKE", 75, 5.7, 50, (13, 16), (0, 31)),
    937011211: ("Mandai Lake Road", 140, 5.65, 30, (0, 11), (4, 5)),
    1023095823: ("Bidadari Park Drive", None, 5, 19, (0, 11), (5, 6)),
}
covered = {1165406837, 1165406840, 1363176189, 1363176191}


def xy(n):
    return [
        round((n.lon - 103.856) * 111291.6, 2),
        round((1.285 - n.lat) * 110574.6, 2),
    ]


def read(key):
    return json.load(gzip.open(root / (key + ".bin")))


class Links(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.shapes = {}
        self.roads = {}

    def way(self, w):
        if w.id in spans:
            assert w.is_closed() and w.tags.get("man_made") in (
                "bridge",
                "wildlife_crossing",
            )
            self.shapes[w.id] = [xy(n) for n in w.nodes][:-1]
        if w.id in covered:
            assert w.tags.get("tunnel") == "yes" and w.tags.get("oneway") == "yes"
            self.roads[w.id] = (
                w.tags["name"],
                int(w.tags["lanes"]),
                [xy(n) for n in w.nodes],
            )


def road_links(ways):
    # Do not reorder the directed street array. Its positions are keys
    # in the lay-by, lane, street furniture and bus arrival tables.
    base = read("life")["roads"]
    pieces = []
    for key in sorted(covered):
        name, lanes, points = ways[key]

        def match(point, tail, name=name):
            return [
                i
                for i, (n, _, ow, p, _) in enumerate(base)
                if n == name
                and ow
                and math.dist(point, p[-2:] if tail else p[:2]) < 0.2
            ]

        [before] = match(points[0], True)
        [after] = match(points[-1], False)
        road = [
            *base[before][3][-2:],
            *[c for p in points[1:-1] for c in p],
            *base[after][3][:2],
        ]
        assert len(road) == 4, "Subdivide painted lane strips if source adds a bend"
        pieces.append(
            {
                "way": key,
                "street": name,
                "before": before,
                "after": after,
                "lanes": lanes,
                "path": road,
            }
        )
    return pieces


def banks(way, ax, pts, a, b, hazard):
    # Illustrative, short abutments on the flat street map. Sit the apron
    # under the end of the outline and fan it out towards the forest floor.
    result = []
    for i, (first, last) in enumerate([a, b]):
        c, d = ax[i], ax[1 - i]
        dx = (c[0] - d[0]) / math.dist(c, d)
        dz = (c[1] - d[1]) / math.dist(c, d)
        start, end = sorted(
            [pts[first], pts[last]], key=lambda p: -p[0] * dz + p[1] * dx
        )
        reach = 20 if way == 502258427 else 21 if way == 937011211 else 15

        def at(p, depth, lateral, dx=dx, dz=dz):
            return [
                round(p[0] + depth * dx - lateral * dz, 2),
                round(p[1] + depth * dz + lateral * dx, 2),
            ]

        foot = [
            at(start, -5, -0.45),
            at(end, -5, 0.45),
            at(end, reach, 4.6),
            at(start, reach, -4.6),
        ]
        pad = sh.Polygon(foot)
        assert pad.is_valid and not len(hazard.query(pad, predicate="intersects"))
        result.append(foot)
    return result


def build(w):
    links = road_links(w.roads)
    # Collision supports must lie inside the actual outline and outside
    # both the painted lanes and the reserved traffic envelope.
    obstacles = []
    for n, width, _, flat, _ in read("life")["roads"]:
        if n in ("Mandai Lake Road", "Bidadari Park Drive"):
            obstacles.append(
                sh.LineString(list(zip(flat[::2], flat[1::2]))).buffer(width / 2 + 1.8)
            )
    for r in links:
        a, b, c, d = r["path"]
        obstacles.append(sh.LineString([(a, b), (c, d)]).buffer(r["lanes"] * 1.7 + 2.1))
    for r in read("expressways")["routes"]:
        if r["code"] == "BKE":
            f = r["line"]
            obstacles.append(
                sh.LineString(
                    [(x / 10, z / 10) for x, z in zip(f[::2], f[1::2])]
                ).buffer(7.75)
            )
    hazard = sh.STRtree(obstacles)
    out = []
    for way, (name, length, clearance, width, a, b) in spans.items():
        pts = w.shapes[way]
        shape = sh.Polygon(pts)
        assert shape.is_valid and shape.area > 1400
        ax = [[(pts[i][j] + pts[k][j]) * 0.5 for j in [0, 1]] for i, k in [a, b]]
        axis = sh.LineString(ax)
        centre = [round(v, 2) for v in shape.centroid.coords[0]]
        # Use three piers per end. Keep the middle free of traffic
        # supports even where the entire carriageway is tagged as a tunnel.
        piers = []
        for end in [False, True]:
            u, v = ax[int(end)]
            dx = (ax[1][0] - ax[0][0]) / axis.length
            dz = (ax[1][1] - ax[0][1]) / axis.length
            for off in (-width * 0.32, 0, width * 0.32):
                for step in range(5, 36):
                    t = step * 0.5 * (-1 if end else 1)
                    pos = [
                        round(u + dx * t - dz * off, 2),
                        round(v + dz * t + dx * off, 2),
                    ]
                    pt = sh.Point(pos)
                    if not shape.buffer(-1.15).covers(pt) or len(
                        hazard.query(pt, predicate="intersects")
                    ):
                        continue
                    piers.append(pos)
                    break
        assert len(piers) == 6, (way, piers)
        out.append(
            {
                "way": way,
                "street": name,
                "centre": centre,
                "points": pts,
                "piers": piers,
                "axis": [[round(v, 2) for v in p] for p in ax],
                "banks": banks(way, ax, pts, a, b, hazard),
                "clearance": clearance,
                "width": width,
                "size": length or round(axis.length, 1),
            }
        )
    return {"decks": out, "links": links}


if __name__ == "__main__":
    w = Links()
    w.apply_file(sys.argv[1], locations=True, idx="flex_mem")
    data = build(w)
    (src / "ecolinks.json").write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(len(data["decks"]), "green bridges and", len(data["links"]), "one-way links")
