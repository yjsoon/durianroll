"""Align kerbside yellow markings with the local asphalt and kerb lines.

Reads the LTA layers described in streets/CREDITS.txt. Each output pair
stores a street file lane index and signed centimetres towards the roadway.
Run with Python 3.10+, NumPy and Shapely 2.1+ after streets/build_streets.py.
"""

import gzip, json, argparse
from pathlib import Path
from collections import Counter
import numpy as np
import shapely as sh

base = Path(__file__).resolve().parent
src = base.parent.parent / "src"
stops = {"I": 0.37, "O": 0.52, "P": 0.71}
edges = Counter()
adjusted = Counter()
segments = {}
samples = 0
audit = Counter()


def xy(p):
    return np.array(p, dtype=np.float64).reshape(-1, 2)


def align(data):
    global samples
    kerbs = [sh.LineString(xy(p)) for p in data["kerb"] if len(p) > 3]
    roads = [sh.Polygon(xy(p), [xy(h) for h in holes]) for p, *holes in data["rd"]]
    if not roads or not kerbs:
        return []
    source = []
    for lane, (code, *p) in enumerate(data["lane"]):
        if code not in stops or len(p) < 4:
            continue
        edges[code] += 1
        path = sh.LineString(xy(p))
        if path.length < 0.3:
            continue
        source.append([lane, code, path])
    if not source:
        return []
    path = np.array([p for i, c, p in source])
    lengths = sh.length(path)
    counts = np.clip(np.ceil(lengths / 4).astype(int), 3, 150)
    group = np.repeat(np.arange(len(source)), counts)
    distance = (
        (np.arange(len(group)) - np.repeat(np.cumsum(counts) - counts, counts) + 0.5)
        * lengths[group]
        / counts[group]
    )
    samples += len(group)
    a = sh.get_coordinates(
        sh.line_interpolate_point(path[group], np.maximum(distance - 0.31, 0))
    )
    b = sh.get_coordinates(sh.line_interpolate_point(path[group], distance + 0.31))
    v = b - a
    norm = np.linalg.norm(v, axis=1)
    normal = np.column_stack((-v[:, 1], v[:, 0])) / np.maximum(norm[:, None], 0.001)
    centre = sh.get_coordinates(sh.line_interpolate_point(path[group], distance))
    # There must be mapped asphalt on only one side of the marking.
    tree = sh.STRtree(roads)

    def in_road(pos):
        i, j = tree.query(sh.points(pos), predicate="within")
        r = np.zeros(len(pos), dtype=bool)
        r[i] = True
        return r

    positive = in_road(centre + normal * 1.25)
    negative = in_road(centre - normal * 1.25)
    sign = positive.astype(int) - negative.astype(int)
    points = sh.points(centre)
    kt = sh.STRtree(kerbs)
    k = kt.nearest(points)
    curb = np.array(kerbs)[k]
    gap = sh.distance(points, curb)
    nearest = sh.get_coordinates(
        sh.line_interpolate_point(curb, sh.line_locate_point(curb, points))
    )
    dist = np.einsum("ij,ij->i", centre - nearest, normal)
    ok = (gap < 0.94) & (norm > 0.01) & (sign != 0) & (dist * sign >= -0.42)
    translated = []
    first = 0
    for (lane, code, path), count in zip(source, counts):
        r = slice(first, first + count)
        first += count
        valid = ok[r]
        direction = np.sign(np.sum(sign[r][valid]))
        agree = valid & (sign[r] == direction)
        if not direction or np.count_nonzero(agree) < 0.71 * count:
            continue
        delta = dist[r][agree] * direction
        # Ignore noisy matches round tight junctions. Choose a constant
        # correction per stroke so its shape and dash sequence survive.
        q = np.quantile(delta, [0.15, 0.85])
        if q[1] - q[0] > 0.62:
            continue
        amount = min(stops[code] + 0.33, stops[code] - q[0])
        if amount < 0.08:
            continue
        translated.append([lane, round(float(direction * amount * 100))])
    if not translated:
        return []
    # Validate the fitted lines on a second, denser set of probes. Check both
    # asphalt cover and clearance (kerb half-width plus the outermost paint).
    # Leave an ambiguous original line alone if the change creates clipping.
    probes = []
    sign = []
    radius = []
    stats = []
    for lane, cm in translated:
        code, *p = data["lane"][lane]
        a = xy(p)
        v = a[1:] - a[:-1]
        lengths = np.linalg.norm(v, axis=1)
        u = v / np.maximum(0.0001, lengths[:, None])
        n = np.column_stack((-u[:, 1], u[:, 0]))
        normals = np.zeros_like(a)
        normals[1:] += n
        normals[:-1] += n
        norm = np.maximum(0.0001, np.linalg.norm(normals, axis=1))
        scale = np.minimum(2.0, 2 / norm)
        scale[[0, -1]] = 1
        offset = normals * (scale / norm)[:, None] * (cm / 100.0)
        divisions = np.maximum(1, np.ceil(lengths / 0.75).astype(int))
        seg = np.repeat(np.arange(len(divisions)), divisions)
        t = (
            (
                np.arange(len(seg))
                - np.repeat(np.cumsum(divisions) - divisions, divisions)
                + 0.5
            )
            / divisions[seg]
        )[:, None]
        original = a[seg] + v[seg] * t
        probes.append(original)
        sign.append(original + offset[seg] * (1 - t) + offset[seg + 1] * t)
        radius.append(np.full(len(seg), {"I": 0.25, "P": 0.45, "O": 0.3}[code]))
        stats.append((lane, cm, code, len(seg)))
    clearance = np.concatenate(radius)

    def conflicts(positions):
        pos = np.vstack(positions)
        p = sh.points(pos)
        distance = sh.distance(p, kt.geometries[kt.nearest(p)])
        return (distance < clearance) | ~in_road(pos)

    before = conflicts(probes)
    after = conflicts(sign)
    edits = []
    first = 0
    for lane, cm, code, count in stats:
        r = slice(first, first + count)
        first += count
        # Reject corrections that make a single previously good point worse.
        if np.any(after[r] & ~before[r]) or np.count_nonzero(after[r]) > 0.08 * count:
            continue
        audit["samples"] += count
        audit["prior"] += int(before[r].sum())
        audit["after"] += int(after[r].sum())
        edits.append([lane, cm])
        adjusted[code] += 1
    return edits


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument(
    "--check",
    action="store_true",
    help="Check the existing table without writing changes",
)
args = parser.parse_args()
for f in sorted((base / "streets").glob("*.bin")):
    data = json.loads(gzip.decompress(f.read_bytes()))
    edits = align(data)
    if edits:
        segments[f.stem] = edits
assert len(segments) > 40
assert audit["after"] < 0.03 * audit["prior"]
table = src / "kerb-shifts.json"
if args.check:
    assert (
        json.loads(table.read_bytes()) == segments
    ), "The correction table needs rebuilding"
else:
    table.write_text(json.dumps(segments, separators=(",", ":")) + "\n")
print("Final checks", dict(audit))
print(
    "Markings",
    dict(edges),
    "samples",
    samples,
    "translated",
    dict(adjusted),
    "tiles",
    len(segments),
)
