"""Repack the LTA traffic sign and word surveys from Fly Around SG.
Run after build_map. Inputs and units follow scripts/street/signs.py (MIT).
The primary sign faces are used. Avoid unattached supplementary plates,
placing a post inside a building, or putting street words on the grass.
"""

import gzip, json, sys, struct, math, collections
from pathlib import Path
import shapely as sh
import numpy as np

root = Path(__file__).parent


def read(n):
    return json.loads(gzip.decompress((root / (n + ".bin")).read_bytes()))


def pts(p):
    return list(zip(p[::2], p[1::2]))


data = gzip.decompress((Path(sys.argv[1]) / "public/island/signs.bin").read_bytes())
tiles = struct.unpack_from("<H", data)[0]
offset = 2 + 8 * tiles
rows = collections.defaultdict(lambda: [[], []])
total = collections.Counter()
for i in range(tiles):
    a, b, n, m = struct.unpack_from("<hhHH", data, 2 + 8 * i)
    for j in range(n + m):
        u, v, h, k = struct.unpack_from("<HHBB", data, offset)
        offset += 6
        x = round(512 * a + u / 10, 1)
        z = round(512 * b + v / 10, 1)
        paint = int(j >= n)
        if not paint:
            k &= 63
            if k in (1, 23, 28):
                continue
        key = f"{math.floor(x/2048)}_{math.floor(z/2048)}"
        rows[key][paint].append([x, z, h, k])
assert offset == len(data)
survey = set(json.loads((root / "streets/index.json").read_text()))
for key in read("overview")["chunks"]:
    c = read(key)
    old = (c.get("sign"), c.get("paint"))
    signs, words = rows[key]
    if not (signs or words or old[0] or old[1]):
        continue
    shapes = []
    if c["r"]:
        shapes = list(
            sh.buffer(
                [sh.LineString(pts(p)) for _, _, p in c["r"]],
                np.asarray([w * 0.5 for w, _, _ in c["r"]]),
                quad_segs=3,
            )
        )
    if key in survey:
        shapes.extend(
            sh.Polygon(pts(p[0]), [pts(a) for a in p[1:]])
            for p in read("streets/" + key)["rd"]
        )
    if words:
        ix = sh.STRtree(shapes)
        valid = set(
            ix.query(sh.points(np.array(words)[:, :2]), predicate="intersects")[0]
        )
        c["paint"] = [row for n, row in enumerate(words) if n in valid]
    if signs:
        shapes.extend(sh.Polygon(pts(p)) for _, _, _, p, _ in c["b"])
        ix = sh.STRtree(shapes)
        bad = set(
            ix.query(sh.points(np.array(signs)[:, :2]), predicate="intersects")[0]
        )
        c["sign"] = [row for n, row in enumerate(signs) if n not in bad]
    for k in ("sign", "paint"):
        if c.get(k):
            c[k] = [list(row) for row in dict.fromkeys(map(tuple, c[k]))]
        total[k] += len(c.get(k, ()))
        if not c.get(k):
            c.pop(k, None)
    if old != (c.get("sign"), c.get("paint")):
        (root / (key + ".bin")).write_bytes(
            gzip.compress(
                json.dumps(c, ensure_ascii=False, separators=(",", ":")).encode(),
                compresslevel=8,
                mtime=0,
            )
        )
print("LTA sign posts", total["sign"], "road words and triangles", total["paint"])
