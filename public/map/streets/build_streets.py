#!/usr/bin/env python3
"""Rebuild the island street detail layers from Fly Around SG.
Usage: python build_streets.py /path/to/fly-around-sg /path/to/public/streets
Source snapshot c8254746c3e579b1c9bb9a5f6f60780d47d1383d. Python 3.10+ with Shapely 2.1+.
See CREDITS.txt for sources and README.txt for data format and assumptions.
"""

import argparse, collections, gzip, json, math
from pathlib import Path
from shapely import Polygon, get_parts
from shapely.geometry.polygon import orient

LAYERS = [
    "kerb",
    "lane",
    "arrow",
    "foot",
    "cross",
    "bollard",
    "bus",
    "shelter",
    "signals",
    "rd",
    "link",
    "rail",
]
CARS = (
    "primary",
    "secondary",
    "tertiary",
    "residential",
    "unclassified",
    "living_street",
    "busway",
    "road",
    "trunk",
    "motorway",
)


def nearest(x, z, a, b, c, d):
    u = c - a
    v = d - b
    s = max(0, min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v or 1)))
    dx = a + u * s - x
    dz = b + v * s - z
    return dx * dx + dz * dz, dx, dz


def paths(line):
    for j in range(2, len(line), 2):
        yield tuple(line[j - 2 : j + 2])


def shelter(x, z, roads):
    # Heading estimate only. The LTA bus stop source stores the surveyed
    # point but does not encode orientation, a shelter outline or a route list.
    best = float("inf")
    match = None
    for line, name, width in roads:
        for a, b, c, d in paths(line):
            d2, dx, dz = nearest(x, z, a, b, c, d)
            if d2 > 625:
                continue
            score = math.sqrt(d2) + (0.9 if not name else 0)
            if score >= best:
                continue
            best = score
            u = c - a
            v = d - b
            # Prefer a normal to the carriageway even at a road node.
            length = math.hypot(u, v) or 1
            sign = 1 if -dx * v + dz * u > 0 else -1
            match = (-v * sign / length, u * sign / length, name, width, math.sqrt(d2))
    if match is None:
        return [x, z, 0, ""], []
    nx, nz, name, width, offset = match
    heading = round(math.degrees(math.atan2(nx, -nz)), 1) % 360
    # Keep the surveyed point unchanged in bus. Move the roof back if the
    # road is directly beneath it, using at most a 3 m placement correction.
    delta = min(3, max(0, width / 2 + 1.6 - offset))
    cx = x - nx * delta
    cz = z - nz * delta
    roof = []
    for u, v in [(-4.7, -1.3), (-4.7, 1.3), (4.7, 1.3), (4.7, -1.3)]:
        roof.extend([round(cx - u * nz + v * nx, 2), round(cz + u * nx + v * nz, 2)])
    return [x, z, round(heading, 1), name], roof


def world(r, x0, z0):
    return [
        n // 10 if n % 10 == 0 else n / 10
        for n in (v + (z0 if i % 2 else x0) for i, v in enumerate(r))
    ]


def points(p, stride, x0, z0):
    for i in range(0, len(p), stride):
        yield world(p[i : i + 2], x0, z0) + p[i + 2 : i + stride]


def polygons(rings):
    # Clipping to decimetres can pinch a ring onto itself. Repair those few
    # cases here, before sending the resulting contours to the triangulator.
    geom = Polygon(
        list(zip(rings[0][::2], rings[0][1::2])),
        [list(zip(h[::2], h[1::2])) for h in rings[1:]],
    )
    if geom.is_valid:
        yield rings
        return
    for obj in get_parts(geom.buffer(0)):
        if obj.geom_type != "Polygon" or obj.area < 0.025:
            continue
        p = orient(obj, sign=-1)
        yield [
            [u for pt in r.coords[:-1] for u in pt] for r in [p.exterior, *p.interiors]
        ]


def build(source: Path, out: Path):
    out.mkdir(parents=True, exist_ok=True)
    raw = source / "public/island"
    chunks = collections.defaultdict(lambda: {k: [] for k in LAYERS})
    roads = collections.defaultdict(list)
    secondary = collections.defaultdict(list)
    dots = collections.defaultdict(list)
    markers = []
    keys = json.loads((raw / "index.json").read_text())["tiles"]
    for i, j, *_ in keys:
        t = json.loads(gzip.decompress((raw / "t" / f"{i}_{j}.gz").read_bytes()))
        x0 = i * 5120
        z0 = j * 5120
        for r in t.get("r", []):
            if r.get("tn") or r.get("br"):
                continue
            if r["k"] in CARS:
                target = roads
            elif r["k"] == "service" or r["k"].endswith("_link"):
                target = secondary
            else:
                continue
            target[i, j].append((world(r["p"], x0, z0), r.get("n", ""), r["w"]))
        for l in t.get("lane", []):
            if l[0] == "A4":
                dots[i, j].extend(paths(world(l[1:], x0, z0)))
        c = chunks[f"{i//4}_{j//4}"]
        for k in ["kerb", "foot", "cross", "rail"]:
            c[k].extend(world(q, x0, z0) for q in t.get(k, []))
        for q in t.get("rd", []):
            c["rd"].extend(
                polygons([world(ring, x0, z0) for ring in [q["p"], *q.get("H", [])]])
            )
        for q in t.get("link", []):
            c["link"].extend(poly[0] for poly in polygons([world(q, x0, z0)]))
        c["lane"].extend([[q[0], *world(q[1:], x0, z0)] for q in t.get("lane", [])])
        c["arrow"].extend(points(t.get("arrow", []), 4, x0, z0))
        c["bollard"].extend(points(t.get("bollard", []), 2, x0, z0))
        for x, z in points(t.get("bus", []), 2, x0, z0):
            markers.append((c, i, j, x, z))

    def near(table, i, j):
        for u in range(i - 1, i + 2):
            for v in range(j - 1, j + 2):
                yield from table.get((u, v), ())

    for c, i, j, x, z in markers:
        stop, roof = shelter(x, z, near(roads, i, j))
        if not roof:
            stop, roof = shelter(x, z, near(secondary, i, j))
        c["bus"].append(stop)
        c["shelter"].append(roof)
    chunks = {k: c for k, c in chunks.items() if any(c.values())}
    (out / "index.json").write_text(
        json.dumps(sorted(chunks), separators=(",", ":")) + "\n"
    )
    for key, c in chunks.items():
        # Fly Around SG estimates a signalised crossing by nearby dotted edge lines.
        for j, path in enumerate(c["cross"]):
            x = (path[0] + path[-2]) / 2
            z = (path[1] + path[-1]) / 2
            if any(
                nearest(x, z, *l)[0] < 16
                for l in near(dots, math.floor(x / 512), math.floor(z / 512))
            ):
                c["signals"].append(j)
        data = json.dumps(c, ensure_ascii=False, separators=(",", ":")).encode()
        (out / (key + ".bin")).write_bytes(
            gzip.compress(data, compresslevel=9, mtime=0)
        )
    print("chunks", {k: (out / (k + ".bin")).stat().st_size for k in sorted(chunks)})
    print("total", sum((out / (k + ".bin")).stat().st_size for k in chunks))
    print("layers", {k: sum(len(c[k]) for c in chunks.values()) for k in LAYERS})
    print(
        "unknown stops",
        [
            stop
            for c in chunks.values()
            for stop, roof in zip(c["bus"], c["shelter"])
            if not roof
        ],
    )
    print(
        "stops near market",
        sorted(
            [
                (math.hypot(x + 2624, z - 25), x, z, h, n)
                for c in chunks.values()
                for x, z, h, n in c["bus"]
            ]
        )[:6],
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("source", type=Path)
    p.add_argument("output", type=Path)
    args = p.parse_args()
    build(args.source, args.output)
