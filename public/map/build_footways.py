"""Extract paved ground from SingaRide's metre grid. See RIDE.txt for credits.

python public/map/build_footways.py /path/to/singaride
Requires numpy, contourpy 1.3+, shapely 2.1+, pyproj and the street index.
The files are an optional background below the road and footpath vectors.
"""

import gzip, json, struct, math, sys
from pathlib import Path
from collections import defaultdict, Counter
import contourpy as cp
import numpy as np
import shapely as sh
from pyproj import Transformer

root = Path(__file__).resolve().parent
src = root.parent.parent / "src"
ground = Path(sys.argv[1]) / "tiles/ground"
street = set(json.loads((root / "streets/index.json").read_bytes()))
out = root / "footways"
out.mkdir(exist_ok=True)
convert = Transformer.from_crs(3414, 4326, always_xy=True)
# Four independent materials. Where the ground and kerb disagree, the
# kerb and asphalt will still draw above the lower paved ground.
kinds = (3, 4, 5, 8)
minimum = {3: 6, 4: 4, 5: 12, 8: 4}
totals = Counter()
counts = Counter()
packets = defaultdict(list)
axis = np.r_[0, np.arange(0.5, 256, 1), 256]


def project(e, n):
    lon, lat = convert.transform(e, n)
    return (lon - 103.856) * 111291.6, (1.285 - lat) * 110574.6


def clean(ring):
    # Apply the same transformation along shared tile edges, before
    # rounding each point to the 10 cm grid used by the street survey.
    coords = sh.get_coordinates(ring)
    u, v = project(e + coords[:, 0], n - coords[:, 1])
    return np.column_stack((u, v))


def encode(line, ix, iz):
    coords = sh.get_coordinates(line)[:-1]
    return np.rint((coords - [ix * 2048, iz * 2048]) * 10).astype(int).ravel().tolist()


def save(poly, kind):
    if poly.area < minimum[kind]:
        return
    gis = sh.Polygon(
        clean(poly.exterior),
        [clean(hole) for hole in poly.interiors if sh.Polygon(hole).area > 2],
    )
    snapped = sh.set_precision(gis if gis.is_valid else gis.buffer(0), 0.1)
    for p in sh.get_parts(snapped):
        if p.geom_type != "Polygon" or p.area < minimum[kind]:
            continue
        x0, z0, x1, z1 = p.bounds
        ix = math.floor((x0 + x1) / 4096)
        iz = math.floor((z0 + z1) / 4096)
        key = f"{ix}_{iz}"
        if key in street:
            packets[key].append(
                [
                    kind,
                    encode(p.exterior, ix, iz),
                    *[encode(h, ix, iz) for h in p.interiors],
                ]
            )
            totals[kind] += p.area
            counts[kind] += 1


for f in sorted(ground.glob("*_*.tile")):
    i, j = map(int, f.stem.split("_"))
    e = i * 256
    n = (j + 1) * 256
    data = gzip.decompress(f.read_bytes())
    magic, version, size, _ = struct.unpack_from("<IIII", data)
    assert magic == 0x47534152 and version == 1
    layer = json.loads(data[16 : 16 + size])["ground"]
    if not layer:
        continue
    a = layer["surface"]["at"] + 16 + size
    raw = np.frombuffer(data, dtype=np.uint8, count=65536, offset=a).reshape(256, 256)
    for kind in kinds:
        mask = raw == kind
        if np.count_nonzero(mask) < minimum[kind]:
            continue
        # Border samples extend by half a square metre to the exact tile edge.
        field = cp.contour_generator(
            x=axis, y=axis, z=np.pad(mask, 1, mode="edge"), fill_type="OuterOffset"
        )
        points, offsets = field.filled(0.5, 1.5)
        for coords, cuts in zip(points, offsets):
            if coords.shape[0] < 7:
                continue
            if len(cuts) == 2:
                span = np.ptp(coords, axis=0)
                if span[0] * span[1] < minimum[kind]:
                    continue
            rings = np.split(coords, cuts[1:-1])
            p = sh.Polygon(rings[0], rings[1:])
            if p.area < minimum[kind]:
                continue
            p = p.simplify(0.68 if kind in (3, 4, 8) else 0.82, preserve_topology=True)
            save(p, kind)
assert len(packets) > 20 and set(counts) == set(kinds)
for key, rows in sorted(packets.items()):
    text = json.dumps(rows, separators=(",", ":")).encode()
    (out / (key + ".bin")).write_bytes(gzip.compress(text, compresslevel=9, mtime=0))
(src / "footways.json").write_text(
    json.dumps(sorted(packets), separators=(",", ":")) + "\n"
)
print(
    "Tiles",
    len(packets),
    "polygons",
    counts,
    "m²",
    {k: round(v) for k, v in totals.items()},
)
print(
    "Bytes",
    sum((out / (k + ".bin")).stat().st_size for k in packets),
    "vertices",
    sum(len(l) // 2 for p in packets.values() for r in p for l in r[1:]),
)
