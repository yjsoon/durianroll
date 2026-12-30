#!/usr/bin/env python3
"""Cook Fly Around SG's simulated port and shipping data for Durian Roll.
python public/map/build_harbour.py path/to/fly-around-sg
Uses the overview produced by build_map.py. Only the standard library is needed.
The adapted data is ODbL 1.0. See HARBOUR.txt and CREDITS.txt.
"""
import collections
import gzip
import json
import math
import pathlib
import sys

here = pathlib.Path(__file__).resolve().parent
with gzip.open(here / "overview.bin") as f:
    overview = json.load(f)
with gzip.open(pathlib.Path(sys.argv[1]) / "public/island/working.bin") as f:
    source = json.load(f)
assert source["v"] == 1

# Index only the offshore coastlines. Tag each land-side pickup with its parent
# island so we can remove the whole yard as soon as that island lifts off.
rings = collections.defaultdict(list)
for i, (name, line) in enumerate(zip(overview["islands"], overview["land"])):
    if i == 0 or not name:
        continue
    pts = list(zip(line[::2], line[1::2]))
    for (x, z), (u, v) in zip(pts, pts[1:] + pts[:1]):
        if v == z:
            continue
        for b in range(math.floor(min(z, v) / 64), math.floor(max(z, v) / 64) + 1):
            rings[b].append((i, x, z, u, v))


def island(dm_x, dm_z):
    a, b = dm_x / 10, dm_z / 10
    result = set()
    for i, x, z, u, v in rings[math.floor(b / 64)]:
        if (v > b) != (z > b) and a < x + (b - z) * (u - x) / (v - z):
            result.symmetric_difference_update({i})
    return min(result, default=0)


data = {k: source[k] for k in ("date", "ships", "routes", "movers", "buoys")}
# Concrete areas have metre coordinates, wharf lines are in decimetres.
# Keep the original outlines. Some terminals in the source only have
# rows and wharves, so the renderer adds a narrow strip under each line.
data["yards"] = source["yards"]
data["quays"] = source["quays"]
data["cranes"] = [[*row, island(*row[1:3])] for row in source["cranes"]]
# A row is up to 300 m long. Retain its axis and bay count so play can
# break it into separate container stacks without storing all the pieces.
rows = [(*row[:4], 4 + (i % 3 == 0), i) for i, row in enumerate(source["rows"])]
rows.extend((x, z, h, m, tiers, seed) for m, x, z, h, tiers, seed in source["stacks"])
data["rows"] = [[*row, island(*row[:2])] for row in rows]
print("Offshore yards", collections.Counter(row[-1] for row in data["rows"]))
for k, rows in data.items():
    if isinstance(rows, list):
        print(k, len(rows))
raw = json.dumps(data, separators=(",", ":")).encode()
(here / "harbour.bin").write_bytes(gzip.compress(raw, compresslevel=9, mtime=0))
