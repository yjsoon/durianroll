"""Prepare the game's URA district boundaries, NParks trees and NHB points.
Usage: node --import tsx arrivals.ts | python public/map/build_neighbourhoods.py sub25.geojson trees.geojson mon.geojson
Requires Shapely 2.1+, NumPy. Dataset links are in NEIGHBOURHOODS.txt.
"""

import sys, json, gzip, math, re
import numpy as np
import shapely as sh
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlsplit

base = Path(__file__).parent
out = base.parent.parent / "src"


def read(key):
    p = base / (key + ".bin")
    return json.loads(gzip.decompress(p.read_bytes())) if p.exists() else {}


def dataset(i):
    return json.loads(Path(sys.argv[i]).read_text())["features"]


def xz(lon, lat):
    return (lon - 103.856) * 111291.6, (1.285 - lat) * 110574.6


def title(s):
    return " ".join(
        w if w in ("(MP)", "PLAB", "CBD") else w.lower().capitalize()
        for w in s.replace("S'PORE", "Singapore").split()
    )


def write(k, rows):
    (out / (k + ".json")).write_text(
        json.dumps(rows, ensure_ascii=False, separators=(",", ":")) + "\n"
    )


def flat(a):
    vals = []
    for x, z in a.coords[:-1]:
        p = [round(x), round(z)]
        if vals[-2:] != p:
            vals += p
    return vals


def fromring(a):
    return sh.Polygon(list(zip(a[::2], a[1::2])))


features = dataset(1)
zones = []
labels = []
for row in features:
    p = row["properties"]
    zone = title(p["SUBZONE_N"])
    area = title(p["PLN_AREA_N"])
    g = sh.transform(sh.geometry.shape(row["geometry"]), xz, interleaved=False)
    for poly in sh.get_parts(g):
        zones.append(poly)
        labels.append([zone, area])
parts = (
    sh.coverage_simplify(zones, 7.5)
    if sh.coverage_is_valid(zones)
    else sh.simplify(zones, 5)
)
regions = []
for names, p, q in zip(labels, zones, parts):
    if not q.is_valid:
        q = sh.simplify(p, 4)
    ring = flat(q.exterior)
    if len(ring) < 6 or not fromring(ring).is_valid:
        ring = flat(p.exterior)
    if len(ring) < 6:
        continue
    holes = [h for a in q.interiors if len(h := flat(a)) >= 6]
    regions.append([*names, ring, *holes])
write("neighbourhoods", regions)
print("Subzones", len(features), "polygon parts", len(regions), flush=True)

# Trees may be very close to an estimated building wall or road. Shift the
# visual trunk to the nearest clear piece of ground, retaining the original
# coordinates for the pin. Only allow a small correction.
reference = json.load(sys.stdin)


def points(line):
    return list(zip(line[::2], line[1::2]))


def poly(ring, holes=()):
    g = sh.Polygon(points(ring), [points(h) for h in holes])
    return g if g.is_valid else sh.make_valid(g)


overview = read("overview")
coast = [poly(a) for a in overview["land"]]
land = sh.STRtree(coast)
rivers = sh.STRtree([poly(a) for a in overview["water"] if len(a) >= 6])
static = [poly(a) for a in reference["fixed"] if len(a) >= 6] + [
    sh.Point(x, z).buffer(r * 0.72, quad_segs=6)
    for name, x, z, r in reference["landmarks"]
    if r
]
static = sh.STRtree(static)


@lru_cache(16)
def tile(i, j):
    k = f"{i}_{j}"
    d = read(k)
    f = read("streets/" + k)
    obs = [poly(p) for _, _, _, p, _ in d.get("b", ())]
    obs.extend(poly(p[0], p[1:]) for p in f.get("rd", ()))
    obs.extend(
        sh.LineString(points(p)).buffer(w * 0.5, quad_segs=2)
        for w, _, p in d.get("r", ())
        if len(p) >= 4 and w >= 2.8
    )
    obs.extend(sh.Point(x, z) for x, z, *_ in (*d.get("l", ()), *f.get("bollard", ())))
    obs.extend(sh.LineString(points(p)) for p in f.get("rail", ()) if len(p) >= 4)
    obs.extend(poly(p) for p in f.get("shelter", ()) if len(p) >= 6)
    return sh.STRtree(obs), sh.STRtree([sh.Point(x, z) for x, z, _ in d.get("t", ())])


def near(x, z, r):
    return [
        tile(i, j)
        for i in range(math.floor((x - r) / 2048), math.floor((x + r) / 2048) + 1)
        for j in range(math.floor((z - r) / 2048), math.floor((z + r) / 2048) + 1)
    ]


def free(x, z, arr, r, tree):
    p = sh.Point(x, z)

    def close(idx):
        return len(idx.query(p, predicate="dwithin", distance=r))

    return (
        len(land.query(p, predicate="within"))
        and not close(rivers)
        and not close(static)
        and not any(close(shape) or (not tree and close(t)) for shape, t in arr)
    )


def explore(x, z, tree):
    arr = near(x, z, 20 if tree else 200)
    if tree and free(x, z, arr, 1.04, True):
        return [x, z]
    for r in (
        [1, 2, 3, 4, 5, 6, 8, 10, 13, 16]
        if tree
        else [5, 7, 9, 11, 14, 18, 23, 29, 35, 42, 51, 61, 74, 92, 113, 134, 158, 184]
    ):
        n = 20 if tree else min(97, round(12 + r / 1.6))
        for k in range(n):
            a = 2 * math.pi * (k / n + 0.055 * r)
            px, pz = round(x - math.sin(a) * r, 2), round(z + math.cos(a) * r, 2)
            if free(px, pz, arr, 1.04 if tree else 1.5, tree):
                return [px, pz]
    return []


places = []
for trees in (True, False):
    for row in dataset(2 if trees else 3):
        d = row["properties"]
        x, z = (round(q, 2) for q in xz(*row["geometry"]["coordinates"]))
        site = urlsplit(d["HYPERLINK"])
        if trees:
            assert site.hostname == "heritagetrees.nparks.gov.sg"
            slug = site.path.strip("/")
            common, where = d["DESCRIPTION"].split(". Found", 1)
            label = common.split(" : ", 1)[1].strip() or " ".join(d["NAME"].split()[:2])
            note = (
                d["HT"] + " · " + where.strip().removeprefix("in ").removeprefix("at ")
            )
            plant = explore(x, z, True)
        else:
            assert site.hostname == "www.roots.gov.sg"
            slug = site.path.split("/national-monuments/")[1]
            label = d["NAME"]
            note = (
                (d.get("ADDRESSBLOCKHOUSENUMBER") or "")
                + " "
                + (d.get("ADDRESSSTREETNAME") or "")
            ).strip()
            plant = []
        point = explore(*(plant or [x, z]), False)
        places.append([x, z, label, " ".join(note.split()), slug, plant, point])
write("heritage", places)
print(
    "Pins",
    len(places),
    "tree sites",
    sum(bool(p[5]) for p in places),
    "safe approaches",
    sum(bool(p[6]) for p in places),
)
for p in places:
    if (not p[5] and p[4].startswith("ht-")) or not p[6]:
        print(p[2], p[3][:24], "marker only")
