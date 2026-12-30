"""Prepare the cable station records and the optional ridge view.
Run from the repository root with the same Fly Around SG and OSM sources
as the rest of the map. See CABLE.txt. Requires numpy, shapely and osmium.
"""

import sys, gzip, json, math
from pathlib import Path
import numpy as np
import shapely as sh
import osmium

root = Path(__file__).resolve().parent
base = Path(sys.argv[1]) / "public/island"
osm = sys.argv[2]


def read(name):
    return json.load(gzip.open(root / (name + ".bin")))


def output(name, data):
    t = json.dumps(data, separators=(",", ":"), ensure_ascii=False).encode()
    if name.endswith(".bin"):
        t = gzip.compress(t, compresslevel=9, mtime=0)
    print(name, len(t))
    Path(name).write_bytes(t)


# Longitude and latitude projection shared with Fly Around SG.
def coords(p):
    return [
        round((p.lon - 103.856) * 111291.6, 1),
        round((1.285 - p.lat) * 110574.6, 1),
    ]


# Control points. Faber runs south, Sensoryscape west. Keep real surveyed
# supports even where two stand only a few metres apart at a crest.
ways = [28755868, 364599223]
stations = [[49671, 46860, 46962], [46991, 46988, 45113]]
# Fly Around SG T2 centreline in the link. The OSM stop is 0.8 m east.
names = {
    49671: "Faber Peak",
    46860: "HarbourFront Tower Two",
    46962: "Sentosa Cable Car Station",
    46991: "Sensoryscape Station",
    46988: "Imbiah Lookout Station",
    45113: "Siloso Point Station",
}
# Artistic heights for deck+grip. The deck clears the cabin by 0.5 m.
# Keep a roof above the occupied aperture of HarbourFront Tower Two.
rope = [
    [25.9, 43, 51.4, 88, 14.9],
    [11.6, 21, 23.5, 28, 23.4, 22, 22.3, 26, 23.8, 21, 19.4, 11.8],
]
stopNodes = {}


class Survey(osmium.SimpleHandler):
    def way(self, w):
        if w.id in ways:
            assert w.tags.get("aerialway") == "gondola"
            stopNodes[w.id] = [coords(p) for p in w.nodes]


Survey().apply_file(osm, locations=True)
faber = stopNodes[ways[0]][::-1]
sentosa = stopNodes[ways[1]]
assert len(faber) == 5 and len(sentosa) == 12
# Remove a bend in a station, add the hill support used in cableline.ts.
sentosa.pop(5)
sentosa.insert(7, [-4621, 3208.8])
paths = [faber, sentosa]
source = json.load((base / "index.json").open())["terrain"]
x0, z0, c = source["x0"], source["z0"], source["cell"]
assert (c, x0, z0) == (30, -28170, -20940)
heights = np.frombuffer(
    gzip.decompress((base / "terrain.bin").read_bytes()), "<i2"
).reshape(source["nz"], source["nx"])
# A single three-dimensional view spans just the south of the island. No
# atlas rows, profiles, photos, image servers or web APIs are needed for play.
l, t, r, b = -6960, -750, -870, 5310
h = heights[(t - z0) // c : (b - z0) // c + 1, (l - x0) // c : (r - x0) // c + 1]


def ground(x, z):
    col = (x - l) / c
    row = (z - t) / c
    j, i = int(row), int(col)
    u, v = col - i, row - j
    return round(
        0.1
        * (
            max(0, h[j, i]) * (1 - max(u, v))
            + max(0, h[j + 1, i + 1]) * min(u, v)
            + (
                max(0, h[j, i + 1]) * (u - v)
                if u > v
                else max(0, h[j + 1, i]) * (v - u)
            )
        ),
        1,
    )


sky = read("sky")["sky"]
chunks = []
for i in range(-4, 0):
    for j in range(-1, 3):
        if (root / f"{i}_{j}.bin").exists():
            chunks.append(read(f"{i}_{j}"))
footprints = {i: ring for ch in chunks for _, _, _, ring, i in ch["b"] if i in names}
lines = []
for k, path in enumerate(paths):
    out = []
    for i, (x, z) in enumerate(path):
        height = rope[k][i]
        role = {
            0: stations[k][0],
            2 if k == 0 else 4: stations[k][1],
            len(path) - 1: stations[k][2],
        }.get(i)
        row = {"x": x, "z": z, "h": height, "base": ground(x, z)}
        if role:
            poly = sh.Polygon(np.array(footprints[role]).reshape(-1, 2))
            assert poly.distance(sh.Point(x, z)) < 0.2
            u, v = sky[role][:2]
            assert abs(u - x) < 20 and abs(v - z) < 23
            width = max(
                math.hypot(x1 - x2, z1 - z2)
                for x1, z1 in poly.exterior.coords
                for x2, z2 in poly.exterior.coords
            )
            row.update(
                name=names[role],
                block=role,
                ring=footprints[role],
                size=round(max(width, sky[role][4]), 1),
            )
        elif k == 0 and i == 3:
            row.update(base=0)
        out.append(row)
    lines.append(out)
    print(
        "Line",
        k,
        len(path),
        round(sh.LineString(path).length, 1),
        [p["base"] for p in out],
    )
output("src/cable.json", lines)

# Drape a nearby slice of the existing street data and canopy samples over
# the fine terrain. Retain enough ground either side for portrait cameras.
path = sh.union_all([sh.LineString(line) for line in paths])
roads = []
for ch in chunks:
    for w, name, line in ch["r"]:
        if w < 2:
            continue
        q = sh.LineString(np.array(line).reshape(-1, 2))
        if q.distance(path) > 740:
            continue
        q = sh.segmentize(sh.simplify(q, 0.62), 16)
        roads.append(
            [round(w, 2), np.round(sh.get_coordinates(q).flatten(), 1).tolist()]
        )
trees = []
# The canopy map covers dense forest. Supplement it with the trees along
# the mapped roads and under the rope, except in station portals.
raw = read("canopy")["street"]
for x, z, w, d, green, isle in raw:
    dist = path.distance(sh.Point(x, z))
    if dist > 1500 or dist < w * 0.43 + 6:
        continue
    trees.append([x, z, round(w * 0.68, 1), d, green])
small = []
for ch in chunks:
    for x, z, d in ch["t"]:
        if abs(x + 4440) > 1570 or z < 600 or z > 4300:
            continue
        dist = path.distance(sh.Point(x, z))
        if 12 < dist < 370:
            small.append([x, z, d])
print("Ground", h.shape, len(roads), len(trees), len(small))
output(
    "public/map/ridges.bin",
    dict(x=l, z=t, step=c, h=h.tolist(), roads=roads, trees=trees, small=small),
)
