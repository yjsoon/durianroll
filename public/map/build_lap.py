"""Build the night lap from the Singapore BBBike OSM snapshot. See LAP.txt.

    python3 public/map/build_lap.py [Singapore.osm.pbf] [--check] [--archive]

Only the offline importer needs pyosmium. Distances are metres. A complex
number stores east as its real part and south as its imaginary part.
"""

import argparse
import hashlib
import json
from bisect import bisect_right
from cmath import phase
from math import copysign, cos, exp, pi, sin, tan
from pathlib import Path

import osmium

OUTPUT = Path(__file__).resolve().parents[2] / "src/night-lap/centreline.json"
PBF = "4ee466c2581ff8fb9680593ac2353250ca2c53a45f3daad371699e79ec68fe69"
ARCHIVE = OUTPUT.parents[2] / "tools/night-lap/lap_source.osm.pbf"
ARCHIVE_SHA = "31e68b99e98f10e48e01a7b26ddc99b2d2118a493830936d3849520c1f31acf2"
CIRCUIT = 421263
STRAIGHT = 686335807

# Numbered bends in driving order, using nearby mapped nodes as station markers.
# Position on a broad bend is approximate. These are not racing-line telemetry.
TURNS = [
    3076643623, 5411304502, 3076643628, 1446076215, 6340950173,
    1832823669, 172510077, 233879753, 232353226, 6856578455,
    4451336947, 9383172239, 9569954754, 233879421, 2466494375,
    14014460565, 3076644036, 3076643589, 5411304513,
]


def save_archive(members, locations, ways):
    """Keep the relation topology and integer-grid coordinates only."""
    ARCHIVE.parent.mkdir(parents=True, exist_ok=True)
    with osmium.SimpleWriter(ARCHIVE, overwrite=True) as writer:
        for node, loc in sorted(locations.items()):
            writer.add_node(osmium.osm.mutable.Node(id=node, location=loc))
        for way, nodes in sorted(ways.items()):
            writer.add_way(osmium.osm.mutable.Way(id=way, nodes=nodes))
        refs = [(kind, ref, role) for ref, kind, role in members]
        writer.add_relation(osmium.osm.mutable.Relation(
            id=CIRCUIT, version=107, members=refs,
            tags={"type": "circuit", "name": "Marina Bay Street Circuit"},
        ))


def extract(pbf, archive=False):
    with pbf.open("rb") as f:
        digest = hashlib.file_digest(f, "sha256").hexdigest()
    if digest not in (PBF, ARCHIVE_SHA):
        raise ValueError("Different OSM snapshot. Review route and corner anchors first.")
    if archive and digest != PBF:
        raise ValueError("--archive requires the original Singapore BBBike file.")
    members = []
    for obj in osmium.FileProcessor(pbf, osmium.osm.RELATION).with_filter(
        osmium.filter.IdFilter([CIRCUIT])
    ):
        members = [(m.ref, m.type, m.role) for m in obj.members]
    if len(members) != 102:
        raise ValueError("Incomplete circuit relation")
    special = {role: ref for ref, _, role in members if role in ("start", "finish", "pitlane")}
    ids = [ref for ref, kind, _ in members if kind == "w"]
    ways, locations = {}, {}
    reader = osmium.FileProcessor(pbf).with_locations().with_filter(
        osmium.filter.EntityFilter(osmium.osm.WAY)
    ).with_filter(osmium.filter.IdFilter(ids))
    for way in reader:
        ways[way.id] = [n.ref for n in way.nodes]
        for n in way.nodes:
            locations[n.ref] = (n.lon, n.lat)
    if archive:
        save_archive(members, locations, ways)
    points = {node: complex((lon - 103.856) * 111291.6, (1.285 - lat) * 110574.6)
              for node, (lon, lat) in locations.items()}

    # The relation lists some members out of sequence, and role directions
    # disagree with the race. Follow shared endpoints from the one-way pit
    # straight. Keep the parallel pit lane out of the lap.
    pit = ways.pop(special["pitlane"])
    ring = ways.pop(STRAIGHT)
    while ways:
        ends = [(k, v) for k, v in ways.items() if ring[-1] in (v[0], v[-1])]
        if len(ends) != 1:
            raise ValueError(f"Expected one continuation at {ring[-1]}")
        k, seq = ends[0]
        del ways[k]
        ring.extend(seq[1:] if seq[0] == ring[-1] else seq[-2::-1])
    if ring[0] != ring.pop() or len(set(ring)) != len(ring):
        raise ValueError("Expected a closed, simple route")
    first = ring.index(special["start"])
    ring = ring[first:] + ring[:first]
    return ring, points, pit, special["finish"]


def distances(path):
    s = [0.0]
    for a, b in zip(path, path[1:]):
        s.append(s[-1] + abs(b - a))
    return s


def point_at(q, s, m):
    i = bisect_right(s, m) - 1
    return q[i] + (q[i + 1] - q[i]) * ((m - s[i]) / (s[i + 1] - s[i]))


def blend(d, reach):
    return (1 + cos(min(d / reach, 1) * pi)) / 2


def fillet(dense, step, q, s, a, b, radius, outside, taper):
    """Blend in a tangent circular turn between the measured street axes.

    The axis intersection can lie beyond both streets (Fullerton hairpin).
    Move the arc a little to the outside so the apex stays over pavement.
    """
    u = (q[a] - q[a - 1]) / (s[a] - s[a - 1])
    v = (q[b + 1] - q[b]) / (s[b + 1] - s[b])
    offset = (q[b] - q[a]) / u
    approach = offset.real - offset.imag / (v / u).imag * (v / u).real
    exit_dist = -offset.imag / (v / u).imag
    apex = q[a] + approach * u
    turn = phase(v / u)
    forward = (u + v) / abs(u + v)
    inward = forward * 1j * copysign(1, turn)
    leg = radius * abs(tan(turn / 2))
    start, end = s[a] + approach - leg, s[b] + exit_dist + leg
    centre = apex + inward * ((radius - outside) / cos(turn / 2))
    for i in range(int((start - taper) / step), int((end + taper) / step) + 1):
        d = step * i
        t = (min(1, max(0, (d - start) / (end - start))) - 0.5) * abs(turn)
        arc = centre + radius * (sin(t) * forward - cos(t) * inward)
        arc += min(d - start, 0) * u + max(d - end, 0) * v
        dense[i] += (arc - dense[i]) * blend(max(start - d, d - end, 0), taper)


def smooth(ring, points):
    q = [points[n] for n in ring + ring[:1]]
    s = distances(q)

    # Replace a short kerb dogleg on the approach to T11.
    a, b = ring.index(5233693837), ring.index(TURNS[10])
    for i in range(a + 1, b):
        q[i] = q[a] + (q[b] - q[a]) * ((s[i] - s[a]) / (s[b] - s[a]))

    n = round(s[-1] / 0.5)
    step = s[-1] / n
    dense = [point_at(q, s, i * step) for i in range(n)]
    for turn, radius, outside in [(7, 13, 2.35), (8, 11.4, 2.84), (14, 11.4, 2.84)]:
        i = ring.index(TURNS[turn - 1])
        fillet(dense, step, q, s, i, i, radius, outside, 72)
    fillet(dense, step, q, s, ring.index(9569954751), ring.index(237012287), 10.2, 2.05, 47)

    # Re-measure after changing the bends. The periodic 6 m Gaussian kernel
    # suppresses angular jolts at road nodes, including the start-line seam.
    dense.append(dense[0])
    d = distances(dense)
    n = round(d[-1] / 0.5)
    step = d[-1] / n
    sample = [point_at(dense, d, i * step) for i in range(n)]
    width = round(24 / step)
    weights = [exp(-0.5 * (i * step / 6) ** 2) for i in range(-width, width + 1)]
    total = sum(weights)
    padded = sample[-width:] + sample + sample[:width]
    curve = [sum(w * padded[i + j] for j, w in enumerate(weights)) / total for i in range(n)]
    # The two parts of the straight differ in bearing by 1.9 degrees.
    # Preserve the start point to the millimetre without a discontinuity.
    shift = q[0] - curve[0]
    for i in range(n):
        curve[i] += shift * blend(min(i, n - i) * step, 56)
    return curve + curve[:1]


def station(curve, s, point):
    """Closest station on the smoothed line to a mapped point."""
    def project(i):
        v = curve[i + 1] - curve[i]
        t = max(0, min(1, ((point - curve[i]) / v).real))
        return abs(point - curve[i] - t * v), s[i] + abs(v) * t

    return round(min(map(project, range(len(curve) - 1)))[1], 2)


def coordinates(p):
    return [round(p.real, 3), round(p.imag, 3)]


def build(ring, points, pit, finish):
    curve = smooth(ring, points)
    s = distances(curve)
    n = round(s[-1] / 2.5)
    samples = [point_at(curve, s, s[-1] * i / n) for i in range(n)]
    # Periodic cubic B-spline interpolation. Solve c[i-1]+4c[i]+c[i+1]
    # = 6p[i] offline so the curve passes through the equally spaced samples.
    c = samples
    for _ in range(20):
        c = [(6 * p - c[i - 1] - c[(i + 1) % n]) / 4 for i, p in enumerate(samples)]
    return {
        "length": round(s[-1], 3),
        "startFinish": 0,
        "finish": station(curve, s, points[finish]),
        "turns": [station(curve, s, points[node]) for node in TURNS],
        "pitEntry": station(curve, s, points[pit[0]]),
        "pitExit": station(curve, s, points[pit[-1]]),
        "pit": [coordinates(points[node]) for node in pit],
        "path": [coordinates(p) for p in c],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf", type=Path, nargs="?", default=ARCHIVE)
    parser.add_argument("--archive", action="store_true", help="save a minimal OSM extract")
    parser.add_argument("--check", action="store_true", help="verify without writing")
    args = parser.parse_args()
    if args.check and args.archive:
        parser.error("--check and --archive are mutually exclusive")
    data = build(*extract(args.pbf, args.archive))
    content = (json.dumps(data, separators=(",", ":")) + "\n").encode()
    if args.check:
        if OUTPUT.read_bytes() != content:
            raise SystemExit(f"{OUTPUT} needs rebuilding")
    else:
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        OUTPUT.write_bytes(content)
    print(f"Marina Bay: {data['length']} m, {len(data['turns'])} turns, {len(data['path'])} knots")


if __name__ == "__main__":
    main()
