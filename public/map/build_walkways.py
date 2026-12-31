"""Rejoin pedestrian types and finishes to the compact street lines.

python3 -B public/map/build_walkways.py /path/to/fly-around-sg
Use the same upstream checkout as build_map.py. Requires Shapely 2.1+.
DO NOT classify on width alone. A 6 m road can also be a service road,
secondary link or residential street.
"""

from collections import Counter, defaultdict
import gzip
import json
import math
from pathlib import Path
import sys

from build_map import SKIP_ROADS

out = Path(__file__).resolve().parent
src = out.parents[1] / "src"
base = Path(sys.argv[1]) / "public/island"
bridges = {row[0] for row in json.loads((src / "footbridges.json").read_bytes())}
seen = set()
surfaces = {
    "paving_stones": 1,
    "paved": 1,
    "concrete": 2,
    "wood": 3,
    "sett": 4,
    "cobblestone:flattened": 4,
    "asphalt": 5,
}
matches = {}
way_types = Counter()
for i, j, *_ in json.loads((base / "index.json").read_bytes())["tiles"]:
    key = f"{i//4}_{j//4}"
    tile = json.load(gzip.open(base / "t" / f"{i}_{j}.gz"))
    for r in tile.get("r", []):
        if r.get("tn") or r["k"] in SKIP_ROADS:
            continue
        path = tuple(
            d + delta * 5120 for d, delta in zip(r["p"], (i, j) * (len(r["p"]) // 2))
        )
        marker = (r["id"], path[:2], path[-2:])
        if marker in seen:
            continue
        seen.add(marker)
        if r["w"] == 6:
            way_types[r["k"]] += 1
        if r["k"] != "pedestrian":
            continue
        osm = int(r["id"][1:])
        # An object already models the carriage surface and clear span.
        # Keep the water shader and physics continuous underneath it.
        if (
            osm in bridges
            or r.get("n") == "The Helix"
            or (r.get("n") == "Jubilee Bridge" and r.get("br"))
        ):
            style = 6
        else:
            style = surfaces.get(r.get("sf"), 1)
        ref = (key, r["w"], r.get("n", ""), path)
        assert ref not in matches, ref
        matches[ref] = (osm, style)
print("Six-metre ways", way_types)
tagged = defaultdict(list)
sums = Counter()
lengths = Counter()
raised = Counter()
for key in sorted({ref[0] for ref in matches}):
    chunk = json.load(gzip.open(out / (key + ".bin")))
    for index, (width, name, line) in enumerate(chunk["r"]):
        shape = tuple(round(10 * p) for p in line)
        hit = matches.pop((key, width, name, shape), None)
        if not hit:
            continue
        osm, style = hit
        tagged[key].append((index, osm, style))
        sums[style] += 1
        lengths[style] += sum(
            math.hypot(x - u, z - v)
            for x, z, u, v in zip(line[::2], line[1::2], line[2::2], line[3::2])
        )
        if style == 6:
            raised[name, osm] += 1
assert not matches, list(matches)[:4]
print("Matched", sum(sums.values()), "in", len(tagged), "tiles", sums)
print(
    "Length",
    round(sum(lengths.values()), 1),
    "m",
    [(k, round(v, 1)) for k, v in lengths.items()],
)
print("Elevated", raised)
(src / "walkways.json").write_text(json.dumps(tagged, separators=(",", ":")) + "\n")
