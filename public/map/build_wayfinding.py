"""Process the published SingaRide map under ODbL 1.0. See RIDE.txt.

python public/map/build_wayfinding.py path/to/extracted/map
Requires pyproj 3, NumPy, SciPy and Shapely 2. The input has data/street,
data/markings, data/map and data/transit from singaride.com/map-data/.
Keeps this layer separate from the original street tiles.
"""

from pathlib import Path
import gzip, json, math, re, sys, collections
from pyproj import Transformer
import shapely as sh
from scipy.spatial import cKDTree

base = Path(__file__).parent
source = Path(sys.argv[1]) / "data"
project = Transformer.from_crs(3414, 4326, always_xy=True)
out = base.parent.parent / "src"


def read(key):
    return json.loads(gzip.decompress((base / (key + ".bin")).read_bytes()))


def world(e, n):
    lon, lat = project.transform(e, n)
    return round((lon - 103.856) * 111291.6, 2), round((1.285 - lat) * 110574.6, 2)


def tile(x, z):
    return f"{math.floor(x/2048)}_{math.floor(z/2048)}"


def rows(folder, key=None):
    for p in sorted((source / folder).glob("*_*.json")):
        i, j = map(int, p.stem.split("_"))
        x, z = i * 256, (j + 1) * 256
        data = json.loads(p.read_text())
        for obj in (data.get(key, []) if key else data):
            yield x, z, obj


signals = collections.defaultdict(list)
for e, n, (u, v, h, code) in rows("street", "signals"):
    if code in ("P", "PC", "G", "N", "H", "G+", "R", "F", "T"):
        signals[world(e + u, n - v)].append((h, code))
words = []
for e, n, (text, kind, h, u, v) in rows("markings", "words"):
    text = text.replace(" -", "-")
    if re.fullmatch(r"[A-Z0-9:-]{1,10}", text.strip()) and text not in (
        "FOOTPRINTS",
        "TRIANGLE",
    ):
        x, z = world(e + u * 0.01, n - v * 0.01)
        words.append([x, z, h, text.strip()])
bridges = []
for item in json.loads((source / "transit/bridges.json").read_text()):
    flat = item["ring"]
    p = sh.Polygon([world(x, z) for x, z in zip(flat[::2], flat[1::2])])
    if not p.is_valid:
        p = max(
            (a for a in sh.get_parts(sh.make_valid(p)) if a.geom_type == "Polygon"),
            key=lambda a: a.area,
        )
    p = p.simplify(0.15)
    hull = list(p.convex_hull.exterior.coords[:-1])
    length = math.ceil(max(math.dist(a, b) for a in hull for b in hull) * 10) * 0.1
    if p.area < 15 or length < 8:
        continue
    # Find narrow end faces near opposite ends for the main piers. Prefer
    # the endpoints that sit furthest from through traffic.
    pts = list(p.exterior.coords)
    ends = [
        ((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5)
        for a, b in zip(pts, pts[1:])
        if 1.2 < math.dist(a, b) < 5.8
    ]
    if len(ends) < 2:
        ends = hull
    bridges.append((p, item, ends, length))
points = [
    *signals.keys(),
    *[(x, z) for x, z, _, _ in words],
    *[p.centroid.coords[0] for p, *_ in bridges],
]
keys = {
    tile(x + u, z + v)
    for x, z in points
    for u in [-160, 0, 160]
    for v in [-160, 0, 160]
}
keys.update(
    tile(*world(i * 256 + 128, j * 256 + 128))
    for i, j in [
        tuple(map(int, p.stem.split("_")))
        for p in (source / "map/buildings").glob("*_*.json")
    ]
)
available = set(read("overview")["chunks"])
measured = set(json.loads((base / "streets/index.json").read_text()))
asphalt = []
paint = []
blks = []
objects = []


def pts(a):
    return list(zip(a[::2], a[1::2]))


for key in sorted(keys & available):
    t = read(key)
    for h, f, n, v, idx in t["b"]:
        p = sh.Polygon(pts(v))
        if p.is_valid:
            blks.append(p)
            objects.append((h, f, n, idx))
    paint.extend(v[:2] for v in t.get("paint", []))
    if key in measured:
        s = read("streets/" + key)
        for a, *b in s["rd"]:
            p = sh.Polygon(pts(a), [pts(l) for l in b])
            if p.is_valid:
                asphalt.append(p)
print(len(objects), "buildings", len(asphalt), "road polygons")
roads = sh.STRtree(asphalt)
buildings = sh.STRtree(blks)


def onRoad(x, z):
    return len(roads.query(sh.Point(x, z), predicate="intersects")) > 0


def nearWall(x, z, d):
    return len(buildings.query(sh.Point(x, z), predicate="dwithin", distance=d)) > 0


ink = cKDTree(paint)
lettering = collections.defaultdict(list)
for x, z, h, text in words:
    if ink.query([x, z])[0] < 1.57:
        continue
    if not onRoad(x, z) or nearWall(x, z, 1.1):
        continue
    lettering[tile(x, z)].append([x, z, h, text])
lights = collections.defaultdict(list)
seen = set()
for (x, z), heads in signals.items():
    # Multiple heads can share a pole. Retain the main traffic direction,
    # or a crossing box for a pedestrian-only post. Don't put posts in lanes.
    if nearWall(x, z, 0.22):
        continue
    if onRoad(x, z):
        continue
    h, code = min(
        heads, key=lambda a: ["G", "G+", "N", "R", "T", "F", "H", "P", "PC"].index(a[1])
    )
    if any(
        (round(x * 2) + i, round(z * 2) + j) in seen
        for i in range(-1, 2)
        for j in range(-1, 2)
    ):
        continue
    seen.add((round(x * 2), round(z * 2)))
    lights[tile(x, z)].append([x, z, h, int(code in ("PC", "P"))])
links = []
for p, item, ends, length in bridges:
    clear = [
        (x, z)
        for x, z in ends
        if not len(
            roads.query(
                sh.box(x - 0.59, z - 0.59, x + 0.59, z + 0.59), predicate="intersects"
            )
        )
        and not nearWall(x, z, 0.83)
    ]
    if len(clear) < 2:
        continue
    a, b = max(((a, b) for a in clear for b in clear), key=lambda ab: math.dist(*ab))
    if math.dist(a, b) < length * 0.54:
        continue
    x, z = p.centroid.coords[0]
    links.append(
        [
            item["id"],
            round(x, 2),
            round(z, 2),
            round(length, 1),
            item["clearance"] or 5.5,
            int(item["roof"]),
            [[round(u, 2), round(v, 2)] for u, v in [a, b]],
            list(p.exterior.coords)[:-1],
        ]
    )
print("Bridges", len(links), "of", len(bridges))
names = {}
styles = {}
# Match by polygon IoU instead of nearest centre. An adjoining tower
# must never inherit the number or street name of its neighbour.
for folder in ["map/hdb", "map/buildings"]:
    for e, n, obj in rows(folder):
        hdb = folder.endswith("hdb")
        name = "Blk " + str(obj["block"]) if hdb else obj.get("name", "")
        wc, rc = obj.get("wallColour", ""), obj.get("roofColour", "")
        if not name and not wc and not rc:
            continue
        for ring in obj["polygons"]:
            if len(ring[0]) < 6:
                continue
            p = sh.Polygon([world(e + u, n - v) for u, v in pts(ring[0])])
            if not p.is_valid or p.area < 4:
                continue
            for i in buildings.query(p):
                h, f, original, idx = objects[i]
                if (hdb and not f.startswith("hdb")) or (
                    not hdb and f.startswith("hdb")
                ):
                    continue
                b = blks[i]
                a = p.intersection(b).area
                if a / (p.area + b.area - a) < 0.7:
                    continue
                if name and not original and len(name) <= 50 and not name.isnumeric():
                    names[idx] = name
                if not hdb and (wc or rc):

                    def tone(s):
                        return (
                            int(s[1:], 16)
                            if re.fullmatch(r"#[0-9A-Fa-f]{6}", s)
                            else None
                        )

                    if tone(wc) != None or tone(rc) != None:
                        styles[idx] = [tone(wc), tone(rc)]
result = dict(
    lights=lights, words=lettering, bridges=links, names=names, finishes=styles
)
print(
    "Lights",
    sum(map(len, lights.values())),
    "words",
    sum(map(len, lettering.values())),
    "names",
    len(names),
    "colours",
    len(styles),
)
(out / "wayfinding.json").write_text(
    json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n"
)
