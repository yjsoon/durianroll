"""Pack only the scenery within sight of the course. See public/map/LAP.txt.

Input data © OpenStreetMap contributors, ODbL 1.0, via Fly Around SG and
the Durian Roll tile build. For other credits see public/map/CREDITS.txt.
Tree locations are stylised. All distances in metres, x east and z south.

Run python3 tools/night-lap/build-city.py [--check] from the repository
root (Python 3.11+, Shapely 2.2.0). No network calls or extra source maps.
The JSON is loaded with the race. Buildings retain stable sky.bin IDs. Each
flat ring or road is [x0,z0,x1,z1,...] in decimetres. Trees are in metres.
"""
import gzip
import json
from pathlib import Path
import sys

from shapely.affinity import rotate
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.prepared import prep

root = Path(__file__).resolve().parents[2]
path = root / "src/night-lap/city-data.json"


def load(name):
    with gzip.open(root / f"public/map/{name}.bin") as file:
        return json.load(file)


def coords(flat):
    return list(zip(flat[::2], flat[1::2]))


def pack(points):
    return [round(v * 10) for pair in points for v in pair]


def parts(o):
    if o.is_empty:
        return
    if hasattr(o, 'geoms'):
        for child in o.geoms:
            yield from parts(child)
    else:
        yield o


lap = json.loads((path.parent / 'centreline.json').read_text())
points = lap['path']
line = LineString(points + points[:1]).simplify(.13)
pit = LineString(lap['pit'])
# Spline knots are less than 2.6 m apart. Leave a margin for smoothing,
# quantisation, planting widths, the left pit wall, tie-ins and the garages.
# x,z use the positive-south frame, so geometric right is driver's left.
left = LineString(points[-115:] + points[:96]).buffer(-35.6, single_sided=True)
avoid = unary_union([left, pit.buffer(8.8), line.buffer(9.7)])
local = line.buffer(560)
blocked = prep(avoid)
# Reserve the spectator stand opposite the pits.
grandstand = LineString(points[-105:] + points[:105]).buffer(30.4, single_sided=True)
trees_clear = prep(avoid.buffer(4.8).union(grandstand))

overview = load('overview')
sky = load('sky')['sky']
# Clip the ordinary map to the local horizon once, outside the browser.
# City land and each separate island retain the holes for the bay and river.
view = box(-2550, -3060, 3020, 1860)


def surfaces(key):
    return unary_union([Polygon(coords(flat)).buffer(0).intersection(view)
                        for flat in overview[key]
                        if len(flat) >= 6 and any(-4900 < x < 5100 and -4200 < z < 3700
                                                   for x, z in coords(flat))])


dry = surfaces('land').difference(surfaces('water')).simplify(1.1)
land = []
for island in parts(dry):
    if island.geom_type != 'Polygon' or island.area < 450:
        continue
    rings = [pack(island.exterior.coords[:-1])]
    rings += [pack(h.coords[:-1]) for h in island.interiors if Polygon(h).area > 500]
    land.append(rings)

# Skip over-track walkways, the unfinished NS Square site, pit building,
# and sites replaced by the bespoke models in landmarks.ts and civic.ts.
# Indices 77635, 77633, 77652, 81958 = 0_-1 rows 554, 552, 571, 710.
skip = {77635, 77633, 77652, 81958, 74416, 74448, 74415, 70658, 77621,
        70659, 70697}
buildings = []
roads = []
trees = []
reserved = []
for i, (x, z, _, _, height, w, d, angle, *_) in enumerate(sky):
    if not (-900 < x < 1400 and -1500 < z < 180):
        continue
    bounds = rotate(box(x - w / 2, z - d / 2, x + w / 2, z + d / 2), -angle)
    if blocked.intersects(bounds):
        skip.add(i)
# Detailed rings replace unsafe boxes, except where the original footprint
# also overlaps the course. A 1.3 m tolerance removes tiny facade jogs.
near = line.buffer(245)
clearances = {}
coastlines = {}
for tile in ('-1_-1', '0_-1', '-1_0', '0_0'):
    chunk = load(tile)
    for row, (h, kind, name, poly, idx) in enumerate(chunk['b']):
        if idx in (77635, 77633, 77652, 81958, 74416, 74448, 74415, 70658, 77621,
                   70659, 70697):
            continue
        ring = Polygon(coords(poly)).buffer(0)
        if not ring.intersects(local):
            continue
        if blocked.intersects(ring):
            skip.add(idx)
            continue
        if h < 3 or ring.area < 30:
            continue
        dist = ring.distance(line)
        if dist > 235 and h < 70 or dist > 365 and h < 110:
            continue
        simple = max(parts(ring), key=lambda o: o.area).simplify(.67 if dist < 72 else 1.48)
        if blocked.intersects(simple):
            continue
        skip.discard(idx)
        reserved.append(simple)
        buildings.append([idx, *pack(simple.exterior.coords[:-1])])
    # No duplicate decks. Stop road strips beyond the fences and before
    # bridge spans, to keep ordinary streets off the water.
    for w, name, poly in chunk['r']:
        if len(poly) < 4 or w < 3.3 or name in ('East Coast Parkway', 'Marina Coastal Expressway'):
            continue
        centre = LineString(coords(poly))
        if not near.intersects(centre):
            continue
        if w not in clearances:
            clearances[w] = avoid.buffer(w * .5 + .7)
            coastlines[w] = dry.buffer(-w * .5 - .65)
        lane = centre.intersection(near).difference(clearances[w]).intersection(coastlines[w])
        for section in parts(lane):
            if section.geom_type == 'LineString' and section.length >= 12:
                roads.append([round(w * 10), *pack(section.simplify(.63).coords)])
    for x, z, h in chunk['t']:
        p = Point(x, z)
        if not trees_clear.intersects(p) and p.distance(line) < 155 and dry.contains(p):
            trees.append([round(x), round(z), max(5, min(16, round(h)))])

walls = prep(unary_union(reserved).buffer(1.2))
trees = [p for p in trees if not walls.intersects(Point(*p[:2]))]
output = dict(land=land, buildings=sorted(buildings), omit=sorted(skip), roads=sorted(roads), trees=sorted(trees))
text = json.dumps(output, separators=(',', ':')) + '\n'
print({k: len(rows) for k, rows in output.items()}, len(text), 'bytes,', len(gzip.compress(text.encode())), 'gzip')
if '--check' in sys.argv:
    if path.read_text() != text:
        sys.exit('Race scenery differs. Re-run tools/night-lap/build-city.py')
else:
    path.write_text(text)
