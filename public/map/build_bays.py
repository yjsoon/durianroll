"""Place buses on the nearside of their directed street, using the LTA kerb.

Measure cross sections at both axle groups and the middle of each bus.
Choose the kerb nearest the pole which also has room for the vehicle.
Only the short local approach and departure change lanes. Keep an OSM
lane fallback where the detailed street survey has no usable edge.
"""

from pathlib import Path
from functools import lru_cache
from collections import Counter
import math, json, gzip, sys
import shapely as sh
import numpy as np

root = Path(__file__).parent
folder = Path(sys.argv[1]) if len(sys.argv) > 1 else root


def read(file):
    return json.loads(gzip.decompress(file.read_bytes()))


def coords(p):
    return list(zip(p[::2], p[1::2]))


def poly(rings):
    return sh.Polygon(coords(rings[0]), [coords(r) for r in rings[1:]])


@lru_cache(9)
def survey(i, j):
    file = root / "streets" / f"{i}_{j}.bin"
    data = read(file) if file.exists() else {}
    return (
        sh.STRtree(
            [sh.LineString(coords(l)) for l in data.get("kerb", []) if len(l) >= 4]
        ),
        sh.STRtree([poly(r) for r in data.get("rd", [])]),
    )


net = read(folder / "life.bin")
stops = {row[2]: row for row in net["stops"]}
stats = Counter()
bays = {}
points = []
for name, width, ow, flat, stations in net["roads"]:
    if not stations:
        continue
    line = sh.LineString(coords(flat))
    base = max(0, 0.5 * width - 1.79) if ow else max(0.98, 0.5 * width - 1.68)
    for at, code, route, _ in stations:
        u, v = stops[code][:2]
        pt = line.interpolate(at)
        a = line.interpolate(max(0, at - 0.01))
        b = line.interpolate(at + 0.01)
        length = math.hypot(b.x - a.x, b.y - a.y)
        if length < 0.0001:
            continue
        dx, dz = (b.x - a.x) / length, (b.y - a.y) / length
        lateral = (u - pt.x) * dz - (v - pt.y) * dx
        points.append(
            (
                math.floor(u / 2048),
                math.floor(v / 2048),
                code,
                pt.x,
                pt.y,
                dx,
                dz,
                base,
                lateral,
                width,
                ow,
            )
        )

# On these narrow approaches a twelve-metre bus at a full kerb
# offset would overlap a mapped facade. Pull in less, leaving the
# adjacent pole and all scheduled distances unchanged.
clear = {
    "40231": 7.72,
    "46349": 0.16,
    "05259": 2.52,
    "01229": 2.53,
    "03151": 5.46,
    "97071": 0.4,
    "05241": 0.53,
    "05431": 1.64,
    "07241": 2.72,
    "13101": 1.56,
    "05189": 0.84,
    "81069": 3.52,
}

for i, j, code, x, z, dx, dz, base, pole, width, ow in sorted(points):
    # A marked kerb can cross an input tile boundary.
    local = []
    for k in range(math.floor((x - 35) / 2048), math.floor((x + 35) / 2048) + 1):
        for l in range(math.floor((z - 35) / 2048), math.floor((z + 35) / 2048) + 1):
            local.append(survey(k, l))

    def hits(at):
        a = x + dx * at
        b = z + dz * at
        ray = sh.LineString([(a, b), (a + dz * 26, b - dx * 26)])
        result = []
        for edges, _ in local:
            ids = edges.query(ray, predicate="intersects")
            if not len(ids):
                continue
            for u, v in sh.get_coordinates(sh.intersection(edges.geometries[ids], ray)):
                side = (u - a) * dz - (v - b) * dx
                if 2.1 < side <= pole + 8 and abs(side - base) < 12:
                    result.append(side)
        return sorted(result)

    mid = hits(0)
    approach = hits(-4.2)
    departure = hits(4.4)
    candidates = []
    for side in mid:
        if abs(pole - side) > 7.8:
            continue
        if side - 1.58 < (-0.15 if ow else 0.87):
            continue
        support = [
            min([abs(v - side) for v in group] + [8]) for group in (approach, departure)
        ]
        # Reject islands, medians and kerbs from intersecting roads.
        if max(support) > 3.4 or sum(support) > 4.3:
            continue
        center = side - 1.58
        score = abs(side + 1.4 - pole) + 0.54 * sum(support) + 0.09 * abs(center - base)
        candidates.append((score, center))
    if candidates:
        test = np.asarray([c[1] for c in candidates])
        dist = test[:, None, None] + np.array([-1.12, 0, 1.12])[None, None, :]
        t = np.array([-4.2, 0, 4.4])[None, :, None]
        sample = sh.points(x + dx * t + dz * dist, z + dz * t - dx * dist).ravel()
        surface = np.zeros(len(sample), dtype=bool)
        for _, asphalt in local:
            surface[asphalt.query(sample, predicate="within")[0]] = True
        checks = surface.reshape(-1, 3, 3).sum((1, 2))
        # The renderer includes the centreline road underneath the kerb fill.
        candidates = [
            pair
            for pair, n in zip(candidates, checks)
            if n >= 7 or pair[1] + 1.3 < width * 0.5
        ]
    chosen = base
    if candidates:
        chosen = min(candidates)[1]
        stats["kerb"] += 1
    else:
        stats["lane"] += 1
    # These two surveyed lay-bys have traffic islands or a split kerb.
    # Follow the inspected arcs overlaid in survey.ts.
    if code == "10141":
        chosen = 9.2
    if code == "03509":
        chosen = 7.42
    if code in ("10149", "03501"):
        chosen = base
    if code in clear:
        assert ow
        chosen = min(chosen, clear[code])
        stats["adjusted"] += 1
    bays[code] = round(-chosen, 3)
    if abs(chosen - base) > 0.25:
        stats["pull in"] += 1
    if abs(pole - chosen) > 7:
        stats["pole offset >7m"] += 1
print(len(points), "stop locations", stats, flush=True)
assert len(bays) == len(net["calls"])
net["bays"] = bays
(folder / "life.bin").write_bytes(
    gzip.compress(
        json.dumps(net, separators=(",", ":"), ensure_ascii=False).encode(), mtime=0
    )
)
