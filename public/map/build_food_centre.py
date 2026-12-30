"""Bake a playable cutaway around the upper aisle at 30 Seng Poh Road.

Run from the repo root with Python 3 and Shapely 2. To check counts against
the NEA List of Government Markets Hawker Centres, pass the CSV as argv[1].
The perimeter comes from market.json (ODbL 1.0). The internal arrangement
is illustrative. Units are metres along the aisle and to its right.
"""

from pathlib import Path
import sys, csv, json, math
import random

from shapely.geometry import Polygon, Point, box
import shapely as sh

food, produce, active = 83, 259, 10
if len(sys.argv) > 1:
    with open(sys.argv[1]) as source:
        row = next(
            q
            for q in csv.DictReader(source)
            if q["name_of_centre"] == "Tiong Bahru Market"
        )
        assert int(row["no_of_cooked_food_stalls"]) == food
        assert int(row["no_of_mkt_produce_stalls"]) == produce

data = json.loads(Path("public/map/market.json").read_text())


def ring(k):
    return [(z + 55, 50 - x) for x, z in data[k]]


lot = Polygon(ring("outer"))
court = Polygon(ring("court"))
# A bridge crosses the light well for the invented playable aisle.
room = box(-8.8, -6.12, 35.1, 7.81)
bridge = room.buffer(0.2, join_style=2)
ramp = box(34.88, -2.65, 51, 2.65)
# The playable floor ends angled into the street. Leave stair treads and
# props a metre of clearance even at the two inside corners.
floor = lot.difference(court.difference(bridge)).difference(ramp)
keep = room.buffer(1.25, join_style=2).union(ramp.buffer(1.4, join_style=2))
dining = floor.difference(keep)


def polys(shape):
    return [p for p in sh.get_parts(shape) if p.area > 0.1]


def shapeplate(shape):
    out = []
    for g in polys(shape):
        out.append(
            [
                [[round(x, 3), round(z, 3)] for x, z in r.coords[:-1]]
                for r in [g.exterior, *g.interiors]
            ]
        )
    return out


def bays(free, number, w, d, walk, outer_pad=1.0):
    # Back-to-back pairs, with a foot aisle between rows. Prefer long runs
    # over isolated stalls. Pitch is computed before sampling centre lines.
    q = free.buffer(-outer_pad)
    sh.prepare(q)
    groups = []
    factor = 2 * d + walk
    for m in range(-math.ceil(63 / factor), math.ceil(67 / factor)):
        for side in [-1, 1]:
            z = m * factor + side * d / 2
            a = []
            for j in range(-15, 18):
                x = j * w
                if not q.contains(box(x - w / 2, z - d / 2, x + w / 2, z + d / 2)):
                    if a:
                        groups.append(a)
                    a = []
                    continue
                a.append([round(x, 3), round(z, 3), side])
            if a:
                groups.append(a)
    rand = random.Random(30)
    groups.sort(
        key=lambda g: len(g) * 0.14
        - abs(g[len(g) // 2][1]) * 0.022
        + rand.random() * 3.8,
        reverse=True,
    )
    used = []
    for a in groups:
        n = min(len(a), number - len(used))
        used.extend(a[:n])
    print("fitted", len(used), "of", sum(map(len, groups)), "possible bays")
    assert len(used) == number
    blocks = [box(x - w / 2, z - d / 2, x + w / 2, z + d / 2) for x, z, s in used]
    return used, sh.union_all(blocks)


upper, kiosks = bays(dining, food - active, 3.74, 2.71, 6.64)
lower, counters = bays(
    lot.difference(court).difference(ramp.buffer(1.02)), produce, 2.52, 2.16, 3.89
)
# The arcade's roof pulls back from the first few rows. The remaining
# rooftop is used as a carpark. Avoid adding cars to the dining room.
far = floor.difference(keep.buffer(17.3, join_style=2))
roof = (
    far.difference(kiosks.buffer(0.6, join_style=2))
    .buffer(-1.2, join_style=2)
    .buffer(1.2, join_style=2)
)


def seats(p):
    area = p.buffer(-1.41)
    sh.prepare(area)
    return [
        [round(x, 2), round(z, 2)]
        for j in range(-18, 19)
        for k in range(-13, 15)
        if area.contains(Point(x := k * 3.4 + (j % 2) * 1.5, z := j * 3.4))
    ]


tables = seats(dining.difference(kiosks.buffer(1.12)).difference(roof))
# A low wall with greenery around the open side. Save only spans with a
# clear view, excluding the colonnade and both ends of the travelator.
wall = court.boundary.difference(keep)
edges = [
    [[round(x, 2), round(z, 2)] for x, z in p.coords]
    for p in sh.get_parts(wall)
    if p.length > 1
]
# The camera can turn sideways on the ramp. Only cut the strip of
# adjacent floor on the camera side. The other wing still frames the view.
edges_of_ramp = [box(30.9, 2.64, 50, 10.1), box(30.9, -10.1, 50, -2.64)]
slots = [floor.intersection(p) for p in edges_of_ramp]
remaining = floor.difference(sh.union_all(edges_of_ramp))
assert abs(remaining.area + sum(p.area for p in slots) - floor.area) < 1.0e-5
payload = dict(
    floor=shapeplate(remaining),
    apron=[shapeplate(p) for p in slots],
    roof=shapeplate(roof),
    edges=edges,
    food=upper,
    produce=lower,
    tables=tables,
)
Path("src/market-wings.json").write_text(
    json.dumps(payload, separators=(",", ":")) + "\n"
)
print(len(upper), len(lower), len(tables), round(roof.area), round(floor.area))
