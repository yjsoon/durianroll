"""Clear pickup centres off unlabelled road segments and mapped asphalt.

Read the deterministic placements from curbs.ts. Check exact assembled road
surfaces, back lanes and building footprints including both sides of every
chunk boundary. Store exclusions as sparse bit sets, per path and cluster.
"""

import gzip, json, sys
from pathlib import Path
import numpy as np
import shapely as sh

root = Path(__file__).parent


def read(key):
    return json.loads(gzip.decompress((root / (key + ".bin")).read_bytes()))


def pts(p):
    return list(zip(p[::2], p[1::2]))


def poly(o, holes=()):
    return sh.Polygon(pts(o), [pts(p) for p in holes])


def rows():
    for line in sys.stdin:
        if line.startswith("["):
            yield np.asarray(json.loads(line), dtype=float)


a = np.concatenate(list(rows()))
assert len(a) > 500000, "incomplete input from curbs.ts"
xy = sh.points(a[:, 3:5])
# Cats (10) and unsurveyed fallback walkers (11) follow straight
# patrols. Intersect the *entire* path with a margin for the body and
# side-to-side motion. Sampling two endpoints misses traffic islands.
mobile = np.isin(a[:, 2], [10, 11])
paths = sh.linestrings(np.stack((a[mobile, 3:5], a[mobile, 6:8]), axis=1))
xy[mobile] = sh.buffer(paths, 0.335, quad_segs=5)
index = sh.STRtree(xy)
why = np.zeros(len(xy), dtype=np.uint8)


def test(shapes, flag):
    if len(shapes):
        ids = index.query(shapes, predicate="intersects")[1]
        why[ids] |= flag


# The reserve crossings use tunnel tags. Their surface road strips are
# absent from parts of the tiled extract. Check the full covered width.
green = json.loads((root.parents[1] / "src/ecolinks.json").read_bytes())
test(
    [
        sh.LineString(pts(link["path"])).buffer(1.7 * link["lanes"] + 0.1)
        for link in green["links"]
    ],
    2,
)
overview = read("overview")
streets = set(json.loads((root / "streets/index.json").read_bytes()))
for key in overview["chunks"]:
    data = read(key)
    if key in streets:
        c = read("streets/" + key)
        # Preserve islands and gaps inside complex road polygons.
        test([poly(p[0], p[1:]) for p in c["rd"]], 1)
    if data["r"]:
        lines = [sh.LineString(pts(p)) for _, _, p in data["r"]]
        widths = np.array([w * 0.5 for w, _, _ in data["r"]])
        test(sh.buffer(lines, widths, quad_segs=3), 2)
    test([poly(p) for _, _, _, p, _ in data["b"]], 4)
test([poly(p) for p in overview["water"]], 8)
land = np.zeros(len(xy), dtype=bool)
land[index.query([poly(p) for p in overview["land"]], predicate="covers")[1]] = True
why[~land] |= 16
print(
    "Surface audit",
    len(xy),
    "excluded",
    np.count_nonzero(why),
    "retained",
    np.count_nonzero(why == 0),
)
for n, title in enumerate(
    ["asphalt", "centrelines", "buildings", "inland water", "sea"]
):
    selected = (why & (1 << n)) != 0
    print(
        title,
        int(selected.sum()),
        "of which small",
        int((selected & (a[:, 5] < 0.4)).sum()),
    )
print("Remaining small", np.count_nonzero((why == 0) & (a[:, 5] < 0.4)))
for key, name in [(10, "Cat paths"), (11, "Fallback pedestrian paths")]:
    chosen = a[:, 2] == key
    print(name, chosen.sum(), "retained", int((chosen & (why == 0)).sum()))
print(
    "Stationary points",
    int((~mobile).sum()),
    "retained",
    int((~mobile & (why == 0)).sum()),
)
if "--check" in sys.argv:
    assert np.count_nonzero(why) == 0
    sys.exit()
byRoad = {}
for road, f, k in a[why > 0, :3].astype(int):
    row = byRoad.setdefault(int(road), {})
    key = int(f)
    row[key] = row.get(key, 0) | (1 << int(k))
out = {k: [n for e in v.items() for n in e] for k, v in byRoad.items()}
print(len(byRoad), "paths with corrections")
data = read("life")
data["excluded"] = out
(root / "life.bin").write_bytes(
    gzip.compress(
        json.dumps(data, separators=(",", ":"), ensure_ascii=False).encode(), mtime=0
    )
)
