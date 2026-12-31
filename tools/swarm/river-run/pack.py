"""Rebuild the small ODbL river extract from the pinned game data, offline."""
import gzip
import json
from pathlib import Path


def load(name):
    with gzip.open('public/map/' + name + '.bin') as stream:
        return json.load(stream)


outline = load('overview')['water'][25]
bank = list(zip(outline[::2], outline[1::2]))
assert bank[288] == (-415, -200) and bank[408] == (-1927, -455)
# Trim the reservoir at the two ends and omit tiny rectangular cut-ins at
# the ferry steps. Sample each side independently: the inner and outer
# bends at Clarke Quay and the carp's belly are very different lengths.
left = [bank[i] for i in range(345, 287, -1) if i not in (334, 335, 336, 314, 302, 303, 296)]
left.append((-385, -235))
right = [(-1948, -457)] + [bank[i] for i in range(408, 461) if i not in (438, 452, 455, 457, 459)]
right.append((-363, -184))

# The route follows open water, not a straight interpolation between quays.
# Hand-picked fairway points from the same polygon; not navigation data.
channel = [(-1948,-474),(-1895,-478),(-1843,-497),(-1806,-530),(-1779,-575),
           (-1755,-599),(-1704,-623),(-1663,-630),(-1580,-625),(-1510,-631),
           (-1430,-650),(-1380,-671),(-1350,-669),(-1314,-648),(-1290,-621),
           (-1293,-570),(-1281,-524),(-1258,-486),(-1212,-458),(-1150,-481),
           (-1090,-508),(-1034,-546),(-958,-545),(-887,-525),(-810,-490),
           (-723,-441),(-696,-377),(-666,-275),(-620,-188),(-561,-131),
           (-497,-120),(-447,-146),(-406,-174),(-373,-209)]

# Two outer footpaths flank each road. Average their local bearings and
# intersect the inferred road axis with the two banks in the game.
paths = load('streets/-1_-1')['foot']
bridges = []
for name, a, b, width, clearance in [
    ('Clemenceau', -1478.6, -1516.2, 39, 5.6),
    ('Coleman', -894.4, -842.2, 42, 5.1),
    ('Elgin', -717.6, -740, 24, 4.8),
]:
    p, q = [next(f for f in paths if f[0] == x and -700 < f[1] < -400 and f[-1] > f[1]) for x in (a, b)]
    ends = [round((p[i]+q[i])/2, 2) for i in (0, 1, -2, -1)]
    bridges.append([name, *ends, width, clearance])

# Pedestrian axes. See SOURCES.txt for which bearings are inferred.
bridges.extend([['Alkaff',-1809,-582,-1763,-549,5,4.4],
                ['Ord',-1318.6,-675.7,-1341.1,-636.9,6.5,4.3],
                ['Read',-1206,-495,-1214,-437,12,4.4]])

names, rows, heights = load('rows')
sky = load('sky')['sky']
shops = [[i, sky[i][6], sky[i][4]] for i, district, street, flags, *_ in rows
         if names[street] == 'Boat Quay' and flags & 1 and sky[i][6] in range(4, 10)]
shops.sort(key=lambda r: sky[r[0]][1])
assert len(shops) >= 20
towers = [[x,z,w,d,h] for x,z,_,_,h,w,d,*_ in sky
          if -2200 < x < -150 and -970 < z < 240 and h > 12 and w > 10 and d > 10]
data = dict(left=left, right=right, channel=channel, roads=bridges, shops=shops, towers=towers)
out = Path('public/swarm/river-run/river.json')
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(data, separators=(',', ':'))+'\n')
print(bridges, len(shops), 'shop profiles,', len(towers), 'towers,', out.stat().st_size, 'bytes')
