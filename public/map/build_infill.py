"""Fill gaps around Durian Roll's canopy samples with fictional trees.
Run python -B public/map/build_infill.py with NumPy and Shapely >= 2.1.
Map sources and attribution: CREDITS.txt and VERGES.txt.
"""
from collections import defaultdict
import gzip
import json

import numpy as np
import shapely as sh

from build_verges import clear, free_space, pairs, read, root, streets, thin

world = read('overview')
land = sh.STRtree([sh.Polygon(pairs(p)) for p in world['land']])
_, obstacles, distances = streets()
for p in world['water']:
    obstacles.append(sh.Polygon(pairs(p)))
    distances.append(3)
for layer in ('greenery', 'park-canopy'):
    for cell, data in read(layer).items():
        i, j = map(int, cell.split('_'))
        for x, z, *_ in np.array(data).reshape(-1, 5):
            obstacles.append(sh.Point(i * 256 + x, j * 256 + z))
            distances.append(7)

# Stay close to existing groups, leaving open fields open. Use the same
# integer anchors on every rebuild, independent of tile traversal order.
rows = []
for x, z, _, height, forest, _ in read('canopy')['street']:
    seed = x * 37 + z * 17
    for dx, dz in ((-9, 4), (8, -6), (5, 11)) if forest else ((-8, 5), (8, -5)):
        h = min(21, max(8, height + (seed + dx) % 7 - 2))
        rows.append((x + dx, z + dz, h, min(74, h * 6), 7 if forest else 1))
# A denser fringe around the fictional Tekong outing. Leave an open
# promenade between the player start and the last bunk.
obstacles.append(sh.LineString([(19276, -13406), (19291, -13330)]))
distances.append(5)
for x in range(19000, 19900, 12):
    for z in range(-13900, -12900, 12):
        seed = (x * 37 + z * 17 + x * z) % 101
        h = 10 + seed % 10
        rows.append((x + seed % 7, z + seed // 15, h, min(74, h * 6), 6 if seed % 8 == 0 else 1))
rows = np.array(rows, dtype=int)
inside = land.query(sh.points(rows[:, :2]), predicate='within')[0]
rows = clear(rows[np.unique(inside)], obstacles, distances)
trees = thin(free_space(rows))
cells = defaultdict(list)
for x, z, h, r, k in trees:
    cells[f'{x // 256}_{z // 256}'].extend([x % 256, z % 256, h, r, k])
data = json.dumps(cells, separators=(',', ':'))
(root / 'infill.bin').write_bytes(gzip.compress(data.encode(), mtime=0))
print(len(trees), 'trees in', len(cells), 'cells')
