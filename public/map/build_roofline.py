"""Join roof treatments to existing building IDs without changing collision data.

python3 public/map/build_roofline.py Singapore.osm.pbf mpbuildings.geojson
Requires NumPy, Shapely 2.1+ and osmium. Input sources and licence in SKYLINE.txt.
"""
from collections import Counter
import gzip
import json
from pathlib import Path
import sys

import numpy as np
import osmium
import shapely as sh

root = Path(__file__).parent
source, plan = sys.argv[1:]


def read(key):
    with gzip.open(root / (key + ".bin")) as f:
        return json.load(f)


def project(points):
    return np.c_[(points[:, 0] - 103.856) * 111291.6, (1.285 - points[:, 1]) * 110574.6]


def buildings():
    total = len(read("sky")["sky"])
    polygons = np.empty(total, dtype=object)
    for chunk in read("overview")["chunks"]:
        for _, _, _, pts, i in read(chunk)["b"]:
            polygons[i] = sh.Polygon(np.asarray(pts).reshape(-1, 2))
    assert not sh.is_missing(polygons).any()
    return sh.make_valid(polygons)


footprints = buildings()
index = sh.STRtree(footprints)
sizes = sh.area(footprints)
# The OSM tags describe a roof, whereas the plan describes building use.
# Match each layer independently. The contact area test for equipment
# intentionally uses the equipment's much smaller outline.
surveys = {}
facilities = Counter()
campus = {}
# The low three bits select the simplified silhouette. The remaining flags
# are independent. Keep these values in sync with src/roof-data.ts.
shapes = {
    "flat": 1,
    "gabled": 2,
    "gambrel": 2,
    "saltbox": 2,
    "round_gabled": 2,
    "hipped": 3,
    "equal_hipped": 3,
    "half-hipped": 3,
    "hipped-and-gabled": 3,
    "mansard": 3,
    "pyramidal": 4,
    "skillion": 5,
}
materials = {"grass": 16, "plants": 16, "metal": 32, "roof_tiles": 64}
uses = {"HDB": 1024, "HIGHER EDUCATIONAL INSTITUTION": 2048, "H&MC": 4096}
# Named colours give a broad family. Values below are illustrative swatches.
palette = {
    "brown": 0x885141,
    "grey": 0x989698,
    "red": 0xCF563B,
    "cyan": 0x5BA7B1,
    "blue": 0x486B9D,
    "maroon": 0x91403B,
    "lightgrey": 0xCDD1D3,
    "green": 0x5A975F,
    "orange": 0xE7893C,
    "darkgrey": 0x525C63,
    "black": 0x353741,
    "white": 0xFAF7F4,
    "violet": 0x8A70A7,
    "lightgreen": 0xA6BC6C,
    "lightblue": 0x9FCAD1,
    "teal": 0x3D8883,
    "beige": 0xE9D6B6,
    "navy": 0x375068,
    "black_(solar)": 0x354862,
}


def colour(tag):
    value = tag.strip().lower().replace("gray", "grey")
    if value.startswith("#") and len(value) == 7:
        try:
            return int(value[1:], 16)
        except ValueError:
            pass
    return palette.get(value, -1)


class Roofs(osmium.SimpleHandler):
    def way(self, obj):
        tags = obj.tags
        solar = "solar" in (tags.get("generator:source"), tags.get("plant:source"))
        rooftop = tags.get("location") in ("roof", "rooftop")
        leisure = tags.get("leisure")
        shape, paint = tags.get("roof:shape"), tags.get("roof:colour")
        surface = materials.get(tags.get("roof:material"), 0)
        if not (shape or paint or surface or solar or rooftop):
            return
        if not obj.is_closed() or len(obj.nodes) < 4 or not all(n.location.valid() for n in obj.nodes):
            return
        p = sh.Polygon(project(np.asarray([(n.lon, n.lat) for n in obj.nodes])))
        if not p.is_valid or p.area < 1:
            return
        js = index.query(p)
        if not len(js):
            return
        overlap = sh.area(sh.intersection(footprints[js], p))
        if solar or rooftop:
            best = overlap.argmax()
            if overlap[best] > p.area * 0.7:
                equipment = 128 if solar else {"swimming_pool": 256, "pitch": 512}.get(leisure, 0)
                if equipment:
                    facilities[int(js[best])] |= equipment
        if not (shape or paint or surface):
            return
        scores = overlap / (sizes[js] + p.area - overlap)
        best = scores.argmax()
        i, score = int(js[best]), scores[best]
        if score < 0.75 or (i in surveys and surveys[i][0] >= score):
            return
        flags = shapes.get(shape, 0) | surface
        if flags & 7 > 1 and tags.get("roof:orientation") == "across":
            flags |= 8
        hue = colour(paint or "")
        if flags or hue >= 0:
            surveys[i] = score, flags, hue


Roofs().apply_file(source, locations=True)


def surroundings():
    features = json.loads(Path(plan).read_text(encoding="utf8"))["features"]
    kinds = np.array([uses.get(f["properties"]["BLDG_TYPE"].strip(), 0) for f in features])
    raw = sh.from_geojson([json.dumps(f["geometry"]) for f in features])
    massing = sh.make_valid(sh.transform(raw, project))
    j, i = index.query(massing)
    overlap = sh.area(sh.intersection(footprints[i], massing[j]))
    score = overlap / (sizes[i] + sh.area(massing[j]) - overlap)
    for n in np.flatnonzero((score >= 0.75) & (kinds[j] > 0)):
        b = int(i[n])
        if b not in campus or score[n] > campus[b][0]:
            campus[b] = score[n], int(kinds[j[n]])


surroundings()
rows = []
for i in sorted(set(surveys) | set(facilities) | set(campus)):
    _, shape, hue = surveys.get(i, (0, 0, -1))
    bits = shape | facilities[i] | campus.get(i, (0, 0))[1]
    rows.append([i, bits, hue] if hue >= 0 else [i, bits])

raw = json.dumps(rows, separators=(",", ":")).encode()
(root / "roofline.bin").write_bytes(gzip.compress(raw, compresslevel=9, mtime=0))
print(len(rows), "IDs,", len(surveys), "roof treatments,", len(facilities), "equipment matches")
print("Planning layer", Counter(kind for _, kind in campus.values()))
print("OSM colour", sum(row[2] >= 0 for row in surveys.values()))
print("Shapes", Counter(row[1] & 7 for row in surveys.values()))
print("Flags", {flag: sum(row[1] & flag != 0 for row in rows) for flag in (8, 16, 32, 64, 128, 256, 512)})
